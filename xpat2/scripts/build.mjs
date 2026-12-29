#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Niente bundler: public/ gira così com'è. "Compilare" significa solo copiare
// l'albero statico in game/, da mettere su un qualsiasi server web.

import { cp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const da = fileURLToPath(new URL('../public/', import.meta.url));
const a = fileURLToPath(new URL('../game/', import.meta.url));
await rm(a, { recursive: true, force: true });
await cp(da, a, { recursive: true });
console.log('public/ copiata in game/');
