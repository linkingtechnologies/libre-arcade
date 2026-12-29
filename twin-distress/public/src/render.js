// SPDX-FileCopyrightText: 2003-2004 Keith Frampton
// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
// Drawing with the original PNG files. The "classic" layout is the original
// 800x600 screen; "tall" and "wide" rearrange the same pieces for phones.

export const BLOCK_SETS = ['bricks', 'beveled', 'snake_skin', 'pyramids', 'circles', 'brushed_metal'];

export const LAYOUTS = {
  classic: {
    w: 800, h: 600, menu: [222, 578], volume: [185, 252, 456], footer: true,
    grid: [238, 138], message: [400, 287], frame: [197, 97, 406], title: [284, 0], name: [400, 45],
    skill: [197, 71], gravity: [599, 71], level: [197, 505], score: [334, 462, 505], bonus: [478, 599, 505],
    timer: [318, 545], sound: [180, 545],
    buttons: { newgame: [5, 5], pause: 'after', help: 'right', exit: 'right' },
  },
  tall: {
    w: 384, h: 600, menu: [14, 370], volume: [70, 137, 456],
    grid: [32, 130], frame: [0, 98, 384], title: [77, 30], name: null,
    skill: [8, 72], gravity: [376, 72], level: [6, 488], score: [118, 246, 488], bonus: [258, 380, 488],
    timer: [112, 522], sound: [124, 562],
    buttons: { newgame: [5, 5], pause: 'after', help: 'right', exit: 'right' },
  },
  wide: {
    w: 620, h: 384, menu: [132, 488], volume: [190, 257, 320],
    grid: [32, 32], frame: [0, 0, 384], title: [387, 62], name: null,
    skill: [396, 122], gravity: [608, 152], level: [396, 190], score: [396, 608, 220], bonus: [396, 608, 250],
    timer: [422, 294], sound: [460, 342],
    buttons: { newgame: [396, 4], pause: 'after', help: [396, 32], exit: 'right' },
  },
};

const FONT_FILES = { green20: 'freeserif_green_20', white20: 'freeserif_white_20', green24: 'freeserif_green_24', white24: 'freeserif_white_24' };
const PLAIN = ['background', ...BLOCK_SETS, 'path_blocks', 'timer_full', 'timer_full_white', 'timer_empty', 'timer_empty_white', 'title_small', 'title_big', 'volume_bar', 'volume_slider'];
const KEYED = ['highlight1', 'highlight2', 'highlight3', 'highlight4', 'black_l', 'white_l', 'black_r', 'white_r'];

// The fonts have no accented letters: one is built from its base letter and
// the grave accent (`) of the same font.
const ACCENTED = { 'à': 'a', 'è': 'e', 'ì': 'i', 'ù': 'u' };

const loadImage = (name) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error(`cannot load ${name}`));
  image.src = `graphics/${name}.png`;
});

function pixels(image) {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0);
  return { canvas, context, data: context.getImageData(0, 0, image.width, image.height) };
}

/** Cyan is the transparent colour of the highlights and of the L and R marks. */
function keyed(image) {
  const { canvas, context, data } = pixels(image);
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) if (d[i] === 0 && d[i + 1] === 255 && d[i + 2] === 255) d[i + 3] = 0;
  context.putImageData(data, 0, 0);
  return canvas;
}

/** The first pixel row of a font file marks where each character begins and ends. */
function parseFont(image) {
  const { data } = pixels(image).data;
  const marker = (x) => data[x * 4] === 0 && data[x * 4 + 1] > 0 && data[x * 4 + 2] > 0;
  const next = (x) => {
    while (x < image.width && !marker(x)) x++;
    return x;
  };
  const starts = [];
  const widths = [];
  let pos = 1;
  let last = 0;
  for (let j = 0; j < 95; j++) {
    starts.push(j === 0 ? 0 : pos - 1);
    pos = next(pos);
    widths.push(pos - last + 1);
    if (j !== 94) {
      pos = next(pos + 1);
      last = pos;
      pos++;
    }
  }
  return { image, starts, widths, height: image.height - 1 };
}

/** The first row, below the marker row, on which a letter has ink. */
function topOf(font, char) {
  const i = char.charCodeAt(0) - 32;
  const { data, width } = pixels(font.image).context.getImageData(font.starts[i], 1, font.widths[i], font.height);
  for (let p = 0; p < data.length; p += 4) if (data[p + 3] > 128 && data[p] + data[p + 1] + data[p + 2] > 128) return Math.floor(p / 4 / width);
  return 0;
}

export async function loadAssets() {
  const images = {};
  await Promise.all([...PLAIN, ...KEYED].map(async (name) => {
    const image = await loadImage(name);
    images[name] = KEYED.includes(name) ? keyed(image) : image;
  }));
  const fonts = {};
  for (const [key, file] of Object.entries(FONT_FILES)) {
    fonts[key] = parseFont(await loadImage(file));
    fonts[key].xTop = topOf(fonts[key], 'x');
  }
  return { images, fonts };
}

export function createPainter(context, assets) {
  const { images, fonts } = assets;

  const width = (text, font = 'green24') => {
    let total = 0;
    for (const c of text) total += fonts[font].widths[(ACCENTED[c] ?? c).charCodeAt(0) - 32] ?? 0;
    return total;
  };

  function text(string, x, y, font = 'green24') {
    const f = fonts[font];
    let at = Math.round(x);
    for (const c of string) {
      const i = (ACCENTED[c] ?? c).charCodeAt(0) - 32;
      if (i < 0 || i > 94) continue;
      // an accented i loses its dot
      const cut = c === 'ì' ? f.xTop : 0;
      context.drawImage(f.image, f.starts[i], 1 + cut, f.widths[i], f.height - cut, at, Math.round(y) + cut, f.widths[i], f.height - cut);
      if (c in ACCENTED) accent(f, at + f.widths[i] / 2, Math.round(y));
      at += f.widths[i];
    }
  }

  function accent(f, centre, y) {
    const i = '`'.charCodeAt(0) - 32;
    context.save();
    context.globalCompositeOperation = 'lighten';
    context.drawImage(f.image, f.starts[i], 1, f.widths[i], f.height, Math.round(centre - f.widths[i] / 2), y, f.widths[i], f.height);
    context.restore();
  }
  const centred = (string, cx, y, font) => text(string, cx - Math.ceil(width(string, font) / 2), y, font);
  const rightAligned = (string, right, y, font) => text(string, right - width(string, font), y, font);

  function fill(x, y, w, h, colour = '#000') {
    context.fillStyle = colour;
    context.fillRect(x, y, w, h);
  }

  const image = (name, x, y) => context.drawImage(images[name], Math.round(x), Math.round(y));
  const slice = (name, sx, sw, x, y) => {
    if (sw > 0) context.drawImage(images[name], sx, 0, sw, 32, x, y, sw, 32);
  };
  const scaled = (name, x, y, w, h) => context.drawImage(images[name], x, y, w, h);

  /** Extra: a shape per colour, for players who cannot tell the colours apart. */
  function symbol(colour, x, y, size) {
    const r = size / 2;
    context.save();
    context.translate(x, y);
    context.beginPath();
    const polygon = (points, radius, turn = -Math.PI / 2) => {
      for (let i = 0; i < points; i++) {
        const a = turn + (i * 2 * Math.PI) / points;
        context[i ? 'lineTo' : 'moveTo'](Math.cos(a) * radius, Math.sin(a) * radius);
      }
      context.closePath();
    };
    const bar = (w, h) => context.rect(-w / 2, -h / 2, w, h);
    const t = size / 4;
    switch (colour) {
      case 0: context.arc(0, 0, r * 0.85, 0, 2 * Math.PI); break;
      case 1: bar(size * 0.78, size * 0.78); break;
      case 2: polygon(3, r); break;
      case 3: polygon(4, r); break;
      case 4: context.rect(-t / 2, -r, t, size); context.rect(-r, -t / 2, r - t / 2, t); context.rect(t / 2, -t / 2, r - t / 2, t); break;
      case 5:
        context.rotate(Math.PI / 4);
        context.rect(-t / 2, -r, t, size); context.rect(-r, -t / 2, r - t / 2, t); context.rect(t / 2, -t / 2, r - t / 2, t);
        break;
      case 6: for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const radius = i % 2 ? r * 0.45 : r;
        context[i ? 'lineTo' : 'moveTo'](Math.cos(a) * radius, Math.sin(a) * radius);
      } context.closePath(); break;
      case 7: context.arc(0, 0, r * 0.9, 0, 2 * Math.PI); context.moveTo(r * 0.45, 0); context.arc(0, 0, r * 0.45, 0, 2 * Math.PI, true); break;
      case 8: bar(size, t * 1.3); break;
      default: bar(t * 1.3, size); break;
    }
    context.lineWidth = 3;
    context.strokeStyle = '#000';
    context.stroke();
    context.fillStyle = '#fff';
    context.fill('evenodd');
    context.restore();
  }

  function block({ colour, set, x, y, rounded, mark, symbols }) {
    context.drawImage(images[BLOCK_SETS[set]], colour * 32, 0, 32, 32, x, y, 32, 32);
    if (mark) image(mark, x, y);
    if (rounded) {
      for (const [dx, dy, w, h] of [[1, 1, 2, 1], [1, 2, 1, 1], [29, 1, 2, 1], [30, 2, 1, 1], [1, 29, 1, 1], [1, 30, 2, 1], [30, 29, 1, 1], [29, 30, 2, 1]]) fill(x + dx, y + dy, w, h);
    }
    if (symbols) {
      if (mark) symbol(colour, x + 6, y + 6, 8);
      else symbol(colour, x + 16, y + 16, 15);
    }
  }

  return { width, text, centred, rightAligned, fill, image, slice, scaled, block, symbol };
}
