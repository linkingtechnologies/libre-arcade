// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Finds the clicks that solve a level, for the tests and the oracle runs. A
// click adds 1, modulo the level's colours, to its four neighbours, so a level
// is a linear system; it is solved by diagonalisation, which also works modulo 4.

const mod = (a, m) => ((a % m) + m) % m;
const ENUMERATE = 1 << 18;

function diagonalise(matrix, m) {
  const a = matrix.map((row) => [...row]);
  const cols = a[0].length - 1;
  const v = Array.from({ length: cols }, (_, i) => Array.from({ length: cols }, (_, j) => Number(i === j)));
  const swap = (row, i, j) => ([row[i], row[j]] = [row[j], row[i]]);
  for (let k = 0; k < Math.min(a.length, cols); k++) {
    for (;;) {
      let best = null;
      for (let i = k; i < a.length; i++) {
        for (let j = k; j < cols; j++) {
          if (a[i][j] && (!best || a[i][j] < best.value)) best = { value: a[i][j], i, j };
        }
      }
      if (!best) break;
      swap(a, k, best.i);
      for (const row of [...a, ...v]) swap(row, k, best.j);
      let clean = true;
      for (let i = k + 1; i < a.length; i++) {
        const q = Math.floor(a[i][k] / a[k][k]);
        if (q) a[i] = a[i].map((x, c) => mod(x - q * a[k][c], m));
        clean &&= !a[i][k];
      }
      for (let j = k + 1; j < cols; j++) {
        const q = Math.floor(a[k][j] / a[k][k]);
        if (q) for (const row of [...a, ...v]) row[j] = mod(row[j] - q * row[k], m);
        clean &&= !a[k][j];
      }
      if (clean) break;
    }
  }
  return { a, v };
}

/**
 * The cells to click, as [x, y] pairs counted from 1, with a cell repeated for
 * repeated clicks. The fewest when the solutions can be tried one by one.
 */
export function solve(level) {
  const m = level.colours;
  const cells = [];
  for (let y = 1; y <= level.rows; y++) for (let x = 1; x <= level.cols; x++) cells.push([x, y]);
  const rows = cells.map(([x, y]) => [
    ...cells.map(([cx, cy]) => Number(Math.abs(cx - x) + Math.abs(cy - y) === 1)),
    mod(Number(level.target[y - 1][x - 1]) - Number(level.source[y - 1][x - 1]), m),
  ]);
  const { a, v } = diagonalise(rows, m);
  const n = cells.length;
  const y = [];
  const kernel = [];
  for (let k = 0; k < n; k++) {
    const d = a[k][k];
    const rhs = a[k][n];
    const options = [...Array(m).keys()].filter((t) => (d * t - rhs) % m === 0);
    if (!options.length) return null;
    y.push(options[0]);
    const step = [...Array(m - 1).keys()].map((t) => t + 1).find((t) => (d * t) % m === 0);
    if (step) kernel.push({ vector: v.map((row) => (row[k] * step) % m), order: options.length });
  }
  const first = v.map((row) => mod(row.reduce((sum, value, k) => sum + value * y[k], 0), m));
  const total = (clicks) => clicks.reduce((sum, c) => sum + c, 0);
  let best = first;
  const size = kernel.reduce((product, k) => product * k.order, 1);
  if (size <= ENUMERATE) {
    for (let index = 0; index < size; index++) {
      let rest = index;
      const clicks = [...first];
      for (const { vector, order } of kernel) {
        const times = rest % order;
        rest = Math.floor(rest / order);
        if (times) vector.forEach((value, i) => (clicks[i] = (clicks[i] + times * value) % m));
      }
      if (total(clicks) < total(best)) best = clicks;
    }
  }
  return cells.flatMap((cell, i) => Array(best[i]).fill(cell));
}
