#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Dev tooling: takes screenshots/03-editor.png (the page at 1280×800, level 9 in the editor) and 04-mobile.png (a
// 390×844 phone at 2×, level 7 with a stroke drawn with a finger) in headless Chrome, driven over the DevTools protocol. Set CHROME
// to its path if it is not in the usual place. 01-in-play.png and 02-level-16.png are frames drawn by the port's
// renderer, not page screenshots, and this script leaves them alone.
//   node scripts/screenshots.mjs

/* global WebSocket, fetch */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const chrome = [process.env.CHROME, "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome",
  "/usr/bin/chromium"].find((p) => p && existsSync(p));
if (!chrome) throw new Error("Chrome not found; set CHROME");
const types = { ".html": "text/html", ".mjs": "text/javascript", ".png": "image/png" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const pub = join(root, "public");
const server = http.createServer((req, res) => {
  const p = normalize(join(pub, decodeURIComponent(req.url.split("?")[0]).replace(/\/$/, "/index.html")));
  if (!p.startsWith(pub) || !existsSync(p)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": types[extname(p)] || "application/octet-stream" });
  res.end(readFileSync(p));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;

const profile = mkdtempSync(join(tmpdir(), "caph-shot-"));
const debug = 9700 + Math.floor(Math.random() * 100);
const proc = spawn(chrome, ["--headless=new", `--remote-debugging-port=${debug}`, `--user-data-dir=${profile}`,
  "--no-first-run", "--lang=en-US", "about:blank"], { stdio: "ignore" });
let target;
for (let i = 0; i < 80 && !target; i += 1) {
  try {
    target = (await (await fetch(`http://127.0.0.1:${debug}/json`)).json()).find((t) => t.type === "page");
  } catch { /* not yet */ }
  if (!target) await sleep(150);
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let id = 0;
const pending = new Map();
ws.addEventListener("message", (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
});
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const n = ++id;
  pending.set(n, (d) => (d.error ? reject(new Error(`${method}: ${d.error.message}`)) : resolve(d.result)));
  ws.send(JSON.stringify({ id: n, method, params }));
});
const ev = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true })).result.value;
const click = (sel) => ev(`document.querySelector(${JSON.stringify(sel)}).click()`);

// a closed loop in the game's own 1024×768 coordinates, turned into page coordinates
async function loop(cx, cy, rx, ry, n = 40) {
  const r = await ev("JSON.stringify(document.getElementById('screen').getBoundingClientRect())");
  const { left, top, width, height } = JSON.parse(r);
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * 2 * Math.PI;
    return [left + ((cx + rx * Math.cos(a)) * width) / 1024, top + ((cy + ry * Math.sin(a)) * height) / 768];
  });
}

async function drawWithFinger(points) {
  const tp = ([x, y]) => [{ x, y, id: 1, radiusX: 4, radiusY: 4, force: 1 }];
  await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: tp(points[0]) });
  for (const p of points.slice(1)) {
    await send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: tp(p) });
    await sleep(20);
  }
  await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

async function shot(name, w, h, mobile, steps) {
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile });
  await send("Emulation.setTouchEmulationEnabled", { enabled: mobile, maxTouchPoints: mobile ? 5 : 1 });
  await send("Emulation.setEmitTouchEventsForMouse", { enabled: false });
  await send("Page.navigate", { url: `http://127.0.0.1:${port}/index.html?seed=1` });
  for (let i = 0; i < 100 && !(await ev("document.body.classList.contains('ready')")); i += 1) await sleep(100);
  await sleep(2000); // the level fades in
  await steps();
  const { data } = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(root, "screenshots", name), Buffer.from(data, "base64"));
  console.log("wrote", name);
}

await send("Page.enable");
await send("Runtime.enable");

async function nextLevels(n) {
  for (let i = 0; i < n; i += 1) {
    await click('[data-key="n"]');
    await sleep(120);
  }
  await sleep(2000); // the new level fades in
}

// level 9 in the editor, with the phantom pen in blue and the Move switch on
await shot("03-editor.png", 1280, 800, false, async () => {
  await nextLevels(8);
  await click('[data-key="p"]');
  await sleep(200);
  await click('[data-key="x"]');
  await click('[data-key="3"]');
  await click("#right-mode");
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 640, y: 300 });
  await sleep(600);
});

// level 7, a stroke drawn with a finger in the empty corner, caught as it starts to fall
await shot("04-mobile.png", 390, 844, true, async () => {
  await nextLevels(6);
  await drawWithFinger(await loop(170, 150, 60, 40));
  await sleep(250);
});

ws.close();
proc.kill();
server.close();
await sleep(500);
try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome may still hold it; the OS cleans tmp */ }
