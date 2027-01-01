// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Turns the packed pictures of pixmaps.js and backgrounds.js into pixels
// (0xRRGGBB). Pixels of no colour become -1.

export function decode({ w, h, palette, data }) {
  const bytes = atob(data);
  const px = new Int32Array(w * h);
  for (let i = 0; i < px.length; i++) px[i] = palette[bytes.charCodeAt(i)];
  return { w, h, px };
}
