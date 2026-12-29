// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Input mapping and camera arithmetic, kept apart from the page so that it can be tested.

const KEYS = {
  End: '1', ArrowDown: '2', PageDown: '3', ArrowLeft: '4', ArrowRight: '6', Home: '7', ArrowUp: '8', PageUp: '9',
  ' ': 'target', '+': 'target', Enter: 'action', 0: 'do', Insert: 'do',
};

/** The key of the original that a keyboard event stands for, or null. */
export function keyFor({ key }) {
  if (/^[1-9]$/.test(key)) return key;
  return Object.hasOwn(KEYS, key) ? KEYS[key] : null;
}

/** A click on a square next to the player: a step there, or aiming while the target is out. New in this port. */
export function clickKey({ player, target }, cell) {
  const dx = cell.x - player.x, dy = cell.y - player.y;
  if (Math.abs(dx) > 1 || Math.abs(dy) > 1) return null;
  if (target.visible) {
    if (cell.x === target.x && cell.y === target.y) return 'do';
    if (!dx && !dy) return 'target';
  }
  if (!dx && !dy) return 'target';
  return String(5 + dx - 3 * dy);
}

/** First square shown along one axis: the player in the middle, within the board. */
export function offsetFor(position, visible, size) {
  return Math.max(0, Math.min(position - Math.floor(visible / 2), size - visible));
}

/** One tick of the smooth scrolling: two pixels toward the goal. */
export function scrollStep(from, to) {
  return from + Math.sign(to - from) * Math.min(2, Math.abs(to - from));
}
