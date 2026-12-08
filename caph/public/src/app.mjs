// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The page around the game: what SDL did for caph.c's main(). It loads the maps and the two pictures, takes the
// mouse, touch and keyboard, runs one game frame at a time with caph.c's timing (whole milliseconds, at least 16 per
// frame) and shows the frame on the canvas. Everything the game does is in game.mjs, phys.mjs and render.mjs.

import { CaphGame, SDLK, BUTTON_LEFT, BUTTON_RIGHT } from "./game.mjs";
import { parseMapList } from "./maps.mjs";
import { CONCAVE_CONST, CONCAVE_SOFT, CONCAVE_BEND, CONCAVE_PHANTOM, CONCAVE_FLY } from "./phys.mjs";
import { decodePng } from "./png.mjs";
import { GLRenderer } from "./render.mjs";
import { TEXT, applyLanguage, pickLanguage } from "./i18n.mjs";

const W = 1024;
const H = 768;
const DT_MIN = 16; // caph.c: dt_min = 1000 / 60

const canvas = document.getElementById("screen");
const ctx = canvas.getContext("2d");
const status = document.getElementById("status");
const debugPanel = document.getElementById("debug");
const debugText = document.getElementById("debug-text");

// ---- language: English or Italian, remembered between visits; the game itself draws no text --------------------------

const LANG_KEY = "caph-lang";
function storageGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function storageSet(key, value) {
  try { localStorage.setItem(key, value); } catch { /* storage unavailable: the choice lasts for this visit */ }
}
let lang = pickLanguage(storageGet(LANG_KEY), navigator.languages ?? [navigator.language]);
const langBtn = document.getElementById("lang-toggle");
function setLanguage(l) {
  lang = l;
  applyLanguage(document, lang);
  const other = lang === "it" ? "en" : "it";
  langBtn.textContent = other.toUpperCase();
  langBtn.lang = other;
  langBtn.title = other === "it" ? "Italiano" : "English";
}
setLanguage(lang);
langBtn.addEventListener("click", () => {
  setLanguage(lang === "it" ? "en" : "it");
  storageSet(LANG_KEY, lang);
});

async function fetchBytes(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

const latin1 = new TextDecoder("latin1");

async function load() {
  const list = parseMapList(latin1.decode(await fetchBytes("maps/maps.list")));
  const texts = await Promise.all(list.map((name) => fetchBytes(`maps/${name}`).then((b) => latin1.decode(b))));
  const mapTexts = Object.fromEntries(list.map((name, i) => [name, texts[i]]));
  const [paper, brush] = await Promise.all([decodePng(await fetchBytes("img/paper.png")),
    decodePng(await fetchBytes("img/brush.png"))]);
  return { list, mapTexts, paper, brush };
}

// srand(SDL_GetTicks()) in the original: the milliseconds since the program started. Here the milliseconds since the
// page started, unless the address gives one (?seed=1234) to replay a game exactly.
function startSeed() {
  const q = new URLSearchParams(location.search).get("seed");
  if (q !== null && /^\d+$/.test(q)) return Number(q) >>> 0;
  return Math.floor(performance.now()) >>> 0;
}

const { list, mapTexts, paper, brush } = await load();
const seed = startSeed();
const game = new CaphGame({ list, mapTexts, seed });
const renderer = new GLRenderer({ paper, brush });
const image = new ImageData(renderer.fb, W, H);

// The canvas keeps the game's 4:3 shape at the largest size the stage allows
const stage = canvas.parentElement;
function fit() {
  const cs = getComputedStyle(stage);
  const aw = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const ah = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const scale = Math.max(0.05, Math.min(aw / W, ah / H));
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
new ResizeObserver(fit).observe(stage);
fit();

// ---- input: queued as SDL queues events, and handed to the game at the start of the next frame ---------------------

const queue = [];
let rightMode = false; // the editor's "Move" switch: the primary button (or a touch) acts as the right one

function toScreen(e) {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor(((e.clientX - r.left) * W) / r.width);
  const y = Math.floor(((e.clientY - r.top) * H) / r.height);
  return [Math.min(W - 1, Math.max(0, x)), Math.min(H - 1, Math.max(0, y))];
}

let activePointer = null;
let activeButton = 0;

canvas.addEventListener("pointerdown", (e) => {
  if (activePointer !== null) return;
  let button = e.button === 2 ? BUTTON_RIGHT : e.button === 0 ? BUTTON_LEFT : 0;
  if (!button) return;
  if (rightMode && button === BUTTON_LEFT) button = BUTTON_RIGHT;
  e.preventDefault();
  activePointer = e.pointerId;
  activeButton = button;
  try {
    canvas.setPointerCapture(e.pointerId); // moves outside the canvas still belong to the stroke
  } catch {
    // a pointer the browser no longer tracks: the stroke just ends at the edge
  }
  const [x, y] = toScreen(e);
  queue.push({ type: "move", x, y }, { type: "down", x, y, button });
});

canvas.addEventListener("pointermove", (e) => {
  if (activePointer !== null && e.pointerId !== activePointer) return;
  const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  for (const ce of events.length ? events : [e]) {
    const [x, y] = toScreen(ce);
    const last = queue[queue.length - 1];
    if (last && last.type === "move" && last.x === x && last.y === y) continue;
    queue.push({ type: "move", x, y });
  }
});

function release(e) {
  if (e.pointerId !== activePointer) return;
  const [x, y] = toScreen(e);
  queue.push({ type: "up", x, y, button: activeButton });
  activePointer = null;
  activeButton = 0;
}
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", release);
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

// The keys of caph.c, except Q (quit: a page has nothing to quit to) and K (save the level to the game's folder,
// which a page does not have).
const KEYS = {
  a: SDLK.a, b: SDLK.b, c: SDLK.c, d: SDLK.d, e: SDLK.e, f: SDLK.f, g: SDLK.g, h: SDLK.h, l: SDLK.l, m: SDLK.m,
  n: SDLK.n, p: SDLK.p, r: SDLK.r, s: SDLK.s, t: SDLK.t, u: SDLK.u, x: SDLK.x,
  1: SDLK.n1, 2: SDLK.n2, 3: SDLK.n3, 4: SDLK.n4, 5: SDLK.n5, escape: SDLK.ESCAPE,
};

function key(name) {
  const sym = KEYS[name];
  if (sym !== undefined) queue.push({ type: "key", sym });
}

window.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.target instanceof HTMLElement && e.target.closest("dialog[open]")) return;
  const name = e.key.toLowerCase();
  if (name === "`") { toggleDebug(); return; }
  if (KEYS[name] === undefined) return;
  e.preventDefault();
  if (!e.repeat) key(name);
});

for (const btn of document.querySelectorAll("[data-key]")) {
  btn.addEventListener("click", () => key(btn.dataset.key));
}

const rightBtn = document.getElementById("right-mode");
function setRightMode(on) {
  rightMode = on;
  rightBtn.setAttribute("aria-pressed", String(on));
}
rightBtn.addEventListener("click", () => setRightMode(!rightMode));

// The debug view (seed, frame rate, the editor's flag line, the game's log) has no button: the backtick key opens it.
function toggleDebug() {
  debugPanel.hidden = !debugPanel.hidden;
}

const help = document.getElementById("help");
document.getElementById("help-open").addEventListener("click", () => help.showModal());
document.getElementById("help-close").addEventListener("click", () => help.close());
const credits = document.getElementById("credits");
document.getElementById("credits-open").addEventListener("click", () => credits.showModal());
document.getElementById("credits-close").addEventListener("click", () => credits.close());

// ---- the loop ----------------------------------------------------------------------------------------------------------

// the pen, as the README names the object types
function penName(p) {
  const t = TEXT[lang];
  if (p & CONCAVE_SOFT) return t.penRope;
  if (p & CONCAVE_BEND) return t.penBend;
  if (p & CONCAVE_CONST) return t.penFixed;
  if (p & CONCAVE_PHANTOM) return t.penPhantom;
  if (p & CONCAVE_FLY) return t.penFly;
  return t.penSolid;
}
let last = Math.floor(performance.now());
let frames = 0, fpsTime = 0, fps = 0;
let logLines = [];

function step() {
  const now = Math.floor(performance.now());
  const dt = now - last;
  // caph.c waits until at least 16 ms have passed; a display faster than 60 Hz skips its in-between refreshes
  if (dt >= DT_MIN) {
    last = now;
    while (queue.length) game.event(queue.shift());
    game.frame(dt, renderer);
    ctx.putImageData(image, 0, 0);
    frames++;
    fpsTime += dt;
    if (fpsTime > 1000) {
      fps = Math.round((frames * 1000) / fpsTime);
      frames = 0;
      fpsTime = 0;
    }
    if (game.log.length) {
      logLines = logLines.concat(game.log).slice(-8);
      game.log.length = 0;
    }
    updateStatus();
  }
  requestAnimationFrame(step);
}

let shownStatus = "";
function updateStatus() {
  const t = TEXT[lang];
  const parts = [`${t.level} ${game.mapIndex + 1}/${list.length}`, penName(game.pFlags)];
  if (!game.time) parts.push(t.timeStopped);
  if (game.mode) parts.push(t.editMode);
  const text = parts.join(" · ");
  if (text !== shownStatus) {
    status.textContent = text;
    shownStatus = text;
  }
  document.body.classList.toggle("editing", !!game.mode);
  // "Move" lives in the editor's buttons: leaving edit mode turns it off, so a press draws again
  if (!game.mode && rightMode) setRightMode(false);
  if (!debugPanel.hidden) {
    debugText.textContent = `seed ${seed} (replay with ?seed=${seed})\nfps ${fps}\nmap maps/${game.mapName()} ` +
      `(${game.phys.mapW}×${game.phys.mapH}), ${game.phys.getAll() ? "objects" : "no objects"}\n` +
      `${game.flagsLine()}\n\n${logLines.join("\n")}`;
  }
}

// A hidden tab gets no frames; on its return the game goes on from where it stopped instead of taking the whole
// absence as one long frame.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) last = Math.floor(performance.now());
});

document.body.classList.add("ready");
requestAnimationFrame(step);
