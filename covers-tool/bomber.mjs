// Writes bomber.svg: the scene is drawn by the game's own renderer (blocks,
// plane, bomb and their colours); only the city chosen here is new.
import { writeFileSync } from 'node:fs';
import { Renderer } from '../bomber/public/src/renderer.js';

const out = [];
let tx = 0, ty = 0, arc = null;
const stack = [];
const ctx = {
  fillStyle: '#000',
  fillRect(x, y, w, h) { out.push(`<rect x="${x + tx}" y="${y + ty}" width="${w}" height="${h}" fill="${this.fillStyle}"/>`); },
  save() { stack.push([tx, ty]); }, restore() { [tx, ty] = stack.pop(); },
  translate(x, y) { tx += x; ty += y; },
  beginPath() {}, arc(x, y, r) { arc = [x, y, r]; },
  fill() { out.push(`<circle cx="${arc[0] + tx}" cy="${arc[1] + ty}" r="${arc[2]}" fill="${this.fillStyle}"/>`); },
};
// #rgba is not understood by every SVG renderer: split the opacity off.
const fix = s => s.replace(/fill="#0005"/g, 'fill="#000" fill-opacity=".33"').replace(/fill="#fff6"/g, 'fill="#fff" fill-opacity=".4"');
const r = new Renderer({ getContext: () => ctx });

const heights = [3, 5, 4, 7, 6, 2, 8, 5, 3, 6, 4, 7, 2, 5, 8, 4];
heights.forEach((n, i) => {
  for (let k = 0; k < n; k++) r.block(64 + i * 8, 208 - k * 8, (i * 3 + (i >> 2)) % 7, k === n - 1 ? 1 + (i % 3) : 0);
});
r.plane(96, 112, 0);
r.bomb(112, 130);

writeFileSync(new URL('bomber.svg', import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="48 70 160 160" shape-rendering="crispEdges">` +
  `<rect x="0" y="0" width="256" height="240" fill="#c5c5c5"/><rect x="0" y="216" width="256" height="24" fill="#000"/>${fix(out.join(''))}</svg>\n`);
