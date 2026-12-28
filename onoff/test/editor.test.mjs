// SPDX-License-Identifier: GPL-3.0-or-later
// Dev tooling only (M4). The level editor, in real Chrome:
// - the same editing operations on the unmodified original and on the
//   restored page (the derived editor, D3) give the same drawing and the
//   same exported level, except shift-click removal, whose result differs
//   on purpose and is checked against its own expected values;
// - export, import and share through the Level menu;
// - old ?level= links, round trips, and every level played from its export;
// - touch editing and the touch buttons' editor menu;
// - without import maps the editor stays the original's.

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { playedLevels } from "../tools/m2/draws.mjs";
import { simulate, fromKeys } from "../tools/m2/model.mjs";
import { serve, launch, evaluate, compareWithOracle, byStep } from "./support/browser.mjs";
import { setInit } from "../tools/m0/harness.mjs";

const PUBLIC = fileURLToPath(new URL("../public/", import.meta.url));
const PORT = 9500 + Math.floor(Math.random() * 100);
const BASE = `http://127.0.0.1:${PORT}/`;
const fixtures = JSON.parse(await readFile(new URL("./fixtures/solutions.json", import.meta.url), "utf8"));
const levels = playedLevels(fixtures.seed);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Polls a page expression until it is truthy (a loaded machine is slow, a fixed wait is a guess).
async function until(expr, what, ms = 15000) {
  const end = Date.now() + ms;
  for (;;) {
    try { const v = await evaluate(cdp, expr); if (v) return v; } catch { /* the page is loading */ }
    if (Date.now() > end) throw new Error(`timed out waiting for ${what} (page: ${await evaluate(cdp, 'location.href + " " + document.readyState').catch((e) => e.message)})`);
    await wait(50);
  }
}

let server, browser, cdp;
const errors = [];
before(async () => {
  server = await serve(PUBLIC, PORT);
  browser = await launch();
  cdp = browser.cdp;
  await cdp.send("Network.enable");
  await cdp.send("Network.setBlockedURLs", { urls: ["*gc.zgo.at*", "*goatcounter*"] });
  await cdp.send("Browser.setDownloadBehavior", { behavior: "deny" });
  await cdp.send("Log.enable");
  cdp.on((m) => {
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  });
});
after(async () => {
  await browser?.close();
  server?.close();
});

async function open(url, { bridge = !url.includes('/original/') } = {}) {
  await setInit(cdp, null); // earlier comparisons leave their fake display behind
  const loaded = new Promise((ok) => cdp.on((m) => m.method === "Page.loadEventFired" && ok()));
  await cdp.send("Page.navigate", { url });
  await loaded;
  // Pages of ours have the registered editor once their modules ran (slow on a loaded machine).
  if (bridge) await until(`(() => { const f = document.getElementById('game'); const w = f && f.contentWindow ? f.contentWindow : window; return !!(w.LibreArcade && w.LibreArcade.editor && w.LibreArcade.screen); })()`, 'the editor');
  await wait(150);
}
const page = (expr) => evaluate(cdp, expr);
const frameJs = (expr) => page(`(() => { const w = document.getElementById('game').contentWindow; const d = w.document; return (${expr}); })()`);

// ---- editing operations, the same JS on the original and the restored page

// Everything the scenario does, by SVG coordinates through the page's own
// transform, with mouse events like the ones a mouse sends.
const EDIT_JS = `window.__e = (() => {
  const svg = () => document.getElementById('editor');
  const key = (type, k) => document.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true }));
  const tap = (k) => { key('keydown', k); key('keyup', k); };
  const items = () => [...svg().children].slice(2); // guy, goal, platforms, spikes, then added ones
  const box = (el) => ({ x: +el.getAttribute('x'), y: +el.getAttribute('y'), width: +el.getAttribute('width'), height: +el.getAttribute('height') });
  const client = (x, y) => { const m = svg().getScreenCTM(); return { clientX: m.a * x + m.e, clientY: m.d * y + m.f }; };
  const fire = (target, type, p, buttons, extra) => target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window, button: 0, buttons, ...client(...p), ...extra }));
  const drag = (el, from, moves) => {
    let p = [...from];
    fire(el, 'mousedown', p, 1);
    for (const [dx, dy] of moves) { p = [p[0] + dx, p[1] + dy]; fire(document, 'mousemove', p, 1); }
    fire(document, 'mouseup', p, 0);
  };
  const shiftClick = (el) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: true }));
  const dbl = (el) => el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
  const toEditor = () => { tap('ArrowDown'); tap('ArrowDown'); tap('Enter'); };
  const drawing = () => items().map((el) => [el.tagName, el.getAttribute('class'), ...['x', 'y', 'width', 'height'].map((a) => el.getAttribute(a))]);
  const exported = () => (window.LibreArcade && window.LibreArcade.editor ? JSON.stringify(window.LibreArcade.editor) : null);
  return { svg, key, tap, items, box, drag, shiftClick, dbl, toEditor, drawing, exported };
})(); true`;

const SCENARIO = `(() => {
  const e = window.__e;
  e.toEditor();
  e.tap('p');
  const bar = e.items().at(-1);
  e.drag(bar, [24, 24], [[100, 50], [100, 50], [30, 10]]); // move to (230, 110)
  let b = e.box(bar);
  e.drag(bar, [b.x + b.width - 1, b.y + b.height / 2], [[40, 0], [20, 0]]); // resize east
  b = e.box(bar);
  e.drag(bar, [b.x + b.width / 2, b.y + b.height - 1], [[0, 25]]); // resize south
  e.dbl(bar); // dark layer
  e.key('keydown', 's'); e.tap('u'); e.key('keyup', 's');
  const spikes = e.items().at(-1);
  e.drag(spikes, [8, 4], [[0, 120], [60, 40]]); // move
  b = e.box(spikes);
  e.drag(spikes, [b.x + b.width - 1, b.y + 2], [[32, 0]]); // lengthen
  e.key('keydown', 's'); e.tap('l'); e.key('keyup', 's');
  const left = e.items().at(-1);
  e.drag(left, [3, 20], [[300, 100]]);
  const [guy, goal, sampleBar] = e.items();
  e.drag(guy, [105, 310], [[10, -20]]);
  e.drag(goal, [505, 305], [[-30, 5]]);
  e.drag(sampleBar, [100, 380], [[-20, -30]]);
  return { drawing: e.drawing(), exported: e.exported() };
})()`;

// Press G and read the address the page navigates to: the authors' export.
async function exportByG() {
  const loaded = new Promise((ok) => cdp.on((m) => m.method === "Page.frameNavigated" && ok()));
  await page(`setTimeout(() => window.__e.tap('g'), 0); true`);
  await loaded;
  return until(`new URL(location.href).searchParams.get('level') && document.readyState === 'complete'`, 'the level link').then(() => page(`new URL(location.href).searchParams.get('level')`));
}

test("the same edits on the original and on the restored page: the same drawing, the same exported level", async () => {
  await open(`${BASE}original/index.html`);
  await page(EDIT_JS);
  const original = await page(SCENARIO);
  const originalLevel = await exportByG();

  await open(`${BASE}game.html`);
  await page(EDIT_JS);
  const restored = await page(SCENARIO);
  const restoredLevel = await exportByG();

  assert.deepEqual(restored.drawing, original.drawing, "the same elements, positions and layers");
  assert.equal(restoredLevel, originalLevel, "the same exported level text");
  assert.equal(restored.exported, restoredLevel, "the registered editor exports what G puts in the address");
  assert.equal(original.exported, null, "the original has no registered editor");
  const level = JSON.parse(restoredLevel);
  assert.equal(level[2].length, 2, "the sample platform and the new one");
  assert.equal(level[3].length, 3, "the sample strip and two new ones");
  assert.deepEqual(errors, []);
});

test("shift-click removal: the original loses the other items from its export (kept as it was), the restored page keeps them", async () => {
  const REMOVE = `(() => {
    const e = window.__e;
    e.toEditor();
    e.tap('p'); e.tap('p'); // two new platforms
    e.shiftClick(e.items()[2]); // the sample platform
    e.key('keydown', 's'); e.tap('d'); e.key('keyup', 's'); // a new spike strip
    e.shiftClick(e.items()[2]); // the sample spike strip (the removed platform's element is gone)
    return e.drawing();
  })()`;
  await open(`${BASE}original/index.html`);
  await page(EDIT_JS);
  const originalDrawing = await page(REMOVE);
  const originalLevel = JSON.parse(await exportByG());

  await open(`${BASE}game.html`);
  await page(EDIT_JS);
  const restoredDrawing = await page(REMOVE);
  const exported = await page(`window.__e.exported()`);
  const restoredLevel = JSON.parse(await exportByG());

  assert.deepEqual(restoredDrawing, originalDrawing, "both draw the same: the removed items are gone from the screen");
  assert.equal(restoredDrawing.length, 5, "guy, goal, two platforms, the new strip");
  // The original's export holds only the removed items, not what is drawn.
  assert.deepEqual(originalLevel[2], [[84, 361, 362, 48, 1]], "the original exports the platform it removed and loses the two new ones");
  assert.deepEqual(originalLevel[3], [[446, 401, 176, 8, 1, "up"]], "and the strip it removed, losing the new one");
  // The restored page exports what is on screen.
  assert.deepEqual(restoredLevel[2], [[0, 0, 48, 48, 1], [0, 0, 48, 48, 1]]);
  assert.deepEqual(restoredLevel[3], [[0, 0, 64, 8, 1, "down"]]);
  assert.equal(exported, JSON.stringify(restoredLevel));
});

// ---- levels: round trips, every level played from its export

test("every fixed level loaded into the editor exports exactly what the original editor exports", async () => {
  const random = new Set([12, 14, 17]);
  const fixed = [];
  for (let n = 1; n <= 25; n++) if (!random.has(n)) fixed.push(n);
  for (const n of fixed) {
    await open(`${BASE}original/editor.html`);
    await page(`(() => { for (let i = 1; i < ${n}; i++) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); })(); true`);
    await page(`setTimeout(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'g', bubbles: true })), 0); true`);
    const oracle = await until(`new URL(location.href).searchParams.get('level')`, `level ${n} to be exported`);
    assert.ok(oracle, `level ${n}: the original editor exported`);
    await open(`${BASE}game.html?seed=${fixtures.seed}`);
    await until(`!!(window.LibreArcade && window.LibreArcade.editor)`, 'the editor');
    const restored = await page(`(() => { const ed = window.LibreArcade.editor; ed.levels = [${JSON.stringify(levels[n - 1])}]; ed.level = 0; return JSON.stringify(ed); })()`);
    assert.equal(restored, oracle, `level ${n}`);
  }
});

test("round trip: export, import, export gives the same text, for all 25 levels", async () => {
  await open(`${BASE}game.html?seed=${fixtures.seed}`);
  const results = await page(`(() => {
    const ed = window.LibreArcade.editor;
    return ${JSON.stringify(levels)}.map((level) => {
      ed.levels = [level]; ed.level = 0;
      const first = JSON.stringify(ed);
      ed.levels = [JSON.parse(first)]; ed.level = 0;
      return [first, JSON.stringify(ed)];
    });
  })()`);
  results.forEach(([first, second], i) => assert.equal(second, first, `level ${i + 1}`));
});

const AFTER_GOAL = 150;
for (const { level: n, steps, keys } of fixtures.levels) {
  test(`level ${n} written out by the editor and opened by its ?level= link is won exactly as the original data is`, async () => {
    const data = levels[n - 1];
    await open(`${BASE}game.html?seed=${fixtures.seed}`);
    const written = await page(`(() => { const ed = window.LibreArcade.editor; ed.levels = [${JSON.stringify(data)}]; ed.level = 0; return JSON.stringify(ed); })()`);
    const model = simulate(data, fromKeys(keys, steps));
    const rate = n % 2 ? 60 : 144;
    const { oracle } = await compareWithOracle(cdp, BASE, `?seed=${fixtures.seed}&level=${encodeURIComponent(written)}`, {
      rate, frames: Math.ceil((steps + AFTER_GOAL) * rate / 60), stepActions: byStep(keys),
      oracleQuery: `?seed=${fixtures.seed}&level=${encodeURIComponent(JSON.stringify(data))}`,
    });
    model.forEach((m, i) => assert.deepEqual([oracle[i].x, oracle[i].y, oracle[i].on], [m.x, m.y, m.on], `step ${i + 1}`));
    assert.equal(oracle.at(-1).congrats, true);
    assert.equal(oracle.at(-1).deaths, "0");
  });
}

test("a link made by the original game opens on the toolbar page and plays exactly as on the original", async () => {
  await open(`${BASE}original/index.html`);
  await page(EDIT_JS);
  await page(SCENARIO);
  await exportByG();
  const search = await page(`location.search`);
  assert.match(search, /^\?level=/);
  const stepActions = new Map([[0, [["down", "d"]]], [25, [["down", "w"]]], [26, [["up", "w"]]], [80, [["up", "d"]]]]);
  const { oracle } = await compareWithOracle(cdp, BASE, search, { rate: 60, frames: 200, stepActions, transport: "framekeys" });
  assert.equal(oracle[1].game, true, "the level plays at once");
  assert.ok(oracle.some((s) => s.x !== oracle[0].x), "and the guy moves");
});

// ---- the Level menu in the toolbar page

const action = (name, nth = 0) => `document.querySelectorAll('[data-action="${name}"]')[${nth}]`;
const enabled = () => page(`[...document.querySelectorAll('#levelMenu button')].filter((b) => !b.disabled).map((b) => b.dataset.action + (b.dataset.dir || ''))`);


test("the Level menu follows the screen: little on the title, everything in the editor", async () => {
  await open(`${BASE}index.html`);
  assert.deepEqual(await enabled(), ["openEditor", "editorHelp", "import"]);
  assert.equal(await page(`document.getElementById('levelNote').hidden`), true);
  await page(`${action("openEditor")}.click()`);
  await wait(250);
  assert.equal(await frameJs(`w.LibreArcade.screen()`), "editor");
  assert.deepEqual(await enabled(), ["addPlatform", "spikeu", "spiked", "spikel", "spiker", "remove", "play", "back", "editorHelp", "import", "export", "share"]);
  await page(`${action("back")}.click()`);
  await wait(250);
  assert.equal(await frameJs(`w.LibreArcade.screen()`), "title");
  assert.deepEqual(await enabled(), ["openEditor", "editorHelp", "import"]);
});

test("the Level menu's commands do what the keys do: the same exported level", async () => {
  await open(`${BASE}game.html`);
  await page(EDIT_JS);
  await page(`(() => { window.__e.toEditor(); window.__e.tap('p'); window.__e.key('keydown', 's'); window.__e.tap('r'); window.__e.key('keyup', 's'); window.__e.tap('p'); return true; })()`);
  const byKeys = await page(`window.__e.exported()`);
  await open(`${BASE}index.html`);
  await page(`${action("openEditor")}.click()`);
  await wait(200);
  await page(`${action("addPlatform")}.click()`);
  await page(`${action("spike")}`.replace("[0]", "[3]") + ".click()"); // the fourth: right
  await page(`${action("addPlatform")}.click()`);
  assert.equal(await frameJs(`JSON.stringify(w.LibreArcade.editor)`), byKeys);
});

// Captures what Export to file hands to the browser, instead of downloading.
const CAPTURE_JS = `(() => {
  window.__downloads = [];
  const create = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (blob) => { window.__pending = blob; return create(blob); };
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.download) { const name = this.download; window.__pending.text().then((text) => window.__downloads.push({ name, text })); return; }
    return click.call(this);
  };
  return true;
})()`;

test("Export to file: the exact text of the editor's own export, named onoff-level.json", async () => {
  await open(`${BASE}index.html`);
  await page(CAPTURE_JS);
  await page(`${action("openEditor")}.click()`);
  await wait(200);
  await page(`${action("addPlatform")}.click()`);
  await page(`${action("export")}.click()`);
  await wait(200);
  const [file] = await page(`window.__downloads`);
  const live = await frameJs(`JSON.stringify(w.LibreArcade.editor)`);
  assert.equal(file.name, "onoff-level.json");
  assert.equal(file.text, live);
  assert.equal(file.text, '[[100,300],[500,300],[[84,361,362,48,1],[0,0,48,48,1]],[[446,401,176,8,1,"up"]]]');
  assert.ok(!file.text.endsWith("\n"));
});

test("a level played from a ?level= link can be exported and shared as it came", async () => {
  const data = JSON.stringify(levels[4]);
  await open(`${BASE}index.html?seed=${fixtures.seed}&level=${encodeURIComponent(data)}`);
  await page(CAPTURE_JS);
  assert.equal(await frameJs(`w.LibreArcade.screen()`), "play");
  assert.deepEqual(await enabled(), ["openEditor", "editorHelp", "import", "export", "share"]);
  await page(`${action("export")}.click()`);
  await wait(200);
  assert.equal((await page(`window.__downloads`))[0].text, data);
  await page(`${action("share")}.click()`);
  const link = await page(`document.getElementById('shareLink').value`);
  assert.equal(new URL(link).searchParams.get("level"), data);
});

test("Share link: the toolbar page's address with the level, opening it plays that level", async () => {
  await open(`${BASE}index.html`);
  await page(`${action("openEditor")}.click()`);
  await wait(200);
  await page(`${action("addPlatform")}.click()`);
  const level = await frameJs(`JSON.stringify(w.LibreArcade.editor)`);
  await page(`${action("share")}.click()`);
  assert.equal(await page(`document.getElementById('shareDialog').open`), true);
  const link = await page(`document.getElementById('shareLink').value`);
  assert.equal(link, `${BASE}index.html?${new URLSearchParams({ level })}`);
  assert.equal(new URL(link).searchParams.get("level"), level);
  await open(link);
  assert.equal(await frameJs(`w.LibreArcade.screen()`), "play");
  assert.equal(await frameJs(`new URL(w.location.href).searchParams.get('level')`), level);
  assert.equal(await frameJs(`d.querySelectorAll('#game rect, #game svg').length > 0`), true);
});

async function importText(text, name = "level.json") {
  const dir = await mkdtemp(join(tmpdir(), "onoff-m4-"));
  const path = join(dir, name);
  await writeFile(path, text);
  const { result } = await cdp.send("Runtime.evaluate", { expression: `document.getElementById('levelFile')` });
  await cdp.send("DOM.enable");
  await cdp.send("DOM.setFileInputFiles", { files: [path], objectId: result.objectId });
  await wait(300);
}

test("Import from file: the level opens in the editor and exports back unchanged", async () => {
  await open(`${BASE}index.html`);
  const text = JSON.stringify(levels[9]); // from the title screen: the editor opens by itself
  await importText(text);
  assert.equal(await frameJs(`w.LibreArcade.screen()`), "editor");
  assert.equal(await frameJs(`JSON.stringify(w.LibreArcade.editor)`), text);
  assert.equal(await page(`document.getElementById('importErrorDialog').open`), false);
});

const BAD = [
  ["not json", "{nope", "problemJson"],
  ["not a level", "[1,2,3]", "problemShape"],
  ["guy not two numbers", JSON.stringify([[1], [2, 3], [], []]), "problemGuy"],
  ["goal not numbers", JSON.stringify([[1, 2], ["a", 3], [], []]), "problemGoal"],
  ["bad platform", JSON.stringify([[1, 2], [3, 4], [[0, 0, 10, 10, 1], [0, 0, 10]], []]), "problemBar", 2],
  ["bad spike direction", JSON.stringify([[1, 2], [3, 4], [], [[0, 0, 16, 8, 1, "up"], [0, 0, 16, 8, 1, "north"]]]), "problemSpike", 2],
  ["huge number", JSON.stringify([[1, 2], [3, 4], [[0, 0, 1e9, 10, 1]], []]), "problemBar", 1],
  ["too many", JSON.stringify([[1, 2], [3, 4], Array(201).fill([0, 0, 10, 10, 1]), []]), "problemMany"],
];
test("Import from file: a file that is not a level is refused with a message, the editor left as it was", async () => {
  await open(`${BASE}index.html`);
  await page(`${action("openEditor")}.click()`);
  await wait(200);
  await page(`${action("addPlatform")}.click()`);
  const before = await frameJs(`JSON.stringify(w.LibreArcade.editor)`);
  for (const [why, text, problem, n] of BAD) {
    await importText(text);
    await until(`document.getElementById('importErrorDialog').open`, `the error dialog for "${why}"`);
    assert.equal(await page(`document.getElementById('importErrorDialog').open`), true, why);
    const shown = await page(`document.getElementById('importErrorText').textContent`);
    assert.equal(shown, (await page(`ONI18N.en.${problem}`)).replace("{n}", n), why);
    await page(`document.getElementById('importErrorDialog').close()`);
    assert.equal(await frameJs(`JSON.stringify(w.LibreArcade.editor)`), before, `${why}: unchanged`);
    assert.equal(await frameJs(`w.LibreArcade.screen()`), "editor");
  }
});

test("the editor's commands are all documented, in English and in Italian", async () => {
  await open(`${BASE}index.html`);
  const words = {
    en: ["Drag", "Double-click", "Shift-click", "P:", "S with U, D, L or R", "G:", "C:", "H:", "Esc", "Left and Right arrows", "Double-tap", "Export to file", "Import from file", "Share link"],
    it: ["Trascina", "Doppio clic", "Maiusc", "P:", "S con U, D, L o R", "G:", "C:", "H:", "Esc", "frecce Sinistra e Destra", "doppio tocco", "Esporta su file", "Importa da file", "Link da condividere"],
  };
  for (const lang of ["en", "it"]) {
    if (lang === "it") await page(`document.getElementById('langBtn').click()`);
    await page(`document.querySelectorAll('[data-action="editorHelp"]')[0].click()`);
    const text = await page(`document.getElementById('editorDialog').textContent`);
    for (const w of words[lang]) assert.ok(text.toLowerCase().includes(w.toLowerCase()), `${lang}: "${w}"`);
    // every dialog string exists in both languages
    await page(`document.getElementById('editorDialog').close()`);
  }
  await page(`document.getElementById('langBtn').click()`);
  const missing = await page(`Object.keys(ONI18N.en).filter((k) => !(k in ONI18N.it)).concat(Object.keys(ONI18N.it).filter((k) => !(k in ONI18N.en)))`);
  assert.deepEqual(missing, []);
});

// ---- touch

const TOUCH = async (type, ...points) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
async function touchPage(url) {
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1100, height: 760, deviceScaleFactor: 1, mobile: false });
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await open(url);
  await page(`document.querySelector('[data-action="openEditor"]').click()`);
  await wait(250);
}
const toPage = (x, y) => page(`(() => { const f = document.getElementById('game'); const r = f.getBoundingClientRect(); const m = f.contentDocument.getElementById('editor').getScreenCTM(); return [r.left + m.a * ${x} + m.e, r.top + m.d * ${y} + m.f]; })()`);

async function swipe(from, moves, how) {
  let [x, y] = from;
  if (how === "touch") await TOUCH("touchStart", [x, y]); else await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 });
  for (const [dx, dy] of moves) {
    x += dx; y += dy;
    if (how === "touch") await TOUCH("touchMove", [x, y]); else await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "left", buttons: 1 });
  }
  if (how === "touch") await TOUCH("touchEnd"); else await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", buttons: 0, clickCount: 1 });
  await wait(100);
}

test("touch editing: a finger moves and resizes exactly as a mouse does", async () => {
  const exportAfter = async (how) => {
    await touchPage(`${BASE}index.html`);
    await page(`document.querySelector('[data-action="addPlatform"]').click()`);
    const [x, y] = await toPage(24, 24);
    const scale = (await toPage(25, 24))[0] - x;
    await swipe([x, y], [[90 * scale, 40 * scale], [60 * scale, 20 * scale]], how); // move
    const [ex, ey] = await toPage(24 + 150 - 2, 24 + 60 + 20);
    await swipe([ex, ey], [[30 * scale, 0]], how); // resize from the east edge
    await page(`document.querySelector('[data-action="spike"][data-dir="u"]').click()`);
    const [sx, sy] = await toPage(6, 4);
    await swipe([sx, sy], [[0, 100 * scale], [100 * scale, 10 * scale]], how);
    return frameJs(`JSON.stringify(w.LibreArcade.editor)`);
  };
  const withMouse = await exportAfter("mouse");
  const withTouch = await exportAfter("touch");
  assert.equal(withTouch, withMouse);
  const level = JSON.parse(withTouch);
  assert.notDeepEqual(level[2].at(-1), [0, 0, 48, 48, 1], "the platform moved");
  assert.notEqual(level[3].at(-1)[0], 0, "the strip moved");
});

test("touch editing: a double-tap switches the layer, once; the browser's mouse emulation adds nothing", async () => {
  await touchPage(`${BASE}index.html`);
  await page(`document.querySelector('[data-action="addPlatform"]').click()`);
  const [x, y] = await toPage(24, 24);
  // The page counts a double-tap within 400 ms. On a loaded machine the two
  // DevTools round trips can take longer than that, which says nothing about
  // the page: such an attempt (no layer change, gap over 300 ms) is repeated.
  let level, gap;
  for (let attempt = 0; attempt < 4; attempt++) {
    await TOUCH("touchStart", [x, y]); await TOUCH("touchEnd"); await wait(80);
    const first = Date.now();
    await TOUCH("touchStart", [x, y]); gap = Date.now() - first;
    await TOUCH("touchEnd"); await wait(400);
    level = JSON.parse(await frameJs(`JSON.stringify(w.LibreArcade.editor)`));
    if (gap <= 300 || level[2].at(-1)[4] === 0) break;
    await wait(600);
  }
  assert.ok(gap <= 300 || level[2].at(-1)[4] === 0, "a double-tap was delivered within the window (last gap " + gap + " ms)");
  assert.deepEqual(level[2].at(-1), [0, 0, 48, 48, 0]);
  // one slow tap does nothing
  await wait(500);
  await TOUCH("touchStart", [x, y]); await TOUCH("touchEnd"); await wait(700);
  level = JSON.parse(await frameJs(`JSON.stringify(w.LibreArcade.editor)`));
  assert.deepEqual(level[2].at(-1), [0, 0, 48, 48, 0]);
});

test("touch editing: Remove, then a tap on an item, removes that item and keeps the others", async () => {
  await touchPage(`${BASE}index.html`);
  await page(`document.querySelector('[data-action="addPlatform"]').click()`);
  await page(`document.querySelector('[data-action="remove"]').click()`);
  assert.equal(await page(`document.querySelector('[data-action="remove"]').getAttribute('aria-pressed')`), "true");
  const [x, y] = await toPage(24, 24);
  await TOUCH("touchStart", [x, y]); await TOUCH("touchEnd"); await wait(200);
  assert.equal(await page(`document.querySelector('[data-action="remove"]').getAttribute('aria-pressed')`), "false", "armed for one tap only");
  const level = JSON.parse(await frameJs(`JSON.stringify(w.LibreArcade.editor)`));
  assert.deepEqual(level[2], [[84, 361, 362, 48, 1]], "the new platform is gone, the sample one stays");
  assert.deepEqual(level[3], [[446, 401, 176, 8, 1, "up"]]);
  // Armed, then disarmed again by pressing Remove a second time.
  await page(`document.querySelector('[data-action="remove"]').click()`);
  await page(`document.querySelector('[data-action="remove"]').click()`);
  assert.equal(await page(`document.querySelector('[data-action="remove"]').getAttribute('aria-pressed')`), "false");
});

test("the touch buttons are hidden in the editor and back on the title", async () => {
  await touchPage(`${BASE}index.html`);
  assert.equal(await page(`getComputedStyle(document.getElementById('touchControls')).display`), "none");
  await page(`document.querySelector('[data-action="back"]').click()`);
  await wait(250);
  assert.notEqual(await page(`getComputedStyle(document.getElementById('touchControls')).display`), "none");
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: false });
  await cdp.send("Emulation.clearDeviceMetricsOverride");
});

// ---- without import maps the editor stays the authors' own

test("when the browser ignores import maps the original editor runs and the menu says so", async () => {
  await cdp.send("Fetch.enable", { patterns: [{ urlPattern: "*game.html*", requestStage: "Response" }] });
  const stop = new Promise(() => {});
  cdp.on(async (m) => {
    if (m.method !== "Fetch.requestPaused") return;
    const { requestId, responseStatusCode, responseHeaders } = m.params;
    const { body, base64Encoded } = await cdp.send("Fetch.getResponseBody", { requestId });
    const html = (base64Encoded ? Buffer.from(body, "base64").toString() : body).replace(/<script type="importmap">[^<]*<\/script>/, "");
    await cdp.send("Fetch.fulfillRequest", { requestId, responseCode: responseStatusCode, responseHeaders, body: Buffer.from(html).toString("base64") });
  });
  void stop;
  await open(`${BASE}index.html`, { bridge: false });
  await until(`(() => { const w = document.getElementById('game').contentWindow; return !!(w.LibreArcade && w.LibreArcade.screen && w.LibreArcade.screen() === 'title'); })()`, 'the game');
  assert.equal(await frameJs(`!!w.LibreArcade.editor`), false);
  assert.equal(await page(`document.getElementById('levelNote').hidden`), false);
  assert.deepEqual(await enabled(), ["editorHelp"]);
  // The game's own editor still opens from the title menu.
  await page(`(() => { const d = document.getElementById('game').contentDocument; const k = (key) => d.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); k('ArrowDown'); k('ArrowDown'); k('Enter'); return true; })()`);
  await wait(250);
  assert.equal(await frameJs(`w.LibreArcade.screen()`), "editor");
  await cdp.send("Fetch.disable");
});

test("nothing is stored in the browser (D11): editing, exporting, importing and sharing leave no storage behind", async () => {
  await cdp.send("Storage.clearDataForOrigin", { origin: BASE.slice(0, -1), storageTypes: "all" });
  await open(`${BASE}index.html`);
  await page(CAPTURE_JS);
  await page(`${action("openEditor")}.click()`);
  await wait(200);
  await page(`${action("addPlatform")}.click()`);
  await page(`${action("export")}.click()`);
  await importText(JSON.stringify(levels[2]));
  await page(`${action("share")}.click()`);
  await wait(200);
  const stored = await page(`({ local: localStorage.length, session: sessionStorage.length, cookie: document.cookie, frameLocal: document.getElementById('game').contentWindow.localStorage.length, databases: indexedDB.databases ? null : [] })`);
  assert.deepEqual([stored.local, stored.session, stored.cookie, stored.frameLocal], [0, 0, "", 0]);
  assert.deepEqual(await page(`indexedDB.databases().then((list) => list.length)`), 0);
});

test("no script error was raised in any of these pages", () => {
  assert.deepEqual(errors, []);
});
