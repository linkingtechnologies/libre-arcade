// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

// Plays the served page in headless Chrome with real key events, checks that
// it responds, and saves the collection's screenshots.

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { openPage } from "./oracle/chrome.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const server = spawn(process.execPath, [`${root}/scripts/serve.mjs`, `${root}/public`, "8139"]);
const page = await openPage("http://localhost:8139/");

const KEY_CODES = { ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, Enter: 13, Escape: 27, KeyW: 87 };
const key = (type, code) => page.send("Input.dispatchKeyEvent",
  { type, code, key: code, windowsVirtualKeyCode: KEY_CODES[code] });
const press = async (code, hold = 80) => {
  await key("keyDown", code);
  await sleep(hold);
  await key("keyUp", code);
};
const shot = async (name) => {
  const { data } = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(`${root}/screenshots/${name}.png`, Buffer.from(data, "base64"));
};
const get = (expression) => page.evaluate(expression);

try {
  await page.wait("window.shariks !== undefined");
  await sleep(500);
  await shot("01-menu");

  await press("Enter");
  const player = "window.shariks.game.field.players[0]";
  assert.equal(await get("window.shariks.game.field.players.length"), 1);
  const x = await get(`${player}.x`);
  const before = Date.now();
  // Towards the middle, so that a wall cannot undo the movement.
  const [arrow, sign] = x < 500 ? ["ArrowRight", 1] : ["ArrowLeft", -1];
  await press(arrow, 1000);
  const moved = (await get(`${player}.x`)) - x;
  assert.ok(moved * sign > 20, `the player moved ${moved}`);
  console.log(`held ${arrow} for ${Date.now() - before} ms: moved ${moved.toFixed(0)} units`);

  const rate = await get(`new Promise((resolve) => {
    const { game } = window.shariks; const update = game.update.bind(game); let n = 0;
    game.update = () => { n++; update(); };
    setTimeout(() => { game.update = update; resolve(n / 2); }, 2000);
  })`);
  console.log(`simulation steps per second: ${rate}`);
  await sleep(3000);
  await shot("02-single-player");

  await press("Escape");
  assert.match(await get("window.shariks.game.message"), /games1729/);
  await press("ArrowUp");
  await press("Enter");
  assert.equal(await get("window.shariks.game.field.players.length"), 4);
  await key("keyDown", "ArrowUp");
  await key("keyDown", "KeyW");
  await sleep(1500);
  await shot("03-four-players");
  await key("keyUp", "ArrowUp");
  await key("keyUp", "KeyW");

  // Click "Two Players" in the menu.
  await press("Escape");
  await sleep(200);
  const target = await get(`(() => {
    const line = window.shariks.renderer.lineBoxes.find((l) => l.text === "Two Players");
    const box = document.getElementById("game").getBoundingClientRect();
    return { x: box.left + (line.x + line.width / 2) * box.width / 780,
             y: box.top + (line.y + line.height / 2) * box.height / 546 };
  })()`);
  for (const type of ["mousePressed", "mouseReleased"]) {
    await page.send("Input.dispatchMouseEvent", { type, ...target, button: "left", clickCount: 1 });
  }
  assert.equal(await get("window.shariks.game.field.players.length"), 2);

  // The panels: the game waits, keys do not reach it, Esc closes.
  await page.send("Page.bringToFront");
  await get(`document.querySelector('[data-open="help"]').click()`);
  const frozen = await get(`${player}.x`);
  await press("ArrowRight", 300);
  assert.equal(await get(`${player}.x`), frozen);
  await shot("05-instructions");
  await press("Escape");
  assert.equal(await get("document.querySelector('dialog[open]')"), null);
  assert.equal(await get("window.shariks.game.menu"), null);

  await page.send("Emulation.setDeviceMetricsOverride",
    { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(800);
  await shot("04-mobile");
  assert.deepEqual(page.errors, []);
  console.log("page checks passed");
} finally {
  await page.close();
  server.kill();
}
