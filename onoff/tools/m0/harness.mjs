// SPDX-License-Identifier: GPL-3.0-or-later
// M0 evaluation tooling for ONOFF (js13kGames 2018). Not part of any game build.
//
// Drives an unmodified ONOFF build in headless Chrome over the DevTools
// protocol. Before any page script runs, it replaces requestAnimationFrame and
// performance.now with a virtual clock, so a test decides the frame rate and
// the exact frame on which each key goes down or up. Math.random is replaced
// by a seeded generator (ONOFF levels 12, 14 and 17 call it at load time).
// The game code itself is never edited: the page is served as recovered.
//
// The page state is read from the DOM only (the guy's svg x/y attributes,
// body classes, counter digits), so the same probe works on the readable
// sources, the minified competition zip and the re-processed hosted copy.

import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, resolve, sep } from "node:path";
import { tmpdir } from "node:os";

const CHROME = process.env.CHROME ?? [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((p) => existsSync(p)) ?? "google-chrome";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
};

export function serve(root, port) {
  root = resolve(root);
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    let file = resolve(join(root, decodeURIComponent(url.pathname)));
    if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    if (url.pathname.endsWith("/")) file = join(file, "index.html");
    try {
      const body = await readFile(file);
      res.writeHead(200, { "content-type": MIME[extname(file)] ?? "application/octet-stream" });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((ok) => server.listen(port, "127.0.0.1", () => ok(server)));
}

// Reads the game's state from the DOM only (shared with the M1 tests).
export const STATE_JS = `window.__state = () => {
    const guyEl = document.getElementById('guy');
    const g = guyEl && guyEl.parentNode;
    const digits = (id) => [...document.querySelectorAll('#' + id + ' rect')].map((r) => (r.getAttribute('fill') || '').replace(/\\D/g, '')).join('');
    const vis = (id) => { const e = document.getElementById(id); return !!e && !e.hasAttribute('hidden'); };
    return {
      x: g ? +g.getAttribute('x') : null,
      y: g ? +g.getAttribute('y') : null,
      guyHidden: g ? g.hasAttribute('hidden') : null,
      on: document.body.classList.contains('on'),
      body: document.body.className,
      deaths: digits('death-counter'),
      level: digits('level-counter'),
      title: vis('title'), game: vis('game'), controls: vis('controls'), editor: vis('editor'),
      congrats: vis('congrats'),
    };
  };`;

// Injected before any page script. Everything time-related the game uses
// (requestAnimationFrame, performance.now) follows window.__frame(dt).
export const INIT = `(() => {
  let vt = 0, seq = 0;
  const queue = [];
  window.requestAnimationFrame = (cb) => { queue.push([++seq, cb]); return seq; };
  window.cancelAnimationFrame = (id) => { const i = queue.findIndex((e) => e[0] === id); if (i >= 0) queue.splice(i, 1); };
  performance.now = () => vt;
  window.__frame = (dt) => { vt += dt; for (const [, cb] of queue.splice(0)) cb(vt); };
  window.__vt = () => vt;
  let seed = Number(new URLSearchParams(location.search).get('seed') || 1) >>> 0;
  Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  window.__pad = null;
  Object.defineProperty(navigator, 'getGamepads', { value: () => [window.__pad, null, null, null], configurable: true });
  window.__audio = [];
  const AC = window.AudioContext;
  window.AudioContext = function (...a) {
    const c = new AC(...a);
    window.__ac = c;
    const create = c.createOscillator.bind(c);
    c.createOscillator = () => {
      const o = create();
      const start = o.start.bind(o);
      o.start = (when) => { window.__audio.push({ vt, when, state: c.state }); return start(when); };
      return o;
    };
    return c;
  };
  ${STATE_JS}
})();`;

export async function launch({ headless = true, args = [] } = {}) {
  const profile = await mkdtemp(join(tmpdir(), "onoff-m0-"));
  const proc = spawn(CHROME, [
    headless ? "--headless=new" : "",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    "--no-first-run", "--no-default-browser-check", "--mute-audio",
    "--window-size=1280,800",
    ...args,
    "about:blank",
  ].filter(Boolean), { stdio: "ignore" });
  const portFile = join(profile, "DevToolsActivePort");
  for (let i = 0; i < 200 && !existsSync(portFile); i++) await new Promise((r) => setTimeout(r, 50));
  const [port] = (await readFile(portFile, "utf8")).split("\n");
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = targets.find((t) => t.type === "page");
  const cdp = await connect(page.webSocketDebuggerUrl);
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  return {
    cdp,
    async close() {
      // The reply to Browser.close can be lost when the browser goes first:
      // never wait for it more than 2 s (added in M3; a lost reply used to
      // leave the test run hanging).
      try {
        await Promise.race([cdp.send("Browser.close"), new Promise((r) => setTimeout(r, 2000))]);
      } catch { /* already gone */ }
      proc.kill();
      await new Promise((r) => setTimeout(r, 300));
      await rm(profile, { recursive: true, force: true }).catch(() => {});
    },
  };
}

function connect(url) {
  const ws = new WebSocket(url);
  let id = 0;
  const pending = new Map();
  const listeners = [];
  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.id && pending.has(msg.id)) {
      const { ok, fail } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? fail(new Error(msg.error.message)) : ok(msg.result);
    } else if (msg.method) {
      for (const l of listeners) l(msg);
    }
  };
  return new Promise((ok) => ws.onopen = () => ok({
    send(method, params = {}) {
      return new Promise((resolve, fail) => {
        pending.set(++id, { ok: resolve, fail });
        ws.send(JSON.stringify({ id, method, params }));
      });
    },
    on(fn) { listeners.push(fn); },
  }));
}

export async function evaluate(cdp, expression) {
  const r = await cdp.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
}

// Each tab keeps one injected init script: replace it, never stack them
// (a second copy would run on top of the first on every later page).
export async function setInit(cdp, source) {
  if (cdp.initId) await cdp.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: cdp.initId });
  cdp.initId = source ? (await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source })).identifier : null;
}

export async function open(cdp, url, { virtual = true } = {}) {
  if (process.env.M0_DEBUG) process.stderr.write(`open ${url.slice(0, 100)}\n`);
  await setInit(cdp, virtual ? INIT : null);
  const loaded = new Promise((ok) => cdp.on((m) => m.method === "Page.loadEventFired" && ok()));
  await cdp.send("Page.navigate", { url });
  await loaded;
}

// Synthetic key events on document, as keys.js and the game listen there.
export const keyJs = (type, key) =>
  `document.dispatchEvent(new KeyboardEvent(${JSON.stringify(type)}, { key: ${JSON.stringify(key)}, bubbles: true, cancelable: true }))`;

// Runs a script of per-frame actions with a fixed dt and returns one state
// per frame (taken after the frame). actions: Map frame -> [["down"|"up", key], ...]
export async function run(cdp, { frames, dt, actions = new Map() }) {
  // A macrotask between frames lets the game's async code (sleep() in
  // death/advance) resume exactly as it would between two real frames.
  const expr = `(async () => {
    const actions = new Map(${JSON.stringify([...actions])});
    const ch = new MessageChannel();
    const yieldTask = () => new Promise((r) => { ch.port1.onmessage = () => r(); ch.port2.postMessage(0); });
    const out = [];
    for (let f = 0; f < ${frames}; f++) {
      for (const [type, key] of actions.get(f) || []) {
        if (type === 'pad') { window.__pad = key; continue; }
        document.dispatchEvent(new KeyboardEvent(type === 'down' ? 'keydown' : 'keyup', { key, bubbles: true, cancelable: true }));
      }
      window.__frame(${dt});
      await yieldTask();
      out.push(window.__state());
    }
    return out;
  })()`;
  return evaluate(cdp, expr);
}
