#!/usr/bin/env node
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Draws the same screens with the original twind.c (on a software framebuffer)
// and with the page (in headless Edge or Chrome) and counts the different
// pixels. Pictures go to tools/pixel-output/.
//
//   node tools/pixels.mjs
//
// Needs gcc (through WSL on Windows) and Edge or Chrome (set BROWSER otherwise).

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Game, createRng } from '../public/src/engine.js';
import { findPair } from '../test/support.js';
import { decode, encode } from './png.mjs';

/* global WebSocket */

const root = fileURLToPath(new URL('..', import.meta.url));
const windows = process.platform === 'win32';
const unix = (path) => (windows ? resolve(path).replace(/^(\w):/, (_, d) => `/mnt/${d.toLowerCase()}`).replaceAll('\\', '/') : path);
const sh = (script, input) => {
  const [cmd, args] = windows ? ['wsl', ['-e', 'bash', '-c', script]] : ['bash', ['-c', script]];
  const result = spawnSync(cmd, args, { cwd: root, input, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`${script}\n${result.stderr || result.error}`);
};

// ---- the original ------------------------------------------------------

const work = mkdtempSync(join(tmpdir(), 'twind-pixels-'));
for (const file of readdirSync(join(root, 'reference/twind-1.1.0/graphics'))) {
  if (!file.endsWith('.png')) continue;
  const { width, height, rgba } = decode(readFileSync(join(root, 'reference/twind-1.1.0/graphics', file)));
  const size = Buffer.alloc(8);
  size.writeUInt32LE(width, 0);
  size.writeUInt32LE(height, 4);
  writeFileSync(join(work, `${file}.raw`), Buffer.concat([size, rgba]));
}
sh(`mkdir -p /tmp/twind/home && rm -f /tmp/twind/home/* /tmp/twind/home/.twind* && sed -e 's/^int game_over() {/int original_game_over() {/' \
  -e 's/^void display_high_scores(int skill_level) {/void original_display_high_scores(int skill_level) {/' \
  reference/twind-1.1.0/twind.c > /tmp/twind/twind_oracle.c && \
  gcc -O1 -DORACLE_PIXELS -fno-strict-aliasing -w -I tools/oracle -I /tmp/twind tools/oracle/oracle.c -lm -o /tmp/twind/pixels`);

function original(scene, name) {
  const raw = join(work, `${name}.screen`);
  const script = [...scene.original, `D ${unix(raw)}`, ''].join('\n');
  const [cmd, args] = windows ? ['wsl', ['-e', 'bash', '-c', run(scene)]] : ['bash', ['-c', run(scene)]];
  spawnSync(cmd, args, { cwd: root, input: script, encoding: 'utf8' });
  return { width: 800, height: 600, rgba: readFileSync(raw) };
}
const run = (scene) => `cd /tmp/twind/home && HOME=/tmp/twind/home ORACLE_IMAGES='${unix(work)}' /tmp/twind/pixels ${scene.screen} ${scene.skill} ${scene.gravity} ${scene.seed}`;

// ---- the page ----------------------------------------------------------

const BROWSERS = [process.env.BROWSER, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/chromium', '/usr/bin/google-chrome'];
const browserPath = BROWSERS.find((path) => path && existsSync(path));
const port = 8098;
const server = spawn(process.execPath, ['scripts/serve.mjs', 'public', String(port)], { cwd: root, stdio: 'ignore' });
const profile = join(work, 'profile');
const browser = spawn(browserPath, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--mute-audio', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function connect() {
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
  await sleep(200);
  const debugPort = readFileSync(portFile, 'utf8').split('\n')[0];
  const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json();
  const socket = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((done) => socket.addEventListener('open', done));
  let id = 0;
  const waiting = new Map();
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    waiting.get(message.id)?.(message);
    waiting.delete(message.id);
  });
  return (method, params = {}) => new Promise((done, fail) => {
    waiting.set(++id, (m) => (m.error ? fail(new Error(m.error.message)) : done(m.result)));
    socket.send(JSON.stringify({ id, method, params }));
  });
}

let send;
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value;

/** Loads the page so that its canvas is exactly the original 800x600. */
async function open(scene) {
  const options = { name: 'Player', skill: scene.skill, gravity: scene.gravity, volume: 128, fading: 0, language: 'en' };
  const { identifier } = await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `localStorage.clear(); localStorage.setItem('twin-distress.options', ${JSON.stringify(JSON.stringify(options))});
      crypto.getRandomValues = (a) => { a[0] = ${scene.seed}; return a; };`,
  });
  let height = 640;
  for (let attempt = 0; attempt < 2; attempt++) {
    await send('Emulation.setDeviceMetricsOverride', { width: 800, height, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: `http://127.0.0.1:${port}/index.html` });
    await sleep(900);
    height = 600 + height - await evaluate("document.querySelector('#stage').getBoundingClientRect().height");
  }
  // the L and R buttons of the page would take height from the canvas
  await evaluate("document.querySelector('#marks').style.display = 'none'");
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
}

const key = (name) => `dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(name)}, bubbles: true }))`;
const click = (x, y) => `(() => { const c = document.querySelector('#screen'), b = c.getBoundingClientRect();
  c.dispatchEvent(new PointerEvent('pointerdown', { clientX: b.left + ${x}, clientY: b.top + ${y}, button: 0, pointerType: 'mouse', cancelable: true })); })()`;

async function page() {
  const url = await evaluate("document.querySelector('#screen').toDataURL()");
  return decode(Buffer.from(url.split(',')[1], 'base64'));
}

// ---- the screens -------------------------------------------------------

const seed = 7;
const centre = (x, y) => [238 + (x - 1) * 32 + 16, 138 + (y - 1) * 32 + 16];
const probe = new Game({ skill: 2, gravity: false, rand: createRng(seed) });
const pair = findPair(probe, () => 0);

const scene = (screen, skill, gravity, originalScript, pageKeys, extra = {}) => ({ screen, skill, gravity, seed, original: originalScript, page: pageKeys, ...extra });
const start = [key('Enter'), key('Enter')];
const scenes = {
  'menu': scene('menu', 2, 0, ['W 3'], []),
  'menu-new-game': scene('menu', 2, 0, ['K 13', 'W 3'], [key('Enter')]),
  'menu-options': scene('menu', 2, 0, ['K 273', 'K 13', 'W 3'], [key('ArrowDown'), key('Enter')]),
  'play-normal': scene('play', 2, 0, ['W 3'], start),
  'play-insane-gravity': scene('play', 5, 1, ['W 3'], start),
  'play-after-a-pair': scene('play', 2, 0, [...pair.map(([x, y]) => `C ${x} ${y} 1`), 'W 200'], [...start, ...pair.map(([x, y]) => click(...centre(x, y)))]),
  'play-selected': scene('play', 2, 0, [`C ${pair[0][0]} ${pair[0][1]} 1`, 'W 3'], [...start, click(...centre(...pair[0]))], { frames: 8 }),
  'paused': scene('play', 2, 0, ['K 112', 'W 3'], [...start, key('p')]),
  'exit-question': scene('play', 2, 0, ['K 113', 'W 3'], [...start, key('q')]),
  'game-over': scene('play', 2, 0, ['K 113', 'K 121', 'W 3'], [...start, key('q'), key('y')]),
};

function difference(a, b) {
  const picture = Buffer.from(a.rgba);
  let count = 0;
  let box = null;
  for (let i = 0; i < picture.length; i += 4) {
    if (a.rgba[i] === b.rgba[i] && a.rgba[i + 1] === b.rgba[i + 1] && a.rgba[i + 2] === b.rgba[i + 2]) {
      for (let k = 0; k < 3; k++) picture[i + k] >>= 2;
      continue;
    }
    count++;
    picture.set([255, 0, 255], i);
    const x = (i / 4) % a.width;
    const y = Math.floor(i / 4 / a.width);
    box = box ? [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)] : [x, y, x, y];
  }
  return { count, box, picture: { width: a.width, height: a.height, rgba: picture } };
}

const out = join(root, 'tools/pixel-output');
mkdirSync(out, { recursive: true });
try {
  send = await connect();
  await send('Page.enable');
  for (const [name, s] of Object.entries(scenes)) {
    const theirs = original(s, name);
    await open(s);
    for (const action of s.page) {
      await evaluate(action);
      await sleep(150);
    }
    await sleep(900);
    let best = null;
    let mine = null;
    for (let frame = 0; frame < (s.frames ?? 1); frame++) {
      const shot = await page();
      const d = difference(theirs, shot);
      if (!best || d.count < best.count) [best, mine] = [d, shot];
      await sleep(40);
    }
    writeFileSync(join(out, `${name}-original.png`), encode(theirs));
    writeFileSync(join(out, `${name}-page.png`), encode(mine));
    writeFileSync(join(out, `${name}-diff.png`), encode(best.picture));
    console.log(`${name.padEnd(22)} ${String(best.count).padStart(6)} different pixels${best.box ? `  inside ${best.box.join(',')}` : ''}`);
  }
} finally {
  browser.kill();
  server.kill();
  await sleep(500);
  try {
    rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  } catch {
    console.log(`left behind: ${work}`);
  }
}
