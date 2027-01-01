// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The original draws one pixel to one on the screen size chosen in its preferences. Here the size, in its pixels,
// follows the shape of the window, and the picture is then stretched to fill it.

const even = (x) => Math.round(x / 2) * 2;

function shape(w, h, minWidth, minHeight, maxSide) {
  const aspect = w > 0 && h > 0 ? w / h : minWidth / minHeight;
  if (aspect < minWidth / minHeight) return { width: minWidth, height: Math.min(even(minWidth / aspect), maxSide) };
  return { width: Math.min(even(minHeight * aspect), maxSide), height: minHeight };
}

/** The menus: at least 480 x 600. */
export const menuSize = (w, h) => shape(w, h, 480, 600, 2000);

/** A race: at least 800 x 768 in a large window, 640 x 600 in a small one, so that writing can still be read. */
export const raceSize = (w, h) =>
  Math.min(w, h) < 500 ? shape(w, h, 640, 600, 1600) : shape(w, h, 800, 768, 1600);

/** The largest size of the same shape as width x height that fits in w x h. */
export function fit(width, height, w, h) {
  const k = Math.min(w / width, h / height);
  return { width: Math.floor(width * k), height: Math.floor(height * k) };
}
