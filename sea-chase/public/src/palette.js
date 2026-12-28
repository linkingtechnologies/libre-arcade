// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// An Atari colour byte (hue in the high half, brightness in the low) as red, green and blue.

export function rgb(c) {                                  // approximate NTSC palette
  const hue = c >> 4, y = ((c & 14) / 14) * 0.92;
  if (!hue) return [y, y, y].map((v) => Math.round(v * 255));
  const angle = ((hue - 1) * 25.7 - 40) * Math.PI / 180;   // hue 1 gold, 8 blue, 12 green
  const i = 0.18 * Math.cos(angle), q = 0.18 * Math.sin(angle);
  return [y + 0.956 * i + 0.621 * q, y - 0.272 * i - 0.647 * q, y - 1.106 * i + 1.703 * q].map((v) => Math.max(0, Math.min(255, Math.round(v * 255))));
}
