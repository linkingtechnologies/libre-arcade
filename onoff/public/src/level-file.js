// SPDX-License-Identifier: GPL-3.0-or-later
// Level files and share links for ONOFF's editor. Libre Arcade
// addition, not part of the game. Pure functions, no DOM.
//
// A level is the authors' own format, the one levels.js holds, the editor
// exports and ?level= carries:
//   [[guyX, guyY], [goalX, goalY],
//    [[x, y, width, height, layer], ...],                  platforms
//    [[x, y, width, height, layer, direction], ...]]       spikes
// layer is 0 or 1 (true and false are read too: hand-written levels use
// them); direction is "up", "down", "left" or "right". A level file is
// that array as JSON text, exactly what the editor's G key puts in the
// address, so a file and a link carry the same text.
(function () {
  const MAX_BYTES = 64 * 1024;
  const MAX_ITEMS = 200;
  const LIMIT = 5000; // px; the picture is 768 x 480, levels stay near it
  const DIRECTIONS = ['up', 'down', 'left', 'right'];

  const isNumber = (value) => typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= LIMIT;
  const isLayer = (value) => value === 0 || value === 1 || value === true || value === false;
  const isList = (value, length) => Array.isArray(value) && value.length === length;

  // Checks the shape and returns { ok: true, level } or
  // { ok: false, problem, n }: problem names a message (levelProblems
  // below), n the 1-based item it concerns.
  function check(level) {
    if (!isList(level, 4)) return { ok: false, problem: 'shape' };
    const [guy, goal, bars, spikes] = level;
    if (!isList(guy, 2) || !guy.every(isNumber)) return { ok: false, problem: 'guy' };
    if (!isList(goal, 2) || !goal.every(isNumber)) return { ok: false, problem: 'goal' };
    if (!Array.isArray(bars) || !Array.isArray(spikes)) return { ok: false, problem: 'shape' };
    if (bars.length > MAX_ITEMS || spikes.length > MAX_ITEMS) return { ok: false, problem: 'many' };
    for (const [i, bar] of bars.entries()) {
      if (!isList(bar, 5) || !bar.slice(0, 4).every(isNumber) || !isLayer(bar[4]) || bar[2] < 0 || bar[3] < 0) {
        return { ok: false, problem: 'bar', n: i + 1 };
      }
    }
    for (const [i, spike] of spikes.entries()) {
      if (!isList(spike, 6) || !spike.slice(0, 4).every(isNumber) || !isLayer(spike[4]) || spike[2] < 0 || spike[3] < 0 ||
        !DIRECTIONS.includes(spike[5])) {
        return { ok: false, problem: 'spike', n: i + 1 };
      }
    }
    return { ok: true, level };
  }

  // Text of a level file (or a pasted level code) to a checked level.
  function parse(text) {
    if (typeof text !== 'string' || text.length > MAX_BYTES) return { ok: false, problem: 'big' };
    let level;
    try {
      level = JSON.parse(text);
    } catch {
      return { ok: false, problem: 'json' };
    }
    return check(level);
  }

  // The link that opens a level on this page: the page's own address with
  // ?level= set the way the original's G key sets it, so that the original's
  // and this page's links read alike.
  function shareLink(pageUrl, levelText) {
    const url = new URL(pageUrl);
    url.search = '';
    url.hash = '';
    url.searchParams.set('level', levelText);
    return url.href;
  }

  globalThis.ONLevelFile = { check, parse, shareLink, MAX_BYTES, FILE_NAME: 'onoff-level.json' };
})();
