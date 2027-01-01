// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the players' ports share. Cells are [row, column].

// The same key for the same figure wherever it is.
export function shapeKey(cells) {
  const row = Math.min(...cells.map((c) => c[0]));
  const col = Math.min(...cells.map((c) => c[1]));
  return cells.map(([r, c]) => (r - row) * 8 + (c - col)).sort((a, b) => a - b).join();
}

export const leftColumn = (cells) => Math.min(...cells.map((c) => c[1]));

// The cells of a piece drawn as strings, first row on top, "#" filled; rows are
// counted from the bottom, as on this game's board.
export const drawn = (rows) => rows.flatMap((line, i) =>
  [...line].flatMap((c, col) => (c === "#" ? [[rows.length - 1 - i, col]] : [])));

// The grid (rows from the floor) with the cells filled.
export function place(grid, cells) {
  const after = grid.map((row) => row.slice());
  for (const [row, col] of cells) {
    while (after.length <= row) after.push(new Array(after[0].length).fill(0));
    after[row][col] = 1;
  }
  return after;
}

// The highest rated item; among equals the one that comes first by order(), a
// list of numbers. null if there is nothing, or nothing rated above null.
export function bestMove(items, rate, order) {
  let best = null;
  for (const item of items) {
    const value = rate(item);
    if (value === null) continue;
    const rank = order(item);
    if (best && value < best.value) continue;
    if (best && value === best.value) {
      const i = rank.findIndex((n, k) => n !== best.rank[k]);
      if (i < 0 || rank[i] > best.rank[i]) continue;
    }
    best = { ...item, value, rank };
  }
  return best;
}
