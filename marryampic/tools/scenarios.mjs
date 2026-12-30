// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Scripted players for the comparison with the original: whole games played by a seeded bot, and random use
// of the setup screen.

function random(seed) {
  let state = seed % 2147483647 || 1;
  return (n) => {
    state = (state * 48271) % 2147483647;
    return state % n;
  };
}

const down = (t, x, y, button = 1) => ({ t, kind: "down", x, y, button });
const key = (t, name, char) => ({ t, kind: "key", key: name, char });
const escape = (t) => key(t, "Escape", 27);
const space = (t) => key(t, " ", 32);
const PLAY = [320, 450];

export function gameScenario(seed, { cardset = 0, players = 1, onlySound = false, keepSound = true, preview = 0, test = false, abortAfter = 0, mistakes = 4 } = {}) {
  const dice = random(seed);
  let clicks = 0;
  let pending = null;
  let over = 0;
  const at = (game, x, y) => [x * (game.cardW + game.spacingX) + game.spacingX + dice(game.cardW), y * (game.cardH + game.spacingY) + game.spacingY + dice(game.cardH)];
  const bot = (game, now) => {
    const t = now + 1 + dice(700);
    if (game.testMode && !game.pairFound) return [];
    if (game.testMode && game.pairFound.every((found) => !found) && game.previous === null && clicks < 20 && test) {
      clicks += 20 / 14;
      return [down(t, 5, 5)];
    }
    if (game.finished) {
      over++;
      // first click: "see results"; second: leave the results, then quit from the setup screen
      return over === 1 ? [down(t, 1, 1)] : [down(t + 3100, 1, 1), escape(t + 8000)];
    }
    if (abortAfter && clicks >= abortAfter) return [escape(t), escape(t + 500)];
    const events = [];
    if (dice(9) === 0) events.push(space(t));
    if (dice(12) === 0) events.push(down(t + 1, 1, 1)); // outside every card
    const closed = [];
    for (let y = 0; y < game.cardsY * 2; y++) for (let x = 0; x < game.cardsX; x++) if (game.cards[x][y] !== -1) closed.push({ x, y, card: game.cards[x][y] });
    let pick;
    if (!game.previous) {
      const wanted = closed.filter((c) => c.card === game.listened);
      pick = wanted.length && dice(10) >= mistakes ? wanted[0] : closed[dice(closed.length)];
      pending = pick;
    } else {
      const twin = closed.find((c) => c.card === pending.card && (c.x !== pending.x || c.y !== pending.y));
      pick = twin && dice(10) >= mistakes ? twin : closed[dice(closed.length)];
    }
    clicks++;
    events.push(down(t + 2, ...at(game, pick.x, pick.y)));
    // a click while the program is busy is thrown away by the original
    if (dice(6) === 0) events.push(down(t + 2 + dice(900), ...at(game, dice(game.cardsX), dice(game.cardsY * 2))));
    return events;
  };
  const setup = { cardset, players, onlySound, keepSound, preview };
  const start = 300 + dice(9000);
  const events = [{ t: start - 100, kind: "move", x: PLAY[0], y: PLAY[1] }, test ? space(start) : down(start, ...PLAY)];
  return { events, setup, bot };
}

export function setupScenario(seed, length = 250) {
  const dice = random(seed);
  const events = [];
  let t = 100;
  const step = () => (t += 1 + dice(dice(10) === 0 ? 2500 : 120));
  const rows = [88, 124, 154, 184, 214, 256, 306, 341, 396, 30, 270, 470];
  for (let i = 0; i < length; i++) {
    const y = rows[dice(rows.length)] + dice(9) - 4;
    const x = 100 + dice(440);
    const roll = dice(20);
    if (roll < 4) events.push({ t: step(), kind: "move", x, y });
    else if (roll < 6) events.push(down(step(), x, y, 4 + dice(2)));
    else if (roll === 6) events.push(key(step(), "f", 102));
    else if (roll < 12) {
      const player = dice(4);
      events.push(down(step(), x, 124 + player * 30));
      for (let k = dice(18); k > 0; k--) {
        const chars = "abcXYZ 09_-.!?gjpq";
        const code = dice(7) === 0 ? 8 : dice(15) === 0 ? 0 : chars.charCodeAt(dice(chars.length));
        events.push(key(step(), code === 8 ? "Backspace" : code ? String.fromCharCode(code) : "Shift", code));
      }
      events.push(key(step(), "Enter", 13));
    } else events.push(down(step(), x, y >= 425 ? 396 : y, dice(3) === 0 ? 3 : 1));
  }
  events.push(escape(t + 3000));
  return { events, setup: { preview: 3 } };
}

export const SCENARIOS = [
  ["setup-1", () => setupScenario(11)],
  ["setup-2", () => setupScenario(22)],
  ["setup-3", () => setupScenario(33)],
  ["classic-animals", () => gameScenario(1, { preview: 2 })],
  ["classic-arcade-2p", () => gameScenario(2, { cardset: 1, players: 2 })],
  ["classic-instruments-3p", () => gameScenario(3, { cardset: 2, players: 3, mistakes: 6 })],
  ["keep-sound", () => gameScenario(4, { onlySound: true, players: 2, preview: 1 })],
  ["current-sound", () => gameScenario(5, { onlySound: true, keepSound: false, cardset: 1, mistakes: 3 })],
  ["test-mode", () => gameScenario(6, { test: true, abortAfter: 40 })],
  ["abort", () => gameScenario(7, { abortAfter: 9, preview: 5, cardset: 2 })],
  ["perfect", () => gameScenario(8, { mistakes: 0, players: 3 })],
];
