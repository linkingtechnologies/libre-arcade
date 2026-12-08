// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Trace comparison: exact (bit for bit) and with error metrics (for builds whose float arithmetic differs).

const u32 = new Uint32Array(1);
const f32 = new Float32Array(u32.buffer);

export function decodeFloats(hex) {
  const out = new Float32Array(hex.length / 8);
  for (let i = 0; i < out.length; i++) {
    u32[0] = parseInt(hex.slice(8 * i, 8 * i + 8), 16);
    out[i] = f32[0];
  }
  return out;
}

// Scenarios whose authentic-build positions are kept (sampled) for the tolerance tests: the isolated ones, where a
// pointwise comparison is meaningful (see PHYSICS-PARITY-REPORT.md for the long chaotic ones).
export const ISOLATED = [
  "01-free-fall", "02-floor-collision", "03-slide-friction", "04-solid-collision", "05-rotation",
  "06-distance-constraints", "08b-rope-wire-joints", "09-bendable", "12-delete-and-restart", "13-game-frames",
];

// Harness commands that create, load or delete objects (see tools/oracle/harness.c).
export const CREATION = new Set(["empty", "load", "reload", "insert", "remove_back", "free_all"]);

// One string for the topology of a trace line: "id/flags/points/links" of every object in list order.
export const topologySignature = (l) => (l.o ?? []).map((o) => `${o.id}/${o.f}/${o.n}/${o.ln}`).join(" ");

const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// A float32 NaN has exponent bits all set and a non-zero mantissa; x86 SSE produces 0xffc00000 for 0/0, JavaScript
// stores 0x7fc00000. With nanCanonical, every NaN word compares equal to every other.
const NAN_WORD = /^(7f[89a-f]|ff[89a-f])/;
function canonNaN(hex) {
  if (!hex) return { s: hex, nan: false };
  let s = "", nan = false;
  for (let i = 0; i < hex.length; i += 8) {
    const w = hex.slice(i, i + 8);
    if (NAN_WORD.test(w) && w !== "7f800000" && w !== "ff800000") {
      s += "7fc00000";
      nan = true;
    } else s += w;
  }
  return { s, nan };
}

// Exact comparison. Returns {lines, equal, firstDiff: {line, field, a, b} | null}.
export function compareExact(A, B, { withCd = false, nanCanonical = false } = {}) {
  let nanSeen = false;
  const n = Math.max(A.length, B.length);
  for (let i = 0; i < n; i++) {
    const a = A[i], b = B[i];
    if (!a || !b) return { lines: n, equal: false, firstDiff: { line: i, field: "length", a: A.length, b: B.length } };
    if (a.c === "rand_probe" || b.c === "rand_probe") {
      if (!sameJson(a, b)) return { lines: n, equal: false, firstDiff: { line: i, field: "rand_probe", a: a.v, b: b.v } };
      continue;
    }
    const fields = ["i", "c", "t", "play", "fail", "rand", "map", "ev"];
    if (withCd) fields.push("cd");
    let lineNaN = false;
    if (nanCanonical) {
      for (const o of [...a.o, ...b.o]) if (canonNaN(o.p).nan || canonNaN(o.l).nan) lineNaN = true;
      nanSeen ||= lineNaN;
    }
    if (!lineNaN) fields.push("h");
    for (const k of fields) {
      if (!sameJson(a[k], b[k])) return { lines: n, equal: false, firstDiff: { line: i, tick: a.t, field: k, a: a[k], b: b[k] } };
    }
    if (a.o.length !== b.o.length) return { lines: n, equal: false, firstDiff: { line: i, tick: a.t, field: "objects", a: a.o.length, b: b.o.length } };
    for (let j = 0; j < a.o.length; j++) {
      for (const k of ["id", "f", "n", "ln", "p", "l", "k"]) {
        let x = a.o[j][k], y = b.o[j][k];
        if (nanCanonical && (k === "p" || k === "l")) {
          x = canonNaN(x).s;
          y = canonNaN(y).s;
        }
        if (!sameJson(x, y)) {
          return { lines: n, equal: false, firstDiff: { line: i, tick: a.t, object: a.o[j].id, field: k } };
        }
      }
    }
  }
  return { lines: n, equal: true, firstDiff: null, nanSeen };
}

// Events with the tick they happened at, for sequence comparisons.
export function eventSequence(lines) {
  const seq = [];
  let play = 0, fail = 0;
  for (const l of lines) {
    if (!l.ev) continue;
    for (const e of l.ev) seq.push({ t: l.t, e: e.join(":") });
    if (l.play && !play) seq.push({ t: l.t, e: "play" });
    if (l.fail && !fail) seq.push({ t: l.t, e: "fail" });
    play = l.play;
    fail = l.fail;
  }
  return seq;
}

// Error metrics between a reference trace R and a candidate C over the positions of dynamic objects with the same
// identity. Returns per-scenario figures; per-tick maximum errors are kept for the first <keepTicks> ticks.
export function compareMetrics(R, C, { freeFallTick = null } = {}) {
  let maxErr = 0, sumSq = 0, count = 0, firstDivergentTick = null, maxErrTick = null;
  let topologyEqual = true, flagsEqual = true;
  const perTickMax = [];
  const n = Math.min(R.length, C.length);
  let freeFallErr = null;
  for (let i = 0; i < n; i++) {
    const r = R[i], c = C[i];
    if (r.c === "rand_probe") continue;
    if (r.o.length !== c.o.length) topologyEqual = false;
    const byId = new Map(c.o.map((o) => [o.id, o]));
    let tickMax = 0;
    for (const ro of r.o) {
      const co = byId.get(ro.id);
      if (!co) { topologyEqual = false; continue; }
      if (ro.f !== co.f) flagsEqual = false;
      if (ro.n !== co.n || ro.ln !== co.ln) topologyEqual = false;
      if (!ro.p || !co.p || ro.p.length !== co.p.length) continue;
      const a = decodeFloats(ro.p), b = decodeFloats(co.p);
      for (let k = 0; k < a.length; k += 2) {
        const dx = a[k] - b[k], dy = a[k + 1] - b[k + 1];
        const e = Math.hypot(dx, dy);
        if (!Number.isFinite(e)) continue;
        if (e > tickMax) tickMax = e;
        sumSq += e * e;
        count++;
      }
    }
    if (tickMax > 0 && firstDivergentTick === null) firstDivergentTick = r.t;
    if (tickMax > maxErr) { maxErr = tickMax; maxErrTick = r.t; }
    perTickMax.push([r.t, tickMax]);
    if (freeFallTick !== null && r.c === "step" && r.t === freeFallTick) freeFallErr = tickMax;
  }
  const evR = eventSequence(R), evC = eventSequence(C);
  // Event sequences: same events in the same order, and the largest tick offset between matching events.
  let sameEvents = evR.length === evC.length && evR.every((e, i) => e.e === evC[i].e);
  let maxEventTickOffset = 0;
  if (sameEvents) for (let i = 0; i < evR.length; i++) maxEventTickOffset = Math.max(maxEventTickOffset, Math.abs(evR[i].t - evC[i].t));
  return {
    lines: n,
    lengthEqual: R.length === C.length,
    maxErr,
    maxErrTick,
    rmsErr: count ? Math.sqrt(sumSq / count) : 0,
    samples: count,
    firstDivergentTick,
    topologyEqual,
    flagsEqual,
    sameEvents,
    eventsReference: evR.length,
    eventsCandidate: evC.length,
    maxEventTickOffset: sameEvents ? maxEventTickOffset : null,
    eventsReferenceList: evR.slice(0, 40),
    eventsCandidateList: evC.slice(0, 40),
    freeFallErr,
    perTickMax,
  };
}

export function parseJsonl(text) {
  return text.split("\n").filter(Boolean).map((l) => JSON.parse(l));
}
