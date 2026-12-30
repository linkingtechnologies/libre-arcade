// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-only
//
// Writes public/cards/<Name>/ in the original's card set format: cardinfo.txt, cardpic.png (rendered from
// SVG with a headless Edge or Chrome) and the WAV files. Run again after changing a drawing or a sound.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as art from "./deck-art.mjs";
import * as sound from "./deck-sounds.mjs";

const W = 100;
const H = 130;
const browser = process.env.BROWSER_EXE ?? ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find((path) => existsSync(path));
const temp = mkdtempSync(join(tmpdir(), "marryampic-decks-"));

const card = (x, y, fill, edge, body) =>
  `<g transform="translate(${x} ${y})"><rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="9" fill="${fill}" stroke="${edge}" stroke-width="3"/>${body}</g>`;

for (const [name, sounds] of [["Animals", sound.animals], ["Arcade", sound.arcade], ["Instruments", sound.instruments]]) {
  const pictures = art[name.toLowerCase()];
  const back = art.BACKS[name];
  const dir = fileURLToPath(new URL(`../public/cards/${name}/`, import.meta.url));
  mkdirSync(dir, { recursive: true });
  const width = W * 7;
  const height = H * 3;
  const cards = pictures.map(([, body], i) => card((i % 7) * W, Math.floor(i / 7) * H, back.card, back.edge, body)).join("") +
    card(0, 2 * H, back.back, back.card, `<rect x="10" y="10" width="80" height="110" rx="6" fill="none" stroke="${back.card}" stroke-width="1.5"/>${back.mark}`);
  const page = join(temp, `${name}.html`);
  writeFileSync(page, `<!doctype html><style>html,body{margin:0;background:transparent}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${cards}</svg>`);
  execFileSync(browser, ["--headless", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1", "--default-background-color=00000000",
    `--user-data-dir=${join(temp, "profile")}`, `--window-size=${width},${height}`, `--screenshot=${join(dir, "cardpic.png")}`, pathToFileURL(page).href], { stdio: "ignore" });
  writeFileSync(join(dir, "cardinfo.txt"), `WIDTH=${W}\nHEIGHT=${H}\nNUMBER_X=7\nNUMBER_Y=2\nSPACING_X=0\nSPACING_Y=0\nDISPLAY_WIDTH=800\nDISPLAY_HEIGHT=600\n`);
  pictures.forEach(([key], i) => writeFileSync(join(dir, `cardsample-${i + 1}.wav`), sound.wav(sounds[key]())));
  writeFileSync(join(dir, "samplefound.wav"), sound.wav(sound.jingles.found()));
  writeFileSync(join(dir, "samplefinished.wav"), sound.wav(sound.jingles.finished()));
  console.log(`${name}: ${pictures.length} pairs`);
}
try {
  rmSync(temp, { recursive: true, force: true });
} catch {
  // Edge may still hold its profile for a moment; the folder is in the temporary directory.
}
