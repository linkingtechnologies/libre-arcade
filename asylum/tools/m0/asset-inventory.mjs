#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Archaeological tool (M0 only): joins evidence/m0/content-inventory.json (what each SDL 0.3.2 data file decodes to)
// with docs/m0/ASSET-PROVENANCE.csv (where its bytes come from) into docs/m0/ASSET-INVENTORY.csv.
//
//   node tools/m0/asset-inventory.mjs            (run from the asylum/ folder)

import { readFileSync, writeFileSync } from 'node:fs';

const inv = JSON.parse(readFileSync('evidence/m0/content-inventory.json', 'utf8'));
const provLines = readFileSync('docs/m0/ASSET-PROVENANCE.csv', 'utf8').trim().split('\n');
const parse = (l) => l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).slice(0, -1).map((s) => s.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'));
const ph = parse(provLines[0]);
const prov = new Map(provLines.slice(1).map((l) => { const c = parse(l); return [c[0].replace(/^data\//, ''), Object.fromEntries(ph.map((h, i) => [h, c[i]]))]; }));

const rows = [];
const add = (path, kind, format, decoded, detail, used) => {
  const p = prov.get(path) || {};
  rows.push([path, kind, format, p.bytes ?? '', decoded, p.sha256 ?? '', detail, used, p.primary_source_member ?? '',
    p.riscos_filetype ?? '', p.riscos_timestamp_utc ?? '', p.match_in_public_domain_source ?? '']);
};
for (const b of inv.boards.filter((x) => x.source === 'sdl-0.3.2'))
  add(b.path, /Brain$/.test(b.path) ? 'main maze' : 'neuron cell', b.hammered ? `Hmr fmt ${b.hmrFormat} + board` : 'board',
    b.decodedBytes, `${b.width}x${b.height} tiles; ${b.sizeConsistent ? 'length matches header' : `decoded length ${b.decodedBytes} is ${b.decodedBytes - 32 - b.width * b.height} byte(s) longer than header implies`}`, 'yes');
for (const s of inv.sprites)
  add(s.path, 'sprite bank', `${s.hammered ? 'Hmr + ' : ''}${s.magic}`, s.decodedBytes,
    `${s.spriteCount} slots (${s.emptySlots} empty); sizes ${Object.entries(s.dimensions).map(([k, v]) => `${k}:${v}`).join(' ')}`, 'yes');
for (const s of inv.screens)
  add(s.path, 'full-screen picture', `${s.hammered ? 'Hmr + ' : ''}68-byte header + RLE`, s.decodedBytes,
    `${s.pixels} pixels decoded for 320x256=${s.expectedPixels}${s.pixels !== s.expectedPixels ? ' (final run overshoots by ' + (s.pixels - s.expectedPixels) + ')' : ''}`, 'yes');
for (const v of inv.voices)
  add(v.path, 'sound sample', '44-byte header + 8-bit VIDC log samples', v.decodedBytes, `len ${v.len} gap ${v.gap} rep ${v.rep}`, 'yes');
for (const m of inv.music)
  add(m.path, 'music', `${m.hammered ? 'Hmr + ' : ''}BodgeMusic "${m.magic}"`, m.decodedBytes,
    `${m.sectionListLength} entries in section list, ${m.distinctSections} distinct sections`, 'yes');
for (const o of inv.other) {
  const unused = o.path === 'Resources/Backfile' || o.path === 'Resources/Boardfile';
  const detail = o.path === 'Resources/Boardfile' ? 'board, header width/height 96x96, first word not 0 (editor left-over)'
    : o.path === 'Resources/Backfile' ? 'byte-identical after decoding to Psyche/Backfile' : '48x32 backdrop tile bytes';
  add(o.path, /Backfile$/.test(o.path) ? 'backdrop tile' : 'board', o.hammered ? 'Hmr + raw' : 'raw', o.decodedBytes, detail,
    unused ? 'no (not opened by SDL 0.3.2 code)' : 'yes');
}
rows.sort((a, b) => a[0].localeCompare(b[0]));
const head = ['sdl_data_path', 'kind', 'stored_format', 'stored_bytes', 'decoded_bytes', 'sha256', 'decoded_content',
  'loaded_by_sdl_0_3_2', 'source_archive_member', 'riscos_filetype', 'riscos_timestamp_utc', 'byte_identical_in_public_domain_source'];
const q = (s) => { s = String(s ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
writeFileSync('docs/m0/ASSET-INVENTORY.csv', [head, ...rows].map((r) => r.map(q).join(',')).join('\n') + '\n');
console.log(`${rows.length} assets`);
