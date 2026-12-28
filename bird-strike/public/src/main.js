// SPDX-License-Identifier: GPL-3.0-only
// The page: runs the game at 50 frames a second and stands in for the keyboard, the sound chip and the monitor.
import { Game, KEY } from './game.js';
import { Sound } from './sound.js';
import { Speaker } from './audio.js';
import { Screen } from './screen.js';

const KEYS = {
  KeyZ: KEY.left, KeyX: KEY.right, Enter: KEY.fire, NumpadEnter: KEY.fire, Space: KEY.start,
  KeyQ: KEY.quiet, KeyS: KEY.sound, KeyR: KEY.rest, ArrowLeft: KEY.left, ArrowRight: KEY.right,
};

const sound = new Sound();
const speaker = new Speaker();
const screen = new Screen(document.getElementById('screen'));
const nameEntry = document.getElementById('name-entry');
const nameField = document.getElementById('name-field');
const pauseButton = document.getElementById('pause');
const muteButton = document.getElementById('mute');
const help = document.getElementById('help');
const helpButton = document.getElementById('help-button');

const held = new Map(); // key code to the set of keys and buttons holding it
const tapped = new Set(); // pressed since the last frame, so that a short press is not lost
const typed = [];
const line = [];
let waiting = null; // what the game stopped at
let paused = false;

const host = {
  keyDown: (code) => tapped.has(code) || (held.get(code)?.size ?? 0) > 0,
  readKey: () => typed.shift() ?? null,
  flushKeys: () => { typed.length = 0; line.length = 0; },
  lineKey: () => line.shift() ?? null,
  sound: (block) => sound.sound(block),
  envelope: (block) => sound.envelope(block),
  soundBusy: () => sound.busy(),
};

const game = new Game(host);
const run = game.run();

function press(code, by) {
  if (!held.has(code)) held.set(code, new Set());
  held.get(code).add(by);
  tapped.add(code);
}

function release(code, by) { held.get(code)?.delete(by); }

function releaseAll() { held.clear(); tapped.clear(); }

function typeCharacter(code) {
  if (waiting === 'name') line.push(code);
  else if (waiting === 'wait') typed.push(code); // the pause on R reads characters typed from now on
}

document.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || help.open) return;
  speaker.start();
  if (waiting === 'name') {
    if (event.target === nameField) return; // the field reports what it gets
    if (event.key === 'Enter') typeCharacter(13);
    else if (event.key === 'Backspace') typeCharacter(127);
    else if (event.key.length === 1) typeCharacter(event.key.charCodeAt(0));
    else return;
    event.preventDefault();
    return;
  }
  if (event.code === 'Enter' || event.code === 'Space') {
    if (event.target.matches('header button')) return; // reached with Tab: the button does its own work
    if (event.target.tagName === 'BUTTON') event.target.blur();
  }
  const code = KEYS[event.code];
  if (code !== undefined) {
    press(code, event.code);
    event.preventDefault();
  }
  if (!event.repeat && event.key.length === 1) typeCharacter(event.key.toUpperCase().charCodeAt(0));
});

document.addEventListener('keyup', (event) => {
  const code = KEYS[event.code];
  if (code !== undefined) release(code, event.code);
});

for (const button of document.querySelectorAll('[data-key]')) {
  const code = KEY[button.dataset.key];
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    speaker.start();
    button.setPointerCapture(event.pointerId);
    press(code, button);
    if (waiting === 'wait') typeCharacter(32);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, () => release(code, button));
  button.addEventListener('contextmenu', (event) => event.preventDefault());
}

// The name for the high score: typed into a field (so that a touch keyboard appears) and passed on as keystrokes.
let fieldText = '';
nameField.addEventListener('input', () => {
  const text = nameField.value;
  let same = 0;
  while (same < text.length && text[same] === fieldText[same]) same++;
  for (let i = same; i < fieldText.length; i++) line.push(127);
  for (const c of text.slice(same)) line.push(c.charCodeAt(0));
  fieldText = text;
});
nameEntry.addEventListener('submit', (event) => {
  event.preventDefault();
  line.push(13);
});

function showNameEntry(show) {
  if (show === !nameEntry.hidden) return;
  nameEntry.hidden = !show;
  if (show) {
    releaseAll();
    fieldText = nameField.value = '';
    nameField.focus();
  } else {
    nameField.blur();
  }
}

function setPaused(value) {
  paused = value;
  pauseButton.setAttribute('aria-pressed', String(value));
  pauseButton.textContent = value ? 'Resume' : 'Pause';
  if (value) {
    sound.silence();
    speaker.silence();
  }
  releaseAll();
}

pauseButton.addEventListener('click', () => { speaker.start(); setPaused(!paused); pauseButton.blur(); });
muteButton.addEventListener('click', () => {
  speaker.start();
  speaker.setMuted(!speaker.muted);
  muteButton.setAttribute('aria-pressed', String(speaker.muted));
  muteButton.textContent = speaker.muted ? 'Sound off' : 'Sound on';
  muteButton.blur();
});

// The help is a screen of its own: the game waits behind it.
let pausedBeforeHelp = false;
helpButton.addEventListener('click', () => {
  pausedBeforeHelp = paused;
  setPaused(true);
  help.showModal();
});
help.addEventListener('close', () => {
  setPaused(pausedBeforeHelp);
  helpButton.blur();
  if (!nameEntry.hidden) nameField.focus();
});

window.addEventListener('blur', releaseAll);
// A hidden page stops getting frames: the game freezes, and the last note must not go on.
document.addEventListener('visibilitychange', () => { if (document.hidden) speaker.silence(); });

function tick() {
  waiting = run.next().value;
  tapped.clear();
  for (let i = 0; i < 2; i++) {
    sound.tick();
    speaker.play(sound.output());
  }
}

let last = performance.now();
let due = 0;
function frame(now) {
  due += Math.min(now - last, 200);
  last = now;
  if (paused) due = 0;
  let ran = false;
  while (due >= 20) {
    tick();
    due -= 20;
    ran = true;
  }
  if (ran) {
    showNameEntry(waiting === 'name');
    screen.render(game.vdu);
  }
  requestAnimationFrame(frame);
}

tick();
screen.render(game.vdu);
requestAnimationFrame(frame);
