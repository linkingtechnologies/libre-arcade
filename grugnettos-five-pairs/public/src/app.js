// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

import { Game, locX, locY, xyLoc, locName, isEmpty } from "./shubert/board.js";
import { ENGINES, engineById } from "./engines.js";
import { LEVELS, YEARS, pickEngine } from "./levels.js";
import { initLanguage } from "./i18n.js";
import { move as moveSound, capture as captureSound, gameover as gameoverSound } from "./sounds.js";

const $ = (id) => document.getElementById(id);
const canvas = $("board");
const context = canvas.getContext("2d");
const status = $("status");
const level = $("level");
const engine = $("engine");
const side = $("side");

let t;
let game = new Game();
let worker = null;
let request = 0;
let thinking = false;
let failure = null;
let note = null;
let cursor = { x: 9, y: 9, visible: false };
let audio = null;
let engineId = null; // the program playing this game

function stored(key) {
  try {
    return localStorage.getItem(`five-pairs-${key}`);
  } catch {
    return null;
  }
}

function store(key, value) {
  try {
    localStorage.setItem(`five-pairs-${key}`, value);
  } catch {
    // The choice then lasts only for this page.
  }
}

for (const { id } of LEVELS) level.add(new Option("", id));
level.add(new Option("", "human"));
level.value = stored("level") ?? "3";
if (level.selectedIndex < 0) level.value = "3";
engine.add(new Option("", ""));
for (const { id, label } of ENGINES) engine.add(new Option(label, id));
engine.value = stored("engine") ?? "";
if (engine.selectedIndex < 0) engine.value = "";

function decodeMulaw(byte) {
  const u = ~byte & 0xff;
  const magnitude = (((u & 0x0f) << 3) + 0x84) << ((u & 0x70) >> 4);
  return ((u & 0x80 ? 0x84 - magnitude : magnitude - 0x84) / 32768);
}

function play(sound) {
  if (!$("sound").checked || typeof AudioContext === "undefined") return;
  audio ??= new AudioContext();
  const bytes = atob(sound);
  const buffer = audio.createBuffer(1, bytes.length, 8000);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bytes.length; i++) data[i] = decodeMulaw(bytes.charCodeAt(i));
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.connect(audio.destination);
  source.start();
}

// --- Drawing ----------------------------------------------------------------

function draw() {
  const size = canvas.width;
  const step = size / 20;
  const at = (i) => step * (i + 1);
  context.fillStyle = "#d9b36c";
  context.fillRect(0, 0, size, size);
  context.strokeStyle = "#5c4320";
  context.lineWidth = Math.max(1, size / 800);
  context.beginPath();
  for (let i = 0; i < 19; i++) {
    context.moveTo(at(0), at(i));
    context.lineTo(at(18), at(i));
    context.moveTo(at(i), at(0));
    context.lineTo(at(i), at(18));
  }
  context.stroke();
  context.fillStyle = "#5c4320";
  for (const x of [3, 9, 15]) {
    for (const y of [3, 9, 15]) {
      context.beginPath();
      context.arc(at(x), at(y), step * 0.11, 0, Math.PI * 2);
      context.fill();
    }
  }
  context.font = `${step * 0.36}px system-ui, sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  for (let i = 0; i < 19; i++) {
    context.fillText("abcdefghjklmnopqrst"[i], at(i), size - step * 0.38);
    context.fillText(String(i + 1), step * 0.38, at(i));
  }
  if (game.turn === 1 && game.player === 0 && game.winner === null) {
    context.fillStyle = "rgba(120, 40, 20, 0.16)";
    context.fillRect(at(6.5), at(6.5), step * 5, step * 5);
  }
  const last = game.moves.at(-1);
  for (let x = 0; x < 19; x++) {
    for (let y = 0; y < 19; y++) {
      const v = game.grid[xyLoc(x, y)];
      if (isEmpty(v)) continue;
      const white = (v & 1) === 0;
      const gradient = context.createRadialGradient(at(x) - step * 0.15, at(y) - step * 0.15, step * 0.05, at(x), at(y), step * 0.47);
      gradient.addColorStop(0, white ? "#ffffff" : "#6a6a6a");
      gradient.addColorStop(1, white ? "#c9c5bb" : "#0d0d0d");
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(at(x), at(y), step * 0.45, 0, Math.PI * 2);
      context.fill();
      if (v >= 6 || xyLoc(x, y) === last) {
        context.strokeStyle = v >= 6 ? "#12a150" : "#d8362a";
        context.lineWidth = step * (v >= 6 ? 0.14 : 0.08);
        context.beginPath();
        context.arc(at(x), at(y), step * (v >= 6 ? 0.45 : 0.2), 0, Math.PI * 2);
        context.stroke();
      }
    }
  }
  if (cursor.visible) {
    context.strokeStyle = "#1257c4";
    context.lineWidth = step * 0.1;
    context.strokeRect(at(cursor.x) - step * 0.48, at(cursor.y) - step * 0.48, step * 0.96, step * 0.96);
  }
}

function resize() {
  const box = $("stage").getBoundingClientRect();
  const side = Math.max(200, Math.floor(Math.min(box.width, box.height)));
  canvas.style.width = canvas.style.height = `${side}px`;
  canvas.width = canvas.height = Math.round(side * (window.devicePixelRatio || 1));
  draw();
}

// --- Play -------------------------------------------------------------------

const playerName = (player) => (player === 0 ? t.white : t.black);
const computerSide = () => (level.value === "human" ? -1 : side.value === "0" ? 1 : 0);
const over = () => game.winner !== null || game.isDraw;

function update() {
  const fill = (text, player) => text.replace("{player}", playerName(player));
  if (failure) status.textContent = t.failed.replace("{error}", failure);
  else if (game.winner !== null) status.textContent = fill(game.captures[game.winner] >= 5 ? t.winsCaptures : t.wins, game.winner);
  else if (game.isDraw) status.textContent = t.draw;
  else status.textContent = fill(thinking ? t.thinking : t.turn, game.player);
  let hint = note;
  if (!hint && !thinking && !over() && game.player === 0 && game.turn < 2) hint = game.turn === 0 ? "center" : "outside";
  $("hint").textContent = hint ? t[hint] : "";
  $("captures0").textContent = game.captures[0];
  $("captures1").textContent = game.captures[1];
  $("undo").disabled = game.moves.length === 0;
  side.disabled = engine.disabled = level.value === "human";
  const last = game.moves.at(-1);
  canvas.setAttribute("aria-label", `${t.boardLabel} ${last === undefined ? "" : locName(last)}`);
  draw();
}

function place(loc) {
  const captured = game.move(loc);
  note = null;
  play(game.winner !== null ? gameoverSound : captured.length ? captureSound : moveSound);
  update();
}

function cancelThinking() {
  request++;
  if (thinking) {
    worker.terminate();
    worker = null;
    thinking = false;
  }
}

function computerTurn() {
  if (over() || game.player !== computerSide()) return;
  thinking = true;
  const id = ++request;
  const started = performance.now();
  worker ??= new Worker(new URL("worker.js", import.meta.url), { type: "module" });
  worker.onerror = (event) => {
    thinking = false;
    failure = event.message || "worker";
    update();
  };
  worker.onmessage = ({ data }) => {
    // A short pause, so that a quick answer can be followed by eye.
    setTimeout(() => {
      if (data.id !== request) return;
      thinking = false;
      if (data.error) failure = data.error;
      else place(data.loc);
      update();
    }, Math.max(0, 350 - (performance.now() - started)));
  };
  worker.postMessage({ type: "move", id, engine: engineId, moves: game.moves, seed: crypto.getRandomValues(new Uint32Array(1))[0] });
  update();
}

function human(loc) {
  if (thinking || over() || game.player === computerSide()) return;
  if (!game.isLegal(loc)) {
    if (game.player === 0 && game.turn < 2) note = game.turn === 0 ? "center" : "outside";
    update();
    return;
  }
  place(loc);
  computerTurn();
}

function newGame() {
  cancelThinking();
  game = new Game();
  engineId = engine.value || pickEngine(level.value, Math.random());
  failure = note = null;
  update();
  computerTurn();
}

function undo() {
  cancelThinking();
  failure = note = null;
  game.undo();
  // Against the computer, go back to the player's own turn.
  if (game.player === computerSide() && game.moves.length > 0) game.undo();
  update();
  computerTurn();
}

canvas.addEventListener("pointerdown", (event) => {
  const box = canvas.getBoundingClientRect();
  const x = Math.round(((event.clientX - box.left) / box.width) * 20) - 1;
  const y = Math.round(((event.clientY - box.top) / box.height) * 20) - 1;
  if (x < 0 || x > 18 || y < 0 || y > 18) return;
  cursor = { x, y, visible: false };
  human(xyLoc(x, y));
});

canvas.addEventListener("keydown", (event) => {
  const steps = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (steps[event.key]) {
    const [dx, dy] = steps[event.key];
    cursor = { x: Math.min(18, Math.max(0, cursor.x + dx)), y: Math.min(18, Math.max(0, cursor.y + dy)), visible: true };
    draw();
  } else if (event.key === "Enter" || event.key === " ") {
    cursor.visible = true;
    human(xyLoc(cursor.x, cursor.y));
  } else return;
  event.preventDefault();
});
canvas.addEventListener("focus", () => {
  const last = game.moves.at(-1);
  if (canvas.matches(":focus-visible")) cursor = { x: last ? locX(last) : 9, y: last ? locY(last) : 9, visible: true };
  draw();
});
canvas.addEventListener("blur", () => {
  cursor.visible = false;
  draw();
});

$("new").addEventListener("click", newGame);
$("undo").addEventListener("click", undo);
level.addEventListener("change", () => {
  // Choosing a level goes back to a hidden program.
  engine.value = "";
  store("level", level.value);
  store("engine", "");
  newGame();
});
engine.addEventListener("change", () => {
  store("engine", engine.value);
  newGame();
});
side.addEventListener("change", newGame);
$("rules-button").addEventListener("click", () => $("rules").showModal());
$("levels-button").addEventListener("click", () => $("levels").showModal());

function describeLevels() {
  $("levels-list").replaceChildren(...LEVELS.flatMap(({ id, stars, pool }) => [
    Object.assign(document.createElement("dt"), { textContent: `${stars} ${t.levelNames[id - 1]}` }),
    ...pool.map((name) => {
      const { label, family } = engineById(name);
      return Object.assign(document.createElement("dd"), { textContent: `${label} (${YEARS[family]})` });
    }),
  ]));
}

initLanguage($("language"), (strings) => {
  t = strings;
  LEVELS.forEach(({ stars }, i) => (level.options[i].textContent = `${stars} ${t.levelNames[i]}`));
  level.options[LEVELS.length].textContent = t.human;
  engine.options[0].textContent = t.masked;
  $("levels-button").setAttribute("aria-label", t.levelsTitle);
  $("levels-button").title = t.levelsTitle;
  describeLevels();
  side.options[0].textContent = t.first;
  side.options[1].textContent = t.second;
  $("rules-list").replaceChildren(...t.rulesList.map((rule) => Object.assign(document.createElement("li"), { textContent: rule })));
  update();
});
new ResizeObserver(resize).observe($("stage"));
engineId = engine.value || pickEngine(level.value, Math.random());
