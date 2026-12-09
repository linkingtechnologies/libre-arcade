// SPDX-License-Identifier: GPL-3.0-or-later
// M1 evaluation tooling for ONOFF, not part of the game. Screenshots of the
// toolbar page in English and Italian (title, Help dialog, level 1), with
// GoatCounter blocked so nothing leaves the machine.
//   npm run dev   (in another shell), then
//   node tools/m1/screenshots.mjs [base URL] [output folder]
import { writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { launch, evaluate } from "../m0/harness.mjs";

const base = process.argv[2] ?? "http://localhost:8097/";
const outDir = process.argv[3] ?? "evidence/m1/screenshots";
await mkdir(outDir, { recursive: true });
const b = await launch();
const { cdp } = b;
await cdp.send("Network.enable");
await cdp.send("Network.setBlockedURLs", { urls: ["*gc.zgo.at*", "*goatcounter*"] });
await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1024, height: 720, deviceScaleFactor: 1, mobile: false });
const loaded = new Promise((ok) => cdp.on((m) => m.method === "Page.loadEventFired" && ok()));
await cdp.send("Page.navigate", { url: new URL("index.html", base).href });
await loaded;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => {
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
  await writeFile(join(outDir, name), Buffer.from(data, "base64"));
  console.log(join(outDir, name));
};
const js = (expr) => evaluate(cdp, expr);
const frameKey = (type, key) => js(`(() => { const w = document.getElementById('game').contentWindow; w.document.dispatchEvent(new w.KeyboardEvent(${JSON.stringify(type)}, { key: ${JSON.stringify(key)}, bubbles: true })); })()`);
await wait(1000);
await shot("en-title.png");
await js(`document.getElementById('helpBtn').click()`);
await wait(200);
await shot("en-help.png");
await js(`document.getElementById('helpDialog').close(); document.getElementById('langBtn').click()`);
await wait(200);
await shot("it-title.png");
await js(`document.getElementById('creditsBtn').click()`);
await wait(200);
await shot("it-credits.png");
await js(`document.getElementById('creditsDialog').close()`);
await frameKey("keydown", "Enter");
await frameKey("keyup", "Enter");
await wait(1200);
await shot("it-level-1.png");
await b.close();
