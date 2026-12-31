// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The window of the original, drawn pixel by pixel by the rules of what the original was compared against (SFML 2.5 on
// Mesa's llvmpipe): pictures at fractional places are sampled with 8 bit weights, coloured in single precision and
// blended in 8 bits. Text is laid out as sf::Text does it, with the glyphs SFML made from the font.

const f = Math.fround;
const F_1_255 = f(1 / 255);
const F_255_256 = f(255 / 256);
const f32 = new Float32Array(1);
const u32 = new Uint32Array(f32.buffer);

// A colour component in single precision back to a byte, as llvmpipe converts it.
function toByte(x) {
  if (!(x > 0)) return 0;
  if (x >= 1) return 255;
  f32[0] = f(f(x * F_255_256) + 32768);
  return u32[0] & 255;
}

const tints = new Map();
// Texel times colour, for every texel value.
function tintTable(colour) {
  let table = tints.get(colour);
  if (!table) {
    table = new Uint8Array(256);
    for (let t = 0; t < 256; t++) table[t] = toByte(f(f(t * F_1_255) * f(colour / 255)));
    tints.set(colour, table);
  }
  return table;
}

// x * y / 255, rounded
const MUL = new Uint8Array(65536);
for (let x = 0; x < 256; x++) {
  for (let y = 0; y < 256; y++) {
    const ab = x * y;
    MUL[(x << 8) | y] = (ab + (ab >> 8) + 128) >> 8;
  }
}

const lerp = (a, b, w) => a + (((b - a) * w + 128) >> 8);

export class Screen {
  // images: background, tileset and glyphs, as decodePng() gives them; glyphs: data/glyphs.json
  constructor({ width, height, background, tileset, atlas, glyphs }) {
    this.width = width;
    this.height = height;
    this.tileset = tileset;
    // Outside a glyph there is nothing: one texel more, white and transparent, stands for it.
    const padded = new Uint8Array(atlas.data.length + 4);
    padded.set(atlas.data);
    padded.set([255, 255, 255, 0], atlas.data.length);
    this.atlas = { width: atlas.width, height: atlas.height, data: padded };
    this.glyphs = glyphs;
    this.pixels = new Uint8ClampedArray(width * height * 4);
    for (let i = 3; i < this.pixels.length; i += 4) this.pixels[i] = 255;
    this.backdrop = this.tiled(background);
    this.menu = this.backdrop;
    // What has been worked out once: flat copies of the backgrounds, and sampled pieces of pictures.
    this.flats = new WeakMap();
    this.patches = new Map();
  }

  // The background tile repeated over a picture of the size of the window, which starts transparent.
  tiled(tile) {
    const picture = new Uint8Array(this.width * this.height * 4);
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const from = ((y % tile.height) * tile.width + (x % tile.width)) * 4;
        const to = (y * this.width + x) * 4;
        const a = tile.data[from + 3];
        for (let c = 0; c < 3; c++) picture[to + c] = MUL[(tile.data[from + c] << 8) | a];
        picture[to + 3] = a;
      }
    }
    return picture;
  }

  blend(o, r, g, b, a) {
    const p = this.pixels;
    const rest = 255 - a;
    p[o] = MUL[(r << 8) | a] + MUL[(p[o] << 8) | rest];
    p[o + 1] = MUL[(g << 8) | a] + MUL[(p[o + 1] << 8) | rest];
    p[o + 2] = MUL[(b << 8) | a] + MUL[(p[o + 2] << 8) | rest];
  }

  // A background with its shade applied: its bytes, and the pixels that are not quite opaque.
  flatten(picture, shade) {
    let known = this.flats.get(picture);
    if (!known) this.flats.set(picture, known = new Map());
    let flat = known.get(shade);
    if (!flat) {
      const table = tintTable(shade);
      const bytes = new Uint8ClampedArray(picture.length);
      const soft = [];
      for (let o = 0; o < picture.length; o += 4) {
        bytes[o] = table[picture[o]];
        bytes[o + 1] = table[picture[o + 1]];
        bytes[o + 2] = table[picture[o + 2]];
        bytes[o + 3] = 255;
        if (picture[o + 3] !== 255) soft.push(o);
      }
      flat = { bytes, soft, before: new Uint8Array(soft.length * 3) };
      known.set(shade, flat);
    }
    return flat;
  }

  // Draws a background over the whole window. What is almost opaque lets a trace of the picture before through.
  paste(picture, shade) {
    const { bytes, soft, before } = this.flatten(picture, shade);
    const p = this.pixels;
    for (let i = 0; i < soft.length; i++) {
      const o = soft[i];
      before[3 * i] = p[o];
      before[3 * i + 1] = p[o + 1];
      before[3 * i + 2] = p[o + 2];
    }
    p.set(bytes);
    for (let i = 0; i < soft.length; i++) {
      const o = soft[i];
      p[o] = before[3 * i];
      p[o + 1] = before[3 * i + 1];
      p[o + 2] = before[3 * i + 2];
      this.blend(o, bytes[o], bytes[o + 1], bytes[o + 2], picture[o + 3]);
    }
  }

  background() {
    this.paste(this.backdrop, 255);
  }

  menuBackground() {
    this.paste(this.menu, 200);
  }

  menuClean() {
    this.menu = this.backdrop;
  }

  menuFromScreen() {
    this.menu = new Uint8Array(this.pixels);
  }

  // Draws the w x h texels of a picture that start at (sx, sy), one texel a pixel, with their corner at (x, y).
  // Outside the rectangle the picture is clamped to its edge, or transparent when `clear` is set.
  quad(image, sx, sy, w, h, x, y, rgba, clear) {
    const left = Math.round((x - 0.5) * 256);
    const top = Math.round((y - 0.5) * 256);
    const x0 = Math.max(0, Math.ceil(left / 256));
    const x1 = Math.min(this.width, Math.ceil((left + w * 256) / 256));
    const y0 = Math.max(0, Math.ceil(top / 256));
    const y1 = Math.min(this.height, Math.ceil((top + h * 256) / 256));
    if (x1 <= x0 || y1 <= y0) return;
    const du = Math.round((sx - x) * 256);
    const dv = Math.round((sy - y) * 256);
    const patch = this.sampled(image, sx, sy, w, h, {
      u: x0 + (du >> 8), v: y0 + (dv >> 8), wu: du & 255, wv: dv & 255, columns: x1 - x0, rows: y1 - y0,
    }, rgba, clear);
    const p = this.pixels;
    for (let py = y0, i = 0; py < y1; py++) {
      for (let px = x0, o = (py * this.width + x0) * 4; px < x1; px++, o += 4, i += 4) {
        const alpha = patch[i + 3];
        if (alpha === 255) {
          p[o] = patch[i];
          p[o + 1] = patch[i + 1];
          p[o + 2] = patch[i + 2];
        } else if (alpha !== 0) {
          this.blend(o, patch[i], patch[i + 1], patch[i + 2], alpha);
        }
      }
    }
  }

  // The colours of the pixels of a quad, before they are blended: the same as long as the quad looks the same.
  sampled(image, sx, sy, w, h, at, rgba, clear) {
    const key = `${clear ? 1 : 0},${sx},${sy},${w},${h},${at.u},${at.v},${at.wu},${at.wv},${at.columns},${at.rows},${rgba}`;
    let patch = this.patches.get(key);
    if (patch) return patch;
    const { u, v, wu, wv, columns, rows } = at;
    const tables = rgba.map(tintTable);
    const { data, width, height } = image;
    const uMin = clear ? sx : 0;
    const uMax = clear ? sx + w - 1 : width - 1;
    const vMin = clear ? sy : 0;
    const vMax = clear ? sy + h - 1 : height - 1;
    const blank = width * height * 4;
    const texel = (tu, tv) => {
      if (clear && (tu < uMin || tu > uMax || tv < vMin || tv > vMax)) return blank;
      return (Math.min(vMax, Math.max(vMin, tv)) * width + Math.min(uMax, Math.max(uMin, tu))) * 4;
    };
    patch = new Uint8Array(columns * rows * 4);
    for (let row = 0, i = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++, i += 4) {
        const a = texel(u + column, v + row);
        const b = texel(u + column + 1, v + row);
        const c = texel(u + column, v + row + 1);
        const d = texel(u + column + 1, v + row + 1);
        for (let k = 0; k < 4; k++) {
          patch[i + k] = tables[k][lerp(lerp(data[a + k], data[b + k], wu), lerp(data[c + k], data[d + k], wu), wv)];
        }
      }
    }
    // Fading tiles and scrolling text make new pieces at every frame.
    if (this.patches.size >= 1500) this.patches.clear();
    this.patches.set(key, patch);
    return patch;
  }

  tile([sx, sy, w, h], x, y, rgba) {
    this.quad(this.tileset, sx, sy, w, h, x, y, rgba, false);
  }

  // Lays a line out as sf::Text does: the pen of every character and the width of the whole.
  layout(text, size, outline) {
    const fill = this.glyphs[`${size}/0`];
    const edge = this.glyphs[`${size}/${outline}`];
    const space = fill[32][0];
    const characters = [];
    let pen = 0;
    let min = size;
    let max = 0;
    for (const character of text) {
      const code = character.codePointAt(0);
      if (code === 32) {
        min = Math.min(min, pen);
        pen = f(pen + space);
        max = Math.max(max, pen);
        continue;
      }
      const known = fill[code] ? code : 63; // '?'
      const [, left, , width] = edge[known];
      min = Math.min(min, f(f(pen + left) - outline));
      max = Math.max(max, f(f(pen + left + width) - outline));
      characters.push({ code: known, pen });
      pen = f(pen + fill[known][0]);
    }
    return { characters, width: f(max - min) };
  }

  text(text, size, outline, x, y, fillColour, outlineColour) {
    const { characters } = this.layout(text, size, outline);
    for (const [thickness, colour] of [[outline, outlineColour], [0, fillColour]]) {
      const set = this.glyphs[`${size}/${thickness}`];
      for (const { code, pen } of characters) {
        const [, left, top, , , w, h, ax, ay] = set[code];
        this.quad(this.atlas, ax, ay, w + 2, h + 2,
          f(x + f(f(f(pen + left) - 1) - thickness)), f(y + f(f(f(size + top) - 1) - thickness)), [...colour, 255], true);
      }
    }
  }

  centered(text, size, outline, y, fillColour, outlineColour) {
    const x = f(f(this.width - this.layout(text, size, outline).width) / 2);
    this.text(text, size, outline, x, y, fillColour, outlineColour);
  }
}
