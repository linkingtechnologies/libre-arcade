// SPDX-License-Identifier: GPL-3.0-or-later
// Libre Arcade addition, not part of ONOFF. Loaded by game.html after
// src/fixed-step.js and before the original game's modules.
//
// Levels 12, 14 and 17 are drawn with Math.random when the game loads
// (original/src/levels.js). Some draws cannot be won: about 5 % of games in
// the original contain one, and the original has no way past a level but
// starting again from level 1. Owner decision (2026-12-08): draw only
// what can be won, without touching the original files.
//
// This script picks one seed from SEEDS and makes Math.random a mulberry32
// generator from that seed, so levels.js draws as it always did, but from a
// seed checked offline: with it, levels 12, 14 and 17 can each be won from
// every vertical speed the guy can carry into a level
// (tools/m2/verify-seeds.mjs, evidence/m2/draw-seeds.json). Nothing else in
// the game calls Math.random. New game reloads the page: a new pick.
//
// A documented deviation from the original (specs/design.md, "Random levels"):
// the draws come from this list, not from every possible draw.
(function () {
  // Written by tools/m2/make-draw-seeds.mjs; do not edit by hand.
  // SEEDS-BEGIN
  const SEEDS = [
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16,
    17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32,
    33, 34, 35, 36, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 49, 50,
    52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67,
    68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83,
    84, 85, 86, 87, 88, 89, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100,
    101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116,
    117, 118, 119, 120, 121, 122, 123, 124, 125, 127, 128, 129, 130, 131, 132, 133,
    134, 135, 136, 137, 138, 140, 141, 142, 144, 145, 146, 147, 148, 149, 150, 152,
    153, 154, 155, 156, 157, 158, 159, 160, 162, 163, 164, 165, 166, 167, 169, 170,
    171, 172, 173, 174, 176, 177, 178, 179, 180, 181, 182, 184, 185, 186, 187, 188,
    189, 190, 191, 192, 193, 194, 195, 196, 197, 198, 199, 200, 201, 202, 203, 204,
    205, 206, 207, 208, 209, 210, 211, 212, 213, 214, 215, 216, 217, 218, 219, 220,
    221, 222, 223, 224, 225, 226, 227, 228, 229, 230, 231, 232, 233, 234, 235, 236,
    237, 240, 241, 242, 243, 244, 245, 246, 247, 248, 249, 250, 251, 252, 253, 254,
    255, 256, 257, 258, 259, 260, 261, 262, 263, 264, 265, 266, 268, 269, 270, 271,
  ];
  // SEEDS-END

  const seed = SEEDS[Math.floor(Math.random() * SEEDS.length)];

  // mulberry32, as tools/m2/mulberry32.mjs.
  let a = seed >>> 0;
  Math.random = function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
})();
