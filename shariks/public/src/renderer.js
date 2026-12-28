// SPDX-FileCopyrightText: 2003-2014 Mikhail Kryshen
// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Renderer, DefaultSharikLook and Field.render of Shariks 0.3.0 on a canvas of
// the original window size.

import { RADIUS } from "./field.js";
import { decodePng } from "./png.js";
import { COLORS, SPRITE_FILES, areaScale, tint } from "./skin.js";

export const WIDTH = 780;
export const HEIGHT = 546;
const SCALE = Math.fround(0.78); // 780 / 1000 = 546 / 700
const FONT = "bold 24px Arial, 'Liberation Sans', Helvetica, sans-serif";
// Java's FontMetrics for SansSerif bold 24.
export const LINE_HEIGHT = 32;
export const ASCENT = 25;

const f = Math.fround;

function canvasOf(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

async function loadBytes(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}

export async function loadSkin(base = "assets/") {
  const load = async (name) => decodePng(await loadBytes(base + name));
  const [head, tail, crazy, background] = await Promise.all([
    Promise.all(SPRITE_FILES.head.map(load)),
    load(SPRITE_FILES.tail),
    load(SPRITE_FILES.crazy),
    loadBytes(base + SPRITE_FILES.background).then((bytes) =>
      createImageBitmap(new Blob([bytes], { type: "image/jpeg" }), { colorSpaceConversion: "none" })),
  ]);
  return { head, tail, crazy, background };
}

export class Renderer {
  constructor(context, skin) {
    this.context = context;
    this.skin = skin;
    this.sprites = new Map();
    this.message = null;
    this.messageCanvas = null;
    this.lineBoxes = [];
  }

  sprite(s) {
    const orientation = s.kind === "player" ? s.orientation : 0;
    const key = `${s.kind}${orientation}${s.look.color}`;
    let canvas = this.sprites.get(key);
    if (!canvas) {
      const source = s.kind === "player" ? this.skin.head[orientation] : this.skin[s.kind];
      const size = Math.trunc(f(2 * RADIUS[s.kind] * SCALE));
      const pixels = areaScale(tint(source.data, COLORS[s.look.color]),
        source.width, source.height, size, size);
      canvas = canvasOf(size, size);
      canvas.getContext("2d").putImageData(new ImageData(pixels, size, size), 0, 0);
      this.sprites.set(key, canvas);
    }
    return canvas;
  }

  line(x1, y1, x2, y2, alpha) {
    const context = this.context;
    // Java's default stroke control snaps line ends to a quarter pixel.
    const snap = (v) => Math.floor(v + 0.25) + 0.25;
    context.strokeStyle = `rgba(255,255,255,${alpha / 255})`;
    context.lineWidth = 1;
    context.lineCap = "square";
    context.beginPath();
    context.moveTo(snap(x1), snap(y1));
    context.lineTo(snap(x2), snap(y2));
    context.stroke();
  }

  render(field, message) {
    const context = this.context;
    context.drawImage(this.skin.background, 0, 0, WIDTH, HEIGHT);

    for (const s1 of field.shariks) {
      if (s1.kind !== "tail") continue;
      const s2 = s1.link;
      if (s2 !== null) {
        const dx = f(s1.x - s2.x);
        const dy = f(s1.y - s2.y);
        const alpha = 255 - Math.trunc((Math.sqrt(f(f(dx * dx) + f(dy * dy))) * 255) / 100);
        if (alpha > 0) this.line(f(s1.x * SCALE), f(s1.y * SCALE), f(s2.x * SCALE), f(s2.y * SCALE), alpha);
      } else {
        this.line(f(f(f(s1.x - s1.r) - 1) * SCALE), f(f(f(s1.y - s1.r) - 1) * SCALE),
          f(s1.x * SCALE), f(s1.y * SCALE), 127);
      }
    }

    for (const s of field.shariks) {
      const image = this.sprite(s);
      context.drawImage(image,
        Math.trunc(f(s.x * SCALE)) - (image.width >> 1),
        Math.trunc(f(s.y * SCALE)) - (image.height >> 1));
    }

    if (message !== null) {
      if (message !== this.message) this.prepareMessage(message);
      context.drawImage(this.messageCanvas, 0, 0);
    }
    this.message = message;
  }

  /** Centred lines, each over its own blurred shadow (drawStringInRect). */
  prepareMessage(message) {
    this.messageCanvas ??= canvasOf(WIDTH, HEIGHT);
    const context = this.messageCanvas.getContext("2d");
    context.clearRect(0, 0, WIDTH, HEIGHT);
    context.font = FONT;
    // StringTokenizer drops empty lines.
    const lines = message.split("\n").filter((line) => line !== "");
    let y = Math.round((HEIGHT - LINE_HEIGHT * lines.length) / 2) + ASCENT;
    this.lineBoxes = [];
    for (const line of lines) {
      const width = Math.round(context.measureText(line).width);
      const x = Math.trunc((WIDTH - width) / 2);
      context.drawImage(this.shadow(line, width), x, y - ASCENT);
      context.fillStyle = "#fff";
      context.fillText(line, x, y);
      this.lineBoxes.push({ text: line, x, y: y - ASCENT, width, height: LINE_HEIGHT });
      y += LINE_HEIGHT;
    }
  }

  shadow(line, textWidth) {
    const width = textWidth + 4;
    const height = LINE_HEIGHT + 4;
    const canvas = canvasOf(width, height);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.font = FONT;
    context.fillStyle = "#000";
    context.fillText(line, 2, ASCENT + 2);
    const source = context.getImageData(0, 0, width, height);
    const target = context.createImageData(width, height);
    // 3x3 box blur; like ConvolveOp, the outermost pixels stay empty.
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        let alpha = 0;
        for (let j = -1; j <= 1; j++) {
          for (let i = -1; i <= 1; i++) alpha += source.data[((y + j) * width + x + i) * 4 + 3];
        }
        target.data[(y * width + x) * 4 + 3] = alpha / 9;
      }
    }
    context.putImageData(target, 0, 0);
    return canvas;
  }
}
