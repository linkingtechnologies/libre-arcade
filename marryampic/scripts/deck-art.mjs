// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-only
//
// The decks' pictures: new drawings, SVG fragments on a 100 x 130 card. The order of each list is the order
// of the pairs, which must match the order of the sounds in deck-sounds.mjs.

const K = "#1d1730";
const c = (x, y, r, fill, more = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
const e = (x, y, rx, ry, fill, more = "") => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
const r = (x, y, w, h, fill, more = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${more}/>`;
const p = (d, fill, more = "") => `<path d="${d}" fill="${fill}" ${more}/>`;
const line = (d, colour, width) => p(d, "none", `stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`);
const eyes = (y = 55, gap = 14, size = 4.5) => [50 - gap, 50 + gap].map((x) => c(x, y, size, K) + c(x + 1.3, y - 1.5, size / 3, "#fff")).join("");

export const animals = [
  ["cat", p("M20 30 L40 45 L18 62Z M80 30 L60 45 L82 62Z", "#e8902f") + e(50, 66, 32, 29, "#f2a23a") + eyes(58) + p("M45 70h10l-5 6Z", "#d5566a") + line("M50 76q-5 7-11 3M50 76q5 7 11 3M34 72l-20-4M34 77l-19 4M66 72l20-4M66 77l19 4", K, 1.6)],
  ["dog", e(22, 62, 13, 27, "#7a4a28", 'transform="rotate(15 22 62)"') + e(78, 62, 13, 27, "#7a4a28", 'transform="rotate(-15 78 62)"') + e(50, 64, 29, 31, "#c98d55") + e(50, 79, 19, 15, "#f1dcc0") + eyes(54, 13) + e(50, 73, 8, 6, K) + line("M50 79v8", K, 1.8) + p("M43 87q7 14 14 0Z", "#e3697c")],
  ["cow", p("M28 38q-14-4-12-18q6 10 18 10Z M72 38q14-4 12-18q-6 10-18 10Z", "#efe2b8") + e(16, 52, 13, 7, "#fff", `stroke="${K}" stroke-width="2"`) + e(84, 52, 13, 7, "#fff", `stroke="${K}" stroke-width="2"`) + e(50, 62, 29, 33, "#fff", `stroke="${K}" stroke-width="2"`) + p("M25 45q10-20 28-12q-2 18-28 12Z", K) + eyes(56, 13) + e(50, 83, 24, 15, "#f0a0ac") + e(41, 82, 3.5, 5, K) + e(59, 82, 3.5, 5, K)],
  ["horse", p("M30 20l12 22-16 6Z M70 20L58 42l16 6Z", "#8a5230") + e(50, 56, 23, 28, "#a4643a") + p("M32 66q18-14 36 0l-4 30q-14 12-28 0Z", "#a4643a") + e(50, 93, 18, 13, "#d3a27a") + p("M40 30q10-14 22 2q-4 22-12 26q-2-18-10-28Z", "#3b2517") + eyes(58, 14) + e(43, 94, 3, 4, K) + e(57, 94, 3, 4, K)],
  ["pig", p("M20 30l24 8-20 20Z M80 30l-24 8 20 20Z", "#e98a9c") + c(50, 66, 33, "#f7a8b8") + eyes(55, 15) + e(50, 76, 17, 13, "#e98a9c") + e(44, 76, 3, 6, K) + e(56, 76, 3, 6, K)],
  ["sheep", [[32, 42], [50, 35], [68, 42], [76, 60], [70, 82], [50, 90], [30, 82], [24, 60]].map(([x, y]) => c(x, y, 17, "#f4f1ea", 'stroke="#b9b2a2" stroke-width="1.5"')).join("") + e(50, 63, 24, 27, "#f4f1ea") + e(26, 56, 10, 5, "#4a4048") + e(74, 56, 10, 5, "#4a4048") + e(50, 68, 18, 23, "#4a4048") + c(43, 62, 4, "#fff") + c(57, 62, 4, "#fff") + c(43, 63, 2, K) + c(57, 63, 2, K) + line("M44 80q6 4 12 0", "#f4f1ea", 2)],
  ["rooster", p("M36 38q-6-20 6-20q4-10 12-2q12-8 14 6q10 4 2 16Z", "#d8342c") + c(50, 62, 27, "#fdfaf0", 'stroke="#c9bfa4" stroke-width="1.5"') + eyes(56, 12) + p("M38 66l12-7 12 7-12 9Z", "#f2a91f") + p("M42 74q-6 24 8 20q14 4 8-20q-8 6-16 0Z", "#d8342c") + p("M24 92q26 24 52 0l6 26H18Z", "#b5651d")],
  ["duck", c(46, 55, 28, "#ffd93b") + e(60, 100, 34, 20, "#ffd93b") + p("M40 22q8-10 14 4q6-8 8 4Z", "#ffd93b") + c(38, 49, 5, K) + c(39.5, 47.5, 1.6, "#fff") + p("M20 58q-18 4-12 12q14 8 34-4q-8-12-22-8Z", "#f28c1d") + line("M58 98q14 14 26-4", "#d9ae16", 3)],
  ["frog", e(50, 72, 38, 28, "#59b947") + c(30, 42, 16, "#59b947") + c(70, 42, 16, "#59b947") + c(30, 41, 10, "#fff") + c(70, 41, 10, "#fff") + c(31, 42, 5, K) + c(69, 42, 5, K) + line("M24 72q26 22 52 0", K, 3) + c(24, 66, 5, "#8fd47c") + c(76, 66, 5, "#8fd47c")],
  ["owl", p("M18 30l20 10H62l20-10-4 30q8 46-28 46T22 60Z", "#8b5e3c") + e(50, 86, 19, 17, "#d8b88c") + c(35, 56, 15, "#f6ead2") + c(65, 56, 15, "#f6ead2") + c(35, 56, 8, "#f5b31b") + c(65, 56, 8, "#f5b31b") + c(35, 56, 4, K) + c(65, 56, 4, K) + p("M44 66h12l-6 12Z", "#e07b1a") + line("M42 82l4 4 4-4 4 4 4-4M46 92l4 4 4-4", "#8b5e3c", 2)],
  ["lion", c(50, 64, 42, "#a8521c") + Array.from({ length: 14 }, (_, i) => c(50 + 39 * Math.cos((i * Math.PI) / 7), 64 + 39 * Math.sin((i * Math.PI) / 7), 9, "#a8521c")).join("") + c(30, 42, 9, "#f0b443") + c(70, 42, 9, "#f0b443") + e(50, 66, 27, 29, "#f0b443") + eyes(58, 12) + p("M43 70h14l-7 8Z", "#5b2b12") + line("M50 78q-4 8-12 4M50 78q4 8 12 4", "#5b2b12", 2.2)],
  ["elephant", e(20, 58, 19, 26, "#8e98ab") + e(80, 58, 19, 26, "#8e98ab") + e(20, 58, 11, 17, "#c7a3b0") + e(80, 58, 11, 17, "#c7a3b0") + c(50, 58, 27, "#a5afc0") + eyes(52, 13) + p("M38 72q-4 0-4 14q8-2 10-10Z M62 72q4 0 4 14q-8-2-10-10Z", "#fffbe8") + line("M50 66v32q0 12 14 8", "#a5afc0", 14) + line("M45 82h10M45 92h10", "#8e98ab", 2)],
  ["bee", e(34, 42, 20, 15, "#cdeafd", 'transform="rotate(30 34 42)"') + e(66, 42, 20, 15, "#cdeafd", 'transform="rotate(-30 66 42)"') + e(50, 72, 27, 32, "#ffcf24") + p("M25 62h50l2 11H23Z M24 83h52l-5 11H29Z", K) + line("M40 44q-4-18-14-18M60 44q4-18 14-18", K, 2.5) + eyes(53, 9) + p("M45 103h10l-5 13Z", K)],
  ["wolf", p("M20 18l24 24-22 14Z M80 18L56 42l22 14Z", "#6b7180") + p("M18 52L50 36l32 16-6 28-26 30-26-30Z", "#858c9c") + p("M32 72l18-8 18 8-18 38Z", "#e9e8e4") + p("M26 52l20 8-16 6Z M74 52l-20 8 16 6Z", "#f2b705") + c(36, 59, 2.6, K) + c(64, 59, 2.6, K) + e(50, 92, 8, 6, K)],
];

const wood = "#c1782f";
export const instruments = [
  ["piano", r(12, 34, 76, 62, K, 'rx="5"') + r(17, 56, 66, 34, "#fff") + [1, 2, 3, 4, 5, 6].map((i) => line(`M${17 + i * 9.43} 56v34`, K, 1)).join("") + [1, 2, 4, 5, 6].map((i) => r(14 + i * 9.43, 56, 6, 20, K)).join("") + r(20, 40, 60, 9, "#e6c35c") + r(18, 96, 6, 14, K) + r(76, 96, 6, 14, K)],
  ["violin", line("M50 12v40", "#4a2a12", 6) + c(50, 14, 5, "#4a2a12") + c(50, 62, 18, "#a3431d") + c(50, 92, 23, "#a3431d") + r(40, 66, 20, 20, "#a3431d") + line("M40 72q6 6 0 14M60 72q-6 6 0 14", K, 2.5) + line("M47 40v62M53 40v62", "#eee3c8", 1) + r(44, 100, 12, 10, K) + line("M16 112L84 34", "#6d4a2a", 2.5)],
  ["guitar", r(46, 12, 8, 50, "#5a3418") + r(43, 8, 14, 16, "#5a3418", 'rx="3"') + c(50, 66, 21, wood) + c(50, 94, 27, wood) + c(50, 80, 10, K) + r(40, 102, 20, 5, "#5a3418") + line("M47 20v84M50 20v84M53 20v84", "#f4ead2", 0.8)],
  ["trumpet", line("M14 62h56M26 62v20h36V62", "#e3b023", 7) + p("M66 58l24-18v44L66 66Z", "#f4c530") + r(34, 42, 6, 24, "#e3b023") + r(45, 42, 6, 24, "#e3b023") + r(56, 42, 6, 24, "#e3b023") + r(32, 36, 10, 6, "#8a6a10") + r(43, 36, 10, 6, "#8a6a10") + r(54, 36, 10, 6, "#8a6a10") + r(8, 56, 8, 12, "#8a6a10")],
  ["flute", `<g transform="rotate(-38 50 66)">` + r(2, 59, 96, 13, "#c9d2dc", 'rx="6" stroke="#6b7585" stroke-width="1.5"') + [34, 45, 56, 67, 78].map((x) => c(x, 65.5, 3.5, K)).join("") + e(15, 65.5, 4, 3, K) + "</g>"],
  ["drum", line("M20 24l30 24M80 24L50 48", "#8a5a2b", 5) + c(20, 24, 6, "#e9d3a8") + c(80, 24, 6, "#e9d3a8") + r(17, 62, 66, 40, "#c5322d") + e(50, 102, 33, 11, "#c5322d") + e(50, 62, 33, 11, "#f3ead8", 'stroke="#c9a227" stroke-width="3"') + line("M19 68l11 38 10-32 10 36 10-36 10 32 11-38", "#f4c530", 2)],
  ["bell", r(44, 16, 12, 16, "#8a5a2b", 'rx="5"') + p("M50 28c-24 0-20 38-30 56q-4 8 6 8h48q10 0 6-8c-10-18-6-56-30-56Z", "#e8b62a") + e(50, 92, 33, 8, "#b8880f") + c(50, 104, 9, "#8a6a10") + line("M36 46q-6 14-7 30", "#ffe389", 4)],
  ["harp", line("M24 108V20q22 26 56 8", "#d79a1e", 9) + line("M80 28L32 108", "#d79a1e", 9) + r(16, 104, 28, 10, "#8a5a2b") + line("M34 34v70M42 38v52M50 39v38M58 38v26M66 35v14", "#6b5b95", 1.5)],
  ["xylophone", [["#d8342c", 40], ["#f28c1d", 35], ["#ffd21f", 30], ["#4cb045", 25], ["#2b7fd4", 20], ["#8a4fc0", 15]].map(([fill, h], i) => r(12 + i * 13, 80 - h, 11, h * 2 - 4, fill, 'rx="3"') + c(17.5 + i * 13, 85 - h, 1.8, "#fff") + c(17.5 + i * 13, 71 + h, 1.8, "#fff")).join("") + line("M22 28l26 20M78 28L56 48", "#8a5a2b", 3) + c(22, 28, 6, K) + c(78, 28, 6, K)],
  ["accordion", r(10, 34, 18, 66, "#b3261e", 'rx="4"') + r(72, 34, 18, 66, "#b3261e", 'rx="4"') + p("M28 38l7 6 7-6 8 6 8-6 7 6 7-6v58l-7-6-7 6-8-6-8 6-7-6-7 6Z", "#3a3550") + line("M35 44v46M50 44v46M65 44v46", "#8d86a8", 2) + [44, 56, 68, 80].map((y) => r(13, y, 12, 7, "#fff")).join("") + [46, 58, 70, 82].flatMap((y) => [c(78, y, 2.6, "#fff"), c(85, y, 2.6, "#fff")]).join("")],
  ["clarinet", `<g transform="rotate(24 50 66)">` + r(45, 14, 10, 86, "#26222e") + p("M45 98h10l9 18H36Z", "#26222e") + p("M46 14l4-10 4 10Z", "#777") + [26, 74, 96].map((y) => r(43.5, y, 13, 4, "#c9d2dc")).join("") + [38, 48, 58, 68, 84].map((y) => c(50, y, 3, "#e9eef5")).join("") + "</g>"],
  ["organ", r(10, 92, 80, 20, "#7a4a28", 'rx="3"') + [34, 48, 62, 74, 62, 48, 34].map((h, i) => r(13 + i * 11, 92 - h, 8, h, "#d4dae4", 'stroke="#6b7585" stroke-width="1"') + r(14.5 + i * 11, 80, 5, 3, K)).join("") + r(20, 98, 60, 7, "#fff") + line("M30 98v7M40 98v7M50 98v7M60 98v7M70 98v7", K, 1)],
  ["triangle", line("M50 14v16", "#8a5a2b", 3) + line("M50 30L18 96h60", "#c9d2dc", 8) + line("M50 30l32 66", "#c9d2dc", 8) + line("M62 108l30-34", "#8b95a5", 5) + line("M82 54l8-6M88 68l10-1M74 46l2-10", "#f4c530", 3)],
  ["cymbals", e(38, 66, 15, 40, "#e8b62a", 'transform="rotate(14 38 66)" stroke="#9a7510" stroke-width="2"') + e(64, 66, 15, 40, "#f4c530", 'transform="rotate(-14 64 66)" stroke="#9a7510" stroke-width="2"') + c(35, 66, 6, "#9a7510") + c(67, 66, 6, "#9a7510") + line("M35 66H14M67 66h19", "#b3261e", 4) + line("M50 20v-10M38 22l-6-9M62 22l6-9", "#b3261e", 3)],
];

// Pixel pictures: a letter per pixel, "." for none.
const PIXELS = { r: "#e84a3c", o: "#f59a23", y: "#ffd93b", g: "#58c94a", b: "#3d8bf2", p: "#b06be8", w: "#ffffff", s: "#aab4c4", k: "#1d1730", n: "#a5662f", t: "#f4c9a0", c: "#4fe0e0" };
const pixels = (rows) => {
  const size = Math.min(7, Math.floor(84 / rows[0].length));
  const left = 50 - (rows[0].length * size) / 2;
  const top = 65 - (rows.length * size) / 2;
  return rows.flatMap((row, y) => [...row].map((k, x) => (k === "." ? "" : r(left + x * size, top + y * size, size + 0.4, size + 0.4, PIXELS[k])))).join("");
};

export const arcade = [
  ["rocket", pixels(["....rr....", "...rrrr...", "...wwww...", "..wwbbww..", "..wwbbww..", "..wwwwww..", "..wwwwww..", ".rwwwwwwr.", "rrrwwwwrrr", "rr.ssss.rr", "....oo....", "...oyyo...", "....yy...."])],
  ["coin", pixels(["...oooo...", ".ooyyyyoo.", ".oyywwyyo.", "oyyyooyyyo", "oyywooyyyo", "oyywooyyyo", "oyywooyyyo", "oyyyooyyyo", ".oyyyyyyo.", ".ooyyyyoo.", "...oooo..."])],
  ["jumper", pixels(["...ggggg....", "..ggggggg...", "..gwkgwkg...", "..ggggggg..g", "...grrrg..g.", "gg.bbbbb.g..", ".gbbybybb...", "...bbbbb....", "..bbb.bbb...", ".bb.....bb..", "nn.......nn.", "............", ".ssss.ssss.."])],
  ["bomb", pixels([".......y.y", "........o.", "......nny.", ".....n....", "...kkkk...", "..kkkkkk..", ".kwwkkkkk.", ".kwkkkkkk.", ".kkkkkkkk.", ".kkkkkkkk.", "..kkkkkk..", "...kkkk..."])],
  ["ghost", pixels(["....cccc....", "..cccccccc..", ".cccccccccc.", ".cwwcccwwcc.", ".cwkcccwkcc.", "cccccccccccc", "cccckkkkcccc", "ccccckkccccc", ".cccccccccc.", ".ccccccccc..", "..cccccccc..", "...cc.ccc...", "........cc..", "..........c."])],
  ["heart", pixels([".rrr...rrr.", "rrrrr.rrrrr", "rwwrrrrrrrr", "rwrrrrrrrrr", "rrrrrrrrrrr", ".rrrrrrrrr.", "..rrrrrrr..", "...rrrrr...", "....rrr....", ".....r....."])],
  ["key", pixels(["..yyyy......", ".yy..yy.....", ".y....y.....", ".yy..yy.....", "..yyyy......", "....yo......", ".....yo.....", "......yo....", ".......yo.yo", "........yoy.", ".........yo.", "..........yo"])],
  ["laser", pixels(["............", "ssssssss....", "sbbbbbbss..r", "sbwwbbbsssrr", "sbbbbbbss..r", "ssssssss....", "..sss.......", "..sss.......", ".sss........", ".kkk........"])],
  ["star", pixels([".....yy.....", ".....yy.....", "....yyyy....", "....yyyy....", "yyyyyyyyyyyy", ".yyykyykyyy.", "..yykyykyy..", "...yyyyyy...", "..yyyyyyyy..", "..yyy..yyy..", ".yy......yy.", "y..........y"])],
  ["snake", pixels([".......gggg.", "......gwkggg", "......ggggg.", "......gg..rr", "......gg..r.", "......gg....", ".gggggg.....", "ggg.........", "gg..........", "ggggggggg...", ".ggggggggg..", "..........gg"])],
  ["paddle", pixels(["rrr.rrr.rrr.", "ooo.ooo.ooo.", "ggg.ggg.ggg.", "............", ".......ww...", ".......ww...", "............", "............", "..bbbbbb....", "..ssssss...."])],
  ["apple", pixels(["......n.....", ".....n.gg...", "..rrrnggrr..", ".rrrrnrrrrr.", "rrwwrrrrrrrr", "rrwrrrrrrrrr", "rrrrrrrrrrrr", "rrrrrrrrrrrr", ".rrrrrrrrrr.", ".rrrrrrrrrr.", "..rrr..rrr.."])],
  ["invader", pixels(["p.........p.", ".p.......p..", "..ppppppp...", ".pp.ppp.pp..", "pppwpppwppp.", "ppppppppppp.", "p.ppppppp.p.", "p.p.....p.p.", "..pp...pp..."])],
  ["door", pixels([".nnnnnnnn.", "nnkkkkkknn", "nktttttkkn", "nktttttkkn", "nkttttttkn", "nkttttttkn", "nkttttytkn", "nkttttytkn", "nkttttttkn", "nkttttttkn", "nkttttttkn", "nkttttttkn", "ssssssssss"])],
];

export const BACKS = {
  Animals: { card: "#e7f6d8", edge: "#4c8c2b", back: "#4c8c2b", mark: c(50, 75, 17, "#e7f6d8") + [[28, 54], [42, 40], [58, 40], [72, 54]].map(([x, y]) => e(x, y, 7, 9, "#e7f6d8")).join("") },
  Instruments: { card: "#fdf3dc", edge: "#8c3b2b", back: "#8c3b2b", mark: e(40, 86, 13, 10, "#fdf3dc") + e(68, 78, 13, 10, "#fdf3dc") + line("M51 84V40l28-8v44", "#fdf3dc", 6) },
  Arcade: { card: "#2b2350", edge: "#8d7cf0", back: "#3a2d78", mark: pixels(["..wwwww..", ".ww...ww.", "......ww.", ".....ww..", "....ww...", ".........", "....ww..."]) },
};
