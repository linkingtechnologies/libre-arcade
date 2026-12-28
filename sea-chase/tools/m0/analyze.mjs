// M0 analysis of savetz/edfries-seachase. Reads the clone, never writes into it.
//   node tools/m0/analyze.mjs <path-to-clone> [--write] [--cart <file.car> --proto <file.xex>]
// Extracts the XFD files, detokenizes the MAC/65 sources, checks them against the
// public text export, reassembles them and compares the bytes with the objects on
// the disk. With --write it also regenerates docs/m0/SOURCE-MANIFEST.json and
// evidence/m0/. With --cart and --proto it also compares the AtariMania cartridge
// and prototype dumps (unzipped, kept outside the repository). Exits 1 if any check fails.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { detokenizeLine, hex, mac65, segments } from '../lib/mac65.mjs';
import { fileOf, readXfd } from '../lib/xfd.mjs';

const [clone, ...options] = process.argv.slice(2);
if (!clone) throw new Error('usage: node tools/m0/analyze.mjs <path-to-clone> [--write] [--cart f.car --proto f.xex]');
const write = options.includes('--write');
const option = (name) => (options.includes(name) ? readFileSync(options[options.indexOf(name) + 1]) : null);
const cartDump = option('--cart');
const protoDump = option('--proto');
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const sha256 = (b) => createHash('sha256').update(b).digest('hex');
let failed = false;
const check = (ok, text) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); failed ||= !ok; };

// ---- XFD (raw 128-byte sectors, Atari DOS 2 layout) ----
const disk = readFileSync(join(clone, 'Source', 'seachase.xfd'));
const files = readXfd(disk);
const file = fileOf(files);

const { source, assemble } = mac65(file);
const sameMemory = (a, b) => a.size === b.size && [...a].every(([k, v]) => b.get(k) === v);

// ---- checks ----
const EXPORTED = ['BONUS', 'BRDSEA', 'DSPSEA', 'PLAYER', 'SCORER', 'TITLE'];
const squash = (s) => s.replace(/\s+/g, '');
let compared = 0;
let different = 0;
for (const n of EXPORTED) {
  const text = readFileSync(join(clone, 'Source', 'Readable', `${n.toLowerCase()}.src`), 'latin1')
    .split(/[\x9b\n]/).filter((x) => x.trim());
  const disassembled = source(`${n}.SRC`);
  if (text.length !== disassembled.length) different++;
  disassembled.forEach((l, i) => {
    compared++;
    if (squash(`${l.number}${l.text}`) !== squash((text[i] ?? '').replace(/^0+/, ''))) different++;
  });
}
check(different === 0, `detokenized disk sources equal the text export: ${compared} lines, ${different} differences`);

const built = {};
for (const n of ['DSPSEA', 'TITLE', 'DATSEA']) {
  built[n] = assemble(`${n}.SRC`);
  const object = segments(file(`${n}.OBJ`));
  check(sameMemory(built[n].memory, object), `${n}.SRC reassembles to ${n}.OBJ: ${built[n].memory.size}/${object.size} bytes`);
}
const titleFont = segments(file('SETSEA.OBJ'));
const titleBytes = Buffer.from([...titleFont.keys()].sort((a, b) => a - b).map((k) => titleFont.get(k)));
check(titleBytes.equals(file('SETSEA.CHR').subarray(0, 512)), 'SETSEA.OBJ is the first 512 bytes of SETSEA.CHR');

// 8 KB cartridge window. DATSEA/SETSEA are relocated $4x00 -> $Ax00, as CHSETMOVE expects (inferred).
const image = new Map([...built.DSPSEA.memory, ...built.TITLE.memory]);
for (const [a, v] of [...built.DATSEA.memory, ...titleFont]) image.set(a + 0x6000, v);
const holes = [];
for (let a = 0xa000; a < 0xc000; a++) {
  if (image.has(a)) continue;
  if (holes.length && holes.at(-1)[1] === a - 1) holes.at(-1)[1] = a;
  else holes.push([a, a]);
}
console.log(`     cartridge window: ${image.size} of 8192 bytes come from the disk; not on it: ${holes.map((h) => h.map((x) => `$${hex(x, 4)}`).join('-')).join(' ')}`);

// ---- the two dumps ----
const has = (bytes, pattern) => bytes.includes(Buffer.from(pattern, 'hex'));
// ANTIC screen codes (inverse bit ignored) to text
const screenText = (bytes) => [...bytes].map((b) => {
  const c = b & 0x7f;
  return c < 0x40 ? String.fromCharCode(c + 0x20) : c >= 0x60 ? String.fromCharCode(c) : ' ';
}).join('');
// MAC/65 lines left behind in unused memory
function residue(bytes) {
  const found = [];
  const line = (i, after) => {
    if (i + 4 > bytes.length) return null;
    const number = bytes.readUInt16LE(i);
    const length = bytes[i + 2];
    if (length < 4 || length > 80 || i + length > bytes.length || number <= after || number > 20000 || (after && number - after > 200)) return null;
    const tokens = bytes.subarray(i + 3, i + length);
    try {
      const text = detokenizeLine(tokens);
      // eslint-disable-next-line no-control-regex -- a control character means this was not a source line
      return tokens[0] !== 0x58 && /[\x00-\x1f]/.test(text) ? null : { number, length, text };
    } catch {
      return null;
    }
  };
  for (let i = 0; i < bytes.length;) {
    const chain = [];
    let at = i;
    for (let l = line(at, 0); l; l = line(at, chain.at(-1).number)) { chain.push(l); at += l.length; }
    if (chain.length >= 3) { found.push(...chain); i = at; } else i++;
  }
  return found;
}
const squeeze = (s) => s.split(/\s+/).filter(Boolean).join(' ');
const onDisk = new Set(files.filter((f) => f.data.readUInt16LE(0) === 0xfefe && /\.(SRC|BAK)$/.test(f.name))
  .flatMap((f) => source(f.name).map((l) => squeeze(l.text))));
const reportResidue = (label, bytes) => {
  const lines = residue(bytes);
  const unknown = lines.filter((l) => !onDisk.has(squeeze(l.text)));
  console.log(`     ${label}: ${lines.length} source lines left in memory, ${unknown.length} not in any disk source${unknown.map((l) => `\n       ${l.number} ${l.text.trim()}`).join('')}`);
};
const dumps = {};

if (cartDump) {
  dumps.cartridge = { bytes: cartDump.length, sha256: sha256(cartDump) };
  const rom = cartDump.subarray(16);
  check(cartDump.toString('latin1', 0, 4) === 'CART' && cartDump.readUInt32BE(4) === 1 && rom.length === 8192
    && rom.reduce((a, b) => a + b, 0) === cartDump.readUInt32BE(8), 'cartridge dump: standard 8 KB CART, checksum good');
  const wrong = [...image].filter(([a, v]) => rom[a - 0xa000] !== v).length;
  check(wrong === 0, `cartridge equals the disk build on all ${image.size} bytes the disk defines (${wrong} differ)`);
  console.log(`     cartridge trailer $BFFA: ${rom.subarray(0x1ffa).toString('hex')}, init byte at $BFEF: ${hex(rom[0x1fef])}`);
  reportResidue('cartridge', rom);
}

if (protoDump) {
  dumps.prototype = { bytes: protoDump.length, sha256: sha256(protoDump) };
  check(protoDump.readUInt16LE(2) === 0x4000 && protoDump.readUInt16LE(4) === 0x5fff, 'prototype dump: one segment, $4000-$5FFF');
  const ram = protoDump.subarray(6, 6 + 0x2000);
  const changed = [...built.DATSEA.memory].filter(([a, v]) => ram[a - 0x4000] !== v).map(([a]) => a - 0x4a00);
  // the three bytes are inside the wave characters, which the program rotates in place
  check(changed.join() === '30,31,39', `prototype tiles equal the release except wave-animation bytes (${changed.length} of ${built.DATSEA.memory.size})`);
  const notice = /COPYRIGHT \d{4}/.exec(screenText(ram))?.[0];
  check(notice === 'COPYRIGHT 1982', `prototype title screen says ${notice}`);
  const FEATURES = {
    'time bonus countdown': 'f805', 'high score stored': '8df005', 'level number': 'e68d', 'mission screens': 'b1c0aac8',
    'extra submarine': 'e6c5', 'difficulty choice': 'a687', 'attract mode': 'a585', 'movement sound': '8d06d2',
    'music player': 'a586d0', 'armed colour change': '8dc002',
  };
  if (cartDump) {
    for (const [name, pattern] of Object.entries(FEATURES)) {
      check(has(cartDump, pattern) && !has(ram, pattern), `${name}: code in the cartridge, not in the prototype`);
    }
  }
  reportResidue('prototype', ram);
}

if (!write) process.exit(failed ? 1 : 0);

// ---- evidence ----
const evidence = join(root, 'evidence', 'm0');
mkdirSync(evidence, { recursive: true });
mkdirSync(join(root, 'docs', 'm0'), { recursive: true });

const listing = source('DATSEA.SRC').map((l) => `${String(l.number).padStart(4, '0')} ${l.text}`);
writeFileSync(join(evidence, 'datsea.src.txt'), `${listing.join('\n')}\n`);

const git = (...args) => execFileSync('git', ['-C', clone, ...args], { encoding: 'utf8' }).trim();
const tracked = git('ls-files').split('\n');
writeFileSync(join(root, 'docs', 'm0', 'SOURCE-MANIFEST.json'), `${JSON.stringify({
  repository: 'https://github.com/savetz/edfries-seachase',
  commit: git('rev-parse', 'HEAD'),
  files: tracked.map((path) => {
    const d = readFileSync(join(clone, path));
    return { path, bytes: d.length, sha256: sha256(d) };
  }),
  // AtariMania downloads (zip contents), not stored here; absent if not given on the command line
  dumps,
  disk: files.map((f) => ({ slot: f.slot, name: f.name, flags: `$${hex(f.flags)}`, sectors: f.sectors, bytes: f.data.length, sha256: sha256(f.data) })),
}, null, 2)}\n`);

function png(name, cells, columns, width, height, scale) {
  const rows = Math.ceil(cells.length / columns);
  const w = columns * (width + 1) + 1;
  const h = rows * (height + 1) + 1;
  const pixels = Array.from({ length: h }, () => Array(w).fill([70, 70, 90]));
  cells.forEach((cell, n) => cell.forEach((row, y) => row.forEach((color, x) => {
    pixels[Math.floor(n / columns) * (height + 1) + 1 + y][(n % columns) * (width + 1) + 1 + x] = color;
  })));
  const raw = Buffer.concat(pixels.flatMap((row) => {
    const line = Buffer.from([0, ...row.flatMap((c) => Array(scale).fill(c).flat())]);
    return Array(scale).fill(line);
  }));
  const crc = (b) => {
    let c = -1;
    for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); }
    return (c ^ -1) >>> 0;
  };
  const u32 = (v) => { const b = Buffer.alloc(4); b.writeUInt32BE(v); return b; };
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    return Buffer.concat([u32(data.length), body, u32(crc(body))]);
  };
  const header = Buffer.concat([u32(w * scale), u32(h * scale), Buffer.from([8, 2, 0, 0, 0])]);
  writeFileSync(join(evidence, name), Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]));
}
const BG = [20, 20, 28];
const INK = [235, 235, 235];
const PALETTE = [BG, [230, 170, 60], [110, 200, 110], [90, 150, 230]];
const mono = (bytes) => [...bytes].map((b) => Array.from({ length: 8 }, (_, x) => ((b >> (7 - x)) & 1 ? INK : BG)));
const multi = (bytes) => [...bytes].map((b) => Array.from({ length: 8 }, (_, x) => PALETTE[(b >> (6 - 2 * (x >> 1))) & 3]));
const glyphs = (bytes, draw) => Array.from({ length: bytes.length >> 3 }, (_, i) => draw(bytes.subarray(i * 8, i * 8 + 8)));
const game = built.DSPSEA;
const read = (from, n) => Buffer.from(Array.from({ length: n }, (_, i) => game.memory.get(from + i)));
const data = built.DATSEA.memory;
png('title-charset.png', glyphs(titleBytes, mono), 16, 8, 8, 4);
png('game-charset.png', glyphs(Buffer.from([...data.keys()].sort((a, b) => a - b).map((k) => data.get(k))), multi), 16, 8, 8, 4);
png('treasures.png', glyphs(read(game.symbols.TRTABLE, 72), mono), 9, 8, 8, 8);
png('sub-and-drones.png', [
  ...['S1R', 'S1L'].map((s) => mono(read(game.symbols[s], 8))),
  ...[0, 1, 2, 3].map((i) => mono(read(game.symbols.DRONES + i * 8, 8))),
], 6, 8, 8, 8);

// Title tune as PLAYER.SRC plays it (NTSC, two pure POKEY voices, AUDF n and n+1).
const title = built.TITLE;
const RATE = 22050;
const samples = [];
const score = [];
const noteName = (hz) => {
  const n = Math.round(12 * Math.log2(hz / 440)) + 69;
  return `${['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][n % 12]}${Math.floor(n / 12) - 1}`;
};
let rhythm = 0;
const phase = [0, 0];
for (let p = title.symbols.NOTES + 1; title.memory.get(p) !== 0xff; p++) { // PLAYER pre-increments: byte 0 is skipped
  const v = title.memory.get(p);
  if (v >= 1 && v <= 3) { rhythm = v - 1; continue; }
  const frames = 9 * (rhythm ? 2 : 1) * (rhythm & 2 ? 2 : 1);
  const hz = [v, v + 1].map((n) => 63921 / (2 * (n + 1)));
  score.push(`${v ? noteName(hz[0]) : 'rest'}:${frames}`);
  for (let i = 0; i < Math.round((frames / 59.92) * RATE); i++) {
    let out = 0;
    hz.forEach((f, voice) => { phase[voice] = (phase[voice] + f / RATE) % 1; if (v) out += phase[voice] < 0.5 ? 5000 : -5000; });
    samples.push(out);
  }
}
const wav = Buffer.alloc(44 + samples.length * 2);
wav.write('RIFF', 0); wav.writeUInt32LE(36 + samples.length * 2, 4); wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(RATE, 24);
wav.writeUInt32LE(RATE * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36);
wav.writeUInt32LE(samples.length * 2, 40);
samples.forEach((s, i) => wav.writeInt16LE(s, 44 + i * 2));
writeFileSync(join(evidence, 'title-theme.wav'), wav);
writeFileSync(join(evidence, 'title-theme.txt'), `note:frames at 59.92 Hz\n${score.join(' ')}\n`);
process.exit(failed ? 1 : 0);
