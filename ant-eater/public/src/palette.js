// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// An Atari colour byte (hue in the high four bits, brightness in the low four) as red, green, blue.
// The machine's colours differ between television sets. The reference here is the default NTSC
// picture of the Altirra emulator: the colours below were read from it (specs/port-map.md), the
// others come from a formula fitted to them.

const MEASURED = {
  0x02: [22, 21, 23], 0x0a: [170, 164, 173], 0x14: [60, 84, 9], 0x28: [170, 126, 0], 0x46: [187, 69, 86],
  0x4a: [254, 135, 155], 0x5a: [250, 132, 209], 0x60: [26, 10, 66], 0x80: [0, 20, 99], 0x84: [18, 62, 178],
  0x86: [76, 98, 218], 0x88: [106, 124, 244], 0x90: [0, 14, 77], 0x94: [0, 72, 157], 0xa8: [0, 147, 184],
  0xc8: [0, 159, 74], 0xca: [38, 197, 117],
  // Three dark greens of the ground, on purpose brighter than in Altirra, where they are almost
  // black (0,2,0 0,15,0 0,5,0) and the tunnels can hardly be seen.
  0x10: [0, 19, 0], 0xd0: [0, 32, 0], 0xe0: [0, 28, 0],
};

export function rgb(colour) {
  const known = MEASURED[colour & 0xfe];
  if (known) return [...known];
  const hue = colour >> 4;
  const channel = (v) => Math.max(0, Math.min(255, Math.round(255 * Math.max(0, v) ** 0.89)));
  if (!hue) { const v = channel(-0.11 + (colour & 14) / 14); return [v, v, v]; }
  const y = (colour & 14) / 15, angle = (-50.7 + (hue - 1) * 26.07) * Math.PI / 180;
  const c = Math.cos(angle), s = Math.sin(angle);
  return [
    channel(-0.217 + 1.213 * y + 0.388 * c + 0.267 * s),
    channel(-0.035 + 0.965 * y - 0.079 * c - 0.090 * s),
    channel(-0.131 + 1.121 * y - 0.273 * c + 0.430 * s),
  ];
}

// the 256 colours as canvas pixels (little-endian ABGR)
export function pixels() {
  return Uint32Array.from({ length: 256 }, (_, c) => { const [r, g, b] = rgb(c); return (0xff000000 | (b << 16) | (g << 8) | r) >>> 0; });
}
