// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

// Browser shell: the canvas, the keyboard and a fixed 60 Hz clock.

import { JavaRandom } from "./java-random.js";
import { FRAME_NS, Game, MENU_ITEMS } from "./game.js";
import { HEIGHT, Renderer, WIDTH, loadSkin } from "./renderer.js";

// Browser physical keys to the Java key codes of the original.
const CODES = {
  Enter: 10, NumpadEnter: 10, Pause: 19, Escape: 27,
  ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40,
  Semicolon: 59, KeyA: 65, KeyD: 68, KeyG: 71, KeyH: 72, KeyJ: 74, KeyL: 76,
  KeyP: 80, KeyS: 83, KeyW: 87, KeyY: 89, Quote: 222,
};

const canvas = document.getElementById("game");
const context = canvas.getContext("2d");
const status = document.getElementById("status");

async function run() {
  const renderer = new Renderer(context, await loadSkin());
  const game = new Game(new JavaRandom(), new JavaRandom());
  const held = new Set();
  const dialogOpen = () => document.querySelector("dialog[open]") !== null;

  addEventListener("keydown", (event) => {
    const code = CODES[event.code];
    // With a panel open the keys are its own: Esc closes it.
    if (dialogOpen()) return;
    if (code === undefined || event.ctrlKey || event.metaKey || event.altKey) return;
    // Enter on the links and buttons under the game keeps its usual meaning.
    if (code === 10 && (event.target instanceof HTMLAnchorElement || event.target instanceof HTMLButtonElement)) return;
    event.preventDefault();
    // Auto-repeat would turn a held diagonal into a straight line.
    if (event.repeat) return;
    held.add(code);
    game.keyPressed(code);
  });
  addEventListener("keyup", (event) => {
    const code = CODES[event.code];
    if (code === undefined) return;
    held.delete(code);
    game.keyReleased(code);
  });
  addEventListener("blur", () => {
    for (const code of held) game.keyReleased(code);
    held.clear();
  });

  setUpPanels(() => {
    for (const code of held) game.keyReleased(code);
    held.clear();
  });

  // Convenience not in the original: click or tap a menu entry.
  canvas.addEventListener("pointerdown", (event) => {
    if (!game.menu) return;
    const box = canvas.getBoundingClientRect();
    const x = ((event.clientX - box.left) * WIDTH) / box.width;
    const y = ((event.clientY - box.top) * HEIGHT) / box.height;
    const hit = renderer.lineBoxes.find((line) =>
      y >= line.y && y < line.y + line.height && x >= line.x && x <= line.x + line.width);
    if (!hit) return;
    const index = MENU_ITEMS.findIndex((item) => hit.text.includes(item));
    if (index >= 0) game.startGame(index + 1);
  });

  let previous = null;
  let pending = 0;
  const frame = (now) => {
    // At most a few frames of catch-up after a stall or a hidden tab.
    pending = Math.min(pending + (previous === null ? FRAME_NS : (now - previous) * 1e6), 5 * FRAME_NS);
    previous = now;
    // The tolerance keeps a 60 Hz display at one step per refresh.
    while (pending >= FRAME_NS - 1e6) {
      if (!dialogOpen()) game.update();
      pending -= FRAME_NS;
    }
    renderer.render(game.field, game.message);
    requestAnimationFrame(frame);
  };
  status.hidden = true;
  requestAnimationFrame(frame);

  // For the automated browser checks.
  window.shariks = { game, renderer };
}

/** Instructions, credits and their language: not part of the original. */
function setUpPanels(releaseKeys) {
  const toggle = document.getElementById("lang-toggle");
  const setLanguage = (language) => {
    document.documentElement.lang = language;
    for (const part of document.querySelectorAll("[data-lang]")) part.hidden = part.dataset.lang !== language;
    for (const label of document.querySelectorAll("[data-en]")) label.textContent = label.dataset[language];
    const other = language === "it" ? "en" : "it";
    toggle.textContent = other.toUpperCase();
    toggle.lang = other;
    toggle.title = other === "it" ? "Italiano" : "English";
  };
  setLanguage(navigator.language.startsWith("it") ? "it" : "en");
  toggle.addEventListener("click", () => {
    setLanguage(document.documentElement.lang === "it" ? "en" : "it");
    toggle.blur();
  });
  for (const button of document.querySelectorAll("[data-open]")) {
    button.addEventListener("click", () => {
      releaseKeys();
      document.getElementById(button.dataset.open).showModal();
    });
  }
  for (const dialog of document.querySelectorAll("dialog")) {
    // Give the keyboard back to the game.
    dialog.addEventListener("close", () => setTimeout(() => document.activeElement?.blur(), 0));
  }
}

run().catch((error) => {
  status.hidden = false;
  status.textContent = `Error loading Shariks: ${error.message}`;
});
