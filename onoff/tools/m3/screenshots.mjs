// SPDX-License-Identifier: GPL-3.0-or-later
// M3 evidence tooling for ONOFF, not part of the game. Takes screenshots of
// the toolbar page in headless Chrome at phone and desktop sizes, with touch
// emulation where a phone is meant, into evidence/m3/.
//   node tools/m3/screenshots.mjs
//
// Headless Chrome on Windows emulating the sizes and a touch screen, not a
// real phone: the pictures show the layout, not how a given phone renders.

import { writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { serve, launch, evaluate } from "../m0/harness.mjs";

const PUBLIC = fileURLToPath(new URL("../../public/", import.meta.url));
const OUT = new URL("../../evidence/m3/", import.meta.url);
const PORT = 9481;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const SHOTS = [
  { name: "phone-portrait-390x844-title", width: 390, height: 844, touch: true },
  { name: "phone-portrait-390x844-level-1", width: 390, height: 844, touch: true, play: true },
  { name: "phone-landscape-844x390-level-1", width: 844, height: 390, touch: true, play: true },
  { name: "phone-portrait-390x844-help-it", width: 390, height: 844, touch: true, italian: true, help: true },
  { name: "tablet-1280x800-touch-level-1", width: 1280, height: 800, touch: true, play: true },
  { name: "desktop-1280x800-level-1", width: 1280, height: 800, touch: false, play: true },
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
    if (shot.italian) await evaluate(cdp, `document.getElementById('langBtn').click()`);
    if (shot.play) {
      // Enter on the title starts level 1 (as the OK button does).
      await evaluate(cdp, `(() => { const d = document.getElementById('game').contentDocument;
        d.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        d.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true })); })()`);
      await wait(500);
    }
    if (shot.help) await evaluate(cdp, `document.getElementById('helpBtn').click()`);
    await wait(200);
    const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
    await writeFile(new URL(`${shot.name}.png`, OUT), Buffer.from(data, "base64"));
    const place = await evaluate(cdp, `document.body.dataset.touch || 'none'`);
    report.push({ ...shot, buttons: place });
    console.log(shot.name, "buttons:", place);
  }
} finally {
  await browser.close();
  server.close();
}
await writeFile(new URL("screenshots.json", OUT), JSON.stringify({
  about: "tools/m3/screenshots.mjs: headless Chrome (Windows) with device-size and touch emulation; not real phones.",
  shots: report,
}, null, 2) + "\n");
