// Writes art/<game>.svg: scenes composed from each game's own sprites, tiles and
// colours. Sprites are embedded, because an SVG shown as an image cannot load files.
//   node covers-tool/art.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync, inflateSync, crc32 } from 'node:zlib';
import { tint, COLORS } from '../shariks/public/src/skin.js';
import { readPalette, readPicture, readShapes } from '../overdose/public/src/formats.js';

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
console.log('art written');
