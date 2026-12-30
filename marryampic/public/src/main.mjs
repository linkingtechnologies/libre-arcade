// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The browser side of game.mjs: clock, events, canvas, sound, saved preferences and the page's buttons.

import { Marryampic, defaultSetup } from "./game.mjs";
import { translator } from "./lang.mjs";
import { decodePng } from "./png.mjs";
import { Surface } from "./screen.mjs";

const CARDSETS = ["Animals", "Arcade", "Instruments"];
const STORE = "marryampic2.prefs";
const KEPT = ["players", "names", "onlySound", "keepSound", "preview", "fullscreen"];
const LONG_PRESS = 500;

const $ = (id) => document.getElementById(id);
const canvas = $("screen");
const context = canvas.getContext("2d");
const typing = $("typing");
const start = window.performance.now();
const query = new URLSearchParams(location.search);
const language = query.get("lang") ?? navigator.language.slice(0, 2);

const queue = [];
let waiting = null;
let mouse = { x: 0, y: 0 };
let timer = null;
let surface = null;
let frame = 0;
let game = null;

function push(event) {
  if (waiting) {
    const resolve = waiting;
    waiting = null;
    resolve(event);
  } else queue.push(event);
}

// --- sound: one channel, as the original halts it before every sample ---------------------------------------
let audio = null;
let source = null;
let wanted = 0;
const sounds = new Map();

function sound(path) {
  if (!sounds.has(path)) {
    sounds.set(path, window.fetch(path).then((r) => (r.ok ? r.arrayBuffer() : null)).then((data) => data && audio.decodeAudioData(data)).catch(() => null));
  }
  return sounds.get(path);
}

function wake() {
  audio ??= new window.AudioContext();
  if (audio.state === "suspended") audio.resume();
}

async function play(path) {
  if (!audio) return;
  const turn = ++wanted;
  source?.stop();
  source = null;
  const buffer = await sound(path);
  if (!buffer || turn !== wanted) return;
  source = audio.createBufferSource();
  source.buffer = buffer;
  source.connect(audio.destination);
  source.start();
}

const io = {
  cardsets: CARDSETS,
  ticks: () => Math.floor(window.performance.now() - start),
  mouse: () => mouse,
  delay: (ms) => new Promise((resolve) => window.setTimeout(resolve, ms)),
  poll: () => queue.shift() ?? null,
  wait: () => (queue.length ? Promise.resolve(queue.shift()) : new Promise((resolve) => { waiting = resolve; })),
  setTimer(interval, fn) {
    window.clearInterval(timer);
    timer = interval ? window.setInterval(fn, interval) : null;
  },
  screen(width, height) {
    if (canvas.width !== width || canvas.height !== height || !surface) {
      canvas.width = width;
      canvas.height = height;
    }
    surface = new Surface(width, height);
    return surface;
  },
  update() {
    frame ||= window.requestAnimationFrame(() => {
      frame = 0;
      context.putImageData(new window.ImageData(surface.data, surface.w, surface.h), 0, 0);
    });
  },
  play,
  async load(path) {
    // the three card sets have no background and no results picture, both optional in the original
    if (/\/(picbackground|picfinished)\.png$/.test(path)) return null;
    const response = await window.fetch(path);
    return response.ok ? decodePng(new Uint8Array(await response.arrayBuffer())) : null;
  },
  text: async (path) => (await window.fetch(path)).text(),
  save(setup) {
    try {
      localStorage.setItem(STORE, JSON.stringify(Object.fromEntries(KEPT.map((key) => [key, setup[key]]))));
    } catch {}
  },
};

function preferences() {
  const setup = defaultSetup();
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? "{}");
    for (const key of KEPT) if (typeof saved[key] === typeof setup[key]) setup[key] = saved[key];
  } catch {}
  return setup;
}

// --- input --------------------------------------------------------------------------------------------------
function position(event) {
  // object-fit: contain leaves empty bands around the picture, which the element's box includes
  const box = canvas.getBoundingClientRect();
  const scale = Math.min(box.width / canvas.width, box.height / canvas.height);
  const left = box.left + (box.width - canvas.width * scale) / 2;
  const top = box.top + (box.height - canvas.height * scale) / 2;
  return { x: Math.floor((event.clientX - left) / scale), y: Math.floor((event.clientY - top) / scale) };
}

function applyFullscreen() {
  const full = document.fullscreenElement !== null;
  if (!game || game.setup.fullscreen === full) return;
  const change = game.setup.fullscreen ? document.documentElement.requestFullscreen?.() : document.exitFullscreen?.();
  change?.catch(() => {});
}
// The setup screen changes the setting a moment after the click or key; the browser still counts it as the
// player's own action.
const fullscreenSoon = () => window.setTimeout(applyFullscreen, 100);

let pressed = 0;
canvas.addEventListener("pointermove", (event) => { mouse = position(event); });
canvas.addEventListener("contextmenu", (event) => event.preventDefault());
canvas.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  wake();
  mouse = position(event);
  pressed = window.performance.now();
  if (event.pointerType === "mouse") {
    push({ type: "down", button: event.button === 2 ? 3 : event.button === 1 ? 2 : 1, ...mouse });
    fullscreenSoon();
  }
});
canvas.addEventListener("pointerup", (event) => {
  if (event.pointerType === "mouse") return;
  // a touch: short is the left button, long is the right one
  mouse = position(event);
  const button = window.performance.now() - pressed >= LONG_PRESS ? 3 : 1;
  push({ type: "down", button, ...mouse });
  const row = Math.floor((mouse.y - 113) / 30);
  if (game.inSetup && !game.typing && row >= 0 && row < game.setup.players) {
    typing.value = " ";
    typing.focus();
  } else if (!game.typing) typing.blur();
  fullscreenSoon();
});
canvas.addEventListener("wheel", (event) => {
  event.preventDefault();
  mouse = position(event);
  if (event.deltaY) push({ type: "down", button: event.deltaY < 0 ? 4 : 5, ...mouse });
}, { passive: false });

const NAMED = { Backspace: 8, Enter: 13, Escape: 27 };
window.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || $("help").open) return;
  const printable = event.key.length === 1;
  if (document.activeElement === typing && printable) return; // handled by the input event
  if (!printable && !(event.key in NAMED)) return;
  if (event.target.tagName === "BUTTON" && (event.key === " " || event.key === "Enter")) return;
  event.preventDefault();
  wake();
  push({ type: "key", key: event.key === "F" ? "f" : event.key, char: printable ? event.key.charCodeAt(0) : NAMED[event.key] });
  if (event.key === "Enter") typing.blur();
  fullscreenSoon();
});
// on-screen keyboards report text, not keys
typing.addEventListener("input", (event) => {
  if (event.inputType === "deleteContentBackward") push({ type: "key", key: "Backspace", char: 8 });
  for (const letter of event.data ?? "") push({ type: "key", key: letter, char: letter.charCodeAt(0) });
  typing.value = " ";
});

const button = (id, key, char) => $(id).addEventListener("click", () => {
  wake();
  push({ type: "key", key, char });
  $(id).blur();
});
button("again", " ", 32);
button("back", "Escape", 27);
$("how").addEventListener("click", () => $("help").showModal());
document.addEventListener("fullscreenchange", () => {
  // leaving full screen with the browser's Escape updates the setting
  if (!document.fullscreenElement && game?.setup.fullscreen) game.setup.fullscreen = false;
});

async function main() {
  game = new Marryampic(io, { setup: preferences(), tr: translator(language) });
  // Escape on the setup screen quits the original program; a page stays on that screen.
  for (;;) await game.run();
}
main().catch((error) => {
  $("error").hidden = false;
  $("error").textContent = `The game stopped: ${error.message}`;
  throw error;
});
