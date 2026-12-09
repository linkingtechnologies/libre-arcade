// SPDX-License-Identifier: GPL-3.0-or-later
// M5 tooling for ONOFF, not part of the game. Takes the pictures the arcade
// page and the README use, in headless Chrome, into screenshots/:
//   node tools/m5/screenshots.mjs
//
// The page runs in real time with its real clock (no virtual time): Enter
// starts level 1, the guy walks, the world is switched. Headless Chrome on
// Windows, emulating the sizes: the pictures show the layout, not how a given
// phone renders.

import { writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { serve, launch, evaluate } from "../m0/harness.mjs";

const PUBLIC = fileURLToPath(new URL("../../public/", import.meta.url));
const OUT = new URL("../../screenshots/", import.meta.url);
const PORT = 9583;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const key = (type, k) => `document.body.dispatchEvent(new KeyboardEvent('${type}', { key: '${k}', bubbles: true }))`;
const tap = (k) => [key("keydown", k), key("keyup", k)];
const guyX = "+document.getElementById('game').contentWindow.document.getElementById('guy').parentNode.getAttribute('x')";
const click = (selector) => `document.querySelector(${JSON.stringify(selector)}).click()`;

const SHOTS = [
  { name: "01-in-play", width: 1280, height: 800, touch: false, steps: [...tap("Enter"), 600, key("keydown", "ArrowRight"), { until: `${guyX} >= 270` }, key("keydown", "ArrowUp"), 250, key("keyup", "ArrowUp")] },
  { name: "02-in-play-walking", width: 1280, height: 800, touch: false, steps: [...tap("Enter"), 600, key("keydown", "ArrowRight"), 250, key("keyup", "ArrowRight")] },
  { name: "03-title", width: 1280, height: 800, touch: false, steps: [] },
  { name: "04-editor", width: 1280, height: 800, touch: false, steps: [click('[data-action="openEditor"]'), click('[data-action="addPlatform"]'), click('[data-action="spike"][data-dir="u"]')] },
  { name: "05-mobile", width: 390, height: 844, touch: true, steps: [...tap("Enter"), 600, key("keydown", "ArrowRight"), 300, key("keyup", "ArrowRight")] },
];

const server = await serve(PUBLIC, PORT);
const browser = await launch();
const { cdp } = browser;
await cdp.send("Network.enable");
await cdp.send("Network.setBlockedURLs", { urls: ["*gc.zgo.at*", "*goatcounter*"] });
await mkdir(OUT, { recursive: true });
const report = [];
try {
  for (const shot of SHOTS) {
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: shot.width, height: shot.height, deviceScaleFactor: 1, mobile: shot.touch });
    await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: shot.touch, maxTouchPoints: shot.touch ? 5 : 1 });
    const loaded = new Promise((ok) => cdp.on((m) => m.method === "Page.loadEventFired" && ok()));
    await cdp.send("Page.navigate", { url: `http://127.0.0.1:${PORT}/index.html` });
    await loaded;
    await wait(900);
    for (const step of shot.steps) {
      if (typeof step === "number") await wait(step);
      else if (step.until) { for (let i = 0; i < 100 && !(await evaluate(cdp, step.until)); i++) await wait(10); }
      else { await evaluate(cdp, step); await wait(120); }
    }
    await wait(200);
    const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
    await writeFile(new URL(`${shot.name}.png`, OUT), Buffer.from(data, "base64"));
    report.push({ name: shot.name, width: shot.width, height: shot.height, touch: shot.touch });
    console.log(shot.name);
  }
  await writeFile(new URL("screenshots.json", OUT), JSON.stringify(report, null, 2) + "\n");
} finally {
  await browser.close();
  server.close();
}
