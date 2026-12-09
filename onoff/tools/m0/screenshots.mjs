// SPDX-License-Identifier: GPL-3.0-or-later
// M0 evaluation tooling for ONOFF. Captures reference screenshots of an
// unmodified build (virtual clock, 1280x800 viewport) and lists every network
// request the page makes. Usage:
//   node tools/m0/screenshots.mjs <build-dir> <out-dir> [file]

import { writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { serve, launch, open, run, evaluate } from "./harness.mjs";
import { loadLevels } from "./levels.mjs";

const [dir, outDir, file = "index.html"] = process.argv.slice(2);
const PORT = 8770;
await mkdir(outDir, { recursive: true });
const srv = await serve(dir, PORT);
const b = await launch();
const requests = [];
await b.cdp.send("Network.enable");
b.cdp.on((m) => {
  if (m.method === "Network.responseReceived") requests.push(`${m.params.response.status} ${m.params.response.url.split("?")[0]}`);
});

async function shot(name) {
  const { data } = await b.cdp.send("Page.captureScreenshot", { format: "png" });
  await writeFile(join(outDir, name + ".png"), Buffer.from(data, "base64"));
}
const levels = loadLevels(1);
const url = (q = "") => `http://127.0.0.1:${PORT}/${file}${q}`;

await open(b.cdp, url());
await run(b.cdp, { frames: 2, dt: 1000 / 60 });
await shot("01-title");
await run(b.cdp, { frames: 3, dt: 1000 / 60, actions: new Map([[0, [["down", "ArrowDown"]]], [1, [["down", "Enter"]]]]) });
await shot("02-controls");
await open(b.cdp, url());
await run(b.cdp, { frames: 3, dt: 1000 / 60, actions: new Map([[0, [["down", "ArrowDown"], ["down", "ArrowDown"]]], [1, [["down", "Enter"]]]]) });
await shot("03-editor");
await evaluate(b.cdp, `document.dispatchEvent(new KeyboardEvent('keydown', { key: 'h', bubbles: true }))`);
await shot("04-editor-help-hidden");
for (const n of [1, 9, 15, 17, 25]) {
  await open(b.cdp, url(`?seed=1&level=${encodeURIComponent(JSON.stringify(levels[n - 1]))}`));
  await run(b.cdp, { frames: 4, dt: 1000 / 60 });
  await shot(`10-level-${String(n).padStart(2, "0")}-light`);
  await run(b.cdp, { frames: 2, dt: 1000 / 60, actions: new Map([[0, [["down", " "], ["up", " "]]]]) });
  await shot(`10-level-${String(n).padStart(2, "0")}-dark`);
}
await open(b.cdp, url(`?level=${encodeURIComponent(JSON.stringify([[100, 300], [160, 320], [[0, 348, 768, 132, 1]], []]))}`));
await run(b.cdp, { frames: 200, dt: 1000 / 60, actions: new Map([[2, [["down", "d"]]], [20, [["up", "d"]]]]) });
await shot("20-congrats");
await writeFile(join(outDir, "network-requests.txt"), requests.join("\n") + "\n");
await b.close();
srv.close();
console.log(requests.join("\n"));
