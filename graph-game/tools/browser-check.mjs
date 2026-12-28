#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// Plays the game in a real Chromium browser through the DevTools protocol:
// trusted mouse, touch and key events, opened from disk with the network cut.
//   npm run browser-check                      Microsoft Edge
//   BROWSER_PATH=/path/to/chrome npm run browser-check
//   npm run browser-check -- --screenshots     also rewrite screenshots/
//   npm run browser-check -- --page=<file>     check another copy of index.html

import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const browser = process.env.BROWSER_PATH ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const pageArgument = process.argv.find((a) => a.startsWith("--page="))?.slice(7);
const page = pathToFileURL(pageArgument ? resolve(pageArgument) : join(root, "public", "index.html")).href;
const takeScreenshots = process.argv.includes("--screenshots");

const profile = mkdtempSync(join(tmpdir(), "graph-game-"));
const child = spawn(browser, [
  "--headless=new",
  "--disable-gpu",
  "--no-first-run",
  "--remote-debugging-port=0",
  "--host-resolver-rules=MAP * ~NOTFOUND",
  `--user-data-dir=${profile}`,
  "about:blank",
], { stdio: "ignore" });

const pause = (ms) => new Promise((done) => setTimeout(done, ms));

async function connect() {
  for (let attempt = 0; attempt < 200; attempt++) {
    await pause(100);
    try {
      const port = readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0];
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const target = targets.find((t) => t.type === "page");
      if (!target) continue;
      const socket = new WebSocket(target.webSocketDebuggerUrl);
      await new Promise((done, fail) => {
        socket.onopen = done;
        socket.onerror = fail;
      });
      return socket;
    } catch {
      // the browser is still starting
    }
  }
  throw new Error("could not reach the browser");
}

const socket = await connect();
const waiting = new Map();
const errors = [];
const remote = new Set();
let serial = 0;

socket.onmessage = ({ data }) => {
  const message = JSON.parse(data);
  if (message.id) {
    const { done, fail } = waiting.get(message.id);
    waiting.delete(message.id);
    if (message.error) fail(new Error(message.error.message));
    else done(message.result);
  } else if (message.method === "Runtime.exceptionThrown") {
    errors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
  } else if (message.method === "Runtime.consoleAPICalled" && message.params.type === "error") {
    errors.push(message.params.args.map((a) => a.value ?? a.description).join(" "));
  } else if (message.method === "Network.requestWillBeSent") {
    const { url } = message.params.request;
    if (!url.startsWith(new URL(".", page).href) && !url.startsWith("data:")) remote.add(url);
  }
};

const send = (method, params = {}) =>
  new Promise((done, fail) => {
    const id = ++serial;
    waiting.set(id, { done, fail });
    socket.send(JSON.stringify({ id, method, params }));
  });

async function evaluate(expression) {
  const { result, exceptionDetails } = await send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
}

async function until(expression, what) {
  for (let attempt = 0; attempt < 200; attempt++) {
    if (await evaluate(expression)) return;
    await pause(25);
  }
  throw new Error(`timed out: ${what}`);
}

const checks = [];
let slowestLoad = 0;
function check(what, passed, detail = "") {
  checks.push(passed);
  console.log(`${passed ? "ok  " : "FAIL"} ${what}${detail ? ` (${detail})` : ""}`);
}

async function open(width, height, { touch = false, scale = 1 } = {}) {
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: touch });
  await send("Emulation.setTouchEmulationEnabled", { enabled: touch });
  await send("Page.navigate", { url: page });
  const started = Date.now();
  await until("document.readyState === 'complete' && document.querySelector('#title')?.open === true", "title screen");
  slowestLoad = Math.max(slowestLoad, Date.now() - started);
}

// Leaves the title screen for the setup dialog.
async function enter(press) {
  await press(await centre("#title button[value=play]"));
  await until("document.querySelector('#setup').open && !document.querySelector('#title').open", "setup dialog");
}

const centre = (selector) =>
  evaluate(`(() => { const r = document.querySelector('${selector}').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);

async function mouse({ x, y }) {
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
}

async function tap({ x, y }) {
  await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await pause(30);
}

async function key(name, code, virtual, text) {
  const event = { key: name, code, windowsVirtualKeyCode: virtual };
  await send("Input.dispatchKeyEvent", { type: "keyDown", ...event, ...(text ? { text } : {}) });
  await send("Input.dispatchKeyEvent", { type: "keyUp", ...event });
}

// The middle of a random edge that can still be played, in screen pixels.
const target = () =>
  evaluate(`(() => {
    const lines = [...document.querySelectorAll('#board line.edge')]
      .filter((l) => !/removed|shorted/.test(l.getAttribute('class')));
    const l = lines[Math.floor(Math.random() * lines.length)];
    const p = new DOMPoint((+l.getAttribute('x1') + +l.getAttribute('x2')) / 2,
      (+l.getAttribute('y1') + +l.getAttribute('y2')) / 2)
      .matrixTransform(document.querySelector('#board').getScreenCTM());
    return { x: p.x, y: p.y };
  })()`);

const moves = () =>
  evaluate("[...document.querySelectorAll('.count')].map((c) => +c.textContent.split(':')[1]).join('/')");
const finished = () => evaluate("!document.querySelector('#result').hidden");
const myTurn = "!document.querySelector('#result').hidden || document.querySelector('#side-cut').classList.contains('active')";

async function screenshot(name) {
  if (!takeScreenshots) return;
  const { data } = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(root, "screenshots", name), Buffer.from(data, "base64"));
}

const fits = () =>
  evaluate("document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight");
const boardSize = () =>
  evaluate("(() => { const r = document.querySelector('#board').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })()");

try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  console.log((await send("Browser.getVersion")).product);

  // Desktop, against the computer, with the mouse.
  await open(1024, 720);
  await evaluate("localStorage.clear()");
  await open(1024, 720);
  check("the title screen comes first, with the original lettering",
    await evaluate("document.querySelector('#title .lettering').naturalWidth === 322"));
  await screenshot("05-title.png");
  await enter(mouse);
  await screenshot("04-setup.png");
  await mouse(await centre("#setup button[value=start]"));
  await until(myTurn, "the computer's first move");
  check("desktop: the computer joins first", (await moves()) === "1/0", await moves());
  check("desktop: no scrolling", await fits(), (await boardSize()).join("x"));
  let turns = 0;
  while (!(await finished()) && turns < 200) {
    const before = await moves();
    await mouse(await target());
    if ((await moves()) !== before) await until(myTurn, "the computer's reply");
    turns++;
    if (turns === 14) await screenshot("01-in-play.png");
  }
  check("desktop: a whole game against the computer ends", await finished(),
    `${await evaluate("document.querySelector('#turn').textContent")}, moves ${await moves()}`);
  await screenshot("03-result.png");

  // Keyboard.
  await mouse(await centre("#again"));
  await until(myTurn, "a new game");
  await evaluate("document.querySelector('#board').focus()");
  await key("ArrowRight", "ArrowRight", 39);
  await key("ArrowRight", "ArrowRight", 39);
  const before = await moves();
  await key("Enter", "Enter", 13, "\r");
  await until(myTurn, "the reply to a keyboard move");
  check("keyboard: arrows choose and Enter plays", (await moves()) !== before, `${before} to ${await moves()}`);

  // Phone held upright, two players, in Italian, by touch.
  await open(390, 844, { touch: true, scale: 2 });
  check("phone: the title screen fits", await evaluate(
    "(() => { const d = document.querySelector('#title'); return d.scrollWidth <= d.clientWidth && d.scrollHeight <= d.clientHeight; })()"));
  await enter(tap);
  // From inside the setup dialog, where the header button cannot be reached.
  if ((await evaluate("document.documentElement.lang")) !== "it") await tap(await centre("#setup .language"));
  await until("document.documentElement.lang === 'it'", "Italian");
  await tap(await centre("#setup input[value=two]"));
  await tap(await centre("#setup button[value=start]"));
  await until("document.querySelectorAll('#board line.edge').length > 0 && !document.querySelector('#setup').open", "board");
  check("phone: Italian", (await evaluate("document.querySelector('#open-help').textContent")) === "Come si gioca");
  check("phone: no scrolling", await fits(), (await boardSize()).join("x"));
  let previewed = 0;
  let playedOnFirst = 0;
  let played = 0;
  let still = true;
  for (let n = 0; n < 300 && !(await finished()); n++) {
    const point = await target();
    const count = await moves();
    const shape = (await boardSize()).join();
    await tap(point);
    if ((await moves()) !== count) playedOnFirst++;
    if (await evaluate("!document.querySelector('#confirm').hidden")) previewed++;
    still &&= shape === (await boardSize()).join();
    await tap(point);
    if ((await moves()) !== count) played++;
    if (n === 25) await screenshot("02-phone.png");
  }
  check("phone: a first tap only shows the choice", playedOnFirst === 0 && previewed > 0, `${previewed} previews`);
  check("phone: the board does not move between the two taps", still);
  check("phone: a whole two player game ends", await finished(),
    `${await evaluate("document.querySelector('#turn').textContent")}, ${played} moves`);

  // Phone held sideways, and the rules.
  await open(844, 390, { touch: true, scale: 2 });
  await enter(tap);
  await tap(await centre("#setup button[value=start]"));
  await until("document.querySelectorAll('#board line.edge').length > 0 && !document.querySelector('#setup').open", "board");
  const [width, height] = await boardSize();
  check("phone sideways: no scrolling, board over 300 px high", (await fits()) && height > 300, `${width}x${height}`);
  await tap(await centre("#open-help"));
  check("the rules open", await evaluate("document.querySelector('#help').open"));

  check("opened from disk without a network, the page finishes loading within 10 s", slowestLoad < 10000, `slowest ${slowestLoad} ms`);
  check("no script errors", errors.length === 0, errors.join(" | "));
  // Only the analytics may be asked for, and it fails here as it does offline.
  const unexpected = [...remote].filter((url) => !url.includes("gc.zgo.at/count.js"));
  check("no remote requests besides the analytics", unexpected.length === 0, [...remote].join(" ") || "none at all");
} finally {
  socket.close();
  child.kill();
  await pause(500);
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* Windows may still hold a file */ }
}

const failed = checks.filter((passed) => !passed).length;
console.log(`${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
