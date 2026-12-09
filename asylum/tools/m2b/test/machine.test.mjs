// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Tests of the oracle machine (tools/m2b/machine.mjs) against independent evidence:
//  - the Blitz module's own Blitz_HammerOp, run as ARM code, against the M0 decoder transcribed from SDL
//    (tools/m0/hammer.mjs): two independent decoders of the same files must agree byte for byte;
//  - OS_CRC against the check bytes of the HighScores files in archive A, written by the game on real machines;
//  - one complete oracle run (Psyche from the zone start) against the SDL 0.3.2 evidence trace of M0.
// Run: node --test tools/m2b/test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Machine } from '../machine.mjs';
import { ARCHIVE_A, runOracle, parseScenario } from '../oracle.mjs';
import { alignScenario } from '../align-scenario.mjs';
import { compareTraces } from '../compare-traces.mjs';
import { openZip } from '../../m1/zip.mjs';
import { isHammered, unhammer } from '../../m0/hammer.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, '../../..');
const APP = 'AsylumSrc/Asylum/HamAsylum/!Asylum/';

test('Blitz_HammerOp (module code) and hammer.mjs decode the same bytes', () => {
  const m = new Machine({ zipPath: ARCHIVE_A });
  const blitz = m.loadModule('Blitz');
  const z = openZip(ARCHIVE_A);
  const files = ['Code.GAMECODE', 'Resources.FSPBLOKE', 'Resources.FSPEXPLO', '!Ego.FSPBLOCKS', '!Psyche.BRAIN', '!Id.FSPALIENS'];
  const name = m.rmaAlloc(64);
  for (const f of files) {
    const raw = z.read(APP + f.replace('.', '/'));
    assert.ok(isHammered(raw), `${f} is Hmr-compressed`);
    const want = unhammer(raw).data;
    m.cpu.writeString(name, `Asylum:${f}`);
    const run = (regs) => { for (const [k, v] of Object.entries(regs)) m.cpu.r[+k] = v >>> 0; m.swi(blitz.swis.Blitz_HammerOp); return m.cpu.r.slice(); };
    const size = run({ 0: 0, 1: name, 2: 0 })[3];
    assert.equal(size, want.length, `${f}: size`);
    const dest = 0x100000;
    run({ 0: 1, 1: name, 2: 0, 3: dest });
    assert.ok(Buffer.from(m.cpu.m8.subarray(dest, dest + size)).equals(want), `${f}: bytes`);
  }
});

test('OS_CRC reproduces the HighScores check bytes written on real machines', () => {
  const m = new Machine({ zipPath: ARCHIVE_A });
  const z = openZip(ARCHIVE_A);
  const seen = new Set();
  for (const n of z.names().filter((x) => /HighScores$/i.test(x))) {
    const b = z.read(n);
    if (b.length !== 66 || seen.has(b.toString('hex'))) continue;
    seen.add(b.toString('hex'));
    m.cpu.load(0x100000, b);
    assert.equal(m.crc(0, 0x100000, 0x100000 + 65, 1) & 0xff, b[65], n);
  }
  assert.equal(seen.size, 4);
});

test('Psyche from the zone start: the shipped game and SDL 0.3.2 agree on every player step', () => {
  const sdl = readFileSync(join(ROOT, 'evidence/m0/sdl-0.3.2/traces/psyche.tsv'), 'utf8');
  const scen = alignScenario(readFileSync(join(ROOT, 'tools/m0/oracle/scenarios/zone-start.txt'), 'utf8'), sdl);
  const out = runOracle({ script: parseScenario(scen), maxMs: 20000, zone: 2 });
  assert.equal(out.error, undefined);
  const text = ['flip\tvms\tframectr\tframeinc\tplzone\txpos\typos\thvec\tvvec\tfalling\tplface\tplstrength\tlives\tneuronctr\tsnuffctr\tweapon\tbonusctr', ...out.trace.map((r) => r.join('\t'))].join('\n');
  const r = compareTraces(sdl, text);
  assert.ok(r.steps >= 490, `${r.steps} steps compared`);
  assert.equal(r.firstDivergence, null);
  assert.equal(out.machine.safetyVsyncs <= 2, true);
});
