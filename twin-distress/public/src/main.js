// SPDX-FileCopyrightText: 2003-2004 Keith Frampton
// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
// The screens of the game: menus, play, level bonus, game over. The rules are
// in engine.js; this file only feeds it clicks and time, and draws.

import { Game, STATUS, LINE, FRAME_MS, TICKS, createRng } from './engine.js';
import { LAYOUTS, loadAssets, createPainter } from './render.js';
import { LANGUAGES, TEXT } from './i18n.js';
import { createSound } from './sound.js';
import { emptyTables, addResult, formatTime, NO_TIME } from './scores.js';

const OPTIONS_KEY = 'twin-distress.options';
const SCORES_KEY = 'twin-distress.scores';

const $ = (selector) => document.querySelector(selector);
const canvas = $('#screen');
const screenContext = canvas.getContext('2d');
// Everything is drawn here at a whole multiple of the layout, where the bitmap
// fonts and sprites keep even pixels, and then scaled smoothly to the window.
const buffer = document.createElement('canvas');
const context = buffer.getContext('2d');
const stage = $('#stage');
const sound = createSound();

function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function store(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // private mode: the settings last as long as the page
  }
}

const options = {
  name: 'Player', skill: 2, gravity: 0, blockSet: 5, rounded: 0, fading: 1, symbols: 0,
  volume: 128, lastVolume: 128, marks: '1111111110',
  language: /^it\b/i.test(navigator.language) ? 'it' : 'en',
  ...load(OPTIONS_KEY, {}),
};
if (!LANGUAGES.includes(options.language)) options.language = 'en';
let t = TEXT[options.language];
const saveOptions = () => store(OPTIONS_KEY, options);
sound.setVolume(options.volume);

let paint = null;
let layout = LAYOUTS.classic;
let screen = 'menu';
let game = null;
let gameClock = 0;
let lastTime = 0;
let pending = [];
let hotspots = [];
let hover = null;
let selected = 0;
let cursor = null;
let confirm = null;
let bonus = null;
let summary = null;
let fadeFrom = 0;
let touchButton = 'L';

// ---- layout ------------------------------------------------------------

function fit() {
  const box = stage.getBoundingClientRect();
  const scaleOf = (l) => Math.min(box.width / l.w, box.height / l.h);
  layout = LAYOUTS.classic;
  if (scaleOf(layout) < 1) {
    for (const other of [LAYOUTS.tall, LAYOUTS.wide]) if (scaleOf(other) > scaleOf(layout) * 1.1) layout = other;
  }
  const scale = Math.max(0.2, scaleOf(layout));
  const ratio = globalThis.devicePixelRatio || 1;
  canvas.style.width = `${Math.floor(layout.w * scale)}px`;
  canvas.style.height = `${Math.floor(layout.h * scale)}px`;
  canvas.width = Math.round(layout.w * scale * ratio);
  canvas.height = Math.round(layout.h * scale * ratio);
  const zoom = Math.max(1, Math.ceil(canvas.width / layout.w - 0.01));
  buffer.width = layout.w * zoom;
  buffer.height = layout.h * zoom;
  context.setTransform(zoom, 0, 0, zoom, 0, 0);
  context.imageSmoothingEnabled = false;
}

function go(next) {
  screen = next;
  selected = 0;
  hover = null;
  if (options.fading) fadeFrom = performance.now();
  $('#marks').hidden = !(next === 'play' && game?.skill === 5);
  fit();
}

// ---- menus -------------------------------------------------------------

function menuItems() {
  const cycle = (key, count, step) => {
    options[key] = (options[key] + step + count) % count;
    saveOptions();
  };
  if (screen === 'menu') {
    return [
      { label: t.newGame, act: () => go('newgame') },
      { label: t.options, act: () => go('options') },
      { label: t.highScores, act: showScores },
      { label: t.help, act: showHelp },
      { label: t.arcade, act: () => { location.href = '../../index.html'; } },
    ];
  }
  if (screen === 'newgame') {
    return [
      { label: t.startGame, act: startGame },
      null,
      { label: t.skillLevel, value: t.skills[options.skill], change: (s) => cycle('skill', 6, s) },
      { label: t.gravity, value: t.gravityState[options.gravity], change: (s) => cycle('gravity', 2, s) },
      { label: t.playerName, value: options.name, inline: true, act: askName },
      null,
      { label: t.back, act: () => go('menu') },
    ];
  }
  return [
    { label: t.blockSet, value: t.blockNames[options.blockSet], change: (s) => cycle('blockSet', 6, s) },
    { label: t.corners, value: t.cornerState[options.rounded], change: (s) => cycle('rounded', 2, s) },
    { label: t.symbols, value: t.symbolsState[options.symbols], change: (s) => cycle('symbols', 2, s) },
    { label: t.fading, value: t.fadingState[options.fading], change: (s) => cycle('fading', 2, s) },
    null,
    { label: t.back, act: () => go('menu') },
  ];
}

function activate(item, step = 1) {
  sound.play('option');
  if (item.change) item.change(step);
  else item.act();
}

function moveSelection(step) {
  const items = menuItems();
  do selected = (selected + step + items.length) % items.length;
  while (!items[selected]);
  sound.play('menu');
}

// ---- the game ----------------------------------------------------------

function startGame() {
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  game = new Game({ skill: options.skill, gravity: Boolean(options.gravity), rand: createRng(seed) });
  gameClock = 100000;
  pending = [];
  confirm = null;
  bonus = null;
  cursor = null;
  go('play');
}

function step() {
  game.beginFrame(gameClock);
  handleEvents();
  if (game.over || bonus) return;
  const input = pending.shift();
  if (input === 'pause') game.togglePause(gameClock);
  else if (input) game.click(input.x, input.y, input.button, gameClock);
  game.endFrame(gameClock);
  handleEvents();
  gameClock += FRAME_MS;
}

function handleEvents() {
  const sounds = new Set();
  for (const e of game.takeEvents()) {
    if (e.type === 'sound' && e.name !== 'apply') sounds.add(e.name);
    else if (e.type === 'level') {
      pending = [];
      bonus = { level: e.level, shown: e.before, left: { ticks: e.ticks, combo: e.combo, noWrong: e.noWrong }, final: e.score, stage: 'ticks', wait: 200 };
    } else if (e.type === 'over') finishGame();
  }
  for (const name of sounds) sound.play(name);
}

/** apply_bonus_score(): the bonuses are counted up one step every 70 ms. */
function runBonus(ms) {
  bonus.wait -= ms;
  while (bonus && bonus.wait <= 0) {
    const { left } = bonus;
    if (bonus.stage === 'ticks' && left.ticks > 0) {
      left.ticks--;
      bonus.shown++;
    } else if (bonus.stage === 'ticks') {
      bonus.stage = 'combo';
      bonus.wait += 200;
      continue;
    } else if (bonus.stage === 'combo' && left.combo > 0) {
      const n = Math.min(20, left.combo);
      left.combo -= n;
      bonus.shown += n;
    } else if (bonus.stage === 'combo') {
      bonus.stage = 'noWrong';
      bonus.wait += left.noWrong ? 750 : 0;
      continue;
    } else if (bonus.stage === 'noWrong' && left.noWrong > 0) {
      const n = Math.min(5, left.noWrong);
      left.noWrong -= n;
      bonus.shown += n;
    } else if (bonus.stage === 'noWrong') {
      bonus.stage = 'done';
      bonus.wait += 200;
      continue;
    } else {
      bonus = null;
      return;
    }
    sound.play('apply');
    bonus.wait += 70;
  }
}

function finishGame() {
  summary = { level: game.level, score: game.score, skill: game.skill, gravity: game.gravity, bestTime: game.bestTime };
  const tables = load(SCORES_KEY, null) ?? emptyTables();
  store(SCORES_KEY, addResult(tables, { ...summary, name: options.name }));
  bonus = null;
  sound.play('option');
  go('over');
}

function ask(kind) {
  if (!game || game.over || confirm || bonus) return;
  sound.play('option');
  if (!game.paused) game.togglePause(gameClock);
  confirm = { kind, at: performance.now() };
  pending = [];
}

function answer(yes) {
  if (!confirm) return;
  const { kind, at } = confirm;
  confirm = null;
  sound.play('option');
  if (!yes) {
    gameClock += Math.round(performance.now() - at);
    // as in the original, answering "no" resumes even a game that was paused
    game.togglePause(gameClock);
    handleEvents();
    return;
  }
  if (kind === 'new') startGame();
  else finishGame();
}

function togglePause() {
  if (screen === 'play' && !confirm && !bonus) pending.push('pause');
}

function clickBlock(x, y, button) {
  if (screen === 'play' && !confirm && !bonus && !game.paused) pending.push({ x, y, button });
}

function setVolume(value) {
  options.volume = Math.max(0, Math.min(128, Math.round(value)));
  sound.setVolume(options.volume);
  saveOptions();
}
function toggleSound() {
  if (options.volume) options.lastVolume = options.volume;
  setVolume(options.volume ? 0 : options.lastVolume || 128);
}

// ---- dialogs -----------------------------------------------------------

function openDialog(dialog) {
  if (screen === 'play' && !game.paused && game.levelStarted) togglePause();
  dialog.showModal();
  // showModal() focuses the first link or button, which in a long dialog is at
  // the bottom and scrolls there: start from the top instead
  dialog.tabIndex = -1;
  dialog.focus();
  dialog.scrollTop = 0;
}
function showHelp() {
  openDialog($('#help-dialog'));
}
function showScores() {
  $('#score-skill').value = String(screen === 'over' ? summary.skill : options.skill);
  $('#score-gravity').value = String(Number(screen === 'over' ? summary.gravity : options.gravity));
  fillScores();
  openDialog($('#scores-dialog'));
}
function fillScores() {
  const tables = load(SCORES_KEY, null) ?? emptyTables();
  const table = tables[Number($('#score-gravity').value) * 6 + Number($('#score-skill').value)];
  const row = (cells) => {
    const tr = document.createElement('tr');
    for (const value of cells) tr.append(Object.assign(document.createElement('td'), { textContent: value }));
    return tr;
  };
  $('#best-scores').replaceChildren(...table.scores.map((e, i) => row([`${i + 1}.`, e.name, e.score || '', e.score ? e.level : ''])));
  $('#best-times').replaceChildren(...table.times.map((e, i) => row([`${i + 1}.`, e.name, e.time === NO_TIME ? '' : formatTime(e.time)])));
}
function askName() {
  $('#name').value = options.name;
  $('#name-dialog').showModal();
}

// ---- drawing -----------------------------------------------------------

function hotspot(x, y, w, h, act, extra = {}) {
  const spot = { x, y, w, h, act, id: hotspots.length, ...extra };
  hotspots.push(spot);
  return spot;
}
const isHover = (spot) => hover === spot.id;

function word(label, x, y, act) {
  const spot = hotspot(x, y, paint.width(label), 26, act, { label });
  paint.text(label, x, y, isHover(spot) ? 'white24' : 'green24');
}

function volumeBar(x, y) {
  paint.image('volume_bar', x, y);
  paint.image('volume_slider', x + options.volume, y);
  hotspot(x, y, 133, 32, null, { drag: (px) => setVolume(px - x) });
}

function drawMenu() {
  const [left, right] = layout.menu;
  const titleWidth = Math.min(468, layout.w - 12);
  paint.scaled('title_big', (layout.w - titleWidth) / 2, 0, titleWidth, (titleWidth * 91) / 468);
  const [labelX, barX, barY] = layout.volume;
  paint.text(t.sound, labelX, barY);
  volumeBar(barX, barY);
  const items = menuItems();
  let y = Math.floor((layout.h - 26 * items.length) / 2);
  items.forEach((item, i) => {
    if (item) {
      const font = i === selected ? 'white24' : 'green24';
      if (item.value === undefined) paint.centred(item.label, layout.w / 2, y, font);
      else {
        paint.text(item.label, left, y, font);
        if (item.inline) paint.text(item.value, left + paint.width(item.label), y, font);
        else paint.rightAligned(item.value, right, y, font);
      }
      hotspot(left, y, right - left, 26, () => activate(item), { item: i });
    }
    y += 26;
  });
  if (layout.footer) {
    paint.text('http://twind.sourceforge.net', 5, 575, 'green20');
    paint.centred('v1.1.0', 400, 575, 'green20');
    paint.rightAligned('(c) 2003-04 Keith Frampton', 795, 575, 'green20');
  } else {
    paint.centred('(c) 2003-04 Keith Frampton  v1.1.0', layout.w / 2, layout.h - 24, 'green20');
  }
}

function drawHud(level, score, bonusScore) {
  const { buttons, skill, gravity } = layout;
  const [nx, ny] = buttons.newgame;
  word(t.hudNewGame, nx, ny, () => ask('new'));
  word(game.paused && !confirm ? t.unpause : t.pause, nx + paint.width(`${t.hudNewGame}  `), ny, togglePause);
  const helpX = buttons.help === 'right' ? layout.w - 5 - paint.width(`${t.help}  ${t.exit}`) : buttons.help[0];
  const helpY = buttons.help === 'right' ? 5 : buttons.help[1];
  word(t.help, helpX, helpY, showHelp);
  word(t.exit, buttons.help === 'right' ? layout.w - 5 - paint.width(t.exit) : helpX + paint.width(`${t.help}   `), helpY, () => ask('exit'));

  if (layout.title) paint.image('title_small', ...layout.title);
  if (layout.name) paint.centred(options.name, ...layout.name);
  paint.text(t.skill, ...skill);
  paint.text(t.skills[game.skill], skill[0] + paint.width(`${t.skill} `), skill[1]);
  paint.text(t.gravity, gravity[0] - paint.width(`${t.gravity} ${t.gravityState[0]}`), gravity[1]);
  paint.rightAligned(t.gravityState[Number(game.gravity)], gravity[0], gravity[1]);
  paint.text(t.level, ...layout.level);
  paint.text(String(level), layout.level[0] + paint.width(`${t.level} `), layout.level[1]);
  for (const [label, value, [x, right, y]] of [[t.score, score, layout.score], [t.bonus, bonusScore, layout.bonus]]) {
    paint.text(label, x, y);
    paint.rightAligned(String(value), right, y);
  }
  const [sx, sy] = layout.sound;
  paint.text(t.sound, sx - paint.width(`${t.sound} `), sy + 3);
  volumeBar(sx, sy);
}

function drawTimer(now) {
  const [x, y] = layout.timer;
  let ticks = 0;
  let white = false;
  if (bonus) {
    ticks = TICKS - bonus.left.ticks;
  } else if (game.levelStarted) {
    const used = game.used(gameClock);
    ticks = Math.max(0, Math.min(160, Math.trunc(used / game.levelTime) + 2));
    // the bar blinks in the last ten seconds
    white = game.levelTime * TICKS - used < 10000 && !game.paused && Math.floor(now / 80) % 2 === 0;
  }
  paint.image(white ? 'timer_full_white' : 'timer_full', x, y);
  paint.slice(white ? 'timer_empty_white' : 'timer_empty', 160 - ticks, ticks, x + 160 - ticks, y);
}

const cellX = (x) => layout.grid[0] + (x - 1) * 32;
const cellY = (y) => layout.grid[1] + (y - 1) * 32;

function drawBoard(now) {
  const highlight = `highlight${1 + (Math.floor(now / 80) % 4)}`;
  for (let x = 1; x <= 10; x++) {
    for (let y = 1; y <= 10; y++) {
      const c = game.grid[x][y];
      const px = cellX(x);
      const py = cellY(y);
      hotspot(px, py, 32, 32, null, { cell: [x, y] });
      if (c.status === STATUS.GONE) continue;
      let mark = null;
      if (game.skill === 5) mark = `${options.marks[c.color] === '1' ? 'white' : 'black'}_${c.lr ? 'r' : 'l'}`;
      paint.block({ colour: c.color, set: options.blockSet, x: px, y: py, rounded: options.rounded, mark, symbols: options.symbols });
      if (c.status === STATUS.HIGH) paint.image(highlight, px, py);
    }
  }
  for (const p of game.path) {
    if (p.shown && p.x !== -1 && p.direction !== LINE.NONE) paint.slice('path_blocks', p.direction * 32, 32, cellX(p.x), cellY(p.y));
  }
  if (cursor) {
    context.strokeStyle = '#fff';
    context.lineWidth = 2;
    context.strokeRect(cellX(cursor[0]) + 1, cellY(cursor[1]) + 1, 30, 30);
  }
}

function question(label, cx, y) {
  const total = paint.width(`${label}${t.yes}/${t.no}`, 'white24');
  let x = cx - Math.ceil(total / 2);
  paint.text(label, x, y, 'white24');
  x += paint.width(label, 'white24');
  for (const [choice, value] of [[t.yes, true], [t.no, false]]) {
    const spot = hotspot(x - 6, y - 8, paint.width(choice, 'white24') + 12, 42, () => (screen === 'over' ? overAnswer(value) : answer(value)), { label: choice });
    paint.text(choice, x, y, isHover(spot) ? 'green24' : 'white24');
    x += paint.width(choice, 'white24');
    if (value) {
      paint.text('/', x, y, 'white24');
      x += paint.width('/', 'white24');
    }
  }
}

function overAnswer(yes) {
  sound.play('option');
  if (yes) startGame();
  else {
    showScores();
    go('menu');
  }
}

function drawPlay(now) {
  const [fx, fy, size] = layout.frame;
  paint.scaled('background', fx, fy, size, size);
  drawHud(bonus ? bonus.level : game.level, bonus ? bonus.shown : game.score, bonus ? (bonus.stage === 'noWrong' ? bonus.left.noWrong : bonus.left.combo) : game.bonusScore);
  drawTimer(now);
  const [cx, cy] = layout.message ?? [layout.grid[0] + 160, layout.grid[1] + 147];
  if (confirm) {
    question(confirm.kind === 'exit' ? t.exitQuestion : layout.w < 500 ? t.shortNewQuestion : t.newQuestion, cx, cy);
  } else if (bonus) {
    paint.centred(t.bonusStage[bonus.stage], cx, cy, 'green24');
  } else if (game.paused) {
    paint.centred(t.paused, cx, cy, 'white24');
    hotspot(layout.grid[0], layout.grid[1], 320, 320, togglePause);
  } else {
    drawBoard(now);
  }
}

function drawOver() {
  const x = layout.w / 2 - 107;
  const top = layout.h > 500 ? 156 : 60;
  const lines = [
    t.gameOver,
    `${t.level} ${summary.level}`,
    `${t.score} ${summary.score}`,
    `${t.skillLevel} ${t.skills[summary.skill]}`,
    `${t.gravity} ${t.gravityState[Number(summary.gravity)]}`,
  ];
  if (summary.level > 1) lines.push(`${t.bestTime} ${formatTime(summary.bestTime)}`);
  lines.forEach((line, i) => paint.text(line, x, top + i * 24));
  question(t.newQuestion, layout.w / 2, top + 168);
}

function draw(now) {
  hotspots = [];
  paint.fill(0, 0, layout.w, layout.h);
  if (screen === 'play') drawPlay(now);
  else if (screen === 'over') drawOver();
  else drawMenu();
  const fade = 1 - (now - fadeFrom) / 200;
  if (fade > 0 && fadeFrom) paint.fill(0, 0, layout.w, layout.h, `rgba(0,0,0,${fade})`);
}

function frame(now) {
  const elapsed = Math.min(250, now - lastTime);
  lastTime = now;
  if (screen === 'play' && !confirm) {
    if (bonus) runBonus(elapsed);
    else {
      frame.spare = (frame.spare ?? 0) + elapsed;
      while (frame.spare >= FRAME_MS && screen === 'play' && !bonus) {
        step();
        frame.spare -= FRAME_MS;
      }
    }
  }
  draw(now);
  screenContext.imageSmoothingQuality = 'high';
  screenContext.drawImage(buffer, 0, 0, canvas.width, canvas.height);
  requestAnimationFrame(frame);
}

// ---- input -------------------------------------------------------------

function position(event) {
  const box = canvas.getBoundingClientRect();
  return [((event.clientX - box.left) * layout.w) / box.width, ((event.clientY - box.top) * layout.h) / box.height];
}
const spotAt = (x, y) => [...hotspots].reverse().find((s) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h);

let dragging = null;

canvas.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  const [x, y] = position(event);
  const spot = spotAt(x, y);
  cursor = null;
  if (event.button === 2 && !spot?.cell) {
    if (screen === 'newgame' || screen === 'options') go('menu');
    return;
  }
  if (!spot || (event.button !== 0 && event.button !== 2)) return;
  if (spot.cell) {
    const mouse = event.pointerType === 'mouse';
    const button = mouse ? (event.button === 2 ? 'R' : 'L') : touchButton;
    clickBlock(...spot.cell, button);
  } else if (spot.drag) {
    dragging = spot.drag;
    canvas.setPointerCapture(event.pointerId);
    dragging(x);
  } else {
    if (spot.item !== undefined) selected = spot.item;
    spot.act();
  }
});
canvas.addEventListener('pointermove', (event) => {
  const [x, y] = position(event);
  if (dragging) {
    dragging(x);
    return;
  }
  const spot = spotAt(x, y);
  const id = spot && !spot.cell ? spot.id : null;
  canvas.style.cursor = spot ? 'pointer' : 'default';
  if (event.pointerType === 'mouse' && id !== hover) {
    if (screen === 'play' ? spot?.label || hotspots[hover]?.label : spot?.item !== undefined && spot.item !== selected) sound.play('menu');
    if (spot?.item !== undefined) selected = spot.item;
    hover = id;
  }
});
canvas.addEventListener('pointerup', () => {
  dragging = null;
});
canvas.addEventListener('contextmenu', (event) => event.preventDefault());
canvas.addEventListener('wheel', (event) => {
  if (screen === 'menu' || screen === 'newgame' || screen === 'options') moveSelection(Math.sign(event.deltaY) || 1);
}, { passive: true });

const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

function menuKey(key, shift) {
  if (key === 'ArrowUp' || (key === 'Tab' && shift)) moveSelection(-1);
  else if (key === 'ArrowDown' || key === 'Tab') moveSelection(1);
  else if (key === 'Escape' && screen !== 'menu') go('menu');
  else {
    const item = menuItems()[selected];
    if (key === 'Enter' || key === ' ') activate(item);
    else if ((key === 'ArrowLeft' || key === 'ArrowRight') && item.change) activate(item, key === 'ArrowLeft' ? -1 : 1);
    else return false;
  }
  return true;
}

function playKey(key, code) {
  if (confirm) {
    if (key === 'y' || key === 'Enter') answer(true);
    else if (key === 'n' || key === 'Escape') answer(false);
    else return false;
    return true;
  }
  if (ARROWS[key]) {
    const [dx, dy] = ARROWS[key];
    cursor = cursor ? [((cursor[0] - 1 + dx + 10) % 10) + 1, ((cursor[1] - 1 + dy + 10) % 10) + 1] : [1, 1];
  } else if (cursor && (key === 'Enter' || key === ' ' || key === 'z')) clickBlock(...cursor, 'L');
  else if (cursor && key === 'x') clickBlock(...cursor, 'R');
  else if (/^Digit\d$/.test(code) && game.skill === 5) {
    // the number keys swap the L and R marks of one colour between white and black
    const i = Number(code.slice(5));
    options.marks = options.marks.slice(0, i) + (options.marks[i] === '1' ? '0' : '1') + options.marks.slice(i + 1);
    saveOptions();
  } else if (key === 'b') {
    options.blockSet = (options.blockSet + 1) % 6;
    saveOptions();
  } else if (key === 'c') {
    options.rounded ^= 1;
    saveOptions();
  } else if (key === 'p' || key === 'Pause' || key === 'F3') togglePause();
  else if (key === 'n' || key === 'F2') ask('new');
  else if (key === 'q' || key === 'Escape') ask('exit');
  else return false;
  return true;
}

addEventListener('keydown', (event) => {
  if (document.querySelector('dialog[open]') || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.target.closest?.('button, a') && (event.key === 'Enter' || event.key === ' ' || event.key === 'Tab')) return;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  let used = true;
  if (key === 's') toggleSound();
  else if (key === 'f' || key === 'F4') {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  } else if (key === 'y' && !confirm && screen !== 'over') {
    options.symbols ^= 1;
    saveOptions();
  } else if (key === 'h' || key === 'F1') showHelp();
  else if (screen === 'play') used = playKey(key, event.code);
  else if (screen === 'over') {
    if (key === 'y' || key === 'Enter') overAnswer(true);
    else if (key === 'n' || key === 'Escape') overAnswer(false);
    else used = false;
  } else used = menuKey(key, event.shiftKey);
  if (used) event.preventDefault();
});

for (const button of document.querySelectorAll('#marks button')) {
  button.addEventListener('click', () => {
    touchButton = button.dataset.button;
    for (const other of document.querySelectorAll('#marks button')) other.setAttribute('aria-pressed', String(other === button));
  });
}
$('#symbols').addEventListener('click', () => {
  options.symbols ^= 1;
  saveOptions();
});
$('#help').addEventListener('click', showHelp);
// a click or tap on the dimmed page around a dialog closes it; the name dialog
// is left out, so that what is being typed is not lost by a stray click
for (const dialog of [$('#help-dialog'), $('#scores-dialog')]) {
  const outside = (event) => {
    const box = dialog.getBoundingClientRect();
    return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
  };
  let pressed = false;
  dialog.addEventListener('pointerdown', (event) => { pressed = event.target === dialog && outside(event); });
  dialog.addEventListener('click', (event) => {
    // both ends outside, so that dragging a text selection out does not close it
    if (pressed && event.target === dialog && outside(event)) dialog.close();
    pressed = false;
  });
}

/** The words of the page itself; the canvas reads `t` at every frame. */
function translate() {
  t = TEXT[options.language];
  document.documentElement.lang = options.language;
  for (const element of document.querySelectorAll('[data-text]')) element.textContent = t[element.dataset.text];
  for (const element of document.querySelectorAll('[data-label]')) element.setAttribute('aria-label', t[element.dataset.label]);
  for (const element of document.querySelectorAll('[data-help]')) element.hidden = element.dataset.help !== options.language;
  $('#symbols').title = t.symbolsTitle;
  [...$('#score-skill').options].forEach((option, i) => { option.textContent = t.skills[i]; });
}
$('#language').addEventListener('click', () => {
  options.language = options.language === 'it' ? 'en' : 'it';
  saveOptions();
  translate();
  // the header may change height
  fit();
});
translate();
$('#score-skill').addEventListener('change', fillScores);
$('#score-gravity').addEventListener('change', fillScores);
$('#name-dialog').addEventListener('close', () => {
  const name = $('#name').value.replace(/[^ -~]/g, '').trim().slice(0, 20);
  if (name) {
    options.name = name;
    saveOptions();
  }
});
document.addEventListener('visibilitychange', () => {
  // added for the browser: a hidden tab pauses instead of running the clock
  if (document.hidden && screen === 'play' && game.levelStarted && !game.paused && !confirm) togglePause();
  if (document.hidden && screen === 'play' && pending.length) step();
});

new ResizeObserver(fit).observe(stage);

loadAssets().then((assets) => {
  paint = createPainter(context, assets);
  fit();
  lastTime = performance.now();
  requestAnimationFrame(frame);
}).catch((error) => {
  $('#error').textContent = t.loadError(error.message);
  $('#error').hidden = false;
});
