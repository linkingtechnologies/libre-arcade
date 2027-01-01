// SPDX-License-Identifier: GPL-2.0-only
// The page around the map: choosing a town and a tool, the clock, the windows,
// moving, turning and zooming. The original does the same from its menus; the
// drawing, what the tools do and the figures of the reports are in view/.

import { closing, goalOf, inWords, reportPage, squarePage } from './report-pages.js';
import { money, Server } from './rules/server.js';
import { drawMap, squareAt } from './view/draw.js';
import { decodeFont } from './view/font.js';
import { gameOver } from './view/reports.js';
import { Tools } from './view/tools.js';
import { Pictures } from './view/pictures.js';
import { Frame } from './view/raster.js';
import { Screen } from './view/screen.js';

const TEXTS = {
  en: {
    town: 'Town', close: 'Close', help: 'Help & credits', map: 'Map of the town', turnLeft: 'Turn left',
    turnRight: 'Turn right', farther: 'Farther', closer: 'Closer', loading: 'Loading…',
    failed: 'The game could not be loaded.', tool: 'Tool', move: 'Move the map', about: 'About a square',
    funds: 'Funds', cost: 'Cost',
    speed: 'Speed', paused: 'Paused', slow: 'Slow', normal: 'Normal', fast: 'Fast', fastest: 'Fastest',
    reports: 'Reports', goal: 'Goal', finances: 'Finances', statistics: 'Statistics', population: 'Population',
    mood: 'Mood', loans: 'Loans', taxes: 'Taxes', short: 'Not enough money.', refused: 'That cannot be done.',
    land: 'Land', zones: 'Zones and roads', nature: 'Nature', services: 'Services', utilities: 'Power and water',
    buyLand: 'Buy land', buyAll: 'Buy land and buildings', sellLand: 'Sell land', demolish: 'Demolish',
    flatten: 'Flatten', raise: 'Raise', lower: 'Lower', zoneHouse: 'Housing', zoneOffice: 'Offices',
    zoneIndustrial: 'Industry', zoneCommercial: 'Shops', zoneFarm: 'Farming', dump: 'Landfill', road: 'Road',
    trees: 'Trees', park: 'Park', pool: 'Swimming pool', golf: 'Golf course', miniSchool: 'Small school',
    school: 'School', university: 'University', sheriff: 'Sheriff', police: 'Police station', clinic: 'Clinic',
    hospital: 'Hospital', fire: 'Fire station', gas: 'Gas power plant', coal: 'Coal power plant',
    nuclear: 'Nuclear power plant', well: 'Well', tower: 'Water tower',
  },
  it: {
    town: 'Città', close: 'Chiudi', help: 'Aiuto e crediti', map: 'Mappa della città',
    turnLeft: 'Gira a sinistra', turnRight: 'Gira a destra', farther: 'Più lontano', closer: 'Più vicino',
    loading: 'Caricamento…', failed: 'Non è stato possibile caricare il gioco.',
    tool: 'Strumento', move: 'Sposta la mappa', about: 'Informazioni sulla casella', funds: 'Cassa', cost: 'Costo',
    speed: 'Velocità', paused: 'Pausa', slow: 'Lenta', normal: 'Normale', fast: 'Veloce', fastest: 'Massima',
    reports: 'Rapporti', goal: 'Obiettivo', finances: 'Bilancio', statistics: 'Statistiche',
    population: 'Popolazione', mood: 'Umore', loans: 'Prestiti', taxes: 'Tasse',
    short: 'I soldi non bastano.', refused: 'Non si può fare.',
    land: 'Terreno', zones: 'Zone e strade', nature: 'Natura', services: 'Servizi', utilities: 'Energia e acqua',
    buyLand: 'Compra terreno', buyAll: 'Compra terreni ed edifici', sellLand: 'Vendi terreno',
    demolish: 'Demolisci', flatten: 'Spiana', raise: 'Alza', lower: 'Abbassa', zoneHouse: 'Abitazioni',
    zoneOffice: 'Uffici', zoneIndustrial: 'Industria', zoneCommercial: 'Negozi', zoneFarm: 'Campi',
    dump: 'Discarica', road: 'Strada', trees: 'Alberi', park: 'Parco', pool: 'Piscina', golf: 'Campo da golf',
    miniSchool: 'Scuola piccola', school: 'Scuola', university: 'Università', sheriff: 'Sceriffo',
    police: 'Polizia', clinic: 'Ambulatorio', hospital: 'Ospedale', fire: 'Vigili del fuoco',
    gas: 'Centrale a gas', coal: 'Centrale a carbone', nuclear: 'Centrale nucleare', well: 'Pozzo',
    tower: 'Torre dell’acqua',
  },
};
const KEY_STEP = 64;

const $ = (id) => document.getElementById(id);
const canvas = $('map');
const context = canvas.getContext('2d', { alpha: false });
const help = $('help');
const notice = $('notice');
const windows = $('reports');
const squareWindow = $('square');
const status = $('status');

let language = 'en';
let data = null;
let pictures = null;
let server = null;
let screen = null;
/** Milliseconds a day lasts at each speed, as set_speed() of server/protocol.c has them. */
const DAY_LENGTH = { paused: 0, slow: 3000, normal: 1500, fast: 1000, fastest: 500 };

let frame = null;
let pending = false;
let tools = null;
let font = null;

function read(path, type) {
  return fetch(path).then((response) => {
    if (!response.ok) throw new Error(`${path}: ${response.status}`);
    return type === 'text' ? response.text() : response.arrayBuffer().then((bytes) => new Uint8Array(bytes));
  });
}

/** Latin-1, as the game's own files are. */
const readText = (path) => read(path).then((bytes) => new TextDecoder('latin1').decode(bytes));

function say(key) {
  status.dataset.key = key;
  status.textContent = key ? TEXTS[language][key] : '';
}

function setLanguage(next) {
  language = next;
  const text = TEXTS[language];
  document.documentElement.lang = language;
  for (const element of document.querySelectorAll('[data-text]')) element.textContent = text[element.dataset.text];
  for (const element of document.querySelectorAll('[data-label]')) {
    element.setAttribute('aria-label', text[element.dataset.label]);
    if (element.tagName === 'BUTTON') element.title = text[element.dataset.label];
  }
  for (const element of document.querySelectorAll('[data-help]')) element.hidden = element.dataset.help !== language;
  for (const button of document.querySelectorAll('[data-choose]')) {
    button.setAttribute('aria-pressed', String(button.dataset.choose === language));
  }
  for (const element of document.querySelectorAll('[data-group]')) element.label = text[element.dataset.group];
  say(status.dataset.key ?? '');
  tell($('message').dataset.key ?? '');
  redraw();
  if (server && windows.open) showReport();
  if (server && notice.open) fillNotice();
  try {
    localStorage.setItem('senken-language', language);
  } catch {
    // Private windows may refuse; the choice then lasts until the page closes.
  }
}

function tell(key) {
  const message = $('message');
  message.dataset.key = key;
  message.textContent = key ? TEXTS[language][key] : '';
}

/** The date, the money, and what the tool would cost. */
function account() {
  $('date').textContent = new Date(server.time * 1000).toLocaleDateString(language === 'it' ? 'it-IT' : 'en-US',
    { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  $('funds').textContent = money(server.player.cash());
  $('cost').textContent = money(tools.cost);
  $('cost').classList.toggle('short', tools.cost > server.player.cash());
}

function redraw() {
  if (!screen) return;
  account();
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    drawMap(frame, screen, server.tiles, pictures, tools.activity === null ? null : tools, font);
    context.putImageData(new ImageData(frame.data, frame.width, frame.height), 0, 0);
  });
}

/** The square in the middle of the window, or the nearest one of the map. */
function middle() {
  const px = Math.trunc(screen.width / 2);
  const py = Math.trunc(screen.height / 2);
  return squareAt(screen, server.tiles, px, py) ?? screen.nominal(screen.x + px, screen.y + py);
}

/** Puts the tool of the menu in hand. */
function pick() {
  const value = $('tool').value;
  if (!tools) return;
  const looking = value === '' || value === 'about';
  tools.select(looking ? null : /^-?\d+$/.test(value) ? Number(value) : server.objects.byName(value));
  canvas.classList.toggle('building', !looking);
  canvas.classList.toggle('asking', value === 'about');
  tell('');
  redraw();
}

/** Changes the view and keeps the same place in the middle. */
function around(change) {
  if (!screen) return;
  const [x, y] = middle();
  if (change() === false) return;
  screen.centreOn(x, y);
  redraw();
}

const zoom = (step) => around(() => screen.zoom(step));
const rotate = (step) => around(() => screen.rotate(step));

function pan(dx, dy) {
  if (!screen) return;
  screen.moveTo(screen.x + dx, screen.y + dy);
  redraw();
}

function fit() {
  const width = Math.max(canvas.clientWidth, 1);
  const height = Math.max(canvas.clientHeight, 1);
  if (frame && frame.width === width && frame.height === height) return;
  const centre = screen ? middle() : null;
  canvas.width = width;
  canvas.height = height;
  frame = new Frame(width, height);
  if (!screen) return;
  screen.width = width;
  screen.height = height;
  screen.centreOn(...centre);
  redraw();
}

function open(town) {
  server = new Server({ tilesData: data.tilesData, games: data.games, seed: Date.now() >>> 0 });
  server.command('login player x');
  server.command(`selectgame ${town}.game`);
  server.read();
  tools = new Tools(server);
  screen = new Screen(server.map, frame.width, frame.height);
  screen.centreOn(server.startx, server.starty);
  // A town starts at normal speed, as the original sets it.
  $('speed').value = 'normal';
  waited = 0;
  told = new Set();
  pick();
  // The goal, as the original shows it when a game is chosen.
  announce(null);
}

/** The outcomes already announced in this town: the server repeats them every month. */
let told = new Set();
/** What the notice on screen is about: an outcome, or null for the goal. */
let announced = null;

function fillNotice() {
  $('notice-title').textContent = announced === null ? TEXTS[language].goal : inWords(announced, language);
  $('notice-text').textContent = goalOf(server, language);
  $('notice-more').textContent = announced === null ? '' : closing(language);
}

function announce(outcome) {
  announced = outcome;
  fillNotice();
  if (!notice.open) notice.showModal();
}

let tab = 'finances';

function showReport(next = tab) {
  tab = next;
  for (const button of windows.querySelectorAll('[data-tab]')) {
    button.setAttribute('aria-selected', String(button.dataset.tab === tab));
  }
  $('outcome').textContent = '';
  $('report').replaceChildren(reportPage(tab, server, language, ordered));
}

/** After a loan or new rates: the window again, what came of it, and the money. */
function ordered(text) {
  showReport();
  $('outcome').textContent = text;
  // The button that was pressed is gone with the old contents.
  windows.querySelector(`[data-tab="${tab}"]`).focus();
  redraw();
}

let waited = 0;
let ticked = performance.now();

/** Passes a day when one is due. Nothing runs while a window is open or the page hidden. */
function tick() {
  const now = performance.now();
  const since = now - ticked;
  ticked = now;
  const length = DAY_LENGTH[$('speed').value];
  if (!server || !screen || !length || document.querySelector('dialog[open]') || document.hidden) return;
  waited += since;
  if (waited < length) return;
  waited = 0;
  server.passDay();
  // Of what the server tells its client the page needs only the end of the game;
  // it reads the map itself.
  const outcome = gameOver(server.read());
  redraw();
  if (outcome && !told.has(outcome)) {
    told.add(outcome);
    cancel();
    announce(outcome);
  }
}

const pointers = new Map();
let spread = 0;
/** The pointer that is using the tool, and the last square it was over. */
let stroke = null;
/** Set by a second finger: nothing is built until every finger is lifted. */
let gesture = false;

function distance() {
  const [a, b] = [...pointers.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
}

const squareUnder = (event) => squareAt(screen, server.tiles, Math.round(event.offsetX), Math.round(event.offsetY));

const building = () => screen && tools.activity !== null;

/** A press that asks about its square, unless the pointer moves away from it. */
let asking = null;
/** How far a pointer may wander and still be a press on one place. */
const STILL = 6;

/** Opens the window about the square under a pointer. */
function describe(event) {
  const square = squareUnder(event);
  if (!square) return;
  const { title, lines } = squarePage(server, language, ...square);
  $('square-title').textContent = title;
  $('square-lines').replaceChildren(lines);
  squareWindow.showModal();
}

function cancel() {
  stroke = null;
  if (!tools) return;
  tools.cancel();
  redraw();
}

function release(event) {
  const square = squareUnder(event) ?? stroke.square;
  stroke = null;
  const short = tools.cost > server.player.cash();
  const done = tools.release(...square);
  tell(short ? 'short' : done ? '' : 'refused');
  // A finger leaves no pointer behind to mark.
  if (event.pointerType === 'touch') tools.cancel();
  redraw();
}

canvas.addEventListener('pointerdown', (event) => {
  canvas.focus();
  canvas.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, { x: event.offsetX, y: event.offsetY });
  if (pointers.size === 2) {
    spread = distance();
    gesture = true;
    asking = null;
    cancel();
  }
  // The right button, as in the original; or a press with the tool for it.
  const wants = event.button === 2 || (event.button === 0 && $('tool').value === 'about');
  if (screen && wants && !gesture && !stroke) asking = { id: event.pointerId, x: event.offsetX, y: event.offsetY };
  if (event.button === 1) {
    event.preventDefault();
    recentre(event);
  }
  if (event.button !== 0 || gesture || !building()) return;
  const square = squareUnder(event);
  if (!square) return;
  stroke = { id: event.pointerId, square };
  tell('');
  tools.press(...square);
  redraw();
});

canvas.addEventListener('pointermove', (event) => {
  const last = pointers.get(event.pointerId);
  if (!last) {
    if (!building() || event.pointerType === 'touch') return;
    const square = squareUnder(event);
    if (!square) return;
    tools.move(...square, false);
    redraw();
    return;
  }
  const next = { x: event.offsetX, y: event.offsetY };
  pointers.set(event.pointerId, next);
  if (asking?.id === event.pointerId && Math.hypot(next.x - asking.x, next.y - asking.y) > STILL) asking = null;
  if (stroke?.id === event.pointerId) {
    const square = squareUnder(event);
    if (!square || (square[0] === stroke.square[0] && square[1] === stroke.square[1])) return;
    stroke.square = square;
    tools.move(...square, true);
    redraw();
    return;
  }
  // With a tool in hand the left button and a single finger do not move the map.
  if (pointers.size === 1) {
    if (building() && (gesture || event.buttons === 1)) return;
    pan(Math.round(last.x - next.x), Math.round(last.y - next.y));
  } else if (pointers.size === 2 && spread > 0) {
    // Two fingers move the map with their middle and zoom with their spread.
    pan(Math.round((last.x - next.x) / 2), Math.round((last.y - next.y) / 2));
    const ratio = distance() / spread;
    if (ratio > 1.5 || ratio < 0.67) {
      zoom(ratio > 1 ? 1 : -1);
      spread = distance();
    }
  }
});

for (const type of ['pointerup', 'pointercancel']) {
  canvas.addEventListener(type, (event) => {
    if (stroke?.id === event.pointerId) {
      if (type === 'pointerup') release(event);
      else cancel();
    }
    pointers.delete(event.pointerId);
    if (pointers.size === 0) gesture = false;
    if (asking?.id === event.pointerId) {
      asking = null;
      if (type === 'pointerup') describe(event);
    }
  });
}

canvas.addEventListener('pointerleave', (event) => {
  if (!pointers.has(event.pointerId) && building()) cancel();
});
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

function recentre(event) {
  if (!screen) return;
  const square = squareAt(screen, server.tiles, Math.round(event.offsetX), Math.round(event.offsetY));
  if (!square) return;
  screen.centreOn(...square);
  redraw();
}

canvas.addEventListener('dblclick', (event) => {
  if (!building() && $('tool').value !== 'about') recentre(event);
});

let turned = 0;
canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  // One step per notch; a touchpad sends many small ones.
  turned += event.deltaMode ? event.deltaY * 40 : event.deltaY;
  if (Math.abs(turned) < 60) return;
  zoom(turned < 0 ? 1 : -1);
  turned = 0;
}, { passive: false });

const KEYS = {
  ArrowLeft: () => pan(-KEY_STEP, 0),
  ArrowRight: () => pan(KEY_STEP, 0),
  ArrowUp: () => pan(0, -KEY_STEP),
  ArrowDown: () => pan(0, KEY_STEP),
  '+': () => zoom(1),
  '=': () => zoom(1),
  '-': () => zoom(-1),
  q: () => rotate(-1),
  e: () => rotate(1),
  Escape: () => {
    if (stroke) return cancel();
    $('tool').value = '';
    return pick();
  },
};

document.addEventListener('keydown', (event) => {
  if (document.querySelector('dialog[open]') || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.target instanceof HTMLSelectElement) return;
  const action = KEYS[event.key] ?? KEYS[event.key.toLowerCase()];
  if (!action) return;
  event.preventDefault();
  action();
});

$('turn-left').addEventListener('click', () => rotate(-1));
$('turn-right').addEventListener('click', () => rotate(1));
$('farther').addEventListener('click', () => zoom(-1));
$('closer').addEventListener('click', () => zoom(1));
$('reports-open').addEventListener('click', () => {
  if (!server) return;
  cancel();
  showReport();
  windows.showModal();
  // The keyboard starts on the tab that is showing.
  windows.querySelector(`[data-tab="${tab}"]`).focus();
});
for (const button of windows.querySelectorAll('[data-tab]')) {
  button.addEventListener('click', () => showReport(button.dataset.tab));
}
$('help-open').addEventListener('click', () => {
  help.showModal();
  // Opening focuses the link at the end, which would scroll down to it.
  help.scrollTop = 0;
});
for (const button of document.querySelectorAll('[data-choose]')) {
  button.addEventListener('click', () => setLanguage(button.dataset.choose));
}
$('town').addEventListener('change', (event) => {
  // The font is the last thing loaded: a town cannot be drawn before it.
  if (font) open(event.target.value);
});
$('tool').addEventListener('change', pick);

async function start() {
  let stored = null;
  try {
    stored = localStorage.getItem('senken-language');
  } catch {
    // no stored choice
  }
  say('loading');
  setLanguage(TEXTS[stored] ? stored : navigator.language.startsWith('it') ? 'it' : 'en');
  fit();
  const towns = [...$('town').options].map((option) => option.value);
  const [tilesData, ...games] = await Promise.all(
    ['data/img/tiles.data', ...towns.map((town) => `data/games/${town}.game`)].map(readText));
  data = { tilesData, games: Object.fromEntries(towns.map((town, i) => [`${town}.game`, games[i]])) };
  // Which pictures there are is in tiles.data, which a game has to read first.
  const probe = new Server({ tilesData, games: data.games, seed: 1 });
  probe.command('login player x');
  probe.command(`selectgame ${towns[0]}.game`);
  pictures = await new Pictures(probe.tiles.shapes).load((file) => read(`data/img/${file}`));
  font = decodeFont(await read('data/img/f_small_green.bmp'));
  say('');
  open($('town').value);
  new ResizeObserver(fit).observe(canvas);
  setInterval(tick, 100);
}

start().catch((error) => {
  console.error(error);
  say('failed');
});
