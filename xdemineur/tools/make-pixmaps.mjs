#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Writes public/src/pixmaps.js and public/favicon.svg from the XPM files of the original, unchanged
// pixel for pixel. The test suite checks that the two still agree.

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { faviconSvg, pixmapModule } from './xpm.mjs';

const target = new URL('../public/src/pixmaps.js', import.meta.url);
writeFileSync(target, pixmapModule());
writeFileSync(new URL('../public/favicon.svg', import.meta.url), faviconSvg());
console.log(`wrote ${fileURLToPath(target)} and favicon.svg`);
