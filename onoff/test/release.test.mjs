// SPDX-License-Identifier: GPL-3.0-or-later
// Dev tooling only. M5: the packaged game. `npm run build` copies public/ to
// game/; this copy is put into a new empty folder, as a deployment would,
// served by scripts/serve.mjs and played in headless Chrome in real time with
// every request that leaves the site refused, as it would be offline.

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { launch, evaluate } from "./support/browser.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const PUBLIC = join(ROOT, "public");
const GAME = join(ROOT, "game");
const PORT = 8980 + Math.floor(Math.random() * 15);

async function files(dir, base = dir) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await files(path, base)));
    else found.push(path.slice(base.length + 1).split(sep).join("/"));
  }
  return found.sort();
}

let site, server, browser;

before(() => {
  const built = spawnSync(process.execPath, [join(ROOT, "scripts", "build.mjs")], { stdio: "ignore" });
  assert.equal(built.status, 0, "npm run build succeeds");
});

test("the build is a verbatim copy of public/, and nothing else", async () => {
  const publicFiles = await files(PUBLIC);
  assert.deepEqual(await files(GAME), publicFiles, "the same files");
  for (const name of publicFiles) {
    assert.ok((await readFile(join(GAME, name))).equals(await readFile(join(PUBLIC, name))), name + " is byte for byte public/'s");
  }
  assert.ok(publicFiles.includes("index.html") && publicFiles.includes("game.html"), "the page is at the root");
  for (const out of ["reference", "specs", "test", "docs", "evidence", "tools", "node_modules", "package.json"]) {
    assert.ok(!publicFiles.some((n) => n === out || n.startsWith(out + "/")), out + " stays out of the build");
  }
});

// ---- clean deployment: copy into an empty folder, serve it, play it ----

const errors = [];
const failed = [];
const statuses = [];
const outside = [];

async function listening(port) {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(`http://127.0.0.1:${port}/index.html`)).ok) return; } catch { /* not yet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("the server never answered");
}

test("copied into an empty folder and served by scripts/serve.mjs, it plays", async () => {
  site = await mkdtemp(join(tmpdir(), "onoff-site-"));
  assert.deepEqual(await readdir(site), [], "the folder starts empty");
  for (const name of await files(GAME)) {
    await mkdir(dirname(join(site, name)), { recursive: true });
    await writeFile(join(site, name), await readFile(join(GAME, name)));
  }
  server = spawn(process.execPath, [join(ROOT, "scripts", "serve.mjs"), site, String(PORT)], { stdio: "ignore" });
  await listening(PORT);
  browser = await launch();
  const { cdp } = browser;
  await cdp.send("Network.enable");
  await cdp.send("Log.enable");
  // Offline: whatever is not on this origin is refused (and recorded).
  await cdp.send("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
  cdp.on((m) => {
    if (m.method === "Fetch.requestPaused") {
      const url = m.params.request.url;
      if (url.startsWith(`http://127.0.0.1:${PORT}/`) || url.startsWith("data:")) {
        cdp.send("Fetch.continueRequest", { requestId: m.params.requestId }).catch(() => {});
      } else {
        outside.push(url);
        cdp.send("Fetch.failRequest", { requestId: m.params.requestId, errorReason: "InternetDisconnected" }).catch(() => {});
      }
    }
    if (m.method === "Network.responseReceived") statuses.push([m.params.response.url, m.params.response.status]);
    if (m.method === "Network.loadingFailed") failed.push(m.params);
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(m.params.args.map((a) => a.value ?? a.description).join(" "));
  });
  const loaded = new Promise((ok) => cdp.on((m) => m.method === "Page.loadEventFired" && ok()));
  await cdp.send("Page.navigate", { url: `http://127.0.0.1:${PORT}/index.html` });
  await loaded;
  await new Promise((r) => setTimeout(r, 1200));
  const page = (expr) => evaluate(cdp, expr);
  const frame = (expr) => page(`(() => { const w = document.getElementById('game').contentWindow; const d = w.document; return (${expr}); })()`);

  assert.equal(await frame(`!d.getElementById('title').hasAttribute('hidden')`), true, "the title screen shows");
  // Real time, no virtual clock: Enter starts level 1, then the guy walks.
  const key = (type, k) => page(`document.body.dispatchEvent(new KeyboardEvent('${type}', { key: '${k}', bubbles: true }))`);
  await key("keydown", "Enter");
  await key("keyup", "Enter");
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(await frame(`!d.getElementById('game').hasAttribute('hidden')`), true, "Enter started level 1");
  const x0 = await frame(`+d.getElementById('guy').parentNode.getAttribute('x')`);
  await key("keydown", "ArrowRight");
  await new Promise((r) => setTimeout(r, 700));
  await key("keyup", "ArrowRight");
  const x1 = await frame(`+d.getElementById('guy').parentNode.getAttribute('x')`);
  assert.ok(x1 > x0 + 20, `the guy walked right (${x0} to ${x1})`);
  // Italian, the instructions, and the editor with its Level menu.
  await page(`document.getElementById('langBtn').click()`);
  assert.equal(await page(`document.documentElement.lang`), "it");
  await page(`document.getElementById('langBtn').click()`);
  await page(`document.getElementById('helpBtn').click()`);
  assert.equal(await page(`document.getElementById('helpDialog').open`), true);
  await page(`document.getElementById('helpDialog').close()`);
  assert.equal(await page(`typeof document.getElementById('game').contentWindow.LibreArcade.editor`), "object", "the corrected editor is loaded");
});

test("nothing failed, nothing was refused but the visit counter, no console error", () => {
  assert.deepEqual(errors, []);
  assert.deepEqual(statuses.filter(([, s]) => s >= 400), []);
  assert.ok(statuses.length >= 10, "the site's own files were fetched (" + statuses.length + ")");
  assert.ok(statuses.every(([u]) => u.startsWith(`http://127.0.0.1:${PORT}/`)), "every answered request is the site's own");
  assert.deepEqual(outside.filter((u) => !/^https?:\/\/gc\.zgo\.at\/count\.js$/.test(u)), [], "no outside request but the counter script");
  assert.equal(failed.every((f) => f.errorText === "net::ERR_INTERNET_DISCONNECTED"), true, "the only failures are the refused outside ones");
});

after(async () => {
  if (browser) await browser.close();
  if (server) server.kill();
  await new Promise((r) => setTimeout(r, 500));
  if (site) await rm(site, { recursive: true, force: true }).catch(() => {});
});
