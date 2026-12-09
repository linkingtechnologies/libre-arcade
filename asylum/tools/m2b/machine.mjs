// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// M2b oracle tool: a minimal Acorn machine around the ARM2 interpreter, enough to run Asylum's shipped GameCode the way
// the launcher (HamAsylum/!Asylum/Code/!RunImage3) runs it. Verification tool only; never shipped with the game.
//
// What is original code and what is re-created:
//   - GameCode: the shipped object code (HamAsylum/!Asylum/Code/GAMECODE), decompressed by the Blitz module's own
//     Blitz_HammerOp, as the launcher does.
//   - FastSpr 3.01 and Blitz 1.00: the modules' own ARM code from archive A, loaded into a simulated RMA and entered
//     through their module headers (init, SWI handler), as RISC OS does. Exception: nothing in this machine generates
//     real vertical-sync interrupts; see "Time" below.
//   - Stasis and BodgeMusic (sound): re-created as recorders. Every call is logged with its registers (sound.tsv).
//   - RISC OS itself: re-created SWI by SWI (os.* below), only the calls the game and the two modules make. An
//     unimplemented call stops the run with its name, rather than guessing.
//
// Time: the emulated machine is infinitely fast. A vertical sync happens only when the program waits for one: each
// time Blitz_Wait's polling loop reads the frame counter, or OS_Byte 19 is called, one vsync event is delivered to the
// handlers on EventV (Blitz's counter among them). So every Blitz_Wait sees exactly the frames it asked for, which is
// the "machine keeps up" case (frameinc = 1). A safety vsync is delivered
// after `idleLimit` instructions without one, and counted, so a program that waits some other way cannot hang the run.
// A program that waits by polling the keyboard (D2 clearkbloop: "until no key is down") also waits for time: after
// `pollLimit` keyboard reads without a vsync, one vsync is delivered (counted as a poll vsync). A game frame reads the
// keyboard a few dozen times at most, so this never happens inside a frame that reaches Blitz_Wait.
//
// Paths: the archive's HamAsylum/!Asylum folder plays ADFS::HD4.$.!Asylum; writes (config, high scores) go to an
// in-memory overlay that the caller can preset and read back.

import { Arm2, V, C, Z, disasm } from './arm2.mjs';
import { openZip } from '../m1/zip.mjs';
import { moduleSwis } from '../m1/d2-asm.mjs';

export const OS_SWI = {
  OS_WriteC: 0x00, OS_WriteS: 0x01, OS_Write0: 0x02, OS_NewLine: 0x03, OS_CLI: 0x05, OS_Byte: 0x06, OS_Word: 0x07,
  OS_File: 0x08, OS_Args: 0x09, OS_BGet: 0x0a, OS_BPut: 0x0b, OS_GBPB: 0x0c, OS_Find: 0x0d, OS_GenerateError: 0x2b,
  OS_Exit: 0x11, OS_Module: 0x1e, OS_Claim: 0x1f, OS_Release: 0x20, OS_ReadUnsigned: 0x21, OS_ReadVarVal: 0x23,
  OS_SetVarVal: 0x24, OS_ReadEscapeState: 0x2c, OS_ReadVduVariables: 0x31, OS_RemoveCursors: 0x36,
  OS_ChangeEnvironment: 0x40, OS_CRC: 0x5b, OS_ReadMonotonicTime: 0x42,
  Sound_Configure: 0x40140, Sound_Enable: 0x40141, Sound_Stereo: 0x40142, Sound_Speaker: 0x40143,
  Sound_Control: 0x40189, Sound_QTempo: 0x401c5, Sound_QBeat: 0x401c6,
  Joystick_Read: 0x43f40, Cache_Control: 0x280,
};
const SWI_NAME = Object.fromEntries(Object.entries(OS_SWI).map(([k, v]) => [v, k]));

// RISC OS internal key numbers (OS_Byte 121/129) for the keys the scenarios use, keyed by SDL key code (the M0/M1
// scenario files use SDL codes). The game's own defaults (D2 keydefs, 48320-48350) are Z 97, X 66, ' 79, / 104,
// Return 73; SDL 0.3.2 moved up and down to ';' and '.', so those SDL codes map to the game's up and down keys.
export const SDL_TO_ACORN = {
  32: { key: 0x62, ascii: 32 }, // Space
  13: { key: 0x49, ascii: 13 }, // Return (fire)
  27: { key: 0x70, ascii: 27, escape: true }, // Escape
  122: { key: 0x61, ascii: 122 }, // z (left)
  120: { key: 0x42, ascii: 120 }, // x (right)
  59: { key: 0x4f, ascii: 39 }, // ; in SDL = the game's up key, ' (internal 79)
  46: { key: 0x68, ascii: 47 }, // . in SDL = the game's down key, / (internal 104)
  49: { key: 0x30, ascii: 49 }, // 1
  50: { key: 0x31, ascii: 50 }, // 2
  51: { key: 0x11, ascii: 51 }, // 3
  52: { key: 0x12, ascii: 52 }, // 4
  114: { key: 0x33, ascii: 114 }, // r
  121: { key: 0x44, ascii: 121 }, // y
  110: { key: 0x55, ascii: 110 }, // n
};

class RiscOsError extends Error {
  constructor(num, msg, at) { super(`RISC OS error &${num.toString(16)}: ${msg} (at &${at.toString(16)})`); this.num = num; }
}

const MODE13 = { xres: 320, yres: 256, lineLength: 320, screenSize: 81920, log2bpp: 3 };

export class Machine {
  constructor(opts = {}) {
    this.opts = opts;
    this.zip = openZip(opts.zipPath);
    this.appDir = opts.appDir ?? 'AsylumSrc/Asylum/HamAsylum/!Asylum/';
    this.root = 'ADFS::HD4.$.!Asylum';
    this.cpu = new Arm2();
    this.cpu.onSwi = (cpu, n) => this.swi(n);
    this.log = [];
    this.soundLog = [];
    this.vduOut = [];
    this.overlay = new Map(opts.files ?? []); // lower-case RISC OS path -> Buffer
    this.vars = new Map();
    this.vectors = new Map(); // vector -> [{addr, r12}]
    this.env = new Map();
    this.handles = new Map();
    this.nextHandle = 0x40;
    this.vsyncs = 0;
    this.safetyVsyncs = 0;
    this.lastVsyncStep = 0;
    this.idleLimit = opts.idleLimit ?? 2_000_000;
    this.pollLimit = opts.pollLimit ?? 256;
    this.polls = 0;
    this.pollVsyncs = 0;
    this.keys = new Uint8Array(256);
    this.eventsOn = new Set();
    this.keyBuffer = [];
    this.escape = false;
    this.script = (opts.script ?? []).slice().sort((a, b) => a.ms - b.ms);
    this.scriptPos = 0;
    this.vduBank = 1; this.displayBank = 1;
    this.screenBase = 0x01fd8000; // 160K of screen memory ending at &2000000, as RISC OS 3 maps it
    this.screenTotal = 0x28000;
    this.rmaTop = 0x01800000; // simulated RMA, bump allocated
    this.svcStack = 0x01c00000; // SVC stack for module code
    this.callDepth = 0;
    this.modules = [];
    this.onVsync = opts.onVsync ?? (() => {});
    this.onGameWait = opts.onGameWait ?? (() => {});
    this.setVar('Obey$Dir', this.root);
    this.setVar('Asylum$Dir', this.root);
    this.setVar('Asylum$Path', this.root + '.');
    this.setVar('PsychoResource$Path', 'Asylum:Resources.');
    this.setVar('PsychoEgo$Path', 'Asylum:!Ego.');
    this.setVar('PsychoPsyche$Path', 'Asylum:!Psyche.');
    this.setVar('PsychoId$Path', 'Asylum:!Id.');
  }

  note(s) { this.log.push(`[v${this.vsyncs}] ${s}`); }
  setVar(k, v) { this.vars.set(k.toLowerCase(), { name: k, value: v }); }
  getVar(k) { return this.vars.get(k.toLowerCase())?.value; }

  // ---------- RMA ----------
  rmaAlloc(n) { const a = this.rmaTop; this.rmaTop = (this.rmaTop + n + 15) & ~15; this.cpu.m8.fill(0, a, a + n); return a; }

  // ---------- files ----------
  gstrans(s) { return s.replace(/<([^>]+)>/g, (m, v) => this.getVar(v) ?? ''); }
  // resolves a RISC OS file name to a canonical "ADFS::HD4.$...." name
  canon(name) {
    let s = this.gstrans(name.trim());
    for (let guard = 0; guard < 8; guard++) {
      const m = /^([A-Za-z0-9_]+):(.*)$/.exec(s);
      if (!m || /^ADFS$/i.test(m[1])) break;
      const path = this.getVar(m[1] + '$Path');
      if (path === undefined) break;
      const first = this.gstrans(path).split(',')[0];
      s = first + m[2];
    }
    return s;
  }
  zipName(canon) {
    if (!canon.toLowerCase().startsWith(this.root.toLowerCase() + '.')) return null;
    const rel = canon.slice(this.root.length + 1).split('.').join('/');
    const want = (this.appDir + rel).toLowerCase();
    return this.zip.names().find((n) => n.toLowerCase() === want) ?? null;
  }
  readFile(name) {
    const c = this.canon(name);
    const o = this.overlay.get(c.toLowerCase());
    if (o !== undefined) return o === null ? null : Buffer.from(o);
    const z = this.zipName(c);
    return z ? this.zip.read(z) : null;
  }
  writeFile(name, buf) { this.overlay.set(this.canon(name).toLowerCase(), Buffer.from(buf)); }

  // ---------- modules ----------
  loadModule(name) {
    const bytes = this.readFile(`Asylum:Modules.${name}`);
    const base = this.rmaAlloc(bytes.length + 4);
    this.cpu.load(base, bytes);
    const w = (o) => bytes.readUInt32LE(o);
    const mod = { name, base, size: bytes.length, init: w(4), swiChunk: w(0x1c), swiHandler: w(0x20), privateWord: this.rmaAlloc(4), overrides: new Map() };
    mod.swis = moduleSwis(bytes);
    this.modules.push(mod);
    if (mod.init) {
      const envStr = this.rmaAlloc(64);
      this.cpu.writeString(envStr, `${this.root}.Modules.${name}`);
      const err = this.callArm(base + mod.init, { 10: envStr, 11: 0, 12: mod.privateWord });
      if (err) throw new Error(`${name} init failed: ${this.cpu.readString(err + 4)}`);
    }
    this.note(`module ${name} at &${base.toString(16)} (${bytes.length} bytes)`);
    return mod;
  }

  // a recorder module re-created in JS (no ARM code): its SWI names come from the module's own table
  recorderModule(name) {
    const bytes = this.readFile(`Asylum:Modules.${name}`);
    const mod = { name, swis: moduleSwis(bytes), swiChunk: bytes.readUInt32LE(0x1c), recorder: true, overrides: new Map() };
    this.modules.push(mod);
    return mod;
  }

  // runs ARM code at addr as a subroutine in "SVC mode" (own stack); returns an error pointer or 0. Registers given in
  // regs are set first; r10-r13 and r14 of the caller are restored afterwards, R0-R9 and the flags are the callee's.
  callArm(addr, regs = {}, keep = false) {
    const cpu = this.cpu;
    const saved = cpu.r.slice();
    const savedPc = cpu.pc;
    for (const [k, v] of Object.entries(regs)) cpu.r[+k] = v >>> 0;
    cpu.r[13] = this.svcStack - this.callDepth * 0x2000;
    this.callDepth++;
    cpu.flags &= ~V;
    try { cpu.call(addr, 50_000_000, this.callDepth); } finally { this.callDepth--; }
    const err = (cpu.flags & V) ? cpu.r[0] : 0;
    if (!keep) for (let i = 10; i < 16; i++) cpu.r[i] = saved[i];
    cpu.pc = savedPc;
    return err;
  }

  // ---------- vsync ----------
  vsync(safety = false) {
    const cpu = this.cpu;
    this.vsyncs++;
    if (safety) { this.safetyVsyncs++; this.note(`safety vsync at &${cpu.cur.toString(16)}`); }
    this.lastVsyncStep = cpu.steps;
    this.polls = 0;
    const handlers = this.vectors.get(0x10) ?? [];
    if (handlers.length && this.eventsOn.has(4)) {
      const saved = cpu.r.slice(), flags = cpu.flags, pc = cpu.pc;
      for (const h of handlers) { // the most recent claimant first, as RISC OS calls them
        cpu.r[0] = 4; // Event_VSync
        this.callArm(h.addr, { 12: h.r12 });
      }
      for (let i = 0; i < 16; i++) cpu.r[i] = saved[i];
      cpu.flags = flags; cpu.pc = pc;
    }
    this.deliverKeys();
    this.onVsync(this);
  }
  get ms() { return this.vsyncs * 20; }
  deliverKeys() {
    while (this.scriptPos < this.script.length && this.script[this.scriptPos].ms <= this.ms) {
      this.applyKey(this.script[this.scriptPos++]);
    }
  }
  applyKey(e) {
    const k = e.acorn ?? SDL_TO_ACORN[e.sdl];
    if (!k) throw new Error(`no Acorn key for SDL key ${e.sdl}`);
    if (e.down) {
      this.keys[k.key] = 1;
      if (k.escape) this.escape = true;
      else if (k.ascii !== undefined) this.keyBuffer.push(k.ascii);
    } else this.keys[k.key] = 0;
    this.note(`key ${k.key} ${e.down ? 'down' : 'up'}`);
  }

  // the displayed screen bank as RGB (mode 13: 320x256, one byte per pixel, the default 256-colour palette unless
  // the program changed it)
  displayed() {
    const start = this.screenBase + (this.displayBank - 1) * MODE13.screenSize;
    const rgb = Buffer.alloc(320 * 256 * 3);
    for (let i = 0; i < 320 * 256; i++) {
      const c = this.cpu.m8[start + i];
      const p = this.palette ? this.palette[c] : defaultPalette(c);
      rgb[i * 3] = p[0]; rgb[i * 3 + 1] = p[1]; rgb[i * 3 + 2] = p[2];
    }
    return { width: 320, height: 256, rgb };
  }

  // ---------- errors ----------
  makeError(num, msg) {
    if (!this.errBuf) this.errBuf = this.rmaAlloc(256);
    this.cpu.write32(this.errBuf, num);
    this.cpu.writeString(this.errBuf + 4, msg);
    return this.errBuf;
  }

  // ---------- SWI dispatch ----------
  swi(n) {
    const cpu = this.cpu;
    const x = (n & 0x20000) !== 0;
    const num = n & ~0x20000;
    const at = cpu.cur;
    let err = 0;
    if (num >= 0x100 && num < 0x200) { this.vdu(num & 0xff); cpu.flags &= ~V; return; }
    const mod = this.modules.find((m) => num >= m.swiChunk && num < m.swiChunk + 64);
    if (mod) {
      const o = mod.overrides.get(num - mod.swiChunk);
      const name = Object.keys(mod.swis).find((k) => mod.swis[k] === num) ?? `${mod.name}_${num - mod.swiChunk}`;
      if (o) err = o(cpu) || 0;
      else if (mod.recorder) err = this.recordSound(name, cpu) || 0;
      else {
        // the module's returned N Z C reach the caller, as RISC OS passes them back; V is set below on error
        err = this.callArm(mod.base + mod.swiHandler, { 11: num - mod.swiChunk, 12: mod.privateWord });
      }
    } else {
      const f = this.os[num];
      if (!f) err = this.makeError(0x1e6, `SWI &${num.toString(16)} not known`);
      else err = f.call(this, cpu) || 0;
      if (!f && !x) throw new RiscOsError(0x1e6, `SWI &${num.toString(16)} not known`, at);
    }
    if (err) {
      if (!x) throw new RiscOsError(cpu.read32(err), cpu.readString(err + 4), at);
      cpu.r[0] = err; cpu.flags |= V;
    } else cpu.flags &= ~V;
  }

  recordSound(name, cpu) {
    const regs = cpu.r.slice(0, 4).map((v) => v | 0);
    if (name === 'BodgeMusic_Load') regs[1] = cpu.readString(cpu.r[1]); // a file name, not its (layout-dependent) address
    if (name === 'BodgeMusic_Stop') regs.fill(''); // takes no arguments: the registers hold leftovers
    this.soundLog.push([this.vsyncs, name, ...regs]);
    if (name === 'BodgeMusic_Load') {
      // R0 = slot, R1 = file name (D2 getmusicfiles); the data is not played, only noted
      this.note(`BodgeMusic_Load ${cpu.r[0]} ${cpu.readString(cpu.r[1])}`);
    }
    return 0;
  }

  vdu(c) { this.vduOut.push(c); }

  // ---------- RISC OS calls ----------
  get os() {
    if (this._os) return this._os;
    const m = this;
    const o = {};
    o[OS_SWI.OS_WriteC] = (cpu) => { m.vdu(cpu.r[0] & 0xff); };
    o[OS_SWI.OS_WriteS] = (cpu) => {
      // the string follows the SWI instruction; execution continues at the next word after it
      let a = cpu.pc; let s = '';
      for (;;) { const ch = cpu.read8(a++); if (!ch) break; s += String.fromCharCode(ch); m.vdu(ch); }
      cpu.pc = (a + 3) & ~3;
      m.note(`OS_WriteS "${s}"`);
    };
    o[OS_SWI.OS_Write0] = (cpu) => { let a = cpu.r[0]; for (;;) { const ch = cpu.read8(a++); if (!ch) break; m.vdu(ch); } cpu.r[0] = a; };
    o[OS_SWI.OS_NewLine] = () => { m.vdu(10); m.vdu(13); };
    o[OS_SWI.OS_RemoveCursors] = () => {};
    o[OS_SWI.OS_Exit] = () => { m.exited = true; m.note('OS_Exit'); throw new ExitSignal(); };
    o[OS_SWI.OS_GenerateError] = (cpu) => cpu.r[0];
    o[OS_SWI.OS_ReadEscapeState] = (cpu) => { if (m.escape) cpu.flags |= C; else cpu.flags &= ~C; };
    o[OS_SWI.OS_ReadMonotonicTime] = (cpu) => { cpu.r[0] = m.vsyncs * 2; };
    o[OS_SWI.OS_Byte] = function (cpu) { return m.osByte(cpu); };
    o[OS_SWI.OS_ReadVduVariables] = (cpu) => {
      let i = cpu.r[0], out = cpu.r[1];
      for (;;) { const v = cpu.read32(i) | 0; if (v === -1) break; cpu.write32(out, m.vduVar(v)); i += 4; out += 4; }
    };
    o[OS_SWI.OS_Module] = (cpu) => {
      const r = cpu.r[0];
      if (r === 6) { cpu.r[2] = m.rmaAlloc(cpu.r[3]); return 0; }
      if (r === 7) return 0; // free: the bump allocator keeps the block
      throw new Error(`OS_Module ${r} not implemented`);
    };
    o[OS_SWI.OS_Claim] = (cpu) => {
      const v = cpu.r[0];
      const list = m.vectors.get(v) ?? [];
      list.unshift({ addr: cpu.r[1], r12: cpu.r[2] });
      m.vectors.set(v, list);
      m.note(`OS_Claim vector &${v.toString(16)} -> &${cpu.r[1].toString(16)}`);
    };
    o[OS_SWI.OS_Release] = (cpu) => {
      const list = m.vectors.get(cpu.r[0]) ?? [];
      const i = list.findIndex((h) => h.addr === cpu.r[1] && h.r12 === cpu.r[2]);
      if (i >= 0) list.splice(i, 1);
      m.note(`OS_Release vector &${cpu.r[0].toString(16)}`);
    };
    o[OS_SWI.OS_ChangeEnvironment] = (cpu) => {
      const k = cpu.r[0];
      // RISC OS: a zero register leaves that value unchanged and returns it; a non-zero one sets it and returns the old
      const prev = m.env.get(k) ?? [0, 0, 0];
      const now = [cpu.r[1] || prev[0], cpu.r[2] || prev[1], cpu.r[3] || prev[2]];
      cpu.r[1] = prev[0]; cpu.r[2] = prev[1]; cpu.r[3] = prev[2];
      m.env.set(k, now);
      m.note(`OS_ChangeEnvironment ${k}`);
    };
    o[OS_SWI.OS_ReadVarVal] = (cpu) => {
      const name = cpu.readString(cpu.r[0]);
      const v = m.getVar(name);
      m.note(`OS_ReadVarVal ${name} -> ${v ?? '(none)'}`);
      if (v === undefined) { cpu.r[2] = 0; return m.makeError(0x124, 'System variable not found'); }
      if ((cpu.r[2] | 0) < 0) { cpu.r[2] = ~v.length; return m.makeError(0x1e4, 'Buffer overflow'); }
      const s = v.slice(0, cpu.r[2]);
      for (let i = 0; i < s.length; i++) cpu.write8(cpu.r[1] + i, s.charCodeAt(i));
      cpu.r[2] = s.length; cpu.r[4] = 0;
      return 0;
    };
    o[OS_SWI.OS_CLI] = (cpu) => { const s = cpu.readString(cpu.r[0]); m.note(`OS_CLI ${s}`); return m.cli(s); };
    o[OS_SWI.OS_File] = (cpu) => m.osFile(cpu);
    o[OS_SWI.OS_Find] = (cpu) => m.osFind(cpu);
    o[OS_SWI.OS_GBPB] = (cpu) => m.osGbpb(cpu);
    o[OS_SWI.OS_BGet] = (cpu) => {
      const h = m.handles.get(cpu.r[1]);
      if (!h) return m.makeError(0xde, 'Channel');
      if (h.ptr >= h.data.length) { cpu.flags |= C; cpu.r[0] = 0xff; return 0; }
      cpu.r[0] = h.data[h.ptr++]; cpu.flags &= ~C; return 0;
    };
    o[OS_SWI.OS_Args] = (cpu) => {
      const h = m.handles.get(cpu.r[1]);
      if (!h) return m.makeError(0xde, 'Channel');
      switch (cpu.r[0]) {
        case 0: cpu.r[2] = h.ptr; return 0;
        case 1: h.ptr = cpu.r[2]; return 0;
        case 2: cpu.r[2] = h.data.length; return 0;
        case 5: cpu.r[2] = h.ptr >= h.data.length ? 1 : 0; return 0;
        default: throw new Error(`OS_Args ${cpu.r[0]} not implemented`);
      }
    };
    o[OS_SWI.OS_CRC] = (cpu) => { cpu.r[0] = m.crc(cpu.r[0], cpu.r[1], cpu.r[2], cpu.r[3]); };
    o[OS_SWI.Cache_Control] = (cpu) => {
      // machine profile: an ARM3 with its cache on (as SDL 0.3.2 assumes)
      if (m.opts.arm3 === false) return m.makeError(0x1e6, 'SWI not known');
      cpu.r[0] = 1; return 0;
    };
    o[OS_SWI.Joystick_Read] = () => m.makeError(0x1e6, 'SWI not known'); // no joystick module loaded
    for (const k of ['Sound_Configure', 'Sound_Enable', 'Sound_Stereo', 'Sound_Speaker', 'Sound_Control', 'Sound_QTempo', 'Sound_QBeat']) {
      o[OS_SWI[k]] = (cpu) => { m.soundLog.push([m.vsyncs, k, ...cpu.r.slice(0, 4).map((v) => v | 0)]); };
    }
    this._os = o;
    return o;
  }

  keyboardPoll() {
    if (++this.polls > this.pollLimit) { this.pollVsyncs++; this.vsync(); }
  }

  osByte(cpu) {
    const a = cpu.r[0], x = cpu.r[1] & 0xff, y = cpu.r[2] & 0xff;
    if (a === 121 || a === 122 || (a === 129 && y === 0xff && x !== 0)) this.keyboardPoll();
    switch (a) {
      case 0: cpu.r[1] = 6; return 0; // OS version: RISC OS 3
      case 13: this.eventsOn.delete(x); return 0;
      case 14: this.eventsOn.add(x); return 0;
      case 15: case 21: this.keyBuffer.length = 0; return 0;
      case 19: this.vsync(); return 0;
      case 112: cpu.r[1] = this.vduBank; this.vduBank = x || this.displayBank; return 0;
      case 113: cpu.r[1] = this.displayBank; this.displayBank = x || 1; return 0;
      case 121: case 122: {
        if (a === 121 && (x & 0x80)) { cpu.r[1] = this.keys[x ^ 0x80] ? 0xff : 0; return 0; }
        const from = a === 122 ? 16 : x;
        let k = 0xff;
        for (let i = from; i < 128; i++) if (this.keys[i]) { k = i; break; }
        cpu.r[1] = k; return 0;
      }
      case 124: this.escape = false; return 0;
      case 125: this.escape = true; return 0;
      case 126: { const was = this.escape; this.escape = false; cpu.r[1] = was ? 0xff : 0; return 0; }
      case 129: {
        if (y === 0xff && x === 0) { cpu.r[1] = 0xa5; cpu.r[2] = 0; return 0; } // RISC OS 3.1x
        if (y === 0xff) { const v = this.keys[x ^ 0xff] ? 0xff : 0; cpu.r[1] = v; cpu.r[2] = v; return 0; }
        // read a key within a time limit (centiseconds): time passes at 2 cs per vsync while waiting
        let cs = (y << 8) | x;
        for (;;) {
          if (this.escape) { cpu.r[2] = 0x1b; cpu.flags |= C; return 0; }
          if (this.keyBuffer.length) { cpu.r[1] = this.keyBuffer.shift(); cpu.r[2] = 0; cpu.flags &= ~C; return 0; }
          if (cs <= 0) { cpu.r[2] = 0xff; cpu.flags |= C; return 0; }
          this.vsync(); cs -= 2;
        }
      }
      case 200: case 229: cpu.r[1] = 0; return 0; // escape/break effects; not used by the oracle
      default: throw new Error(`OS_Byte ${a} not implemented (at &${cpu.cur.toString(16)})`);
    }
  }

  vduVar(v) {
    const bankStart = (b) => this.screenBase + (b - 1) * MODE13.screenSize;
    switch (v) {
      case 0: return 0; case 1: return 39; case 2: return 31; case 3: return 63;
      case 4: return 2; case 5: return 2; case 6: return MODE13.lineLength; case 7: return MODE13.screenSize;
      case 8: return 0; case 9: return 3; case 10: return 3; case 11: return MODE13.xres - 1; case 12: return MODE13.yres - 1;
      case 148: return bankStart(this.vduBank);
      case 149: return bankStart(this.displayBank);
      case 150: return this.screenTotal;
      default: throw new Error(`VDU variable ${v} not implemented`);
    }
  }

  cli(s) {
    const t = s.trim().replace(/^\*+/, '');
    this.cliLog = (this.cliLog ?? []).concat(t);
    return 0; // every command the game issues is recorded, none changes game state (see M2b report)
  }

  // a leaf name searched along a path: a path string ("a.,b.") or the value of a path variable
  withPath(leaf, path) {
    for (const p of this.gstrans(path).split(',')) {
      const n = p + leaf;
      if (this.readFile(n)) return n;
    }
    return this.gstrans(path).split(',')[0] + leaf;
  }

  osFile(cpu) {
    const r = cpu.r[0];
    let name = cpu.readString(cpu.r[1]);
    if (r === 12 || r === 13) name = this.withPath(name, cpu.readString(cpu.r[4]));
    if (r === 14 || r === 15) name = this.withPath(name, this.getVar(cpu.readString(cpu.r[4])) ?? '');
    const data = this.readFile(name);
    switch (r) {
      case 5: case 17: case 13: case 15: case 20: case 21: case 23: { // read catalogue information
        if (!data) { cpu.r[0] = 0; this.note(`OS_File ${r} ${name}: not found`); return 0; }
        cpu.r[0] = 1; cpu.r[2] = 0xfffffd00; cpu.r[3] = 0; cpu.r[4] = data.length; cpu.r[5] = 3;
        this.note(`OS_File ${r} ${name}: ${data.length} bytes`);
        return 0;
      }
      case 255: case 16: case 12: case 14: { // load
        if (!data) return this.makeError(0xd6, `File '${name}' not found`);
        const addr = (cpu.r[3] & 0xff) === 0 ? cpu.r[2] : 0;
        if ((cpu.r[3] & 0xff) !== 0) throw new Error('OS_File load at the file\'s own address not supported');
        this.cpu.load(addr, data);
        cpu.r[0] = 1; cpu.r[2] = 0xfffffd00; cpu.r[3] = 0; cpu.r[4] = data.length; cpu.r[5] = 3;
        this.note(`OS_File ${r} ${name} -> &${addr.toString(16)} (${data.length} bytes)`);
        return 0;
      }
      case 10: case 0: { // save
        const a = r === 10 ? cpu.r[4] : cpu.r[4], b = r === 10 ? cpu.r[5] : cpu.r[5];
        this.writeFile(name, this.cpu.m8.slice(a, b));
        this.note(`OS_File ${r} ${name} saved ${b - a} bytes`);
        return 0;
      }
      default: throw new Error(`OS_File ${r} not implemented (${name})`);
    }
  }

  osFind(cpu) {
    const r = cpu.r[0];
    if ((r & 0xc0) === 0) { // close
      if (cpu.r[1] === 0) { for (const k of [...this.handles.keys()]) this.closeHandle(k); return 0; }
      this.closeHandle(cpu.r[1]);
      return 0;
    }
    let name = cpu.readString(cpu.r[1]);
    if ((r & 3) === 1) name = this.withPath(name, cpu.readString(cpu.r[2]));
    if ((r & 3) === 2) name = this.withPath(name, this.getVar(cpu.readString(cpu.r[2])) ?? '');
    const kind = r & 0xc0;
    let data = this.readFile(name);
    if (kind === 0x40 && !data) { cpu.r[0] = 0; this.note(`OS_Find ${name}: not found`); return 0; }
    if (kind === 0x80) data = Buffer.alloc(0);
    if (kind === 0xc0 && !data) { cpu.r[0] = 0; return 0; }
    const h = this.nextHandle++;
    this.handles.set(h, { name, data: Buffer.from(data), ptr: 0, write: kind !== 0x40 });
    cpu.r[0] = h;
    this.note(`OS_Find &${r.toString(16)} ${name} -> ${h}`);
    return 0;
  }
  closeHandle(h) {
    const f = this.handles.get(h);
    if (!f) return;
    if (f.write) this.writeFile(f.name, f.data);
    this.handles.delete(h);
  }
  osGbpb(cpu) {
    const r = cpu.r[0];
    const h = this.handles.get(cpu.r[1]);
    if (!h) return this.makeError(0xde, 'Channel');
    const n = cpu.r[3];
    if (r === 1 || r === 2) {
      const at = r === 1 ? cpu.r[4] : h.ptr;
      const bytes = this.cpu.m8.slice(cpu.r[2], cpu.r[2] + n);
      const end = at + n;
      if (end > h.data.length) { const b = Buffer.alloc(end); h.data.copy(b); h.data = b; }
      Buffer.from(bytes).copy(h.data, at);
      h.ptr = end; cpu.r[2] += n; cpu.r[3] = 0; cpu.r[4] = end;
      return 0;
    }
    if (r === 3 || r === 4) {
      const at = r === 3 ? cpu.r[4] : h.ptr;
      const avail = Math.max(0, Math.min(n, h.data.length - at));
      this.cpu.load(cpu.r[2], h.data.subarray(at, at + avail));
      h.ptr = at + avail; cpu.r[2] += avail; cpu.r[3] = n - avail; cpu.r[4] = h.ptr;
      if (avail < n) cpu.flags |= C; else cpu.flags &= ~C;
      return 0;
    }
    throw new Error(`OS_GBPB ${r} not implemented`);
  }

  // OS_CRC: R0 = initial CRC, R1 = start, R2 = end (exclusive), R3 = step. The algorithm (16 bits, least significant
  // bit first, polynomial &A001) is the one that reproduces the check byte of all four distinct HighScores files in
  // archive A, which were written by the game on real machines (D2 savescores, 54995-55020); the most-significant-first
  // CCITT variant matches none of them (test/machine.test.mjs).
  crc(init, start, end, step) {
    let crc = init & 0xffff;
    for (let a = start; a !== end; a += step) {
      crc ^= this.cpu.read8(a);
      for (let i = 0; i < 8; i++) crc = (crc & 1) ? (crc >>> 1) ^ 0xa001 : crc >>> 1;
    }
    return crc;
  }
}

export class ExitSignal extends Error {}

// the default palette of RISC OS 256-colour modes (VIDC1): bits 0-1 are a tint shared by all three guns; red takes
// bits 2 and 4, green bits 5 and 6, blue bits 3 and 7, as the high bits of each 4-bit gun
export function defaultPalette(c) {
  const t = c & 3;
  const r = (((c >> 4) & 1) << 3) | (((c >> 2) & 1) << 2) | t;
  const g = (((c >> 6) & 1) << 3) | (((c >> 5) & 1) << 2) | t;
  const b = (((c >> 7) & 1) << 3) | (((c >> 3) & 1) << 2) | t;
  return [r * 17, g * 17, b * 17];
}
export { RiscOsError, SWI_NAME, disasm, Z };
