// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Shared code of the parity tests (test/parity-*.test.mjs). Each scenario is run once on the JavaScript engine and
// checked against two native builds of the unmodified C engine (tools/oracle/build.sh):
//
//   strict    -O3 -ffp-contract=off, IEEE single precision: the JavaScript trace must be identical, line by line
//             (state hash over every coordinate, previous position, rest length and torn link; events; contacts per
//             collision pass; rand() calls; object identities)
//   original  -O3 -ffast-math, the release's own flags: the acceptance table of PHYSICS-PARITY-REPORT.md, with
//             the two documented exceptions below
//
// Fixtures: test/fixtures/parity/{strict,original}/<scenario>.json.gz, written by `node tools/oracle.mjs fixtures`.

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { runScenario } from "../tools/trace-js.mjs";
import { CREATION, decodeFloats, topologySignature } from "../tools/compare.mjs";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// Acceptance table (brief of M1, PHYSICS-PARITY-REPORT.md). Distances are in map units (the map is 1024 x 768).
export const ACCEPT = {
  initialGeometry: 0.001, // measured: 0 (state hashes equal, so bit-identical)
  freeFall128: 0.1, // measured: 0.0058
  isolatedRms: 1, // measured over all lines: at most 0.46 (06-distance-constraints)
  eventTickOffset: 1, // measured: 0
};

// Differences between the release build and the exact JavaScript translation that are explained and accepted, each
// stated exactly so that any other difference fails. Both are float evaluation differences of -ffast-math, not
// translation errors: the strict build of the same C code behaves exactly like JavaScript in both
// (PHYSICS-PARITY-REPORT.md, "Exceptions").
export const ORIGINAL_EXCEPTIONS = {
  // A glob joint link of the supermassive level stretches past the tear threshold (20) at tick 126 in strict IEEE
  // arithmetic and stays just under it in the -ffast-math build.
  "map-23-supermassive": { extraEvents: [[126, "tear", 15, 144]] },
  // Two identical points give a zero-length link and NaN coordinates. Strict IEEE comparisons drop the object from
  // the bounding-box test and the object is deleted at tick 2; -ffast-math (finite-math assumptions) keeps it.
  "15-degenerate-point": { extraEvents: [[2, "del", 1]], topologyDiffers: true },
};

// Scenarios whose JavaScript trace carries NaN coordinates on purpose (see above). x86 SSE writes the NaN produced by
// 0/0 as 0xffc00000 and JavaScript stores 0x7fc00000, so on lines with a NaN the state hash, computed on the bit
// patterns, cannot match; every other field still does.
export const NAN_SCENARIOS = new Set(["15-degenerate-point"]);

const NAN_WORD = /^(7f[89a-f]|ff[89a-f])/;
const hasNaN = (hex) => {
  if (!hex) return false;
  for (let i = 0; i < hex.length; i += 8) {
    const w = hex.slice(i, i + 8);
    if (NAN_WORD.test(w) && w !== "7f800000" && w !== "ff800000") return true;
  }
  return false;
};

export const fixture = (kind, name) =>
  JSON.parse(gunzipSync(readFileSync(join(ROOT, "test/fixtures/parity", kind, `${name}.json.gz`))).toString("utf8"));

export const runJs = (name) =>
  runScenario(readFileSync(join(ROOT, "scenarios/txt", `${name}.txt`), "latin1"), { mapsDir: join(ROOT, "public/maps") }).lines;

const eventsOf = (lines) => lines.flatMap((l) => (l.ev ?? []).map((e) => [l.t, ...e]));

export function checkStrict(name, js) {
  const fx = fixture("strict", name);
  assert.equal(js.length, fx.lines.length, "trace length");
  let nanLines = 0;
  for (let n = 0; n < js.length; n++) {
    const a = fx.lines[n], b = js[n];
    if (a.c === "rand_probe") {
      assert.deepEqual(b, a, `line ${n}: rand_probe`);
      continue;
    }
    const nan = b.o.some((o) => hasNaN(o.p) || hasNaN(o.l));
    if (nan) nanLines++;
    const got = { i: b.i, c: b.c, t: b.t, play: b.play, fail: b.fail, rand: b.rand, ev: b.ev, cd: b.cd, ids: b.o.map((o) => o.id) };
    const want = { i: a.i, c: a.c, t: a.t, play: a.play, fail: a.fail, rand: a.rand, ev: a.ev, cd: a.cd, ids: a.ids };
    if (!nan) {
      got.h = b.h;
      want.h = a.h;
    }
    assert.deepEqual(got, want, `line ${n} (tick ${a.t})`);
  }
  if (NAN_SCENARIOS.has(name)) assert.ok(nanLines > 0, "the degenerate scenario must produce NaN coordinates");
  else assert.equal(nanLines, 0, "no NaN coordinates expected");
}

// Positions error of the sampled lines of an isolated scenario: {rms, max, last}.
function positionError(fx, js) {
  let sumSq = 0, count = 0, max = 0, last = 0;
  for (const s of fx.lines) {
    const line = js[s.n];
    assert.equal(line.t, s.t, `sample line ${s.n}: tick`);
    const byId = new Map(line.o.map((o) => [o.id, o]));
    let lineMax = 0;
    for (const ro of s.o) {
      const co = byId.get(ro.id);
      assert.ok(co, `sample line ${s.n}: object ${ro.id} missing`);
      const a = decodeFloats(ro.p), b = decodeFloats(co.p);
      assert.equal(a.length, b.length, `object ${ro.id}: point count`);
      for (let k = 0; k < a.length; k += 2) {
        const e = Math.hypot(a[k] - b[k], a[k + 1] - b[k + 1]);
        sumSq += e * e;
        count++;
        if (e > lineMax) lineMax = e;
      }
    }
    if (lineMax > max) max = lineMax;
    last = lineMax;
  }
  return { rms: count ? Math.sqrt(sumSq / count) : 0, max, last, count };
}

export function checkOriginal(name, js) {
  const fx = fixture("original", name);
  const exc = ORIGINAL_EXCEPTIONS[name] ?? {};
  assert.equal(js.length, fx.length, "trace length");

  // Initial geometry: the state right after each creation command that precedes the first step.
  const firstStep = js.findIndex((l) => l.c === "step" || l.c === "frame");
  for (const [n, c, h] of fx.creation) {
    if (firstStep >= 0 && n > firstStep) continue;
    assert.equal(js[n].c, c, `line ${n}: command`);
    assert.equal(js[n].h, h, `line ${n} (${c}): initial geometry differs from the release build`);
    assert.ok(CREATION.has(c));
  }

  // Topology and flags: identity, flags, point count and link count of every object at every change.
  const topo = [];
  let prev = null;
  js.forEach((l, n) => {
    if (l.c === "rand_probe") return;
    const s = topologySignature(l);
    if (s !== prev) topo.push([n, s]);
    prev = s;
  });
  if (exc.topologyDiffers) assert.notDeepEqual(topo, fx.topology, "documented topology exception no longer occurs");
  else assert.deepEqual(topo, fx.topology, "topology/flags sequence");

  // Creation, deletion and tear events: same sequence, ticks within the tolerance.
  const extra = exc.extraEvents ?? [];
  const jsEvents = eventsOf(js);
  for (const e of extra) assert.ok(jsEvents.some((x) => JSON.stringify(x) === JSON.stringify(e)), `documented event ${e} not found`);
  const filtered = jsEvents.filter((x) => !extra.some((e) => JSON.stringify(e) === JSON.stringify(x)));
  assert.deepEqual(filtered.map((e) => e.slice(1)), fx.events.map((e) => e.slice(1)), "event sequence");
  filtered.forEach((e, k) => assert.ok(Math.abs(e[0] - fx.events[k][0]) <= ACCEPT.eventTickOffset, `event ${e.slice(1)}: tick ${e[0]} vs ${fx.events[k][0]}`));

  // Completion and failure ticks.
  const play = js.find((l) => l.play)?.t ?? null;
  const fail = js.find((l) => l.fail)?.t ?? null;
  for (const [what, a, b] of [["play", play, fx.play], ["fail", fail, fx.fail]]) {
    if (b === null) assert.equal(a, null, `${what}: the release build never reaches it`);
    else assert.ok(a !== null && Math.abs(a - b) <= ACCEPT.eventTickOffset, `${what}: tick ${a} vs ${b}`);
  }

  // Positions of the isolated scenarios.
  if (fx.lines.length) {
    const err = positionError(fx, js);
    assert.ok(err.rms <= ACCEPT.isolatedRms, `RMS position error ${err.rms}`);
    if (name === "01-free-fall") {
      assert.equal(js.at(-1).t, 128);
      assert.ok(err.last <= ACCEPT.freeFall128, `free fall error at tick 128: ${err.last}`);
    }
    return err;
  }
  return null;
}

// One test per scenario, both comparisons on a single JavaScript run.
export function parityTests(test, names) {
  for (const name of names) {
    test(`${name}: identical to the strict build, within tolerance of the release build`, () => {
      const js = runJs(name);
      checkStrict(name, js);
      // 14-rand-probe has no physics: it only checks rand() against glibc, in the strict comparison.
      if (existsSync(join(ROOT, "test/fixtures/parity/original", `${name}.json.gz`))) checkOriginal(name, js);
    });
  }
}
