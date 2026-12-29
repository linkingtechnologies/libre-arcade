#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Plays the real page in headless Chrome: a whole game won by clicking, the
// record, the options, the sizes. Writes screenshots/.
//   node tools/page-check.mjs        (CHROME=path to choose the browser)

/* global WebSocket */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGame, PLACE, SELECT } from '../public/src/engine.js';
import { glibcRand } from '../public/src/glibc-random.js';
import { ctime, seedFromText } from '../public/src/seed.js';
import { best } from './games.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const OUT = new URL('../screenshots/', import.meta.url);
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';

/* a port nobody is using, so as not to talk to somebody else's server */
const freePort = () => new Promise((resolve) => {
  const probe = createServer().listen(0, () => {
    const { port } = probe.address();
    probe.close(() => resolve(port));
  });
});

/* a game the simple player wins, for a given start time */
function winning() {
  for (let time = Date.UTC(2004, 5, 30, 12); ; time += 1000) {
    let won = false;
    const game = createGame({
      rand: glibcRand(seedFromText(ctime(new Date(time)))), autoShrinkDelay: false,
      testHighscore: () => 0, onEvent: (e) => { won ||= e.type === 'record'; },
    });
    game.paint();
    const moves = [];
    const settle = () => { for (let i = 0; i < 4 && game.state.status !== SELECT && !won; i++) game.tick(); };
    while (!won && moves.length < 150 && game.state.status === SELECT) {
      let move = best(game, 'smart');
      if ((!move || move.score < -20) && game.state.swap === 0) {
        game.swapStone();
        moves.push({ swap: true });
        move = best(game, 'smart');
      }
      if (!move || move.score < -1e5) break;
      if (move.reverse !== undefined) game.rotate(move.reverse);
      else {
        game.click(move.column, move.row);
        if (game.state.status !== PLACE) break;
        game.click(move.to, 0);
      }
      moves.push(move);
      settle();
    }
    if (won && moves.length >= 8) return { time, moves };
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const problems = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) problems.push(what);
};

async function main() {
  mkdirSync(OUT, { recursive: true });
  const { time, moves } = winning();
  console.log(`winning game: ${moves.length} moves`);
  const PORT = await freePort();
  const DEBUG = await freePort();
  const server = spawn(process.execPath, [join(root, 'scripts/serve.mjs'), join(root, 'public'), String(PORT)], { stdio: 'ignore' });
  const profile = mkdtempSync(join(tmpdir(), 'kwappen-chrome-'));
  const chrome = spawn(CHROME, ['--headless', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${DEBUG}`,
    `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
  let socket;
  try {
    let target;
    for (let i = 0; i < 100 && !target; i++) {
      await sleep(100);
      try {
        target = (await (await fetch(`http://127.0.0.1:${DEBUG}/json`)).json()).find((t) => t.type === 'page');
      } catch { /* not up yet */ }
    }
    socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve) => { socket.onopen = resolve; });
    let id = 0;
    const waiting = new Map();
    socket.onmessage = ({ data }) => {
      const m = JSON.parse(data);
      if (m.id) waiting.get(m.id)?.(m);
      else if (m.method === 'Runtime.exceptionThrown') problems.push(m.params.exceptionDetails.exception?.description);
      else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error'
        && !/goatcounter|zgo\.at/.test(m.params.entry.url ?? '')) problems.push(m.params.entry.text);
    };
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      waiting.set(++id, (m) => (m.error ? reject(new Error(m.error.message)) : resolve(m.result)));
      socket.send(JSON.stringify({ id, method, params }));
    });
    const run = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description);
      return r.result.value;
    };
    const size = async (width, height, scale = 1, mobile = false) => {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile });
      await sleep(300);
    };
    const shot = async (name) => {
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(new URL(name, OUT), Buffer.from(data, 'base64'));
    };
    const until = async (expression) => {
      for (let i = 0; i < 200; i++) {
        if (await run(expression).catch(() => false)) return true;
        await sleep(50);
      }
      return false;
    };
    const load = async () => {
      // wait for the new page, not the one being left
      await run('window.leaving = true');
      await send('Page.navigate', { url: `http://localhost:${PORT}/` });
      await until('!window.leaving && !!document.querySelector(".cell")');
    };
    const click = (selector) => run(`document.querySelector('${selector}').click()`);
    const cell = (c, r) => click(`.cell[data-column="${c}"][data-row="${r}"]`);
    const fits = () => run(`(() => { const b = document.querySelector('#board-wrap').getBoundingClientRect();
      return document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth
        && b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth; })()`);

    await send('Runtime.enable');
    await send('Log.enable');
    await send('Page.enable');
    await send('Network.enable');
    await send('Network.setBlockedURLs', { urls: ['*gc.zgo.at*', '*goatcounter*'] });
    // the page starts at the chosen second, so the stones are known
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `{ const D = Date; let first = true; window.Date = class extends D {
        constructor(...a) { if (!a.length && first) { first = false; super(${time}); } else super(...a); } }; }`,
    });
    await size(1280, 800);
    await load();
    await run(`localStorage.clear(); localStorage.setItem('kwappen.delay','0'); localStorage.setItem('kwappen.language','en')`);
    await load();

    for (const [i, move] of moves.entries()) {
      await until(`/Select one/.test(document.querySelector('#message').textContent)`);
      if (i === 1) await shot('01-in-play.png');
      if (move.swap) await click('#swap');
      else if (move.reverse !== undefined) await click(`#rotate button:nth-child(${move.reverse + 1})`);
      else {
        await cell(move.column, move.row);
        if (i === 2) await shot('02-choosing.png');
        await cell(move.to, 0);
      }
    }
    check(await until(`document.querySelector('#name-dialog').open`), 'a game won by clicking asks for a name');
    await shot('03-won.png');
    await run(`document.querySelector('#name').value = 'Ada'; document.querySelector('#name-dialog button').click()`);
    check(await until(`(localStorage.getItem('kwappen.records') || '').includes('Ada')`), 'the record is stored');
    check(await until(`/Select one/.test(document.querySelector('#message').textContent)`), 'a new game follows');
    await load();
    await click('#records');
    check(await run(`/Ada/.test(document.querySelector('#table li').textContent) && document.querySelectorAll('#table li').length === 50`), 'the table of 50 keeps it after reload');
    await click('#records-dialog button');
    await click('#clear');
    await click('#clear-dialog button[value=yes]');
    check(await until(`localStorage.getItem('kwappen.records') === '[]'`), 'clear records');

    await click('#delay');
    await load();
    check(await run(`document.querySelector('#delay').getAttribute('aria-checked') === 'false'`), 'an option not saved is not kept');
    await click('#delay');
    await click('#save');
    await load();
    check(await run(`document.querySelector('#delay').getAttribute('aria-checked') === 'true'`), '"Save options" is read back');

    const key = async (name) => run(`window.dispatchEvent(new KeyboardEvent('keydown', { key: '${name}' }))`);
    await key('F2');
    check(await run(`document.querySelector('#stage').dataset.background === '2'`), 'F2 shows background 2');
    await key('ArrowUp');
    await key('Enter');
    check(await run(`/column for stone/.test(document.querySelector('#message').textContent)`), 'keyboard picks a stone');
    await key('Escape');
    check(await run(`/Select one/.test(document.querySelector('#message').textContent)`), 'Escape takes it back');
    await key('F1');

    await click('#heraldry');
    check(await run(`document.querySelectorAll('#arms li').length === 16`), 'heraldry lists 16 arms');
    await shot('04-heraldry.png');
    await click('#heraldry-dialog button');

    for (const [w, h, mobile] of [[1280, 800], [1920, 1080], [800, 600], [360, 640, true], [390, 844, true], [844, 390, true]]) {
      await size(w, h, 1, mobile);
      check(await fits(), `everything fits at ${w}x${h}`);
    }
    await click('#language');
    check(await run(`document.documentElement.lang === 'it'`), 'Italian');
    await size(390, 844, 2, true);
    await load();
    await shot('05-mobile.png');
  } finally {
    // ask the browser to leave: killing the launcher can leave it running
    if (socket?.readyState === 1) socket.send(JSON.stringify({ id: 0, method: 'Browser.close' }));
    await sleep(500);
    socket?.close();
    chrome.kill();
    server.kill();
    await sleep(500);
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* still locked */ }
  }
  check(problems.length === 0, `no errors in the page ${problems.join('; ')}`);
  process.exit(problems.length ? 1 : 0);
}

await main();
