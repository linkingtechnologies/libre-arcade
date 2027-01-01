// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the windows show, as one value: the port's side of the comparison (tools/oracle/replay.py writes the original's).

import { createHash } from 'node:crypto';

function widgetState(tk, w) {
  const options = {};
  let entries = null;
  for (const [key, value] of Object.entries(w._options)) {
    if (key === 'menu') entries = menuState(value);
    else if (key === 'command' || key === 'yscrollcommand') continue;
    else options[key] = value instanceof tk.StringVar ? value.get() : value;
  }
  const out = { c: w.constructor.name };
  if (Object.keys(options).length) out.o = options;
  if (w._manager) {
    out.g = w._manager;
    if (Object.keys(w._place).length) out.p = w._place;
  }
  if (entries) out.m = entries;
  if (w instanceof tk.Listbox) out.i = w._items;
  if (w instanceof tk.Text) out.t = w._text;
  const children = w._children.filter((c) => !(c instanceof tk.Menu)).map((c) => widgetState(tk, c));
  if (children.length) out.k = children;
  return out;
}

const menuState = (menu) =>
  menu._entries.map((e) => [e.label, e.state, e.fg, ...(e.type === 'cascade' ? [menuState(e.menu)] : [])]);

export function screenState(game) {
  const { P, tk } = game;
  const { SGG } = P;
  return {
    window: widgetState(tk, tk.root),
    cells: SGG.sg.sg_sudoku.map((c) => [c.solution, c.guess, c.info, c.candidates.map((x) => (x ? '1' : '0')).join('')]),
    ops: SGG.OPS.length,
    messages: [...game.messages],
    saved: game.saved.join(''),
  };
}

export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

export const hashScreen = (text) => createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16);
