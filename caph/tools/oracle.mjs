#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Drives the physics parity work. Native steps need WSL (or Linux) with the harness built by tools/oracle/build.sh.
//
//   node tools/oracle.mjs native <variant> [names...]   run the native harness (original|strict|strict-instr|original-instr|original-o2)
//   node tools/oracle.mjs js [names...]                  run the JavaScript engine, traces/js/<name>.jsonl
//   node tools/oracle.mjs compare                        compare everything in traces/, write evidence/parity-report.json
//   node tools/oracle.mjs fixtures                       write test/fixtures/parity/*.json.gz from traces/native-strict-instr
//
// traces/ is a local, ignored folder (hundreds of megabytes); the committed evidence is the report and the fixtures.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import { runScenario } from "./trace-js.mjs";
import { CREATION, ISOLATED, compareExact, compareMetrics, parseJsonl, topologySignature } from "./compare.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const TRACES = join(ROOT, "traces");
const TXT = join(ROOT, "scenarios/txt");

const allNames = () => readdirSync(TXT).filter((f) => f.endsWith(".txt")).map((f) => f.slice(0, -4)).sort();

function toWslPath(p) {
  return p.replace(/\\/g, "/").replace(/^([A-Za-z]):/, (_, d) => `/mnt/${d.toLowerCase()}`);
}

function runNative(variant, names) {
  const script = toWslPath(join(ROOT, "tools/oracle/run-harness.sh"));
  const out = toWslPath(join(TRACES, `native-${variant}`));
  if (process.platform === "win32") {
    execFileSync("wsl", ["-d", process.env.CAPH_WSL_DISTRO ?? "Debian", "--", "bash", script, variant, out, ...names], {
      stdio: "inherit",
      env: { ...process.env, MSYS_NO_PATHCONV: "1" },
    });
  } else {
    execFileSync("bash", [join(ROOT, "tools/oracle/run-harness.sh"), variant, join(TRACES, `native-${variant}`), ...names], { stdio: "inherit" });
  }
}

function runJs(names) {
  const dir = join(TRACES, "js");
  mkdirSync(dir, { recursive: true });
  for (const name of names) {
    const t0 = Date.now();
    const { lines } = runScenario(readFileSync(join(TXT, `${name}.txt`), "latin1"), { mapsDir: join(ROOT, "public/maps") });
    writeFileSync(join(dir, `${name}.jsonl`), lines.map((l) => JSON.stringify(l)).join("\n") + "\n");
    console.log(`js ${name}: ${lines.length} lines, ${Date.now() - t0} ms`);
  }
}

const load = (variant, name) => {
  const p = join(TRACES, variant, `${name}.jsonl`);
  return existsSync(p) ? parseJsonl(readFileSync(p, "utf8")) : null;
};

function compareAll() {
  const report = { generated: new Date().toISOString(), scenarios: {} };
  for (const name of allNames()) {
    const strict = load("native-strict", name);
    const strictI = load("native-strict-instr", name);
    const orig = load("native-original", name);
    const origI = load("native-original-instr", name);
    // JavaScript traces are computed in memory when traces/js does not hold them (they take 224 MB on disk).
    const js = load("js", name) ?? runScenario(readFileSync(join(TXT, `${name}.txt`), "latin1"), { mapsDir: join(ROOT, "public/maps") }).lines;
    const origO2 = load("native-original-o2", name);
    const r = {};
    if (strict && js) r.strictVsJs = compareExact(strict, js);
    if (strictI && js) r.strictInstrVsJs = compareExact(strictI, js, { withCd: true });
    if (strictI && js && !r.strictInstrVsJs.equal) r.strictInstrVsJsNaNCanonical = compareExact(strictI, js, { withCd: true, nanCanonical: true });
    if (strict && strictI) r.strictVsStrictInstr = compareExact(strict, strictI);
    if (orig && origI) r.originalVsOriginalInstr = compareExact(orig, origI);
    const ff = name === "01-free-fall" ? 128 : null;
    if (orig && js) {
      const m = compareMetrics(orig, js, { freeFallTick: ff });
      r.originalVsJs = { ...m, perTickMax: undefined };
      r.originalVsJsPerTick = m.perTickMax.filter((_, i) => i % 16 === 0 || i === m.perTickMax.length - 1);
    }
    if (orig && origO2) {
      // Two compilations of the same unmodified C (-O3 and -O2, both -ffast-math): how far the original disagrees with itself.
      const m = compareMetrics(orig, origO2, { freeFallTick: ff });
      r.originalVsOriginalO2 = { ...m, perTickMax: undefined };
    }
    if (orig && strict) {
      const m = compareMetrics(orig, strict, { freeFallTick: ff });
      r.originalVsStrict = { ...m, perTickMax: undefined };
    }
    if (origI && js) {
      // Contacts per pass, original build versus JavaScript: how many steps agree exactly.
      let same = 0, total = 0;
      for (let i = 0; i < Math.min(origI.length, js.length); i++) {
        if (!origI[i].cd) continue;
        total++;
        if (JSON.stringify(origI[i].cd) === JSON.stringify(js[i].cd)) same++;
      }
      r.originalContactsAgree = { same, total };
    }
    report.scenarios[name] = r;
    const s = r.strictInstrVsJsNaNCanonical ?? r.strictInstrVsJs ?? r.strictVsJs;
    const o = r.originalVsJs;
    console.log(
      `${name.padEnd(28)} strict=js:${s ? (s.equal ? (s.nanSeen ? "EXACT(NaN bits canonical)" : "EXACT") : "DIFF@" + JSON.stringify(s.firstDiff)) : "-"}` +
        (o ? `  original-vs-js max=${o.maxErr.toFixed(4)} rms=${o.rmsErr.toFixed(4)} events=${o.sameEvents ? "same(+-" + o.maxEventTickOffset + ")" : "DIFFER"}` : "") +
        (r.originalVsOriginalO2 ? `  original-vs-O2 max=${r.originalVsOriginalO2.maxErr.toFixed(4)} rms=${r.originalVsOriginalO2.rmsErr.toFixed(4)} events=${r.originalVsOriginalO2.sameEvents ? "same" : "DIFFER"}` : ""),
    );
  }
  mkdirSync(join(ROOT, "evidence"), { recursive: true });
  writeFileSync(join(ROOT, "evidence/parity-report.json"), JSON.stringify(report, null, 1) + "\n");
  return report;
}

// Compact fixtures for `npm test`:
//   strict/<name>.json.gz    every trace line of the strict instrumented build without the coordinates: state hash
//                            (covers every coordinate, previous position, link length and torn link), events, flags of
//                            the run, contacts per collision pass, rand() calls, object identities
//   original/<name>.json.gz  the authentic -O3 -ffast-math build: its event sequence, and for the isolated scenarios
//                            the dynamic positions every 4th line and on the last line; for every scenario the state
//                            hash after each creation command and the topology at each change
function writeFixtures() {
  const sdir = join(ROOT, "test/fixtures/parity/strict");
  const odir = join(ROOT, "test/fixtures/parity/original");
  mkdirSync(sdir, { recursive: true });
  mkdirSync(odir, { recursive: true });
  for (const name of allNames()) {
    const tr = load("native-strict-instr", name);
    if (tr) {
      const lines = tr.map((l) => {
        if (l.c === "rand_probe") return l;
        return { i: l.i, c: l.c, t: l.t, play: l.play, fail: l.fail, rand: l.rand, h: l.h, ev: l.ev, cd: l.cd, ids: l.o.map((o) => o.id) };
      });
      writeFileSync(join(sdir, `${name}.json.gz`), gzipSync(JSON.stringify({ scenario: name, source: "harness-strict-instr", lines })));
    }
    const og = load("native-original", name);
    if (og && og[0].c !== "rand_probe") {
      const keep = ISOLATED.includes(name);
      const lines = [];
      og.forEach((l, n) => {
        if (!keep || (n % 4 !== 0 && n !== og.length - 1)) return;
        lines.push({ n, i: l.i, t: l.t, o: l.o.filter((o) => o.p).map((o) => ({ id: o.id, f: o.f, p: o.p })) });
      });
      const events = og.flatMap((l) => (l.ev ?? []).map((e) => [l.t, ...e]));
      const play = og.find((l) => l.play)?.t ?? null;
      const fail = og.find((l) => l.fail)?.t ?? null;
      // State hash right after every command that creates or deletes geometry (before any step): equal hashes mean
      // bit-identical initial geometry, previous positions and rest lengths.
      const creation = og.flatMap((l, n) => (CREATION.has(l.c) ? [[n, l.c, l.h]] : []));
      // Topology (identity, flags, point count, link count of every object) at every line where it changes.
      const topology = [];
      let prev = null;
      og.forEach((l, n) => {
        const s = topologySignature(l);
        if (s !== prev) topology.push([n, s]);
        prev = s;
      });
      writeFileSync(
        join(odir, `${name}.json.gz`),
        gzipSync(JSON.stringify({ scenario: name, source: "harness-original (-O3 -ffast-math)", length: og.length, events, play, fail, creation, topology, lines })),
      );
    }
  }
  console.log("fixtures written");
}

const [cmd, ...rest] = process.argv.slice(2);
if (!process.argv[1] || pathToFileURL(process.argv[1]).href !== import.meta.url) {
  // imported, not run
} else if (cmd === "native") runNative(rest[0], rest.slice(1));
else if (cmd === "js") runJs(rest.length ? rest : allNames());
else if (cmd === "compare") compareAll();
else if (cmd === "fixtures") writeFixtures();
else {
  console.error("usage: node tools/oracle.mjs native <variant> [names] | js [names] | compare | fixtures");
  process.exit(2);
}
