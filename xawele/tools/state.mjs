// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the window shows, as one value: the port's side of the comparison (tools/oracle/window.py writes the original's).

import { createHash } from 'node:crypto';

export function screenState({ canvas, vars }) {
  return {
    items: canvas.items.map((i) => [i.type, i.coords, i.fill, i.outline ?? null, i.width ?? null, i.text ?? null, i.tags.join(' ')]),
    pris1: vars.pris1,
    pris2: vars.pris2,
    status: vars.status_str,
    level: vars.levelname,
    awcur: vars.awcur,
    cursor: vars.cursor,
  };
}

export const hashScreen = (text) => createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16);
