// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// M0 verification. Needs a clone of https://github.com/savetz/edfries-anteater, because the disk
// image is not kept here (it carries third-party software).
//   node tools/m0/verify.mjs <clone-directory>
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readDisk } from './lib/xfd.mjs';
import { lines, detok, unknown } from './lib/mac65.mjs';
import { assemble } from './lib/asm.mjs';
import { segments, cartridge } from './lib/obj.mjs';

const clone = process.argv[2];
if (!clone) throw new Error('usage: node tools/m0/verify.mjs <clone-directory>');
const sha = (b) => createHash('sha256').update(b).digest('hex');
const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
let failures = 0;
const check = (ok, text) => { if (!ok) failures++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); };

console.log('# reference copy against the clone');
for (const line of read('../../reference/SHA256SUMS').trim().split('\n')) {
  const [hash, path] = line.split(/\s+/);
  const name = path.split('/').pop();
  check(sha(readFileSync(`${clone}/${name}`)) === hash, name);
}

console.log('\n# disk catalogue');
const image = readFileSync(`${clone}/anteater.xfd`);
console.log(`     anteater.xfd ${image.length} bytes sha256 ${sha(image)}`);
const { files, spare } = readDisk(image);
for (const f of files) console.log(`     ${f.name.padEnd(13)} ${String(f.data.length).padStart(6)} B ${f.deleted ? 'deleted ' : ''}${sha(f.data).slice(0, 16)}`);
console.log(`     non-empty sectors outside live files: ${spare.join(' ')}`);
const file = (name) => files.find((f) => f.name === name && !f.deleted).data;

console.log('\n# tokenized sources on the disk against the exported text');
const listing = (name) => lines(file(name)).map(({ n, body }) => { const d = detok(body); return [n, [d.label, d.op, d.arg, d.comment].join(' ').replace(/\s+/g, ' ').trim()]; });
const squash = (s) => s.replace(/^\d+ /, '').replace(/\s+/g, ' ').trim();
let total = 0;
for (const name of ['BL1ANT', 'BL2ANT', 'BL3ANT', 'DATANT', 'DSPANT', 'TITLE']) {
  const text = new Map(readFileSync(`${clone}/${name.toLowerCase()}.src`, 'latin1').split('\n').filter(Boolean).map((l) => [parseInt(l, 10), squash(l)]));
  const disk = listing(`${name}.SRC`);
  const same = disk.filter(([n, s]) => text.get(n) === s).length;
  total += disk.length;
  check(same === disk.length && text.size === disk.length, `${name}: ${same} of ${disk.length} lines equal`);
}
check(unknown.size === 0, `no unknown token (${total} lines)`);
const bak = listing('BL2ANT.BAK'), now = listing('BL2ANT.SRC');
const nowSet = new Set(now.map(([n, s]) => `${n} ${s}`));
console.log(`     BL2ANT.BAK is an earlier revision: ${bak.filter(([n, s]) => !nowSet.has(`${n} ${s}`)).length} of its ${bak.length} lines differ from BL2ANT.SRC`);
check(file('DSPANT.BAK').equals(file('DSPANT.SRC')), 'DSPANT.BAK equals DSPANT.SRC');

console.log('\n# assembling the exported text against the object files on the disk');
const source = (name) => readFileSync(`${clone}/${name.toLowerCase()}`, 'latin1');
const image_ = (obj) => { const m = new Map(); for (const s of segments(file(obj))) s.data.forEach((b, i) => m.set(s.start + i, b)); return m; };
const edits = JSON.parse(read('./cartridge-edits.json'));
for (const [root, obj, patch] of [['title.src', 'TITLE.OBJ', {}], ['datant.src', 'DATANT.OBJ', {}], ['dspant.src', 'DSPANT.OBJ', edits]]) {
  const want = image_(obj);
  const { mem, log } = assemble(source, root, [], patch);
  const diff = [...new Set([...mem.keys(), ...want.keys()])].filter((a) => mem.get(a) !== want.get(a)).length;
  const n = Object.keys(patch).length;
  check(diff === 0 && log.length === 0, `${obj}: ${want.size} bytes, ${diff} differences${n ? ` with ${n} line edits (cartridge-edits.json)` : ', source unchanged'}`);
}

console.log('\n# cartridge image from the disk files');
const { cart, covered, overlaps } = cartridge(file);
check(overlaps.length === 0, `no overlap, ${covered} of 8192 bytes covered`);
const run = cart.readUInt16LE(0x1ffa), init = cart.readUInt16LE(0x1ffe);
check(run === 0xb700 && cart[0x1ffc] === 0, `header: run $${run.toString(16)}, flags $${cart[0x1ffd].toString(16)}, init $${init.toString(16)}`);
console.log(`     sha256 ${sha(cart)}`);

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exitCode = failures ? 1 : 0;
