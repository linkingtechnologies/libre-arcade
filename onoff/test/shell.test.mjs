// SPDX-License-Identifier: GPL-3.0-or-later
// Dev tooling only. The toolbar page in a real (headless) Chrome: the game
// loads in its frame without errors, the language switch, the dialogs, New
// game, and keys handed from the toolbar page to the game.

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { serve, launch, evaluate } from "./support/browser.mjs";

const PUBLIC = fileURLToPath(new URL("../public/", import.meta.url));
const PORT = 8930 + Math.floor(Math.random() * 50);
let server, browser;
const errors = [];
const requests = [];

before(async () => {
  server = await serve(PUBLIC, PORT);
  browser = await launch();
  const { cdp } = browser;
  await cdp.send("Network.enable");
  // No network in tests: the visit counter is blocked, everything else is local.
  await cdp.send("Network.setBlockedURLs", { urls: ["*gc.zgo.at*", "*goatcounter*"] });
  await cdp.send("Log.enable");
  cdp.on((m) => {
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === "Log.entryAdded" && m.params.entry.level === "error" && !/gc\.zgo\.at|ERR_BLOCKED_BY_CLIENT/.test(m.params.entry.text + (m.params.entry.url ?? ""))) errors.push(m.params.entry.text);
    if (m.method === "Network.requestWillBeSent") requests.push(m.params.request.url);
  });
  const loaded = new Promise((ok) => cdp.on((m) => m.method === "Page.loadEventFired" && ok()));
  await cdp.send("Page.navigate", { url: `http://127.0.0.1:${PORT}/index.html` });
  await loaded;
  await new Promise((r) => setTimeout(r, 800));
});
after(async () => {
  await browser?.close();
  server?.close();
});

const page = (expr) => evaluate(browser.cdp, expr);
const frame = (expr) => page(`(() => { const w = document.getElementById('game').contentWindow; const d = w.document; return (${expr}); })()`);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test("the game loads in the frame with the title screen and no errors", async () => {
  assert.equal(await frame(`!d.getElementById('title').hasAttribute('hidden')`), true);
  assert.equal(await frame(`typeof w.requestAnimationFrame === 'function' && w.performance.now() > 0`), true, "the 60 Hz clock runs");
  assert.deepEqual(errors, []);
  const foreign = requests.filter((u) => !u.startsWith(`http://127.0.0.1:${PORT}/`) && !/gc\.zgo\.at/.test(u) && !u.startsWith("data:"));
  assert.deepEqual(foreign, []);
});

test("Italian and English switch the toolbar and dialogs", async () => {
  assert.equal(await page(`document.querySelector('[data-i18n="newGame"]').textContent`), "New game");
  await page(`document.getElementById('langBtn').click()`);
  assert.equal(await page(`document.documentElement.lang`), "it");
  assert.equal(await page(`document.querySelector('[data-i18n="newGame"]').textContent`), "Nuova partita");
  assert.equal(await page(`document.getElementById('langBtn').textContent`), "EN");
  await page(`document.getElementById('helpBtn').click()`);
  assert.equal(await page(`document.getElementById('helpDialog').open`), true);
  assert.match(await page(`document.getElementById('helpDialog').textContent`), /Raggiungi la stella/);
  await page(`document.getElementById('helpDialog').close()`);
  await page(`document.getElementById('langBtn').click()`);
  assert.equal(await page(`document.documentElement.lang`), "en");
});

test("a key pressed on the toolbar page reaches the game, and New game returns to the title", async () => {
  await page(`document.activeElement.blur(); document.body.focus()`);
  await page(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))`);
  await page(`document.body.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }))`);
  await wait(300);
  assert.equal(await frame(`!d.getElementById('game').hasAttribute('hidden')`), true, "Enter started level 1");
  await page(`document.getElementById('newBtn').click()`);
  await wait(800);
  assert.equal(await frame(`!d.getElementById('title').hasAttribute('hidden')`), true, "back on the title screen");
  assert.equal(await frame(`w.location.pathname.endsWith('/game.html') && w.location.search === ''`), true);
  assert.deepEqual(errors, []);
});

// ---- M3: touch buttons, layout, focus, audio ----

// Where the game's picture is drawn (its visible SVG keeps the 768 x 480
// viewBox, centred: preserveAspectRatio's default), where the touch buttons
// are, and whether the picture's scale is the same on both axes.
const GEOMETRY = `(() => {
  const frame = document.getElementById('game');
  const fr = frame.getBoundingClientRect();
  const d = frame.contentDocument;
  const svg = [...d.querySelectorAll('body > svg')].find((s) => !s.hasAttribute('hidden'));
  const r = svg.getBoundingClientRect();
  const ctm = svg.getScreenCTM();
  const s = Math.min(r.width / 768, r.height / 480);
  const box = (b) => ({ left: b.left, top: b.top, right: b.right, bottom: b.bottom });
  const pic = { left: fr.left + r.left + (r.width - 768 * s) / 2, top: fr.top + r.top + (r.height - 480 * s) / 2 };
  pic.right = pic.left + 768 * s;
  pic.bottom = pic.top + 480 * s;
  return {
    pic, scale: [ctm.a, ctm.d], ratio: svg.getAttribute('preserveAspectRatio'),
    bar: document.querySelector('.toolbar').getBoundingClientRect().bottom,
    vw: innerWidth, vh: innerHeight,
    place: document.body.dataset.touch || null,
    shown: !document.getElementById('touchControls').hidden,
    buttons: [...document.querySelectorAll('#touchControls button')].map((b) => box(b.getBoundingClientRect())),
  };
})()`;

async function view(width, height, touch) {
  const { cdp } = browser;
  await cdp.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: touch });
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: touch, maxTouchPoints: touch ? 5 : 1 });
  const loaded = new Promise((ok) => cdp.on((m) => m.method === "Page.loadEventFired" && ok()));
  await cdp.send("Page.reload");
  await loaded;
  await wait(600);
  return page(GEOMETRY);
}

const overlap = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;

for (const [width, height, touch, place] of [[390, 844, true, "below"], [844, 390, true, "beside"], [1280, 800, true, "over"], [1280, 800, false, null]]) {
  test(`${width} x ${height}${touch ? ", touch" : ", no touch"}: the picture keeps 16:10 inside the window${place ? `, buttons ${place} it` : ", no buttons"}`, async () => {
    const g = await view(width, height, touch);
    assert.equal(g.vw, width);
    assert.ok(g.ratio === null || !/none/.test(g.ratio), "the original's aspect ratio rule is kept");
    assert.ok(Math.abs(g.scale[0] - g.scale[1]) < 1e-9, `the same scale on both axes: ${g.scale}`);
    const w = g.pic.right - g.pic.left, h = g.pic.bottom - g.pic.top;
    assert.ok(Math.abs(w / h - 1.6) < 1e-6, `16:10: ${w} x ${h}`);
    assert.ok(g.pic.left >= -0.5 && g.pic.right <= width + 0.5 && g.pic.top >= g.bar - 0.5 && g.pic.bottom <= height + 0.5, "the whole picture is on screen, under the toolbar");
    assert.ok(Math.min(width - w, height - g.bar - h) < 1, "the picture fills the space it has on one axis");
    assert.equal(g.shown, touch);
    assert.equal(g.place, place);
    if (!touch) return;
    for (const [i, b] of g.buttons.entries()) {
      assert.ok(b.right - b.left >= 48, `button ${i} at least 48 px`);
      assert.ok(b.left >= 0 && b.right <= width && b.top >= g.bar && b.bottom <= height, `button ${i} on screen`);
      for (const other of g.buttons.slice(i + 1)) assert.ok(!overlap(b, other), "buttons do not overlap");
      if (place !== "over") assert.ok(!overlap(b, g.pic), `button ${i} outside the picture`);
    }
    assert.deepEqual(errors, []);
  });
}

test("no scrolling or zooming on touch: touch-action none on both pages, a pinch leaves the scale at 1", async () => {
  await view(390, 844, true);
  const actions = await page(`[getComputedStyle(document.documentElement).touchAction, getComputedStyle(document.body).touchAction]`);
  assert.deepEqual(actions, ["none", "none"]);
  assert.equal(await frame(`getComputedStyle(d.documentElement).touchAction`), "none");
  assert.equal(await frame(`getComputedStyle(d.documentElement).userSelect`), "none");
  await browser.cdp.send("Input.synthesizePinchGesture", { x: 195, y: 300, scaleFactor: 2, gestureSourceType: "touch" });
  await wait(300);
  assert.equal(await page(`visualViewport.scale`), 1);
  assert.equal(await page(`[scrollX, scrollY].join()`), "0,0");
});

// Real touches (DevTools touch events, as a touch screen sends them) on the
// buttons' centres.
async function touch(type, points) {
  await browser.cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
}
const centre = (b) => [(b.left + b.right) / 2, (b.top + b.bottom) / 2];

test("touch: OK starts the game, then two fingers walk and jump together, and the buttons take no focus", async () => {
  const g = await view(390, 844, true);
  await frame(`(w.__keys = [], ['keydown', 'keyup'].forEach((t) => d.addEventListener(t, (e) => w.__keys.push(t + ' ' + e.key))), true)`);
  assert.equal(await page(`[...document.querySelectorAll('#touchControls button')].map((b) => b.textContent).join(' ')`), "▲ ▼ Esc OK");
  await touch("touchStart", [centre(g.buttons[3])]);
  await touch("touchEnd", []);
  await wait(300);
  assert.equal(await frame(`w.LibreArcade.screen()`), "play");
  assert.equal(await page(`[...document.querySelectorAll('#touchControls button')].map((b) => b.textContent).join(' ')`), "◀ ▶ ◐ ▲");
  const x0 = await frame(`+d.getElementById('guy').parentNode.getAttribute('x')`);
  await touch("touchStart", [centre(g.buttons[1])]);
  await touch("touchMove", [centre(g.buttons[1]), centre(g.buttons[3])]);
  await wait(400);
  await touch("touchEnd", []);
  await wait(100);
  assert.deepEqual(await frame(`w.__keys`), ["keydown Enter", "keyup Enter", "keydown ArrowRight", "keydown ArrowUp", "keyup ArrowRight", "keyup ArrowUp"]);
  assert.ok(await frame(`+d.getElementById('guy').parentNode.getAttribute('x')`) > x0, "walked right");
  assert.ok(!(await page(`!!document.activeElement.closest('#touchControls')`)), "no touch button took the focus");
});

test("touch: one tap of ◐ switches the layer once; the labels follow the language", async () => {
  const g = await view(390, 844, true);
  await touch("touchStart", [centre(g.buttons[3])]);
  await touch("touchEnd", []);
  await wait(300);
  const before = await frame(`d.body.classList.contains('on')`);
  await touch("touchStart", [centre(g.buttons[2])]);
  await wait(400); // held: no auto-repeat
  await touch("touchEnd", []);
  await wait(100);
  assert.equal(await frame(`d.body.classList.contains('on')`), !before);
  await page(`document.getElementById('langBtn').click()`);
  assert.deepEqual(await page(`[...document.querySelectorAll('#touchControls button')].map((b) => b.getAttribute('aria-label'))`),
    ["Sinistra", "Destra", "Cambia strato", "Salta"]);
  assert.match(await page(`document.getElementById('helpDialog').textContent`), /Su uno schermo touch.*Gamepad: croce.*con il mouse o con un dito.*Livello fa tutto questo/s);
  await page(`document.getElementById('langBtn').click()`);
  assert.equal(await page(`document.querySelector('#touchControls button').getAttribute('aria-label')`), "Left");
});

test("after a dialog or the language button, the keyboard focus is back in the game", async () => {
  await view(1280, 800, false);
  await page(`document.getElementById('helpBtn').click()`);
  await page(`document.getElementById('helpDialog').querySelector('.close').click()`);
  // The dialog's close event is a queued task: focus returns a moment later (2 to 130 ms measured).
  const inGame = async () => {
    for (let i = 0; i < 100; i++) {
      if (await page(`document.activeElement === document.getElementById('game')`)) return true;
      await wait(20);
    }
    return false;
  };
  assert.equal(await inGame(), true);
  await page(`document.getElementById('langBtn').click()`);
  assert.equal(await inGame(), true);
  await page(`document.getElementById('langBtn').click()`);
});

// The browser's autoplay rule as on the web: sound only after a real
// gesture. The game's AudioContext, made at load, waits suspended until one.
test("the game's sound starts after a real tap on a touch button, or a real key press on the toolbar page", async () => {
  const b = await launch({ args: ["--autoplay-policy=document-user-activation-required"] });
  try {
    const { cdp } = b;
    await cdp.send("Network.enable");
    await cdp.send("Network.setBlockedURLs", { urls: ["*gc.zgo.at*", "*goatcounter*"] });
    await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `(() => {
      const AC = window.AudioContext;
      window.__contexts = [];
      window.AudioContext = class extends AC { constructor(...a) { super(...a); window.__contexts.push(this); } };
    })();` });
    const state = () => evaluate(cdp, `document.getElementById('game').contentWindow.__contexts.map((c) => c.state).join()`);
    // Starting the audio output can take a moment: wait up to 3 s for it.
    const settled = async () => {
      for (let i = 0; i < 30 && (await state()) !== "running"; i++) await wait(100);
      return state();
    };
    const open = async (touchScreen) => {
      await cdp.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: touchScreen });
      await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: touchScreen, maxTouchPoints: 5 });
      const loaded = new Promise((ok) => cdp.on((m) => m.method === "Page.loadEventFired" && ok()));
      await cdp.send("Page.navigate", { url: `http://127.0.0.1:${PORT}/index.html` });
      await loaded;
      await wait(600);
    };
    const tapOk = async () => {
      const ok = await evaluate(cdp, `(() => { const r = document.querySelectorAll('#touchControls button')[3].getBoundingClientRect(); return [(r.left + r.right) / 2, (r.top + r.bottom) / 2]; })()`);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: ok[0], y: ok[1] }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    // Control: with the context's resume() disabled, the browser does not
    // start it by itself after the tap; the unlock is what starts it.
    await open(true);
    await evaluate(cdp, `(document.getElementById('game').contentWindow.__contexts.forEach((c) => { c.resume = () => Promise.resolve(); }), true)`);
    await tapOk();
    await wait(2000);
    assert.equal(await state(), "suspended", "control: still silent without resume()");

    await open(true);
    assert.equal(await state(), "suspended", "no sound before a gesture");
    await tapOk();
    assert.equal(await settled(), "running", "running after a tap on OK");

    await open(false);
    assert.equal(await state(), "suspended");
    await evaluate(cdp, `(document.activeElement.blur(), document.body.focus(), true)`);
    await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowDown", code: "ArrowDown", windowsVirtualKeyCode: 40 });
    await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "ArrowDown", code: "ArrowDown", windowsVirtualKeyCode: 40 });
    assert.equal(await settled(), "running", "running after a key pressed on the toolbar page");
  } finally {
    await b.close();
  }
});
