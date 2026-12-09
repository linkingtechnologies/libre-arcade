// SPDX-License-Identifier: GPL-3.0-or-later
// M0 evaluation tooling for ONOFF. Probes, on an unmodified build:
//   - title menu flow and the in-game editor's export (virtual clock)
//   - gamepad polling when the pad is present at load vs. connected later
//   - the editor's shift-click removal
//   - audio autoplay state and console errors in real time, over http and file://
// Writes JSON to stdout.
//
// Usage: node tools/m0/probe-features.mjs <build-dir> [file]

import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { serve, launch, open, run, evaluate, INIT } from "./harness.mjs";

const [dir, file = "index.html"] = process.argv.slice(2);
const PORT = 8780;
const srv = await serve(dir, PORT);
const out = {};
const URL0 = `http://127.0.0.1:${PORT}/${file}`;
const LEVEL = [[100, 300], [740, 20], [[0, 348, 768, 132, 1]], []];
// Floor in both layers, so a layer toggle does not drop the guy.
const LEVEL2 = [[100, 300], [740, 20], [[0, 348, 768, 132, 1], [0, 348, 768, 132, 0]], []];
const pad = (pressed = []) => ({ buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i) })) });

{
  const b = await launch();
  // Title -> Enter starts level 1 with counters at 0.
  await open(b.cdp, URL0);
  let s = await run(b.cdp, { frames: 5, dt: 1000 / 60, actions: new Map([[2, [["down", "Enter"], ["up", "Enter"]]]]) });
  out.title_at_load = s[0].title;
  out.enter_starts_level1 = { game: s.at(-1).game, level: s.at(-1).level, deaths: s.at(-1).deaths, x: s.at(-1).x, y: s.at(-1).y };

  // Title -> ArrowDown -> Enter opens the controls screen; Enter goes back.
  await open(b.cdp, URL0);
  s = await run(b.cdp, { frames: 6, dt: 1000 / 60, actions: new Map([[1, [["down", "ArrowDown"]]], [2, [["down", "Enter"]]], [4, [["down", "Enter"]]]]) });
  out.controls_screen = { opened: s[2].controls, back_to_title: s.at(-1).title };

  // Title -> ArrowDown x2 -> Enter opens the editor; shift-click the sample
  // level's only bar, then "g" exports the level into the URL.
  await open(b.cdp, URL0);
  s = await run(b.cdp, { frames: 5, dt: 1000 / 60, actions: new Map([[1, [["down", "ArrowDown"], ["down", "ArrowDown"]]], [2, [["down", "Enter"]]]]) });
  out.editor_opened = s.at(-1).editor;
  const before = await evaluate(b.cdp, `document.querySelectorAll('#editor > rect.light, #editor > rect.dark').length`);
  await evaluate(b.cdp, `document.querySelector('#editor > rect.light').dispatchEvent(new MouseEvent('click', { shiftKey: true, bubbles: true }))`);
  const after = await evaluate(b.cdp, `document.querySelectorAll('#editor > rect.light, #editor > rect.dark').length`);
  // Add two fresh platforms with "p" so the bug shows on a list of three.
  await evaluate(b.cdp, `["p","p"].forEach(k => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })))`);
  const loaded = new Promise((ok) => b.cdp.on((m) => m.method === "Page.loadEventFired" && ok()));
  await evaluate(b.cdp, `document.dispatchEvent(new KeyboardEvent('keydown', { key: 'g', bubbles: true }))`);
  await loaded;
  const exported = await evaluate(b.cdp, `new URL(location).searchParams.get('level')`);
  out.editor_shift_click = {
    bars_drawn_before: before, bars_drawn_after: after,
    exported_after_removal_and_two_new: JSON.parse(exported),
    note: "the sample level has one bar [84,361,362,48,1]; it was shift-clicked away, then two new bars were added with p",
  };
  // The exported level plays straight away (fromURL mode with the esc hint).
  s = await run(b.cdp, { frames: 3, dt: 1000 / 60 });
  out.exported_level_plays = s.at(-1).game;
  out.esc_hint_visible = await evaluate(b.cdp, `!document.getElementById('esc').hasAttribute('hidden')`);

  // Gamepad present from the first frame: button 15 (d-pad right) walks.
  await open(b.cdp, `${URL0}?level=${encodeURIComponent(JSON.stringify(LEVEL))}`);
  s = await run(b.cdp, { frames: 30, dt: 1000 / 60, actions: new Map([[0, [["pad", pad()]]], [10, [["pad", pad([15])]]]]) });
  out.gamepad_present_at_load_walks_px = s.at(-1).x - s[9].x;
  // Gamepad connected after the first frame: polling has already stopped.
  await open(b.cdp, `${URL0}?level=${encodeURIComponent(JSON.stringify(LEVEL))}`);
  s = await run(b.cdp, { frames: 30, dt: 1000 / 60, actions: new Map([[5, [["pad", pad()]]], [10, [["pad", pad([15])]]]]) });
  out.gamepad_connected_later_walks_px = s.at(-1).x - s[9].x;
  // Button 1 toggles the layer (edge-triggered), button 0 jumps.
  await open(b.cdp, `${URL0}?level=${encodeURIComponent(JSON.stringify(LEVEL2))}`);
  s = await run(b.cdp, { frames: 30, dt: 1000 / 60, actions: new Map([[0, [["pad", pad()]]], [5, [["pad", pad([1])]]], [8, [["pad", pad()]]], [12, [["pad", pad([0])]]], [20, [["pad", pad()]]]]) });
  out.gamepad_button1_toggles = s[4].on === true && s[6].on === false;
  out.gamepad_button0_jumps = Math.min(...s.slice(12).map((t) => t.y)) < 300;
  await b.close();
}

// Real time, no virtual clock: autoplay and console errors.
async function realtime(url, { userKey = false } = {}) {
  const b = await launch({ args: ["--autoplay-policy=document-user-activation-required"] });
  const errors = [];
  b.cdp.on((m) => {
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description?.split("\n")[0] ?? m.params.exceptionDetails.text);
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(m.params.args.map((a) => a.value ?? a.description).join(" "));
  });
  await b.cdp.send("Log.enable");
  b.cdp.on((m) => m.method === "Log.entryAdded" && m.params.entry.level === "error" && errors.push(m.params.entry.text));
  // Only wrap AudioContext to keep a handle on it; time runs normally.
  await b.cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `(() => { const AC = window.AudioContext; window.AudioContext = function (...a) { const c = new AC(...a); window.__ac = c; return c; }; })();` });
  await open(b.cdp, url, { virtual: false });
  await new Promise((r) => setTimeout(r, 1500));
  const r = { stateAtLoad: await evaluate(b.cdp, "window.__ac ? window.__ac.state : 'no AudioContext'") };
  if (userKey) {
    for (const key of ["Enter", " "]) {
      const code = key === " " ? "Space" : key;
      await b.cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key, code, text: key === " " ? " " : "\r", windowsVirtualKeyCode: key === " " ? 32 : 13 });
      await b.cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: key === " " ? 32 : 13 });
      await new Promise((r) => setTimeout(r, 400));
    }
    r.stateAfterTrustedKeys = await evaluate(b.cdp, "window.__ac ? window.__ac.state : 'no AudioContext'");
    r.gameVisibleAfterEnter = await evaluate(b.cdp, "!document.getElementById('game').hasAttribute('hidden')");
  }
  r.errors = errors;
  await b.close();
  return r;
}

out.realtime_http = await realtime(URL0, { userKey: true });
out.realtime_file = await realtime(pathToFileURL(join(dir, file)).href, { userKey: true });
out.virtual_init_length = INIT.length;

console.log(JSON.stringify(out, null, 1));
srv.close();
