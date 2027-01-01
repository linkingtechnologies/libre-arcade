// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The functions whose last bit may differ from the C library's. tools/compare.mjs replaces them with the values the
// original was given, so that the two runs can be compared number for number.

export const M = {
  sin: Math.sin,
  cos: Math.cos,
  atan: Math.atan,
  atan2: Math.atan2,
  exp: Math.exp,
};
