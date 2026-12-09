// SPDX-License-Identifier: GPL-3.0-or-later
// M4 evidence tooling for ONOFF, not part of the game. Takes screenshots of
// the level editor and the Level menu in headless Chrome, into evidence/m4/.
//   node tools/m4/screenshots.mjs
//
// Headless Chrome on Windows emulating the sizes and a touch screen, not a
// real phone: the pictures show the layout, not how a given phone renders.

import { writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { serve, launch, evaluate } from "../m0/harness.mjs";

const PUBLIC = fileURLToPath(new URL("../../public/", import.meta.url));
const OUT = new URL("../../evidence/m4/", import.meta.url);
const PORT = 9482;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const click = (selector) => `document.querySelector(${JSON.stringify(selector)}).click()`;

const SHOTS = [
  { name: "desktop-1280x800-editor-level-menu", width: 1280, height: 800, touch: false, steps: [click('[data-action="openEditor"]'), click('[data-action="addPlatform"]'), click('[data-action="spike"][data-dir="l"]'), "document.querySelector('#levelMenu').open = true"] },
  { name: "phone-portrait-390x844-editor", width: 390, height: 844, touch: true, steps: [click('[data-action="openEditor"]'), click('[data-action="addPlatform"]')] },
  { name: "phone-portrait-390x844-editor-level-menu", width: 390, height: 844, touch: true, steps: [click('[data-action="openEditor"]'), "document.querySelector('#levelMenu').open = true"] },
  { name: "desktop-1280x800-editor-help-it", width: 1280, height: 800, touch: false, steps: [click("#langBtn"), click('[data-action="editorHelp"]')] },
  { name: "desktop-1280x800-share-link", width: 1280, height: 800, touch: false, steps: [click('[data-action="openEditor"]'), click('[data-action="addPlatform"]'), click('[data-action="share"]')] },
  { name: "desktop-1280x800-import-error", width: 1280, height: 800, touch: false, steps: [click('[data-action="openEditor"]'), "(() => { document.getElementById('importErrorText').textContent = ONI18N.en.problemBar.replace('{n}', 2); document.getElementById('importErrorDialog').showModal(); })()"] },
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
    await wait(700);
    for (const step of shot.steps) {
      await evaluate(cdp, step);
      await wait(250);
    }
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
