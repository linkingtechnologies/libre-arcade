// SPDX-FileCopyrightText: 2003-2004 Keith Frampton
// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
// update_highscores() and print_time() of twind.c. Ten best scores and ten
// best level times for each skill level, with and without gravity.

export const NO_TIME = 120000;
const GROUPS = 12;

export function emptyTables() {
  return Array.from({ length: GROUPS }, () => ({
    scores: Array.from({ length: 10 }, () => ({ name: '', score: 0, level: 0 })),
    times: Array.from({ length: 10 }, () => ({ name: '', time: NO_TIME })),
  }));
}

export function addResult(tables, { skill, gravity, name, score, level, bestTime }) {
  const table = tables[(gravity ? 6 : 0) + skill];
  const s = table.scores.findIndex((entry) => score > entry.score);
  if (s >= 0) {
    table.scores.splice(s, 0, { name, score, level });
    table.scores.length = 10;
  }
  const t = table.times.findIndex((entry) => bestTime < entry.time);
  if (t >= 0) {
    table.times.splice(t, 0, { name, time: bestTime });
    table.times.length = 10;
  }
  return tables;
}

/** Milliseconds as the original prints them: a dot before the last three of 5 or 6 digits. */
export function formatTime(ms) {
  const text = String(ms);
  if (text.length === 5) return `${text.slice(0, 2)}.${text.slice(2)}`;
  if (text.length === 6) return `${text.slice(0, 3)}.${text.slice(3)}`;
  return text;
}
