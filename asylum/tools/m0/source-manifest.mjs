#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Archaeological tool (M0 only): writes docs/m0/SOURCE-MANIFEST.json, the machine-readable record of the recovered
// archives (hashes recomputed from the files on disk), where each one sits, whether it may be redistributed, and the
// SHA-256 of every M0 tool and evidence file. Run from the asylum/ folder after the other M0 tools:
//
//   node tools/m0/source-manifest.mjs

import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const walk = (d) => readdirSync(d).sort().flatMap((e) => {
  const p = join(d, e).replace(/\\/g, '/');
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const listing = (f) => JSON.parse(readFileSync(`evidence/m0/archive-listings/${f}`, 'utf8'));

const archives = [
  { id: 'A', role: 'author source archive', path: 'reference/original-source/asylumsrc.zip', listing: 'asylumsrc.zip.json',
    redistributable: true, licence: 'Public domain, AsylumSrc/ReadMe: "All content placed in the Public Domain by Andy Southgate 2002." Not CC0.',
    committed: true },
  { id: 'B', role: 'SDL Asylum 0.3.2, C port by Hugh Robinson (equals Git f7b59d1 of https://github.com/M-HT/asylum, apart from the prebuilt binary)',
    path: 'reference/sdl-0.3.2/asylum-0.3.2.tar.gz', listing: 'asylum-0.3.2.tar.gz.json', redistributable: true,
    licence: 'GPL-3.0-or-later (11 .c files and asylum.h); GPL-3.0 (asylum_haiku.c, asylum_win.c, asylum_os.h, no header); data files public domain',
    committed: true },
  { id: 'C', role: 'Acorn release 2.01', path: 'reference/original-acorn-2.01/Asylum 2.01 (2002)(Andy Southgate).zip',
    listing: 'Asylum-2.01.zip.json', redistributable: false,
    licence: '103 of 112 files byte-identical to archive A (public domain); 9 launcher files not covered', committed: false },
  { id: 'D', role: 'Acorn release 2.02', path: 'reference/original-acorn-2.02/Asylum 2.02 (2002)(Andy Southgate).zip',
    listing: 'Asylum-2.02.zip.json', redistributable: false,
    licence: '97 of 113 files byte-identical to archive A; 2006 level cells, 2002-12-14 FastSpr and launcher files not covered',
    committed: false },
];

const manifest = {
  game: 'Asylum (Andy Southgate, Acorn Archimedes, 1994)',
  milestone: 'M0.10',
  generated_by: 'tools/m0/source-manifest.mjs',
  acquisition_note: 'The owner downloaded the archives from http://asylum.acornarcade.com/a_download.php (fan site, online since 2002-12-11). Checked on 2026-12-08: the site files/asylumsrc.zip and files/asy201.zip, downloaded with the owner approval, have the same SHA-256 as A and C; D (383,731 bytes) differs in size from files/asy202.zip (375,437, not downloaded) and contains 2006-2008 material, so its origin is unknown. B is not hosted on that site. See docs/m0/HISTORICAL-PROVENANCE.md.',
  archives: archives.map((a) => {
    const l = listing(a.listing);
    const present = existsSync(a.path);
    const out = { ...a, present, bytes: present ? statSync(a.path).size : null, sha256: present ? sha(a.path) : null,
      listing_sha256: l.sha256, members: l.entries.length, listing: `evidence/m0/archive-listings/${a.listing}` };
    if (present && out.sha256 !== l.sha256) throw new Error(`${a.path}: hash differs from its listing`);
    return out;
  }),
  nested: [{ id: 'D1', inside: 'D', member: 'alllevs', riscos_filetype: 'DDC', listing: 'evidence/m0/archive-listings/Asylum-2.02-alllevs.zip.json',
    sha256: listing('Asylum-2.02-alllevs.zip.json').sha256, bytes: listing('Asylum-2.02-alllevs.zip.json').bytes,
    redistributable: false, note: 'Psyche cells 2,3,4,5,8 and Id cells 2,8, all 2006, author unknown' }],
  reference_layout: {
    'reference/original-source/': 'archive A, frozen, committed',
    'reference/sdl-0.3.2/': 'archive B, frozen, committed',
    'reference/original-acorn-2.01/': 'archive C, local only (.gitignore)',
    'reference/original-acorn-2.02/': 'archive D, local only (.gitignore)',
    'reference/later-ports/': 'reserved, local only (.gitignore); M-HT and GMH clones live outside the repository',
    'reference/documentation/': 'reserved, empty',
  },
  forks_consulted: [
    { name: 'M-HT', url: 'https://github.com/M-HT/asylum', head: '5bacb53819dba3968c5c68421ee5cce7e33dd9f9', head_date: '2024-03-28', commits: 41 },
    { name: 'GMH', url: 'https://github.com/GMH-Code/Asylum', head: '8f8108cf3cc8fba47dcf5d0c0f8944ec84d6cd0e', head_date: '2025-02-25', commits: 27 },
  ],
  tools: walk('tools/m0').map((p) => ({ path: p, sha256: sha(p) })),
  evidence: walk('evidence/m0').map((p) => ({ path: p, sha256: sha(p) })),
};
writeFileSync('docs/m0/SOURCE-MANIFEST.json', JSON.stringify(manifest, null, 2) + '\n');
console.log(`archives ${manifest.archives.length}, tools ${manifest.tools.length}, evidence ${manifest.evidence.length}`);
