// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// In a browser: draws with the port the pictures the original saved (evidence/oracle) and counts the pixels that
// differ. Each row of canvases: the port, the original, the differences in white.

import { TRACKS } from '../public/data/data.js';
import { loadAssets } from '../public/src/assets.js';
import { Painter } from '../public/src/painter.js';
import { Renderer } from '../public/src/render.js';
import { replay, useOriginalMath } from './replay.mjs';
import { SCENARIOS } from './scenarios.mjs';

const query = new URLSearchParams(location.search);
const wanted = query.get('names')?.split(',') ?? SCENARIOS.map((s) => s.name);
const log = (text) => (document.getElementById('log').textContent += `${text}\n`);
const results = [];
window.results = results;

function ppm(bytes) {
  let at = 0;
  let lines = 0;
  while (lines < 3) if (bytes[at++] === 10) lines++;
  const [, width, height] = new TextDecoder().decode(bytes.subarray(0, at)).split(/\s+/).map(Number);
  return { width, height, pixels: bytes.subarray(at) };
}

function show(width, height, fill) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const image = new ImageData(width, height);
  for (let i = 0; i < width * height; i++) image.data.set([...fill(i), 255], i * 4);
  canvas.getContext('2d').putImageData(image, 0, 0);
  document.getElementById('shots').append(canvas);
}

for (const scenario of SCENARIOS.filter((s) => wanted.includes(s.name))) {
  const dir = `../evidence/oracle/${scenario.name}/`;
  const get = async (file) => new Uint8Array(await (await fetch(dir + file)).arrayBuffer());
  useOriginalMath(await get('math.bin'));
  const lines = (await (await fetch(`${dir}trace.jsonl`)).text()).split('\n');
  const originals = {};
  for (const frame of scenario.shots ?? []) originals[`${scenario.name}-${frame}`] = ppm(await get(`${scenario.name}-${frame}.ppm`));

  const canvas = document.createElement('canvas');
  let painter = null;
  let renderer = null;
  const drawn = [];
  const { width: mapWidth, height: mapHeight } = TRACKS.find((t) => t.name === scenario.track);
  const [width, height] = scenario.size ?? [1024, 768];
  canvas.width = width;
  canvas.height = height;
  painter = new Painter(canvas);
  renderer = new Renderer(painter, await loadAssets(painter));
  const { failure } = replay(scenario, lines, (name, game) => {
    renderer.scene(game);
    const pixels = new Uint8Array(width * height * 4);
    painter.gl.readPixels(0, 0, width, height, painter.gl.RGBA, painter.gl.UNSIGNED_BYTE, pixels);
    drawn.push({ name, pixels });
  });
  if (failure) log(`${scenario.name}: ${failure}`);
  for (const { name, pixels } of drawn) {
    const original = originals[name];
    const at = (i) => ((height - 1 - Math.floor(i / width)) * width + (i % width)) * 4;
    const apart = new Uint8Array(width * height);
    let any = 0;
    let clear = 0;
    let max = 0;
    let outside = 0; // the same, leaving out the small map, which the original draws over memory it never wrote
    for (let i = 0; i < width * height; i++) {
      let d = 0;
      for (let k = 0; k < 3; k++) d = Math.max(d, Math.abs(pixels[at(i) + k] - original.pixels[i * 3 + k]));
      apart[i] = d;
      if (d) any++;
      if (d > 8) {
        clear++;
        const x = i % width;
        const y = Math.floor(i / width);
        if (!(x >= 150 && x < 151 + mapWidth && y >= 19 && y < 21 + mapHeight)) outside++;
      }
      if (d > max) max = d;
    }
    const result = { name, any, clear, outside, max, share: ((100 * any) / (width * height)).toFixed(3) };
    results.push(result);
    log(`${name}: ${any} pixels differ (${result.share}%), ${clear} by more than 8 (${outside} outside the small map), largest ${max}`);
    show(width, height, (i) => pixels.subarray(at(i), at(i) + 3));
    show(width, height, (i) => original.pixels.subarray(i * 3, i * 3 + 3));
    show(width, height, (i) => (apart[i] ? [255, apart[i] > 8 ? 255 : 0, 255] : [0, 0, 0]));
  }
}
window.done = true;
log('done');
