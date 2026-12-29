// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The command line of the original, as URL parameters:
// ?geometry=COLUMNSxROWS&mines=N. The minimum board, 12x1, is the Debian
// patch "minimal-size"; 2.1.1 itself starts at 30x16. The maximum is ours.

import { COLUMNS_DEFAULT, ROWS_DEFAULT } from './demineur.js';

export const SIZES = ['30x16', '12x16'];

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

export function readOptions(search) {
  const query = new URLSearchParams(search);
  const geometry = /^(\d+)x(\d+)$/.exec(query.get('geometry') ?? '');
  const mines = /^\d+$/.test(query.get('mines') ?? '') ? Number(query.get('mines')) : 0;
  return {
    columns: geometry ? clamp(Number(geometry[1]), 12, 100) : COLUMNS_DEFAULT,
    rows: geometry ? clamp(Number(geometry[2]), 1, 60) : ROWS_DEFAULT,
    mines,
  };
}
