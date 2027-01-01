// Writes art/<game>.svg: scenes composed from each game's own sprites, tiles and
// colours. Sprites are embedded, because an SVG shown as an image cannot load files.
//   node covers-tool/art.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync, inflateSync, crc32 } from 'node:zlib';
import { tint, COLORS } from '../shariks/public/src/skin.js';
import { readPalette, readPicture, readShapes } from '../overdose/public/src/formats.js';
import { LOGO as npushLogo } from '../npush/public/src/assets.js';
import xrotCourses from '../xrot/public/src/courses.js';
import xrotPixmaps from '../xrot/public/src/pixmaps.js';
import { decode as xrotDecode } from '../xrot/public/src/pictures.js';
import { buildCourse as xrotCourse, wallPictures as xrotWalls } from '../xrot/public/src/engine.js';
import { Server as SenkenServer } from '../senken/public/src/rules/server.js';
import { GameMap as SenkenMap } from '../senken/public/src/rules/map.js';
import { drawMap as senkenDraw } from '../senken/public/src/view/draw.js';
import { Pictures as SenkenPictures } from '../senken/public/src/view/pictures.js';
import { Frame as SenkenFrame } from '../senken/public/src/view/raster.js';
import { Screen as SenkenScreen } from '../senken/public/src/view/screen.js';

const root = new URL('../', import.meta.url);
const read = p => readFileSync(new URL(p, root));
const uri = (p, buf = read(p)) => `data:image/${p.endsWith('.svg') ? 'svg+xml' : p.endsWith('.jpg') ? 'jpeg' : 'png'};base64,${buf.toString('base64')}`;
const range = n => Array.from({ length: n }, (_, i) => i);

const img = (p, x, y, w, h, extra = '') => `<image href="${uri(p)}" x="${x}" y="${y}" width="${w}" height="${h}" ${extra}/>`;
const PX = 'style="image-rendering:pixelated"';
// A rectangle of a sprite sheet, drawn at x,y with size w,h.
const sheet = (p, [sx, sy, sw, sh], [W, H], x, y, w, h, extra = '') =>
  `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${sx} ${sy} ${sw} ${sh}" preserveAspectRatio="none" ${extra}><image href="${uri(p)}" width="${W}" height="${H}"/></svg>`;
const rect = (x, y, w, h, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
const circle = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const shadow = '<filter id="sh" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="12" stdDeviation="12" flood-opacity=".45"/></filter>';
const grad = (id, stops, attr = 'x1="0" y1="0" x2="0" y2="1"') =>
  `<linearGradient id="${id}" ${attr}>${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;

function save(id, body, defs = '') {
  writeFileSync(new URL(`covers-tool/art/${id}.svg`, root),
    `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000"><defs>${shadow}${defs}</defs>${body}</svg>\n`);
}

/* PNG in and out, for sprites that need recolouring or a colour made transparent. */
function encodePng(width, height, rgba) {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13); head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = 6;
  const raw = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * width * 4, width * 4).copy(raw, y * (width * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
// Non-interlaced PNG of any colour type and depth, to RGBA.
function png(p) {
  const b = read(p), idat = [];
  let w, h, depth, type, pal, trns;
  for (let o = 8; o < b.length; o += b.readUInt32BE(o) + 12) {
    const name = b.toString('latin1', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + b.readUInt32BE(o));
    if (name === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; type = d[9]; if (d[12]) throw new Error(p + ': interlaced'); }
    if (name === 'PLTE') pal = d; if (name === 'tRNS') trns = d; if (name === 'IDAT') idat.push(d);
  }
  const ch = [1, 0, 3, 1, 2, 0, 4][type], bpp = Math.max(1, ch * depth / 8), line = Math.ceil(w * ch * depth / 8);
  const raw = inflateSync(Buffer.concat(idat)), px = Buffer.alloc(line * h), data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < line; x++) {
    const i = y * line + x, v = raw[y * (line + 1) + 1 + x], f = raw[y * (line + 1)];
    const a = x >= bpp ? px[i - bpp] : 0, up = y ? px[i - line] : 0, c = y && x >= bpp ? px[i - line - bpp] : 0;
    const q = a + up - c, pa = Math.abs(q - a), pb = Math.abs(q - up), pc = Math.abs(q - c);
    px[i] = v + [0, a, up, (a + up) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? up : c][f];
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = k => depth === 16 ? px[y * line + (x * ch + k) * 2] : depth === 8 ? px[y * line + x * ch + k]
      : (px[y * line + ((x * depth) >> 3)] >> (8 - depth - (x * depth) % 8)) & ((1 << depth) - 1);
    const o = (y * w + x) * 4;
    if (type === 3) { const n = s(0); data.set([pal[n * 3], pal[n * 3 + 1], pal[n * 3 + 2], trns && n < trns.length ? trns[n] : 255], o); }
    else {
      const grey = v => depth < 8 ? v * 255 / ((1 << depth) - 1) : v;
      const c = ch >= 3 ? [s(0), s(1), s(2)] : [grey(s(0)), grey(s(0)), grey(s(0))];
      data.set([...c, ch === 4 ? s(3) : ch === 2 ? s(1) : 255], o);
    }
  }
  return { width: w, height: h, data };
}

mkdirSync(new URL('covers-tool/art/', root), { recursive: true });

/* Elemental One: a level with its own tiles (70 px grid), items and alien. */
{
  const T = 'elemental-one/public/assets/tilesets/tiles_spritesheet.png';
  const I = 'elemental-one/public/assets/sprites/items_spritesheet.png';
  const P = 'elemental-one/public/assets/sprites/p1_spritesheet.png';
  const tile = (c, r, x, y, s = 100) => sheet(T, [c * 70 + 1, r * 70 + 1, 68, 68], [840, 910], x, y, s + .5, s + .5);
  const item = (sx, sy, x, y, s = 90) => sheet(I, [sx, sy, 70, 70], [576, 576], x, y, s, s);
  save('elemental-one', [
    img('elemental-one/public/assets/images/menubackground.png', 0, 0, 1000, 1000, 'preserveAspectRatio="xMidYMid slice"'),
    ...range(10).map(i => tile(7, 7, i * 100, 800)), ...range(10).map(i => tile(8, 11, i * 100, 900)),
    tile(9, 6, 850, 600), tile(9, 5, 850, 500), tile(4, 5, 750, 700), tile(1, 2, 600, 700),
    ...[0, 1, 2].map(i => tile(8, 3, 40 + i * 90, 560, 90)), tile(0, 0, 430, 430, 90), tile(0, 8, 520, 430, 90),
    ...[0, 1].map(i => tile(8, 3, 690 + i * 90, 360, 90)),
    item(144, 362, 50, 460), item(144, 290, 135, 440), item(144, 218, 220, 460),
    item(504, 288, 735, 270, 110), item(131, 0, 450, 320),
    '<g filter="url(#sh)">' + sheet(P, [438, 93, 67, 94], [508, 288], 300, 545, 180, 252) + '</g>',
  ].join(''));
}

/* glParchis: the four-player board, with the original's counters. */
{
  const ROOT = 'glparchis/reference/glparchis-20181125/glparchis/images/';
  const S = 660, X = 170, Y = 262, u = S / 19;
  const col = { y: '#f2d21b', b: '#2456b8', r: '#d8262c', g: '#2e9e3a' };
  let s = rect(0, 0, 1000, 1000, 'url(#wood)') + rect(X - 14, Y - 14, S + 28, S + 28, '#fbf6ea', 'rx="18" filter="url(#sh)"');
  const cell = (cx, cy, w, h, fill = '#fff') => rect(X + cx * u, Y + cy * u, w * u, h * u, fill, 'stroke="#5a4a34" stroke-width="2"');
  // Arms: 3 lanes of 8 cells; the middle lane is the colour's way home.
  for (let i = 0; i < 8; i++) {
    for (const [lane, c] of [[0, 0], [1, 1], [2, 0]]) {
      const x = 8 + lane, mid = lane === 1 && i > 0;
      s += cell(x, i, 1, 1, mid ? col.y : '#fff') + cell(x, 18 - i, 1, 1, mid ? col.r : '#fff');
      s += cell(i, x, 1, 1, mid ? col.b : '#fff') + cell(18 - i, x, 1, 1, mid ? col.g : '#fff');
    }
  }
  const home = (cx, cy, c) => cell(cx, cy, 8, 8, col[c]) + circle(X + (cx + 4) * u, Y + (cy + 4) * u, 3.1 * u, '#fbf6ea', 'stroke="#5a4a34" stroke-width="3"');
  s += home(0, 0, 'y') + home(11, 0, 'g') + home(0, 11, 'b') + home(11, 11, 'r');
  const p = (x, y) => `${X + x * u},${Y + y * u}`, tri = (a, b, f) => `<polygon points="${a} ${b} ${p(9.5, 9.5)}" fill="${f}" stroke="#5a4a34" stroke-width="2"/>`;
  s += tri(p(8, 8), p(11, 8), col.y) + tri(p(11, 8), p(11, 11), col.g) + tri(p(11, 11), p(8, 11), col.r) + tri(p(8, 11), p(8, 8), col.b);
  const name = { y: 'amarilla', b: 'azul', r: 'roja', g: 'verde' };
  const piece = (c, cx, cy, size = 2) => {
    const x = X + cx * u - size * u / 2, y = Y + cy * u - size * u / 2, w = size * u;
    return circle(x + w / 2, y + w / 2 + 5, w / 2, '#0006') + img(`${ROOT}ficha${name[c]}.png`, x, y, w, w) +
      circle(x + w / 2, y + w / 2, w / 2 - 2, 'url(#gloss)', 'stroke="#fff" stroke-width="3"');
  };
  for (const [c, hx, hy] of [['y', 0, 0], ['g', 11, 0], ['b', 0, 11], ['r', 11, 11]])
    for (const [dx, dy] of [[2.7, 2.7], [5.3, 2.7], [2.7, 5.3]]) s += piece(c, hx + dx, hy + dy);
  s += piece('y', 9.5, 4.5, 1.4) + piece('g', 15.5, 8.5, 1.4) + piece('r', 9.5, 13.5, 1.4) + piece('b', 3.5, 10.5, 1.4);
  const die = (x, y, a, dots) => `<g transform="translate(${x} ${y}) rotate(${a})" filter="url(#sh)">${rect(-75, -75, 150, 150, '#fff', 'rx="28" stroke="#c9bfa8" stroke-width="3"')}${dots.map(([i, j]) => circle(i * 40, j * 40, 15, '#1d1d28')).join('')}</g>`;
  s += die(855, 800, 16, [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]) + die(135, 830, -14, [[-1, -1], [0, 0], [1, 1]]);
  save('glparchis', s, grad('wood', [[0, '#8a5a32'], [1, '#4d2f18']]) +
    '<radialGradient id="gloss" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></radialGradient>');
}

/* Grugnetto Go!: a stretch of level from the game's tiles and characters. */
{
  const A = 'grugnetto-go/public/assets/', TL = A + 'tiles/', E = A + 'enemies/';
  const t = (n, x, y, s = 100) => img(`${TL}${n}.png`, x, y, s + .5, s + .5);
  const a = (n, x, y, s, extra = '') => img(`${A}${n}.png`, x, y, s, s, extra);
  const coin = (x, y, s = 75) => a('collectable_coin', x, y, s);
  save('grugnetto-go', [
    img(A + 'backgrounds/background_clouds.png', 0, 0, 1000, 1000, 'preserveAspectRatio="xMidYMid slice"'),
    ...[0, 1, 2, 3].map(i => t('terrain_grass_block_top', i * 100, 800)), t('terrain_grass_block_top_right', 400, 800),
    t('terrain_grass_block_top_left', 600, 800), ...[7, 8, 9].map(i => t('terrain_grass_block_top', i * 100, 800)),
    ...[0, 1, 2, 3, 4, 6, 7, 8, 9].map(i => t('terrain_grass_block_center', i * 100, 900)),
    t('spikes', 500, 900),
    t('terrain_grass_cloud_left', 40, 520), t('terrain_grass_cloud_middle', 140, 520), t('terrain_grass_cloud_right', 240, 520),
    t('terrain_grass_cloud_left', 700, 450), t('terrain_grass_cloud_right', 800, 450),
    coin(75, 440), coin(155, 415), coin(235, 440), a('collectable_acorn', 750, 355, 100), a('collectable_heart', 850, 370, 85),
    coin(330, 370), coin(690, 300),
    t('bush', 0, 700), t('mushroom_red', 210, 705), t('sign_right', 90, 700), t('fence', 710, 700),
    a('flag_red_a', 850, 640, 165),
    img(E + 'slime_normal_walk_a.png', 640, 705, 100, 100), img(E + 'bee_a.png', 540, 540, 100, 100),
    img(E + 'ladybug_walk_a.png', 160, 425, 100, 100),
    a('grugnetto_jump', 290, 420, 350, 'filter="url(#sh)"'),
  ].join(''));
}

/* Grugnetto's Four: the board in the game's colours, with no window around it. */
{
  const rows = ['.......', '.......', '...P...', '..TP...', '..PTT..', '.PTTPP.', 'TPPTPTT'];
  const X = 160, Y = 372, c = 97;
  let s = rect(0, 0, 1000, 1000, 'url(#bg)') + rect(X - 26, Y - 26, 7 * c + 52, 6 * c + 52, 'url(#board)', 'rx="42" filter="url(#sh)"');
  const disc = (x, y, k) => circle(x, y, 40, k === '.' ? '#eef2fb' : `url(#${k})`, 'stroke="#2c2266" stroke-width="3"');
  rows.slice(1).forEach((r, j) => [...r].forEach((k, i) => { s += disc(X + i * c + c / 2, Y + j * c + c / 2, k); }));
  s += disc(X + 3 * c + c / 2, 300, 'P');
  const ball = (id, a, b) => `<radialGradient id="${id}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`;
  save('grugnettos-four', s, grad('bg', [[0, '#dfe6f8'], [1, '#aab6e0']]) + grad('board', [[0, '#5a48ab'], [1, '#382b7c']]) +
    ball('P', '#ff8ab4', '#c22263') + ball('T', '#8cf0e2', '#139e93'));
}

/* Klondike: a game in progress, laid out as on the table. */
{
  const D = 'klondike/public/assets/decks/woodcut/';
  const w = 124, h = 180, x = i => 36 + i * 134;
  const card = (n, cx, cy) => rect(cx, cy, w, h, '#fbf8ef', 'rx="10" filter="url(#sh)"') + img(`${D}${n}.svg`, cx, cy, w, h);
  const empty = (cx, cy) => rect(cx, cy, w, h, 'none', 'rx="10" stroke="#ffffff66" stroke-width="4" stroke-dasharray="12 9"');
  let s = rect(0, 0, 1000, 1000, 'url(#felt)');
  s += card('back', x(0) - 6, 266) + card('back', x(0), 272) + card('7D', x(1), 272);
  s += card('AS', x(3), 272) + card('AH', x(4), 272) + card('2C', x(5), 272) + empty(x(6), 272);
  const columns = [[0, ['KH']], [1, ['9S']], [2, ['QC', 'JD']], [2, ['6H', '5S', '4D']], [3, ['8C']], [4, ['10H', '9C', '8D']], [5, ['JS', '10D']]];
  columns.forEach(([down, up], i) => {
    let y = 490;
    for (let k = 0; k < down; k++) { s += card('back', x(i), y); y += 26; }
    for (const n of up) { s += card(n, x(i), y); y += 54; }
  });
  save('klondike', s, '<radialGradient id="felt" cx="50%" cy="55%" r="70%"><stop offset="0" stop-color="#2b7a50"/><stop offset="1" stop-color="#123522"/></radialGradient>');
}

/* Netrok: a poster in the orange and black of its menus: the hero, his shield and the boss. */
{
  const A = 'netrok/public/assets/png-cleanhd4x/';
  const t = (n, x, y, w, h = w, extra = '') => img(`${A}${n}.png`, x, y, w, h, `${PX} ${extra}`);
  const frame = (x, y, w, h) => `<path d="M${x + 34} ${y}H${x + w - 34}l34 34V${y + h - 34}l-34 34H${x + 34}l-34 -34V${y + 34}z" fill="none" stroke="#f57c00" stroke-width="16"/>`;
  save('netrok', [
    rect(0, 0, 1000, 1000, 'url(#dusk)'),
    ...range(10).map(i => t(1, i * 100, 850, 100)), ...range(10).map(i => t(1, i * 100, 950, 100)),
    img('netrok/public/assets/presentation-cleanhd4x/logo.png', 60, 50, 880, 240, `${PX} filter="url(#sh)"`),
    t(166, 550, 470, 390, 390, 'filter="url(#sh)"'),
    t(102, 70, 400, 380, 460, 'filter="url(#sh)"'),
    t(140, 285, 520, 240, 240),
    frame(22, 22, 956, 956),
  ].join(''), grad('dusk', [[0, '#000'], [.55, '#1a0b2e'], [1, '#5a1c10']]));
}

/* OGLBricks: big odd pieces falling into a half-full well, in the game's look. */
{
  const u = 62, X = 190, Y = 260;
  const C = { r: '#ee8a8a', o: '#f2a878', y: '#ece98a', g: '#8fe896', t: '#86e6c0', c: '#86d8ec', v: '#c494ee', p: '#f286b8' };
  const block = (i, j, k) => rect(X + i * u + 2, Y + j * u + 2, u - 4, u - 4, C[k], 'rx="5"') + rect(X + i * u + 9, Y + j * u + 9, u - 18, 9, '#ffffff55', 'rx="3"');
  let s = rect(0, 0, 1000, 1000, '#121822') + rect(X, Y, 10 * u, 11 * u, '#181b2b', 'stroke="#9ab4cc" stroke-width="4"');
  s += range(9).map(i => rect(X + (i + 1) * u, Y, 1, 11 * u, '#ffffff12')).join('');
  const stack = ['..........', '..........', '..........', '..........', '..........', '..........', '..........',
    'p.......y.', 'ooo...v.yy', 'gttt.vvvcc', 'ggt.cccp.c'];
  stack.forEach((r, j) => [...r].forEach((k, i) => { if (k !== '.') s += block(i, j, k); }));
  const piece = (cells, x, y, k) => cells.map(([i, j]) => block(x + i, y + j, k)).join('');
  s += piece([[0, 0], [1, 0], [1, 1], [1, 2], [2, 2]], 0, 1, 'c');
  s += piece([[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]], 4, 0, 'r');
  s += piece([[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], 7, 2, 'v');
  s += piece([[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]], 3, 4, 'y');
  save('oglbricks', s);
}

/* Reversed: the room, its spikes and the little robot, above and below. */
{
  const spikes = (x, y, n, dir) => range(n).map(i => {
    const a = x + i * 46, tip = y + dir * 70;
    return `<path d="M${a} ${y}L${a + 23} ${tip}L${a + 46} ${y}z" fill="#fefdfb"/><path d="M${a + 11.5} ${y + dir * 35}L${a + 23} ${tip}L${a + 34.5} ${y + dir * 35}z" fill="#fe0302"/>`;
  }).join('');
  const slab = (x, y, w, h) => rect(x, y, w, h, '#ff96f2') + rect(x, y, w, h, 'url(#dots)', 'stroke="#f6fe48" stroke-width="5"');
  const bot = (x, y, flip, o = 1) => `<g transform="translate(${x} ${y}) scale(1 ${flip})" opacity="${o}" fill="#394457" stroke="#fff" stroke-width="12" stroke-linejoin="round">` +
    `<path d="M-52 -150h104l22 22v66l-22 22h-18v40h-68v-40h-18l-22-22v-66z"/><path d="M-32 -104h16M18 -104h16" stroke-width="18" stroke-linecap="round"/><path d="M-20 -20h40"/></g>`;
  const specks = range(120).map(i => rect((i * 379 + 71) % 1000, 320 + (i * 233 + 19) % 500, 7, 7, '#9fd8e0', `opacity="${.15 + (i % 6) / 12}"`)).join('');
  save('reversed', [
    rect(0, 0, 1000, 1000, '#394457'), specks,
    slab(-10, 250, 1020, 80), slab(-10, 860, 1020, 150),
    spikes(70, 330, 6, 1), spikes(560, 860, 8, -1),
    slab(330, 560, 340, 80),
    bot(230, 862, 1), bot(500, 562, 1, .25), bot(500, 640, -1),
    '<g fill="none" stroke="#f6fe48" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"><path d="M790 650V450M745 500l45-50 45 50"/><path d="M870 450v200M825 600l45 50 45-50"/></g>',
  ].join(''), '<pattern id="dots" width="34" height="34" patternUnits="userSpaceOnUse"><circle cx="9" cy="9" r="5" fill="#fd2aa1"/><circle cx="26" cy="26" r="5" fill="#fd2aa1"/></pattern>');
}

/* Shariks: the original sprites, tinted as the game tints them, tied by threads. */
{
  const A = 'shariks/public/assets/';
  const make = async (file, color) => {
    const s = await png(A + file);
    return uri(file, encodePng(s.width, s.height, color ? tint(s.data, COLORS[color]) : s.data));
  };
  const sprites = {};
  for (const c of ['white', 'green', 'blue', 'red']) sprites[c] = await make('0101sharik-tail.png', c);
  for (const c of ['green', 'blue', 'red']) sprites['head-' + c] = await make('0100sharik-head1.png', c);
  sprites.crazy = await make('0102sharik-crazy.png');
  const at = (k, x, y, d) => `<image href="${sprites[k]}" x="${x - d / 2}" y="${y - d / 2}" width="${d}" height="${d}" filter="url(#sh)"/>`;
  const thread = (a, b) => `<path d="M${a}L${b}" stroke="#fff" stroke-width="7" opacity=".85"/>`;
  const cluster = (color, head, balls) => {
    const links = balls.map(([x, y, from]) => thread(from === undefined ? head : balls[from].slice(0, 2), [x, y])).join('');
    return links + balls.map(([x, y]) => at(color, x, y, 76)).join('') + at('head-' + color, head[0], head[1], 150);
  };
  save('shariks', [
    img(A + '0050background.jpg', 0, 0, 1000, 1000, 'preserveAspectRatio="none"'),
    cluster('green', [430, 640], [[300, 540], [200, 620, 0], [130, 500, 1], [320, 770], [200, 830, 3], [500, 500], [620, 560, 5]]),
    cluster('blue', [790, 390], [[680, 320], [570, 380, 0], [890, 500], [860, 620, 2]]),
    cluster('red', [770, 800], [[630, 780], [520, 860, 0], [900, 720]]),
    at('crazy', 150, 320, 130), at('crazy', 640, 690, 100), at('white', 420, 330, 76), at('white', 90, 720, 76), at('white', 930, 280, 76),
  ].join(''));
}

/* Turkey Cooking Simulator: the roast behind the oven door (new drawing, game's colours). */
{
  const steam = x => `<path d="M${x} 445c-40-35 35-60 0-100s25-55 5-85" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round" opacity=".45"/>`;
  const leg = flip => `<g transform="translate(500 640) scale(${flip} 1)"><path d="M95 20C190-10 225 40 215 80l55-42" fill="none" stroke="#7a3f1c" stroke-width="66" stroke-linecap="round"/><path d="M100 22c70-18 110 6 112 40" fill="none" stroke="#c9732f" stroke-width="44" stroke-linecap="round"/><path d="M222 78l52-42" stroke="#f6ead0" stroke-width="30" stroke-linecap="round"/><circle cx="268" cy="22" r="20" fill="#f6ead0"/><circle cx="288" cy="42" r="20" fill="#f6ead0"/></g>`;
  save('turkey-cooking-simulator', [
    rect(0, 0, 1000, 1000, '#59453a'), range(11).map(i => rect(i * 96 + 20, 0, 4, 1000, '#7a5c45')).join(''),
    rect(70, 265, 860, 640, '#4a4a46', 'rx="36" filter="url(#sh)"'), rect(120, 315, 760, 505, 'url(#heat)', 'rx="22"'),
    rect(220, 850, 560, 26, '#d8aa55', 'rx="13"'),
    steam(380), steam(505), steam(625),
    '<ellipse cx="500" cy="758" rx="340" ry="55" fill="#d9d2c4"/><ellipse cx="500" cy="746" rx="300" ry="38" fill="#b9b0a0"/>',
    leg(1), leg(-1),
    '<ellipse cx="500" cy="610" rx="215" ry="145" fill="url(#skin)" stroke="#7a3f1c" stroke-width="12"/>',
    '<path d="M330 590c20-80 110-120 190-110" fill="none" stroke="#ffd59a" stroke-width="22" stroke-linecap="round" opacity=".6"/>',
    '<path d="M400 690c60 35 140 35 200 0" fill="none" stroke="#7a3f1c" stroke-width="10" stroke-linecap="round"/>',
    ...[[215, 735], [262, 760], [735, 762], [785, 735]].map(([x, y]) => circle(x, y, 27, '#c9443c')),
    ...[[305, 768], [690, 772], [180, 752], [825, 752]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="34" ry="16" fill="#5f8f3a"/>`),
  ].join(''), '<radialGradient id="heat" cx="50%" cy="60%" r="65%"><stop offset="0" stop-color="#c2621f"/><stop offset=".6" stop-color="#4a2312"/><stop offset="1" stop-color="#15100e"/></radialGradient>' +
    '<radialGradient id="skin" cx="42%" cy="32%" r="75%"><stop offset="0" stop-color="#f0a852"/><stop offset=".6" stop-color="#bd672a"/><stop offset="1" stop-color="#86421c"/></radialGradient>');
}

/* Wok: its crumpled-paper pictures (pure blue is transparent) juggled over the fire. */
{
  const A = 'wok/public/assets/original/images/';
  const cut = {};
  for (const n of ['ball_r15', 'ball_g15', 'ball_b15', 'panv', 'panh', 'fire']) {
    const s = await png(A + n + '.png');
    const data = Uint8ClampedArray.from(s.data);
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = data.subarray(i, i + 3);
      if ((b > 180 && r < 90 && g < 90) || (r > 200 && g < 40 && b < 40 && n.startsWith('ball'))) data[i + 3] = 0;
    }
    cut[n] = uri(n + '.png', encodePng(s.width, s.height, data));
  }
  const at = (n, x, y, w, h = w, a = 0, extra = 'filter="url(#sh)"') =>
    `<image href="${cut[n]}" x="${x}" y="${y}" width="${w}" height="${h}" transform="rotate(${a} ${x + w / 2} ${y + h / 2})" preserveAspectRatio="none" ${extra}/>`;
  const path = '<g fill="none" stroke="#fff" stroke-width="7" stroke-dasharray="4 26" stroke-linecap="round" opacity=".55"><path d="M330 600C250 300 130 300 130 420"/><path d="M500 570C500 240 640 250 670 330"/><path d="M640 610C720 420 860 410 870 520"/></g>';
  save('wok', [
    rect(0, 0, 1000, 1000, 'url(#night)'), path,
    at('fire', 215, 760, 250, 190, -6), at('fire', 535, 760, 250, 190, 6), at('fire', 375, 745, 250, 200),
    at('panv', 180, 540, 130, 130, -28), at('panv', 245, 650, 130, 130, -12),
    ...range(3).map(i => at('panh', 340 + i * 107, 690, 110, 110)),
    at('panv', 625, 650, 130, 130, 12), at('panv', 690, 540, 130, 130, 28),
    at('ball_b15', 350, 560, 135, 135, -10), at('ball_r15', 495, 570, 130, 130, 14),
    at('ball_g15', 610, 300, 145, 145, 12), at('ball_r15', 70, 390, 140, 140, -15), at('ball_b15', 800, 480, 125, 125, 18),
  ].join(''), '<radialGradient id="night" cx="50%" cy="95%" r="90%"><stop offset="0" stop-color="#6b2a10"/><stop offset=".45" stop-color="#1d100c"/><stop offset="1" stop-color="#050507"/></radialGradient>');
}
/* Katchit: its own tiles and sprites, the player below, the penguin above and the rings between. */
{
  const A = 'katchit/public/assets/';
  const map = ['11000111', '10010001', '00110100', '00000100', '00010000', '10000100', '10000010', '00000000'];
  // One frame of a strip of 32, centred on a square of the board (125 pixels each).
  const sprite = (name, frame, col, row, extra = 'filter="url(#sh)"') => {
    const b = read(A + name + '.png'), W = b.readUInt32BE(16), H = b.readUInt32BE(20), w = W / 32;
    const s = 125 / 32;
    return `<g ${extra}>${sheet(A + name + '.png', [frame * w, 0, w, H], [W, H], (col + .5) * 125 - w * s / 2, (row + .5) * 125 - H * s / 2, w * s, H * s, PX)}</g>`;
  };
  save('katchit', [
    ...map.flatMap((line, y) => [...line].map((c, x) => img(A + (c === '1' ? 'water' : 'land') + '.png', x * 125, y * 125, 125, 125, PX))),
    sprite('penguin', 0, 4, 2), sprite('orange', 2, 1, 3), sprite('blue', 14, 6, 3), sprite('yellow', 6, 6, 5),
    sprite('bonus2', 0, 1, 5), sprite('target', 0, 3, 5), sprite('player', 0, 3, 6),
  ].join(''));
}
/* Overdose: the logo of its title picture over a row of its own blocks, set out
   as one click leaves them: the four cells around the pointer, not the middle. */
{
  const A = 'overdose/public/assets/gfx/';
  const rgba = ({ width, height, pixels }, palette, clear) => {
    const out = new Uint8ClampedArray(width * height * 4);
    pixels.forEach((c, i) => out.set([...palette[c], clear(i, c) ? 0 : 255], i * 4));
    return 'data:image/png;base64,' + encodePng(width, height, out).toString('base64');
  };
  // The logo: what is left after taking away the blue that reaches the edges.
  const title = readPicture(read(A + 'lastintro7'));
  const colours = readPalette(read(A + 'lastintro7.pal'));
  const { width: W, height: H } = title;
  const blue = (i) => { const [r, g] = colours[title.pixels[i]]; return r === 0 && g === 0 && colours[title.pixels[i]][2] > 0; };
  const outside = new Uint8Array(W * H);
  const next = range(W * H).filter((i) => i % W === 0 || i % W === W - 1 || i < W || i >= W * (H - 1));
  while (next.length) {
    const i = next.pop();
    if (i < 0 || i >= W * H || outside[i] || !blue(i)) continue;
    outside[i] = 1;
    next.push(i - W, i + W);
    if (i % W) next.push(i - 1);
    if (i % W < W - 1) next.push(i + 1);
  }
  const inside = range(W * H).filter((i) => !outside[i]);
  const xs = inside.map((i) => i % W), ys = inside.map((i) => Math.floor(i / W));
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs) + 1, Math.min(...ys), Math.max(...ys) + 1];
  const scale = 920 / (x1 - x0);
  const logo = `<svg x="40" y="${280 - (y1 - y0) * scale / 2}" width="920" height="${(y1 - y0) * scale}" viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}">`
    + `<image href="${rgba(title, colours, (i) => outside[i])}" width="${W}" height="${H}" ${PX}/></svg>`;

  const shapes = readShapes(read(A + 'blocks7.shp'));
  const palette = readPalette(read(A + 'game.pal'));
  const board = ['0003000', '3210123', '0003000'];
  const size = 128, left = (1000 - 7 * size) / 2, top = 510;
  const block = (n, x, y) => `<image href="${rgba(shapes[n], palette, () => false)}" x="${left + x * size}" y="${top + y * size}" width="${size}" height="${size}" ${PX}/>`;
  save('overdose', [
    rect(0, 0, 1000, 1000, 'url(#night)'), logo,
    `<g filter="url(#sh)">${rect(left - 14, top - 14, 7 * size + 28, 3 * size + 28, '#000')}`,
    ...board.flatMap((line, y) => [...line].map((c, x) => block(Number(c), x, y))),
    block(36, 3, 1), '</g>',
  ].join(''), grad('night', [[0, '#000022'], [.3, '#0000bb'], [1, '#000022']]));
}
/* Grugnetto's Tarot: the three oudlers, with Grugnetto as the Excuse. A new drawing, not the game's cards. */
{
  const INK = '#1b1b22', CREAM = '#fbf6e6', GOLD = '#d4a93c', RED = '#d0342c', BLUE = '#2759a8', YELLOW = '#f0c330';
  const line = (width) => `stroke="${INK}" stroke-width="${width}" stroke-linejoin="round"`;
  const star = (x, y, outer, inner, points) => `<polygon fill="${GOLD}" ${line(4)} points="${range(points * 2).map((i) => {
    const a = (i * Math.PI) / points - Math.PI / 2, d = i % 2 ? inner : outer;
    return `${(x + d * Math.cos(a)).toFixed(1)},${(y + d * Math.sin(a)).toFixed(1)}`;
  }).join(' ')}"/>`;
  // A card centred on x,y, its mark in two opposite corners.
  const card = (x, y, turn, w, h, mark, inside) => `<g transform="translate(${x} ${y}) rotate(${turn})" filter="url(#sh)">`
    + rect(-w / 2, -h / 2, w, h, CREAM, `rx="24" ${line(7)}`)
    + rect(-w / 2 + 18, -h / 2 + 18, w - 36, h - 36, 'none', `rx="14" stroke="${GOLD}" stroke-width="6"`)
    + [0, 180].map((r) => `<g transform="rotate(${r})">${rect(-w / 2 + 26, -h / 2 + 26, 92, 76, CREAM)}`
      + `<text x="${-w / 2 + 72}" y="${-h / 2 + 90}" text-anchor="middle" font-family="Georgia, serif" font-weight="bold" font-size="66" fill="${INK}">${mark}</text></g>`).join('')
    + `${inside}</g>`;

  const leaves = range(34).map((i) => {
    const a = (i / 34) * Math.PI * 2;
    const turn = (Math.atan2(138 * Math.cos(a), -92 * Math.sin(a)) * 180) / Math.PI + (i % 2 ? 24 : -24);
    return `<ellipse rx="24" ry="10" fill="${i % 2 ? '#2f7d46' : '#4a9a58'}" ${line(3)} transform="translate(${(92 * Math.cos(a)).toFixed(1)} ${(138 * Math.sin(a)).toFixed(1)}) rotate(${turn.toFixed(1)})"/>`;
  }).join('');
  const world = leaves + star(0, 0, 74, 34, 8) + circle(0, 0, 22, RED, line(4));

  const wand = (colour, width) => `<line x1="-78" y1="118" x2="44" y2="-42" stroke="${colour}" stroke-width="${width}" stroke-linecap="round"/>`;
  const juggler = wand(INK, 22) + wand('#8a5a2b', 12) + star(60, -64, 50, 20, 5)
    + circle(-62, -78, 28, RED, line(5)) + circle(10, -140, 24, BLUE, line(5)) + circle(72, 56, 30, YELLOW, line(5));

  const path = (d, fill, width = 6) => `<path d="${d}" fill="${fill}" ${line(width)}/>`;
  const stroke = (d, width) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${width}" stroke-linecap="round"/>`;
  const bell = (x, y) => circle(x, y, 19, GOLD, line(5)) + circle(x, y + 7, 4, INK);
  const cap = path('M-86 0 C-96 -70 -132 -86 -150 -22 C-150 -112 -84 -140 -30 -6 Z', RED)
    + path('M86 0 C96 -70 132 -86 150 -22 C150 -112 84 -140 30 -6 Z', BLUE)
    + path('M-44 -4 C-42 -92 -14 -142 40 -150 C6 -116 30 -76 44 -4 Z', YELLOW)
    + bell(-150, -18) + bell(150, -18) + bell(44, -152)
    + `<path d="M-92 -8 Q0 -30 92 -8 L88 26 Q0 6 -88 26 Z" fill="${INK}"/>`;
  const pig = path('M-118 112 L-96 190 L-52 138 L-28 210 L0 146 L28 210 L52 138 L96 190 L118 112 Z', RED)
    + [[-96, 192], [-28, 212], [28, 212], [96, 192]].map(([x, y]) => circle(x, y, 11, GOLD, line(4))).join('')
    + path('M-104 -34 Q-176 -44 -156 36 Q-120 40 -86 16 Z', '#f08aa4')
    + path('M104 -34 Q176 -44 156 36 Q120 40 86 16 Z', '#f08aa4')
    + circle(0, 34, 118, '#f8adbf', line(7))
    + circle(-44, -4, 15, INK) + circle(-39, -9, 5, '#fff') + stroke('M26 -2 Q44 -20 62 -2', 9)
    + `<ellipse cx="0" cy="56" rx="62" ry="44" fill="#f08aa4" ${line(6)}/>`
    + [-22, 22].map((x) => `<ellipse cx="${x}" cy="54" rx="11" ry="19" fill="#8c2f4b"/>`).join('')
    + stroke('M-48 112 Q0 146 48 112', 8)
    + `<g transform="translate(0 -74)">${cap}</g>`;

  save('grugnettos-tarot', [
    rect(0, 0, 1000, 1000, 'url(#felt)'),
    card(245, 640, -15, 300, 500, '1', juggler),
    card(755, 640, 15, 300, 500, '21', world),
    card(500, 600, 0, 320, 540, '★', `<g transform="translate(0 -14) scale(.8)">${pig}</g>`),
  ].join(''), '<radialGradient id="felt" cx=".5" cy=".62" r=".65"><stop offset="0" stop-color="#2d7a4c"/>'
    + '<stop offset=".62" stop-color="#1c4d35"/><stop offset="1" stop-color="#123323"/></radialGradient>');
}
/* XRot: a corner of course 1, turned, with the ball and the original title plate, on the new Mars background.
   The pictures are the game's, doubled twice with Scale2x so that they do not look grainy. */
{
  // EPX / Scale2x; -1 is no colour
  const scale2x = (px, w, h) => {
    const out = new Int32Array(w * h * 4);
    const at = (x, y) => px[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = at(x, y), a = at(x, y - 1), b = at(x + 1, y), c = at(x - 1, y), d = at(x, y + 1);
        const e = [c === a && c !== d && a !== b ? a : p, a === b && a !== c && b !== d ? b : p,
          d === c && d !== b && c !== a ? c : p, b === d && b !== a && d !== c ? d : p];
        e.forEach((v, i) => { out[(2 * y + (i >> 1)) * w * 2 + 2 * x + (i & 1)] = v; });
      }
    }
    return out;
  };
  const picture = (px, w, h) => {
    const rgba = new Uint8Array(w * h * 64);
    scale2x(scale2x(px, w, h), w * 2, h * 2).forEach((v, i) => {
      if (v >= 0) rgba.set([v >> 16, (v >> 8) & 255, v & 255, 255], i * 4);
    });
    return uri('.png', encodePng(w * 4, h * 4, rgba));
  };
  const image = (href, x, y, w, h, extra = '') => `<image href="${href}" x="${x}" y="${y}" width="${w}" height="${h}" ${extra}/>`;

  const pictures = Object.fromEntries(Object.entries(xrotPixmaps).map(([name, p]) => [name, xrotDecode(p)]));
  const map = xrotCourse(xrotCourses, xrotWalls(pictures), 1, () => 0);
  const SIDE = 230; // around the start of the course, at 100,100
  const corner = new Int32Array(SIDE * SIDE).fill(-1);
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      const mx = 100 - SIDE / 2 + x, my = 100 - SIDE / 2 + y;
      if (mx >= 0 && my >= 0 && map[my * 1024 + mx]) corner[y * SIDE + x] = map[my * 1024 + mx];
    }
  }
  const title = Int32Array.from(pictures.title.px, (v) => v || -1);

  save('xrot', image(uri('xrot/tools/backgrounds/mars.jpg'), 0, 0, 1000, 1000, 'preserveAspectRatio="xMidYMid slice"')
    + `<g transform="translate(500 620) rotate(24)" filter="url(#sh)">${image(picture(corner, SIDE, SIDE), -575, -575, 1150, 1150)}</g>`
    // the ball's outline is cut round: 16 pixels are too few for it at this size
    + `<g filter="url(#sh)"><g clip-path="url(#ball)">${image(picture(Int32Array.from(pictures.ball.px), 16, 16), 440, 560, 120, 120)}</g></g>`
    + image(picture(title, 200, 100), 110, 40, 780, 390, 'filter="url(#sh)"'),
    '<clipPath id="ball"><circle cx="500" cy="620" r="56"/></clipPath>');
}
/* nPush: the drawing of the original title screen, character by character, in the brown of a text console. */
{
  const indent = Math.min(...npushLogo.map((l) => l.search(/\S/)));
  const esc = (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c);
  save('npush', rect(0, 0, 1000, 1000, '#000') + npushLogo.map((line, i) => [...line.slice(indent)].map((c, x) => (c === ' ' ? ''
    : `<text x="${42 + x * 14}" y="${290 + i * 32}" text-anchor="middle" font-family="Consolas, 'DejaVu Sans Mono', monospace" font-weight="bold" font-size="27" fill="#d48a26">${esc(c)}</text>`)).join('')).join(''));
}
/* SourGumdropK: a small Kakuro of our own, drawn in the colours of the program, and the sweet of its name, redrawn
   large from the program's icon. */
{
  const TEAL = '#99cccc';
  const INK = '#14141c';
  const text = (x, y, size, body, fill = INK) =>
    `<text x="${x}" y="${y}" text-anchor="middle" font-family="'Courier New', Courier, monospace" font-weight="bold" font-size="${size}" fill="${fill}">${body}</text>`;
  const bevel = (x, y, s, fill) =>
    rect(x, y, s, s, fill) +
    `<path d="M${x} ${y + s} V${y} H${x + s} L${x + s - 6} ${y + 6} H${x + 6} V${y + s - 6} Z" fill="#fff" opacity=".75"/>` +
    `<path d="M${x + s} ${y} V${y + s} H${x} L${x + 6} ${y + s - 6} H${x + s - 6} V${y + 6} Z" fill="#000" opacity=".35"/>`;
  const clue = (x, y, s, down, across) =>
    bevel(x, y, s, TEAL) +
    (down || across ? `<path d="M${x + 6} ${y + 6} L${x + s - 6} ${y + s - 6}" stroke="#4d8080" stroke-width="4"/>` : '') +
    (down ? text(x + s * 0.3, y + s * 0.8, s * 0.26, down) : '') +
    (across ? text(x + s * 0.7, y + s * 0.38, s * 0.26, across) : '');
  const answer = (x, y, s, d) => bevel(x, y, s, '#fff') + text(x + s / 2, y + s * 0.72, s * 0.62, d);
  const pad = (x, y, s, shown, marked = {}) =>
    bevel(x, y, s, '#fff') +
    range(9)
      .map((i) => {
        const d = i + 1;
        const cx = x + s * (0.2 + 0.3 * (i % 3));
        const cy = y + s * (0.2 + 0.3 * Math.floor(i / 3));
        if (!shown.includes(d)) return '';
        return (marked[d] ? rect(cx - s * 0.12, cy - s * 0.12, s * 0.24, s * 0.24, marked[d]) : '') + text(cx, cy + s * 0.07, s * 0.22, d);
      })
      .join('');

  // 5 by 5, a small puzzle of our own: every strip adds up and repeats no digit
  const board = (x0, y0, s) => {
    const at = (c, r) => [x0 + c * s, y0 + r * s, s];
    return [
      clue(...at(0, 0)), clue(...at(1, 0), 16), clue(...at(2, 0), 25), clue(...at(3, 0)), clue(...at(4, 0)),
      clue(...at(0, 1), 0, 16), answer(...at(1, 1), 7), answer(...at(2, 1), 9), clue(...at(3, 1), 6), clue(...at(4, 1), 8),
      clue(...at(0, 2), 0, 19), answer(...at(1, 2), 9), pad(...at(2, 2), [5, 7, 8], { 7: '#ff0000' }), answer(...at(3, 2), 1), answer(...at(4, 2), 2),
      clue(...at(0, 3)), clue(...at(1, 3), 0, 17), pad(...at(2, 3), [6, 8, 9], { 8: '#ffc0cb' }), answer(...at(3, 3), 3), answer(...at(4, 3), 6),
      clue(...at(0, 4)), clue(...at(1, 4), 0, 3), pad(...at(2, 4), [1, 2]), pad(...at(3, 4), [1, 2]), clue(...at(4, 4)),
    ].join('');
  };

  const gumdrop = (cx, base, w) => {
    const h = w * 0.92;
    const dome = `M${cx - w / 2} ${base} C${cx - w / 2} ${base - h * 0.55} ${cx - w * 0.34} ${base - h} ${cx} ${base - h} C${cx + w * 0.34} ${base - h} ${cx + w / 2} ${base - h * 0.55} ${cx + w / 2} ${base} C${cx + w * 0.3} ${base + h * 0.14} ${cx - w * 0.3} ${base + h * 0.14} ${cx - w / 2} ${base} Z`;
    let seed = 7;
    const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const sugar = range(230)
      .map(() => circle(cx - w / 2 + next() * w, base - h + next() * h * 1.1, 2.5 + next() * 4.5, '#fff', `opacity="${(0.25 + next() * 0.65).toFixed(2)}"`))
      .join('');
    return (
      `<g filter="url(#sh)"><path d="${dome}" fill="url(#jelly)" stroke="${INK}" stroke-width="8"/></g>` +
      `<clipPath id="drop"><path d="${dome}"/></clipPath><g clip-path="url(#drop)">${sugar}</g>` +
      `<ellipse cx="${cx - w * 0.17}" cy="${base - h * 0.68}" rx="${w * 0.1}" ry="${w * 0.17}" fill="#fff" opacity=".5" transform="rotate(30 ${cx - w * 0.17} ${base - h * 0.68})"/>`
    );
  };
  const jelly = '<radialGradient id="jelly" cx=".42" cy=".35" r=".75"><stop offset="0" stop-color="#ff8a80"/><stop offset=".45" stop-color="#e8303c"/><stop offset="1" stop-color="#8e0f22"/></radialGradient>';

  save('sourgumdropk', rect(0, 0, 1000, 1000, '#2f5d62')
    + `<g transform="rotate(-6 500 580)" filter="url(#sh)">${board(190, 270, 124)}</g>`
    + gumdrop(785, 865, 320), jelly);
}
// Xawele: the whole board of twelve holes across the square, a new drawing in the colours of the script, the seeds laid
// out as it lays them.
{
  const hole = (x, y, r, rim = '#000') => circle(x, y, r * 0.9, 'url(#pit)', `stroke="${rim}" stroke-width="${r * 0.2}"`);
  const seed = (x, y, r) => circle(x, y, r, 'url(#seed)', `stroke="#e01818" stroke-width="${r * 0.13}" filter="url(#small)"`);
  const six = [[-1, -1], [-1, 1], [-1, 0], [1, -1], [1, 1], [1, 0]];
  const places = {
    1: [[0, 0]], 2: [[0, -1], [0, 1]], 3: [[0, -1], [0, 0], [0, 1]], 4: [[-1, -1], [-1, 1], [1, -1], [1, 1]],
    5: [[-1, -1], [-1, 1], [1, -1], [1, 1], [0, 0]], 6: six, 9: [...six, [0, 1], [0, -1], [0, 0]],
  };
  const seeds = (x, y, r, n) => places[n].map(([dx, dy]) => seed(x + dx * r * 0.36, y + dy * r * 0.36, r * 0.155)).join('');
  // more than nine: the pattern of nine with the number in a box
  const fill = (x, y, r, n) => n <= 9 ? seeds(x, y, r, n) : seeds(x, y, r, 9)
    + rect(x - r * 0.24, y - r * 0.2, r * 0.48, r * 0.4, '#fff', `stroke="#e01818" stroke-width="${r * 0.025}"`)
    + `<text x="${x}" y="${y + r * 0.115}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="${r * 0.32}" fill="#e01818">${n}</text>`;
  const x = i => 120 + i * 152;
  const defs = '<filter id="small" x="-60%" y="-60%" width="220%" height="240%"><feDropShadow dx="2" dy="6" stdDeviation="4" flood-opacity=".55"/></filter>'
    + '<radialGradient id="seed" cx=".38" cy=".34" r=".72"><stop offset="0" stop-color="#e4ffe0"/><stop offset=".55" stop-color="#98fb98"/><stop offset="1" stop-color="#4fbe57"/></radialGradient>'
    + '<radialGradient id="pit" cx=".5" cy=".58" r=".6"><stop offset="0" stop-color="#b4623a"/><stop offset=".7" stop-color="#a0522d"/><stop offset="1" stop-color="#6e3418"/></radialGradient>'
    + grad('wood', [[0, '#e58231'], [0.5, '#d2691e'], [1, '#a95112']]);
  save('xawele', rect(0, 0, 1000, 1000, '#2b1a10')
    + '<g transform="rotate(-30 500 565)">'
    + rect(24, 395, 952, 340, 'url(#wood)', 'rx="60" stroke="#5c2a08" stroke-width="8" filter="url(#sh)"')
    + range(6).map(i => hole(x(i), 485, 76) + hole(x(i), 645, 76, i === 4 ? '#fff' : '#000')).join('')
    + [4, 1, 6, 2, 5, 3].map((n, i) => fill(x(i), 485, 76, n)).join('')
    + [1, 12, 3, 4, 2, 5].map((n, i) => fill(x(i), 645, 76, n)).join('')
    + '</g>', defs);
}
// Hnefatafl: the king besieged, on a 7×7 board turned by forty-five degrees, a new drawing in the colours of the original
// pieces and squares.
{
  const line = (x1, y1, x2, y2, w) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#000" stroke-width="${w}"/>`;
  const cx = 500, cy = 568, cell = 71, side = cell * 7, u = cell * Math.SQRT2 / 2;
  const x0 = cx - side / 2, y0 = cy - side / 2;
  const p = (i, j) => [cx + (i - j) * u, cy + (i + j) * u];
  const stone = (x, y, r, fill) => circle(x, y, r, `url(#${fill})`, 'filter="url(#pc)"');
  const men = (list, fill) => list.map(([i, j]) => stone(...p(i, j), 31, fill)).join('');
  const whites = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const blacks = [[-3, 0], [-3, -1], [-3, 1], [3, 0], [3, -1], [3, 1], [0, -3], [-1, -3], [1, -3], [0, 3], [-1, 3], [1, 3], [-2, 0], [2, 0], [0, -2], [0, 2]];
  const king = stone(cx, cy, 44, 'white') + line(cx, cy - 46, cx, cy + 46, 9) + line(cx - 46, cy, cx + 46, cy, 9);
  const defs = '<filter id="pc" x="-40%" y="-40%" width="180%" height="190%"><feDropShadow dx="4" dy="8" stdDeviation="6" flood-opacity=".55"/></filter>'
    + '<radialGradient id="white" cx=".38" cy=".34" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#f4f4f4"/><stop offset="1" stop-color="#bdbdbd"/></radialGradient>'
    + '<radialGradient id="black" cx=".36" cy=".3" r=".75"><stop offset="0" stop-color="#5a5a5a"/><stop offset=".45" stop-color="#161616"/><stop offset="1" stop-color="#000"/></radialGradient>'
    + grad('wood', [[0, '#a86d0a'], [0.5, '#8e5900'], [1, '#714600']], 'x1="0" y1="0" x2="1" y2="1"');
  save('hnefatafl', rect(0, 0, 1000, 1000, '#21170a')
    + `<g transform="rotate(45 ${cx} ${cy})">` + rect(x0, y0, side, side, 'url(#wood)', 'filter="url(#sh)"')
    + range(8).map(i => line(x0 + i * cell, y0, x0 + i * cell, y0 + side, 4) + line(x0, y0 + i * cell, x0 + side, y0 + i * cell, 4)).join('')
    + '</g>' + men(blacks, 'black') + men(whites, 'white') + king, defs);
}
// Space Logic Adventure: a new drawing in the colours of the game. The astronaut runs for the ship while the tiles
// behind them fall away.
{
  const poly = (points, fill) => `<polygon points="${points.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="${fill}"/>`;
  let seed = 7;
  const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const sky = rect(0, 0, 1000, 1000, 'url(#space)')
    + range(30).map((i) => {
      const o = -1000 + i * 100;
      return `<path d="M0 ${o} L1000 ${o + 700} M0 ${o + 700} L1000 ${o}" stroke="#7da0b8" stroke-opacity=".07" stroke-width="2" fill="none"/>`;
    }).join('')
    + range(70).map(() => `<circle cx="${(random() * 1000).toFixed()}" cy="${(random() * 1000).toFixed()}" r="${(random() * 2.4 + 0.6).toFixed(1)}" fill="#cfe9ff" opacity="${(random() * 0.6 + 0.2).toFixed(2)}"/>`).join('');
  // An isometric tile: (cx, cy) is the middle of its top, a half its width.
  const tile = (cx, cy, a, opacity = 1, extra = '') => {
    const b = a * 0.7, h = a * 0.22;
    const top = [[cx, cy - b], [cx + a, cy], [cx, cy + b], [cx - a, cy]];
    const inner = (k) => top.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]);
    const lines = range(5).map((i) => {
      const t = (i + 1) / 6;
      return `<path d="M${(cx - a * 0.74 + a * 0.74 * t).toFixed(1)} ${(cy - b * 0.74 * t).toFixed(1)} l${(a * 0.74).toFixed(1)} ${(b * 0.74).toFixed(1)}" stroke="#eef6ff" stroke-opacity=".45" stroke-width="${(a * 0.02).toFixed(1)}"/>`;
    }).join('');
    return `<g opacity="${opacity}" ${extra}>`
      + poly([top[3], top[2], [cx, cy + b + h], [cx - a, cy + h]], '#b5432a')
      + poly([top[2], top[1], [cx + a, cy + h], [cx, cy + b + h]], '#f0683f')
      + poly(top, '#f0683f') + poly(inner(0.9), '#f6f8fa') + poly(inner(0.74), '#8e9ca6') + lines + '</g>';
  };
  // A blocky astronaut in violet with the feet at (x, y).
  const astronaut = (x, y, s) => {
    const box = (cx, cy, w, d, h, up, front, side) => {
      const t = d * 0.7;
      return poly([[cx - w, cy - h], [cx - w + d, cy - h - t], [cx + w + d, cy - h - t], [cx + w, cy - h]], up)
        + poly([[cx - w, cy - h], [cx + w, cy - h], [cx + w, cy], [cx - w, cy]], front)
        + poly([[cx + w, cy - h], [cx + w + d, cy - h - t], [cx + w + d, cy - t], [cx + w, cy]], side);
    };
    return `<g transform="translate(${x} ${y}) scale(${s})">`
      + '<ellipse cx="10" cy="0" rx="62" ry="17" fill="#000" opacity=".35"/>'
      + box(-20, -2, 14, 18, 46, '#c955b8', '#a83f9a', '#7d2a74') + box(22, -2, 14, 18, 46, '#c955b8', '#a83f9a', '#7d2a74')
      + box(2, -46, 40, 30, 62, '#e27ad2', '#c04fb0', '#8d3383')
      + box(-50, -62, 9, 14, 46, '#e27ad2', '#b0479f', '#7d2a74') + box(54, -62, 9, 14, 46, '#e27ad2', '#b0479f', '#7d2a74')
      + box(2, -110, 48, 38, 78, '#f4a5e6', '#d965c8', '#9c3c90')
      + '<rect x="-32" y="-175" width="68" height="44" rx="10" fill="#1a3344"/><rect x="-27" y="-170" width="58" height="34" rx="8" fill="#32c8ff"/>'
      + '<path d="M-20 -163 h20 l-16 20 h-4z" fill="#d9f6ff" opacity=".85"/>'
      + '<rect x="-14" y="-92" width="32" height="20" rx="4" fill="#7d2a74"/><circle cx="-6" cy="-82" r="4" fill="#32c8ff"/><circle cx="8" cy="-82" r="4" fill="#ffd34d"/>'
      + '</g>';
  };
  // A small white and blue ship, centred at (x, y).
  const ship = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">`
    + '<ellipse cx="0" cy="62" rx="130" ry="30" fill="#000" opacity=".35"/>'
    + poly([[-150, 30], [-40, -10], [10, 30], [-70, 75]], '#3f6fb5') + poly([[40, -70], [150, -105], [110, -30], [50, -10]], '#3f6fb5')
    + poly([[-100, 45], [60, -75], [125, -80], [120, -30], [-40, 75]], '#e9eef4')
    + poly([[-100, 45], [-40, 75], [-40, 95], [-105, 62]], '#9aa8b8') + poly([[-40, 75], [120, -30], [120, -8], [-40, 95]], '#b9c5d3')
    + poly([[-30, 2], [40, -50], [80, -45], [10, 14]], '#2b4f86') + poly([[-18, 0], [38, -42], [60, -40], [6, 4]], '#32c8ff')
    + poly([[60, -75], [120, -125], [125, -80]], '#2b4f86') + poly([[-150, 30], [-70, 75], [-70, 86], [-150, 42]], '#2b4f86')
    + '</g>';

  const step = (i) => [110 + i * 98, 880 - i * 68.6];
  // The tiles that fall, the farthest drawn last: how far down, how much is left, how it has turned.
  const falling = [[3, 0, 0.85, 0], [2, 16, 0.62, -5], [1, 40, 0.4, 9], [0, 70, 0.22, -14]].map(([i, drop, left, turn]) => {
    const [x, y] = step(i);
    return tile(x, y + drop, 98, left, turn ? `transform="rotate(${turn} ${x} ${y + drop})"` : '');
  }).join('');
  save('space-logic-adventure', sky + falling + [7, 6, 5, 4].map((i) => tile(...step(i), 98)).join('')
    + ship(step(7)[0] + 6, step(7)[1] - 62, 0.92) + astronaut(step(4)[0] - 8, step(4)[1] + 8, 1.28),
  '<radialGradient id="space" cx=".5" cy=".55" r=".75"><stop offset="0" stop-color="#2c4152"/><stop offset="1" stop-color="#121a22"/></radialGradient>');
}
/* Senken: a block of town made up for the cover, drawn by the game's own map renderer at the pictures' full
   size, on a slab of earth against the sky. The slab, the sky and the clouds are new. */
{
  const data = 'senken/public/data/';
  const text = (p) => read(data + p).toString('latin1');
  const server = new SenkenServer({ tilesData: text('img/tiles.data'), games: { 'growcity.game': text('games/growcity.game') }, seed: 1 });
  server.command('login player x');
  server.command('selectgame growcity.game');
  const { tiles, objects } = server;
  const pictures = await new SenkenPictures(tiles.shapes).load((file) => new Uint8Array(read(data + 'img/' + file)));

  // nine squares by nine, with room around them for what rises above the ground
  const PAD = 6, SIDE = 9 + 2 * PAD, W = SIDE * 128 + 200, H = SIDE * 64 + 900;
  const map = new SenkenMap(tiles, objects, SIDE, SIDE, objects.emptyObj);
  const put = (what, x, y) => map.setType(x + PAD, y + PAD, objects.byName(what), true);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) put(x === 4 || y === 4 ? 'Road' : 'Grassland', x, y);
  for (const [what, ...at] of [
    ['Hospital', 0, 0], ['Police', 2, 0], ['FireStation', 0, 2], ['MiniSchool', 2, 2],
    ['Apartment3', 5, 0], ['Apartment3', 7, 0], ['Office2', 5, 2], ['Apartment2', 6, 2], ['Apartment', 7, 2],
    ['Office', 5, 3], ['Restaurant', 6, 3], ['Trees', 8, 2], ['Office2', 8, 3],
    ['Park', 0, 5], ['Pool', 2, 5], ['House2', 3, 5], ['House', 3, 6], ['Rowhouse', 0, 7], ['SingleHouse', 1, 7],
    ['Sfhouses', 2, 7], ['Trees', 3, 7], ['House', 0, 8], ['Trees', 1, 8], ['House2', 2, 8], ['SingleHouse', 3, 8],
    ['School', 5, 5], ['House', 7, 5], ['SingleHouse', 8, 5], ['Gas', 7, 6], ['House2', 8, 6], ['Rowhouse', 5, 7],
    ['Restaurant', 6, 7], ['Trees', 7, 7], ['House', 8, 7], ['Trees', 5, 8], ['Sfhouses', 6, 8],
    ['SingleHouse', 7, 8], ['Trees', 8, 8],
  ]) put(what, ...at);
  // the squares around the block draw nothing
  const seen = Object.create(tiles);
  seen.picture = (obj, ...rest) => (obj === objects.emptyObj ? null : tiles.picture(obj, ...rest));
  // drawn on black and on white, so that the difference gives what is transparent
  const [black, white] = [0, 255].map((ground) => {
    const screen = new SenkenScreen(map, W, H);
    screen.zoom(1);
    screen.moveTo(-100, -500);
    const frame = new SenkenFrame(W, H);
    frame.clear = () => { frame.data.fill(ground); for (let i = 3; i < frame.data.length; i += 4) frame.data[i] = 255; };
    const line = frame.line.bind(frame);
    // the owners' outlines are the only lines that are not level: left out
    frame.line = (x1, y1, x2, y2, ...rest) => { if (y1 === y2) line(x1, y1, x2, y2, ...rest); };
    senkenDraw(frame, screen, seen, pictures);
    return frame.data;
  });
  const out = new Uint8ClampedArray(W * H * 4);
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, a = 255 - (white[i] - black[i]);
      if (a <= 0) continue;
      for (let c = 0; c < 3; c++) out[i + c] = Math.round((black[i + c] * 255) / a);
      out[i + 3] = a;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1);
    }
  }
  const tw = x1 - x0, th = y1 - y0, cut = new Uint8ClampedArray(tw * th * 4);
  for (let y = 0; y < th; y++) cut.set(out.subarray(((y0 + y) * W + x0) * 4, ((y0 + y) * W + x1) * 4), y * tw * 4);

  // the ground's front corner, at (cx, front), is the lowest point of the drawing
  const cx = 500, front = 800, wide = 990;
  const s = wide / (9 * 128), half = wide / 2, tall = wide / 4, deep = wide * 0.055;
  const left = [cx - half, front - tall], right = [cx + half, front - tall], back = front - 2 * tall;
  const edge = 'stroke="#14141c" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';
  const cloud = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})" fill="#fff" opacity=".85"><ellipse cx="0" cy="0" rx="70" ry="28"/><ellipse cx="-28" cy="-18" rx="38" ry="28"/><ellipse cx="26" cy="-24" rx="44" ry="32"/></g>`;

  save('senken', rect(0, 0, 1000, 1000, 'url(#sky)')
    + cloud(110, 330, 1) + cloud(880, 290, 0.8) + cloud(930, 820, 1.1) + cloud(70, 760, 0.7)
    + `<ellipse cx="${cx}" cy="${front + deep + 14}" rx="${half * 0.9}" ry="${tall * 0.22}" fill="#000" opacity=".22"/>`
    + `<path d="M${left} L${cx},${front} L${cx},${front + deep} L${left[0]},${left[1] + deep} Z" fill="#8a5a33" ${edge}/>`
    + `<path d="M${cx},${front} L${right} L${right[0]},${right[1] + deep} L${cx},${front + deep} Z" fill="#6b4226" ${edge}/>`
    + `<path d="M${cx},${back} L${right} L${cx},${front} L${left} Z" fill="#4fdc2f"/>`
    + `<image href="${uri('.png', encodePng(tw, th, cut))}" x="${cx - (tw * s) / 2}" y="${front - th * s}" width="${tw * s}" height="${th * s}"/>`,
  grad('sky', [[0, '#2d6fc4'], [1, '#a8daf5']]));
}
/* Grugnetto's Falling Blocks: the mascot built of blocks in a well, the right ear
   still falling. A new drawing; the blocks of the floor are in the game's colours,
   those of Netris's terminal. */
{
  const s = 43, X = (1000 - 14 * s) / 2, Y = 272, E = '#f08aa4';
  const terminal = { 2: '#0000ee', 3: '#cd00cd', 4: '#00cdcd', 5: '#cdcd00', 6: '#00cd00', 7: '#cd0000', 1: '#e5e5e5' };
  const colour = { P: '#f8adbf', E, S: '#ec7593', K: '#1b1b22', N: '#8c2f4b', ...terminal };
  // A block with a light upper edge and a dark lower one.
  const block = (x, y, fill) => rect(x + 1.5, y + 1.5, s - 3, s - 3, fill, `rx="${s * 0.14}"`)
    + rect(x + s * 0.14, y + s * 0.1, s * 0.72, s * 0.14, '#fff', 'opacity=".35" rx="3"')
    + rect(x + s * 0.14, y + s * 0.76, s * 0.72, s * 0.14, '#000', 'opacity=".22" rx="3"');
  const well = [
    '..............', '..............',
    '.EE...........', '..EE..........', '..PPPPPPPPPP..', '.PPPPPPPPPPPP.', '.PPPPPPPPPPPP.',
    '.PPPKPPPPKPPP.', '.PPPKPPPPKPPP.', '.PPPSSSSSSPPP.', '.PPSSNSSNSSPP.', '.PPSSNSSNSSPP.', '..PPSSSSSSPP..',
    '555226.7333.66', '4552277.133366'];
  let body = rect(0, 0, 1000, 1000, 'url(#night)')
    + rect(X - 10, Y - 6, 14 * s + 20, well.length * s + 12, '#070b0a', 'rx="18" stroke="#3a5b48" stroke-width="3" filter="url(#sh)"');
  well.forEach((row, r) => [...row].forEach((c, i) => { if (colour[c]) body += block(X + i * s, Y + r * s, colour[c]); }));
  // The right ear: its empty place, and the piece above on its way there.
  const ear = [[11, 0], [12, 0], [10, 1], [11, 1]];
  body += ear.map(([i, r]) => rect(X + i * s + 4, Y + (2 + r) * s + 4, s - 8, s - 8, 'none', `stroke="${E}" stroke-width="3" stroke-dasharray="8 7" rx="5" opacity=".7"`)).join('');
  body += ear.map(([i, r]) => block(X + i * s, Y + r * s - 2, E)).join('');
  save('grugnettos-falling-blocks', body,
    '<radialGradient id="night" cx="50%" cy="20%" r="90%"><stop offset="0" stop-color="#24452f"/><stop offset="1" stop-color="#0b100f"/></radialGradient>');
}
console.log('art written');
