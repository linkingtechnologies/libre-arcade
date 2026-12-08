// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The diagnostic page (index.html). Everything the engine does goes through tools/trace-core.mjs's Tracer, the same
// recorder the parity tests use, so the exported trace is in the native harness's format and a run started with
// Restart and never paused is line for line the "map-NN" parity scenario of that level (same seed, same commands).

import { PHYS_DELTA } from "../public/src/phys.mjs";
import { parseMapList } from "../public/src/maps.mjs";
import { Tracer } from "../tools/trace-core.mjs";

const MAPS = "../public/maps/";
const $ = (id) => document.getElementById(id);
const canvas = $("view");
const ctx = canvas.getContext("2d");

let tracer = null;
let running = false;
let continued = false; // the next tick continues the current "step" command
let lastTime = 0;
let acc = 0;
let mapText = null;
let native = null; // parsed native trace lines
let nativeByTick = null; // tick -> index of the last native line of that tick
let picking = false;

// ---------------------------------------------------------------------------------------------------------------

const u32 = new Uint32Array(1);
const f32 = new Float32Array(u32.buffer);
function decodeFloats(hex) {
  const out = new Float32Array(hex.length / 8);
  for (let i = 0; i < out.length; i++) {
    u32[0] = parseInt(hex.slice(8 * i, 8 * i + 8), 16);
    out[i] = f32[0];
  }
  return out;
}

async function fetchText(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return new TextDecoder("latin1").decode(await r.arrayBuffer());
}

async function readTraceFile(file) {
  let stream = file.stream();
  if (file.name.endsWith(".gz")) stream = stream.pipeThrough(new DecompressionStream("gzip"));
  const text = await new Response(stream).text();
  return text.split("\n").filter(Boolean).map((l) => JSON.parse(l));
}

// ---------------------------------------------------------------------------------------------------------------

async function restart() {
  running = false;
  continued = false;
  tracer = new Tracer();
  tracer.seed(Number($("seed").value) | 0);
  const name = $("level").value;
  if (name === "") {
    tracer.empty(1024, 768);
    mapText = null;
  } else {
    mapText = await fetchText(MAPS + name);
    tracer.load(mapText);
  }
  tracer.phys.drawPaintFlush();
  canvas.width = tracer.phys.mapW;
  canvas.height = tracer.phys.mapH;
  draw();
}

function reload() {
  if (!tracer || !mapText) return;
  continued = false;
  tracer.reload();
  tracer.phys.drawPaintFlush();
  draw();
}

function tick() {
  tracer.step(1, { continued });
  continued = true;
}

function frame(now) {
  if (running) {
    acc += Math.min((now - lastTime) / 1000, 4 * PHYS_DELTA);
    while (acc >= PHYS_DELTA) {
      tick();
      acc -= PHYS_DELTA;
    }
  }
  lastTime = now;
  draw();
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------------------------------------------------------

const rgb = (c, a = 1) => `rgba(${c.r},${c.g},${c.b},${a})`;

function drawObjects() {
  const phys = tracer.phys;
  const showPoints = $("showPoints").checked;
  const showLinks = $("showLinks").checked;
  const showIds = $("showIds").checked;
  ctx.lineCap = "round";
  for (const d of phys.drawList()) {
    const cx = d.object;
    // Style codes of phys_draw(): 1 phantom, 2 player/target, 3 background, 4 flying.
    const faint = d.color.a === 3 || d.color.a === 1;
    ctx.strokeStyle = rgb(d.color, faint ? 0.45 : 1);
    ctx.lineWidth = d.color.a === 2 ? 4 : 3;
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of d.segments) {
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }
    ctx.stroke();
    if (showLinks && cx.ln) {
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      for (let i = 0; i < cx.ln; i++) {
        const l = cx.lns[i];
        ctx.strokeStyle = l.torn() ? "rgba(230,0,0,0.9)" : "rgba(90,90,90,0.35)";
        ctx.moveTo(l.bo.pts[2 * l.bi], l.bo.pts[2 * l.bi + 1]);
        ctx.lineTo(l.eo.pts[2 * l.ei], l.eo.pts[2 * l.ei + 1]);
      }
      ctx.stroke();
    }
    if (showPoints) {
      ctx.fillStyle = rgb(d.color, 0.9);
      for (let i = 0; i < cx.pt; i++) ctx.fillRect(cx.pts[2 * i] - 1.5, cx.pts[2 * i + 1] - 1.5, 3, 3);
    }
    if (showIds) {
      ctx.fillStyle = "#000";
      ctx.font = "12px ui-monospace, monospace";
      ctx.fillText(String(tracer.idOf(cx)), cx.pts[0] + 4, cx.pts[1] - 4);
    }
  }
}

// The native line of the current tick (the last one, as for the JavaScript line), drawn in magenta; returns the
// comparison. Matching by tick keeps the overlay aligned when picks add lines of their own on one side only.
function drawOverlay() {
  if (!native) return null;
  const n = nativeByTick.get(tracer.tick) ?? -1;
  const ref = native[n];
  if (!ref || !ref.o) return { n, missing: true };
  const mine = tracer.lines.at(-1);
  const byId = new Map(mine.o.map((o) => [o.id, o]));
  let max = 0;
  ctx.strokeStyle = "rgba(220,0,220,0.8)";
  ctx.lineWidth = 1.5;
  for (const ro of ref.o) {
    if (!ro.p) continue;
    const a = decodeFloats(ro.p);
    ctx.beginPath();
    for (let i = 0; i < a.length; i += 2) (i ? ctx.lineTo : ctx.moveTo).call(ctx, a[i], a[i + 1]);
    ctx.stroke();
    const co = byId.get(ro.id);
    if (co?.p) {
      const b = decodeFloats(co.p);
      for (let i = 0; i < Math.min(a.length, b.length); i += 2) {
        const e = Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1]);
        if (e > max) max = e;
      }
    }
  }
  return { n, sameHash: ref.h === mine.h, max, refPlay: ref.play, refFail: ref.fail };
}

function draw() {
  if (!tracer) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawObjects();
  const cmp = drawOverlay();
  const phys = tracer.phys;
  const line = tracer.lines.at(-1);
  let objects = 0, points = 0, links = 0;
  const all = phys.getAll();
  if (all) {
    let c = all;
    do {
      objects++;
      points += c.pt;
      links += c.ln;
      c = c.next;
    } while (c !== all);
  }
  const rows = [
    `level      ${$("level").value || "(empty world)"}`,
    `tick       ${tracer.tick}  (${(tracer.tick / 128).toFixed(3)} s)`,
    `state      ${running ? "running" : "paused"}`,
    `objects    ${objects}   points ${points}   links ${links}`,
    `rand()     ${phys.randCalls} calls`,
    `play       ${phys.playCond}   fail ${phys.failCond}`,
    `hash       ${line?.h ?? "-"}`,
    `contacts   ${line?.cd ? line.cd.join(" ") : "-"}  (per collision pass)`,
    `events     ${line?.ev?.length ? JSON.stringify(line.ev) : "-"}`,
    `trace      ${tracer.lines.length} lines`,
  ];
  if (cmp) {
    rows.push("", `native     line ${cmp.n} of ${native.length} (same tick)`);
    if (cmp.missing) rows.push("           (no native line)");
    else {
      rows.push(`           hash ${cmp.sameHash ? "IDENTICAL" : "differs"}`);
      rows.push(`           max distance ${cmp.max.toFixed(4)} units`);
      rows.push(`           native play ${cmp.refPlay}  fail ${cmp.refFail}`);
    }
  }
  $("status").textContent = rows.join("\n");
  $("run").textContent = running ? "Pause" : "Run";
}

// ---------------------------------------------------------------------------------------------------------------

function mapPoint(ev) {
  const r = canvas.getBoundingClientRect();
  return [Math.fround(((ev.clientX - r.left) / r.width) * canvas.width), Math.fround(((ev.clientY - r.top) / r.height) * canvas.height)];
}

function exportTrace() {
  const text = tracer.lines.map((l) => JSON.stringify(l)).join("\n") + "\n";
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "application/x-ndjson" }));
  a.download = `${($("level").value || "empty").replace(/\.map$/, "")}-js-t${tracer.tick}.jsonl`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function init() {
  const names = parseMapList(await fetchText(MAPS + "maps.list"));
  const sel = $("level");
  names.forEach((n, i) => sel.add(new Option(`${String(i + 1).padStart(2, "0")} ${n.replace(/\.map$/, "")}`, n)));
  sel.add(new Option("(empty world)", ""));
  const wanted = new URLSearchParams(location.search).get("level");
  if (wanted && names.includes(wanted)) sel.value = wanted;

  sel.addEventListener("change", restart);
  $("restart").addEventListener("click", restart);
  $("reload").addEventListener("click", reload);
  $("run").addEventListener("click", () => {
    running = !running;
    acc = 0;
  });
  $("step").addEventListener("click", () => {
    running = false;
    tick();
  });
  $("step16").addEventListener("click", () => {
    running = false;
    for (let i = 0; i < 16; i++) tick();
  });
  $("export").addEventListener("click", exportTrace);
  $("overlay").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    native = file ? await readTraceFile(file) : null;
    nativeByTick = new Map();
    native?.forEach((l, k) => {
      if (l.t !== undefined) nativeByTick.set(l.t, k);
    });
  });
  for (const id of ["showPoints", "showLinks", "showIds"]) $(id).addEventListener("change", draw);

  canvas.addEventListener("pointerdown", (e) => {
    picking = true;
    continued = false;
    canvas.setPointerCapture(e.pointerId);
    const [x, y] = mapPoint(e);
    tracer.pick(x, y);
    tracer.pick(x, y, true);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!picking) return;
    continued = false;
    const [x, y] = mapPoint(e);
    tracer.pick(x, y, true);
  });
  canvas.addEventListener("pointerup", () => {
    if (!picking) return;
    picking = false;
    continued = false;
    tracer.pickDetach();
  });

  document.addEventListener("keydown", (e) => {
    if (e.target instanceof window.HTMLInputElement || e.target instanceof window.HTMLSelectElement) return;
    if (e.key === " ") {
      e.preventDefault();
      $("run").click();
    } else if (e.key === "s" || e.key === "ArrowRight") $("step").click();
    else if (e.key === "r") restart();
  });

  // Read-only access for inspection from the browser console (window.caphDiagnostic.tracer.lines, ...).
  window.caphDiagnostic = {
    get tracer() {
      return tracer;
    },
  };

  await restart();
  requestAnimationFrame((t) => {
    lastTime = t;
    frame(t);
  });
}

init().catch((err) => {
  $("status").textContent = `error: ${err.message}`;
  console.error(err);
});
