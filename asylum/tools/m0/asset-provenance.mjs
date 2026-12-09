#!/usr/bin/env node
// Archaeological tool (M0 only): for every file under data/ in the SDL 0.3.2
// tarball, finds every byte-identical member (same SHA-256) in the 2002
// public-domain source archive and in the Acorn 2.01 and 2.02 releases.
// Input: the four JSON listings written by archive-manifest.mjs --json.
// Output: CSV on stdout (ASSET-PROVENANCE.csv) and a summary on stderr.
//
// Usage: node asset-provenance.mjs <listing-dir>

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
const load = (f) => JSON.parse(readFileSync(join(dir, f), 'utf8'));
const sdl = load('asylum-0.3.2.tar.gz.json');
const src = load('asylumsrc.zip.json');
const a201 = load('Asylum-2.01.zip.json');
const a202 = load('Asylum-2.02.zip.json');

const index = (listing) => {
  const m = new Map();
  for (const e of listing.entries) if (!e.dir) {
    if (!m.has(e.sha256)) m.set(e.sha256, []);
    m.get(e.sha256).push(e);
  }
  return m;
};
const iSrc = index(src), i201 = index(a201), i202 = index(a202);

function category(path) {
  if (/\/Brain$/.test(path) || /\/Cell[1-8]$/i.test(path)) return 'level-map';
  if (/\/Music[12]$/.test(path)) return 'music';
  if (/\/Voices\//.test(path)) return 'audio-sample';
  return 'graphics-or-resource';
}

const q = (s) => (/[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s);
const rows = [];
const counts = {};
const unmatched = [];
for (const e of sdl.entries) {
  if (e.dir || !/\/data\//.test(e.name) || /\.emptyfile$/.test(e.name)) continue;
  const rel = e.name.replace(/^asylum-0\.3\.2\//, '');
  const cat = category(rel);
  const ms = iSrc.get(e.sha256) || [];
  const m1 = i201.get(e.sha256) || [];
  const m2 = i202.get(e.sha256) || [];
  counts[cat] ??= { total: 0, src: 0, a201: 0, a202: 0 };
  counts[cat].total++;
  if (ms.length) counts[cat].src++; else unmatched.push(rel);
  if (m1.length) counts[cat].a201++;
  if (m2.length) counts[cat].a202++;
  // Prefer the shipping game tree (AsylumSrc/Asylum/Asylum/!Asylum) as the primary witness.
  const primary = ms.find((m) => m.name.startsWith('AsylumSrc/Asylum/Asylum/')) || ms[0];
  rows.push([
    rel, cat, e.size, e.sha256,
    ms.length ? 'byte-identical' : 'NO MATCH',
    primary ? primary.name : '',
    primary?.riscos?.filetype ? '&' + primary.riscos.filetype : '',
    primary?.riscos?.riscos_time || '',
    ms.length,
    ms.map((m) => m.name).join(' | '),
    m1.map((m) => m.name).join(' | ') || 'none',
    m2.map((m) => m.name).join(' | ') || 'none',
    ms.length ? 'Public domain (AsylumSrc/ReadMe, Andy Southgate, 2002-12-04)' : 'UNRESOLVED',
  ]);
}
const header = ['sdl_path', 'category', 'bytes', 'sha256', 'match_in_public_domain_source', 'primary_source_member',
  'riscos_filetype', 'riscos_timestamp_utc', 'source_match_count', 'all_source_matches', 'acorn_2_01_matches',
  'acorn_2_02_matches', 'license_basis'];
console.log(header.join(','));
for (const r of rows) console.log(r.map((v) => q(String(v))).join(','));
console.error(JSON.stringify({ assets: rows.length, by_category: counts, unmatched }, null, 2));
