// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The browser side: keyboard, touch, timer, canvas and the page around it.
// Pause, help and the two languages are the page's: the original had none.

import { LANGUAGES, UI } from "./i18n.js";
import { createMachine } from "./machine.js";
import { createScreen } from "./screen.js";
import { createTextLayer } from "./text-layer.js";
import { bindField, bindPad } from "./touch.js";
import { createXonix, HRAJEME, KEYSYM } from "./xonix.js";

const stored = (key) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};
const store = (key, value) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private windows may refuse: the choice then lasts as long as the page.
  }
};

const saved = stored("xonix-jahu.language");
const settings = {
  language: LANGUAGES.includes(saved) ? saved : /^it\b/i.test(window.navigator.language) ? "it" : "en",
  touch: window.matchMedia("(pointer: coarse)").matches,
};

const screen = createScreen();
const texts = createTextLayer(screen, settings);
const host = Object.assign(screen, { time: () => Math.floor(Date.now() / 1000) });
const game = createXonix(host);
const machine = createMachine(game, host);

const canvas = document.querySelector("canvas");
const context = canvas.getContext("2d");
const stage = document.querySelector("#stage");
const pausedSign = document.querySelector("#paused");
const pauseButton = document.querySelector("#pause");
const dialog = document.querySelector("#help-dialog");

// ---- keys ----

const ARROWS = {
  ArrowUp: KEYSYM.XK_Up,
  ArrowRight: KEYSYM.XK_Right,
  ArrowDown: KEYSYM.XK_Down,
  ArrowLeft: KEYSYM.XK_Left,
};
const held = new Map(); // key or finger -> the game's event fields
const keycodes = new Map();
let paused = false;

const keys = {
  waiting: () => game.inspect().stav !== HRAJEME,
  press(id, key) {
    if (paused) {
      setPaused(false);
      return;
    }
    if (!keycodes.has(id)) keycodes.set(id, keycodes.size + 1);
    const event = { keycode: keycodes.get(id), keysym: ARROWS[key] ?? 0 };
    held.set(id, event);
    machine.send({ type: "KeyPress", ...event });
  },
  release(id) {
    const event = held.get(id);
    if (!event) return;
    held.delete(id);
    machine.send({ type: "KeyRelease", ...event });
  },
};
const releaseAll = () => [...held.keys()].forEach((id) => keys.release(id));

window.addEventListener("keydown", (event) => {
  if (dialog.open || event.ctrlKey || event.metaKey || event.altKey || event.key === "Tab" || /^F\d/.test(event.key)) return;
  // Enter and space on a focused button or link work it, as usual.
  if ((event.key === "Enter" || event.key === " ") && event.target.closest?.("button, a")) return;
  event.preventDefault();
  // Auto repeat adds nothing: a held key stays held until its release.
  if (event.repeat) return;
  if (["Escape", "p", "P"].includes(event.key) && !keys.waiting()) {
    setPaused(!paused);
    return;
  }
  keys.press(event.code, event.key);
});
window.addEventListener("keyup", (event) => keys.release(event.code));

bindField(canvas, keys);
bindPad(document.querySelector("#pad"), keys);

// ---- pause, help, language ----

function setPaused(value) {
  if (value) releaseAll();
  paused = value;
  pausedSign.hidden = !paused;
  pauseButton.textContent = UI[settings.language][paused ? "resume" : "pause"];
}

function setLanguage(language) {
  settings.language = language;
  const ui = UI[language];
  document.documentElement.lang = language;
  for (const element of document.querySelectorAll("[data-text]")) element.textContent = ui[element.dataset.text];
  for (const button of document.querySelectorAll("#pad button"))
    button.setAttribute("aria-label", ui[button.dataset.key.slice(5).toLowerCase()]);
  canvas.setAttribute("aria-label", ui.field);
  pausedSign.textContent = ui.paused;
  document.querySelector("#help").textContent = ui.help;
  document.querySelector("#language").textContent = ui.language;
  setPaused(paused);
  texts.refresh();
}

pauseButton.addEventListener("click", () => {
  setPaused(!paused);
  pauseButton.blur();
});
document.querySelector("#help").addEventListener("click", () => {
  if (!keys.waiting()) setPaused(true);
  releaseAll();
  dialog.showModal();
});
document.querySelector("#language").addEventListener("click", (event) => {
  setLanguage(settings.language === "it" ? "en" : "it");
  store("xonix-jahu.language", settings.language);
  event.currentTarget.blur();
});

// A tab or window left behind: pause a game in progress.
function leave() {
  releaseAll();
  if (!keys.waiting()) setPaused(true);
}
window.addEventListener("blur", leave);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) leave();
});

// ---- layout ----

function showTouchControls() {
  document.body.classList.add("touch");
}
if (settings.touch) showTouchControls();
window.addEventListener("pointerdown", (event) => {
  if (event.pointerType !== "touch" || document.body.classList.contains("touch")) return;
  settings.touch = true;
  showTouchControls();
});

function fit() {
  const scale = Math.max(0.1, Math.min((stage.clientWidth - 6) / screen.width, (stage.clientHeight - 6) / screen.height));
  canvas.style.width = `${Math.floor(screen.width * scale)}px`;
  canvas.style.height = `${Math.floor(screen.height * scale)}px`;
  // Hard pixels when enlarged; smoothed when reduced, or the trail, one pixel
  // wide, would lose parts.
  canvas.style.imageRendering = scale * window.devicePixelRatio >= 1 ? "pixelated" : "auto";
}
new window.ResizeObserver(fit).observe(stage);

// ---- picture and clock ----

const image = new ImageData(screen.width, screen.height);
const rgba = new Uint32Array(image.data.buffer); // little-endian: ABGR

function paint() {
  if (!screen.takeDirty()) return;
  for (let i = 0; i < rgba.length; i++) {
    const v = screen.pixels[i];
    rgba[i] = 0xff000000 | ((v & 0xff) << 16) | (v & 0xff00) | (v >>> 16);
  }
  context.putImageData(image, 0, 0);
}

// The original arms a 30 ms one-shot timer after each tick (shorter after many
// levels). Several ticks may be due in one frame; never more than a few.
let last = performance.now();
let owed = 0;
function frame(now) {
  owed = Math.min(owed + (now - last), 100);
  last = now;
  for (;;) {
    const delay = paused || dialog.open ? null : machine.delay();
    if (delay === null) {
      owed = 0;
      break;
    }
    if (owed < delay / 1000) break;
    owed -= delay / 1000;
    machine.tick();
  }
  paint();
  requestAnimationFrame(frame);
}

setLanguage(settings.language);
requestAnimationFrame(frame);
