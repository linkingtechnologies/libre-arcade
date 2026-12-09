// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// M2b oracle: runs Asylum's shipped GameCode (HamAsylum, 1995-01-30, = 2.01) on the ARM2 machine (machine.mjs), with
// the launcher's set-up (HamAsylum/!Asylum/Code/!RunImage2 and !RunImage3), and writes per-frame traces in the formats
// of the M1 SDL harness, so the two can be compared column by column.
//
//   node tools/m2b/oracle.mjs <scenario.txt> <outdir> <max_ms> [--zone N] [--idpermit] [--code-addr HEX]
//        [--shots f1,f2,...] [--frames-from N]
//
// <scenario.txt> uses the M0 format: "<ms> <SDL key> down|up" (see machine.mjs SDL_TO_ACORN for the key mapping);
// "f<N>" instead of a time means the frame (display-bank switch by the game) N; "c<K>" means "once the game's framectr has
// reached K", so the logic step K+1 is the first to see the key (align-scenario.mjs makes these from an SDL run).
// Virtual time is 20 ms per vsync.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Machine, ExitSignal } from './machine.mjs';
import { openZip } from '../m1/zip.mjs';
import { detokenize } from '../m0/bbc-detokenize.mjs';
import { assembleD2 } from '../m1/d2-asm.mjs';
import { encodePng } from '../m0/bmp-to-png.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const ARCHIVE_A = join(here, '../../reference/original-source/asylumsrc.zip');

// D2's variable layout (offsets from R12), taken from D2 itself by the M1 assembler, so no offset is typed by hand
let layoutCache = null;
export function d2Layout() {
  if (layoutCache) return layoutCache;
  const z = openZip(ARCHIVE_A);
  let text = detokenize(z.read('AsylumSrc/Asylum/Asylum/!Asylum/Sources/D2'));
  const patch = JSON.parse(readFileSync(join(here, '../m1/d2-shipped-patch.json'), 'utf8'));
  const lines = text.split('\n'); // the same in-memory edits as tools/m1/d2-compare.mjs applyPatch
  for (const e of patch.edits) {
    const k = lines.findIndex((l) => { const m = /^\s*(\d+) ?(.*)$/.exec(l); return m && +m[1] === e.line; });
    const m = k >= 0 && /^\s*(\d+) ?(.*)$/.exec(lines[k]);
    if (!m || m[2].trim() !== e.expect) throw new Error(`patch: line ${e.line} is not "${e.expect}"`);
    lines.splice(k, 1, ...e.replace.map((r) => r.replace(/^(\d+) /, (_, n) => n.padStart(5) + ' ')));
  }
  text = lines.join('\n');
  const r = assembleD2(text, { codeAddress: 0x3e21c });
  const v = (k) => { const x = r.vars.get ? r.vars.get(k) : r.vars[k]; if (x === undefined) throw new Error(`D2 variable ${k} not found`); return x; };
  layoutCache = { v, labels: r.labels, bytes: r.bytes, lineAt: r.lineAt };
  return layoutCache;
}

export function parseScenario(text) {
  const out = [];
  for (const line of text.split('\n')) {
    const t = line.replace(/#.*/, '').trim();
    if (!t) continue;
    const [when, key, dir] = t.split(/\s+/);
    const e = { sdl: +key, down: dir === 'down' };
    if (when.startsWith('f')) e.frame = +when.slice(1);
    else if (when.startsWith('c')) e.ctr = +when.slice(1);
    else e.ms = +when;
    out.push(e);
  }
  return out;
}

export function runOracle(opts) {
  const L = d2Layout();
  const files = [];
  const resPath = 'adfs::hd4.$.!asylum.resources.';
  // the Config file: absent unless a zone is given (then D2's setdefaults values with that zone, as SDL's runs used)
  if (opts.zone !== undefined) {
    const cfg = Buffer.from([97 ^ 0xff, 66 ^ 0xff, 79 ^ 0xff, 104 ^ 0xff, 73 ^ 0xff, 2, 1, 1, 1, 0x7f, 0x7f, 0, opts.zone]);
    files.push([resPath + 'config', cfg]);
  } else files.push([resPath + 'config', null]);
  if (opts.idpermit) files.push([resPath + 'idpermit', Buffer.from('permit\n')]);
  // files of the overlay named by the caller: a Buffer, or null to hide one that the archive holds (the shipped HighScores)
  for (const [name, data] of opts.files ?? []) files.push([name, data]);

  const script = [];
  const frameEvents = [];
  const ctrEvents = [];
  for (const e of opts.script ?? []) (e.frame !== undefined ? frameEvents : e.ctr !== undefined ? ctrEvents : script).push(e);
  frameEvents.sort((a, b) => a.frame - b.frame);
  let ctrEventPos = 0;

  const m = new Machine({ zipPath: ARCHIVE_A, files, script, arm3: opts.arm3 !== false });
  const cpu = m.cpu;
  const out = { trace: [], objects: [], board: [], rng: [], frames: new Map() };
  const shots = new Set(opts.shots ?? []);
  const shotsCtr = new Set(opts.shotsCtr ?? []); // frames named by the framectr they show (the first frame with it)

  // ----- launcher: !RunImage2 -----
  m.recorderModule('Stasis');
  m.recorderModule('BodgeMusic');
  m.loadModule('FastSpr');
  const blitz = m.loadModule('Blitz');
  // Blitz_Wait's polling loop reads the vsync counter at Blitz+&24C (LDR R0,[R12]); one vsync per read
  cpu.hooks.set(blitz.base + 0x24c, () => m.vsync());

  // ----- launcher: !RunImage3 -----
  const codeAddr = opts.codeAddr ?? 0x9500;
  const align = (a) => (a + 3) & ~3;
  const code = codeAddr, vars = align(code + 0xb400 + 1), storearea = align(vars + 0xd900 + 1);
  const storearealen = 0x5c000;
  const nameBuf = m.rmaAlloc(64);
  cpu.writeString(nameBuf, 'Asylum:Code.Gamecode');
  const sys = (num, regs) => { for (const [k, val] of Object.entries(regs)) cpu.r[+k] = val >>> 0; m.swi(num); return cpu.r.slice(); };
  const size = sys(blitz.swis.Blitz_HammerOp, { 0: 0, 1: nameBuf, 2: 0 })[3];
  if ((size | 0) <= 0) throw new Error('Blitz_HammerOp did not recognise the GameCode as compressed');
  sys(blitz.swis.Blitz_HammerOp, { 0: 1, 1: nameBuf, 2: 0, 3: code });
  m.note(`GameCode: ${size} bytes decompressed by Blitz_HammerOp at &${code.toString(16)}`);
  out.gamecode = Buffer.from(cpu.m8.subarray(code, code + size));
  // MODE 128+13 (shadow mode 13), VOICES 8, STEREO, Stasis_Control 8,8: screen state as the machine starts; sound
  // calls recorded
  m.soundLog.push([0, 'launcher: VOICES 8, STEREO 5..8, Stasis_Control 8,8']);
  const mode = 13;
  for (let i = 0; i < 16; i++) cpu.r[i] = 0;
  cpu.r[0] = vars; cpu.r[1] = storearea; cpu.r[2] = storearealen; cpu.r[3] = mode;
  cpu.r[13] = 0x7ff00; // BASIC's stack, below the end of the 480K WimpSlot
  cpu.flags = 0;

  // ----- per-frame tracing: when the game shows a new frame, i.e. each time its switchbank selects the display bank
  // (OS_Byte 113, D2:3460), after framectr has moved on (D2:3075-3085). SDL 0.3.2 flips the screen at the same point
  // (switchbank after "framectr += frameinc", asylum.c:194), where the SDL harness traces, so rows mean the same. -----
  const rd = (a) => cpu.read32(a) | 0, rb = (a) => cpu.read8(a);
  const o = (k) => L.v(k);
  let flips = 0, lastBoard = 0, shadow = null, frameEventPos = 0;
  const rngSeeds = () => [rd(vars + o('rnseed')) >>> 0, rd(vars + o('lifeseed1')) >>> 0, rd(vars + o('lifeseed2')) >>> 0];
  const traceFrame = () => {
    flips++;
    const R = vars;
    out.trace.push([flips, m.ms, rd(R + o('framectr')), rb(R + o('frameinc')), rd(R + o('plzone')), rd(R + o('xpos')),
      rd(R + o('ypos')), rd(R + o('hvec')), rd(R + o('vvec')), rb(R + o('falling')), rb(R + o('plface')),
      rd(R + o('plstrength')), rd(R + o('lives')), rd(R + o('neuronctr')), rd(R + o('snuffctr')),
      rb(R + o('plweapontype')), rb(R + o('bonusctr'))]);
    const tables = [['al', rd(R + o('aladr')), 0x200, 32, true], ['proj', rd(R + o('projadr')), 32, 24, false],
      ['bul', rd(R + o('buladr')), 64, 24, false]];
    // each table starts with its entry count, then the entries (D2 makeobj, 9150-9200: LDR R9,[R10],#4)
    for (const [name, ptr, n, len, al] of tables) {
      if (!ptr) continue;
      // the count the game itself set: D2 initbultab stores projno (32) for the bullet table, not bulno (D2:58735)
      const count = rd(ptr);
      if (count < 0 || count > n) throw new Error(`${name} table at &${ptr.toString(16)}: count ${count}`);
      for (let i = 0; i < count; i++) {
        const e = ptr + 4 + i * len;
        const t = rd(e);
        if (!t) continue;
        out.objects.push([flips, name, i, t, rd(e + 4), rd(e + 8), rd(e + 12), rd(e + 16), rd(e + 20), al ? rd(e + 24) : '']);
      }
    }
    const b = rd(R + o('boardadr'));
    if (b) {
      const w = rd(b + 4), h = rd(b + 8), n = w * h;
      if (w > 0 && h > 0 && n <= 65536) {
        const cur = cpu.m8.slice(b + 32, b + 32 + n);
        if (b !== lastBoard || !shadow || shadow.length !== n) {
          out.board.push([flips, 'switch', '', w, h, '', '']);
          lastBoard = b;
        } else {
          for (let k = 0; k < n; k++) if (cur[k] !== shadow[k]) out.board.push([flips, 'write', k, k % w, (k / w) | 0, shadow[k], cur[k]]);
        }
        shadow = cur;
      }
    }
    out.rng.push([flips, ...rngSeeds(), m.safetyVsyncs, m.pollVsyncs]);
    if (shots.has(flips)) out.frames.set(`f${flips}`, m.displayed());
    const shownCtr = rd(R + o('framectr'));
    if (shotsCtr.has(shownCtr) && !out.frames.has(`c${shownCtr}`)) out.frames.set(`c${shownCtr}`, m.displayed());
    // frame-numbered key events take effect from this frame on
    while (frameEventPos < frameEvents.length && frameEvents[frameEventPos].frame <= flips) m.applyKey(frameEvents[frameEventPos++]);
    const ctr = rd(vars + o('framectr'));
    while (ctrEventPos < ctrEvents.length && ctrEvents[ctrEventPos].ctr <= ctr) m.applyKey(ctrEvents[ctrEventPos++]);
  };
  const realSwi = m.swi.bind(m);
  let inFrameHook = false; // opts.onFrame may itself run game routines (M2 parity tests); their bank switches are not frames
  m.swi = (n) => {
    const show = !inFrameHook && (n & ~0x20000) === 6 && cpu.r[0] === 113 && cpu.cur >= code && cpu.cur < code + size;
    realSwi(n);
    if (show) {
      const keep = cpu.r.slice(), f = cpu.flags;
      traceFrame();
      if (opts.onFrame) {
        inFrameHook = true;
        try { opts.onFrame({ flips, machine: m, code, vars, storearea, size, layout: L }); } finally { inFrameHook = false; }
      }
      for (let i = 0; i < 16; i++) cpu.r[i] = keep[i];
      cpu.flags = f;
    }
  };

  // ----- run: CALL code -----
  const maxVsyncs = Math.ceil(opts.maxMs / 20);
  const RET = 0x03fffe00;
  let returned = false;
  cpu.traps.set(RET, () => { returned = true; });
  cpu.r[14] = RET;
  cpu.pc = code;
  let status = 'time limit';
  try {
    while (!returned && m.vsyncs < maxVsyncs) {
      for (let i = 0; i < 4096 && !returned; i++) cpu.step();
      if (cpu.steps - m.lastVsyncStep > m.idleLimit) m.vsync(true);
    }
    if (returned) status = 'returned to BASIC';
  } catch (e) {
    if (e instanceof ExitSignal) status = 'OS_Exit';
    else { status = `stopped: ${e.message}`; out.error = e; }
  }
  out.status = status;
  out.machine = m;
  out.layout = { code, vars, storearea };
  return out;
}

export function writeRun(out, dir) {
  mkdirSync(dir, { recursive: true });
  const tsv = (name, head, rows) => writeFileSync(join(dir, name), [head.join('\t'), ...rows.map((r) => r.join('\t'))].join('\n') + '\n');
  tsv('trace.tsv', ['flip', 'vms', 'framectr', 'frameinc', 'plzone', 'xpos', 'ypos', 'hvec', 'vvec', 'falling', 'plface', 'plstrength', 'lives', 'neuronctr', 'snuffctr', 'weapon', 'bonusctr'], out.trace);
  tsv('objects.tsv', ['flip', 'table', 'slot', 'type', 'x', 'y', 'dx', 'dy', 'r5_or_flags', 'r6'], out.objects);
  tsv('board.tsv', ['flip', 'event', 'offset', 'col', 'row', 'old', 'new'], out.board);
  tsv('rng.tsv', ['flip', 'rnseed', 'lifeseed1', 'lifeseed2', 'safety_vsyncs', 'poll_vsyncs'], out.rng.map((r) => [r[0], ...r.slice(1, 4).map((x) => '0x' + x.toString(16).padStart(8, '0')), r[4], r[5]]));
  tsv('sound.tsv', ['vsync', 'call', 'r0', 'r1', 'r2', 'r3'], out.machine.soundLog);
  const m = out.machine;
  writeFileSync(join(dir, 'run.txt'), [
    `status: ${out.status}`,
    `vsyncs: ${m.vsyncs} (${m.ms} virtual ms), safety vsyncs: ${m.safetyVsyncs}, poll vsyncs: ${m.pollVsyncs}, instructions: ${m.cpu.steps}`,
    `layout: code &${out.layout.code.toString(16)} vars &${out.layout.vars.toString(16)} storearea &${out.layout.storearea.toString(16)}`,
    `frames traced: ${out.trace.length}`,
    `OS_CLI: ${(m.cliLog ?? []).join(' | ')}`,
    '', ...m.log,
  ].join('\n') + '\n');
  for (const [f, img] of out.frames) writeFileSync(join(dir, `${f}.png`), encodePng(img));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [scen, dir, maxMs, ...rest] = process.argv.slice(2);
  const opts = { script: parseScenario(readFileSync(scen, 'utf8')), maxMs: +maxMs };
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--zone') opts.zone = +rest[++i];
    else if (rest[i] === '--idpermit') opts.idpermit = true;
    else if (rest[i] === '--code-addr') opts.codeAddr = parseInt(rest[++i], 16);
    else if (rest[i] === '--shots') opts.shots = rest[++i].split(',').map(Number);
    else if (rest[i] === '--arm2') opts.arm3 = false;
    else throw new Error(`unknown option ${rest[i]}`);
  }
  const t0 = Date.now();
  const out = runOracle(opts);
  writeRun(out, dir);
  console.log(`${out.status}; ${out.trace.length} frames, ${out.machine.vsyncs} vsyncs, ${out.machine.cpu.steps} instructions, ${Date.now() - t0} ms`);
  if (out.error) console.log(out.error.stack.split('\n').slice(0, 4).join('\n'));
}
