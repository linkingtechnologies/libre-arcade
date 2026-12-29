// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Lists the data files for the page, which cannot list a folder by itself.
//
//   node tools/manifest.mjs        rewrites public/data/files.json

import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const data = fileURLToPath(new URL('../public/data/', import.meta.url));

export const manifest = () =>
  readdirSync(data, { recursive: true })
    .map((name) => name.replaceAll('\\', '/'))
    .filter((name) => name !== 'files.json' && statSync(data + name).isFile())
    .sort();

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(`${data}files.json`, `${JSON.stringify(manifest())}\n`);
}
