// SPDX-FileCopyrightText: 1997, 1998 Masao Shiraishi
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: LicenseRef-XRot
//
// What XRot draws in its window, translated from xwin.c, title.c and record.c.

import { VIEW, renderTitle, renderView } from './engine.js';
import { WIDTH, centred, extents } from './window.js';

export const WHITE = 0xffffff;
export const YELLOW = 0xffff00;
export const ORANGE = 0xffa500;

const VIEW_AT = 12; // (225 - 200) / 2
const TITLE_X = 50; // (300 - 200) / 2
const TITLE_Y = 12;
const BALL_AT = (VIEW - 16) / 2; // 92, on the background

// XFillRectangle with a ball as tile and another ball's shape as clip mask
function stampBall(target, width, x, y, shape, colours) {
  for (let j = 0; j < 16; j++) {
    for (let i = 0; i < 16; i++) {
      if (shape.px[j * 16 + i] < 0) continue;
      target[(y + j) * width + x + i] = Math.max(0, colours.px[j * 16 + i]);
    }
  }
}

// set_background(): the picture with the ball already on it, so that walls
// pass over the ball.
export function makeBack(pictures, backgrounds, number) {
  const bg = backgrounds[`bg${number + 1}`];
  const type = number === 1 || number === 2 ? 1 : 0;
  const back = Int32Array.from(bg.px);
  stampBall(back, VIEW, BALL_AT, BALL_AT, pictures.ball, type ? pictures.ball2 : pictures.ball);
  return { back, type };
}

export function drawWin(win, pictures) {
  win.clear();
  win.picture(pictures.frame, 0, 0);
  win.picture(pictures.titlem, 225, 10);
}

// screen()
export function drawView(win, view, map, back, ball) {
  renderView(view, map, back, ball);
  win.copy(view, VIEW, VIEW, VIEW_AT, VIEW_AT);
}

// draw_mesg(): 0 "1", 1 "2", 2 "3", 3 "GO!", 4 "GOAL!"
export function drawMessage(win, pictures, state) {
  win.fillRect(227, 150, 70, 60, 0);
  const name = ['one', 'two', 'three', 'go', 'goal'][state];
  if (state < 3) win.picture(pictures[name], 232, 150, 60, 60);
  else win.picture(pictures[name], 227, 150, 70, 60);
}

export function drawGoalBall(win, pictures, type) {
  stampBall(win.px, WIDTH, BALL_AT + VIEW_AT, BALL_AT + VIEW_AT, pictures.ball2, type ? pictures.ball2 : pictures.ball);
}

// screen_title()
export function drawTitleFrame(win, view, pictures, d, r, toy) {
  renderTitle(view, pictures.title, d, r, toy);
  win.copy(view, VIEW, VIEW, TITLE_X, TITLE_Y);
}

// ti_draw(); blink is the colour of "PUSH SPACE KEY"
export function drawTitle(win, view, pictures, fonts, words, blink) {
  win.clear();
  drawTitleFrame(win, view, pictures, 0, VIEW / 200, 100 << 7);
  const font = fonts.small;
  const line = (string, y, colour) => win.text(font, centred(font, string), y + font.ascent, string, colour);
  line(words.push, 170, blink);
  if (words.quit) line(words.quit, 145, YELLOW);
  win.text(font, 210, 105 + font.ascent, words.version, ORANGE);
}

// one line of show_keys()
export function drawKeyLine(win, fonts, string, colour) {
  const font = fonts.small;
  win.text(font, centred(font, string), 125 + font.ascent, string, colour);
}

// draw_cst() and draw_cst_sub()
export function drawCourseSelect(win, fonts, words, selected) {
  const font = fonts.roman;
  win.clear();
  win.text(font, centred(font, words.select), 15 + font.ascent, words.select, WHITE);
  const x = centred(font, words.courses[4]);
  words.courses.forEach((name, i) => {
    win.text(font, x, 45 + i * 25 + font.ascent, name, i === selected ? ORANGE : WHITE);
  });
}

// conv_time(): hundredths of a second as m'ss"cc
export function convTime(t) {
  const two = (n) => String(n).padStart(2, '0');
  const seconds = Math.trunc(t / 100);
  return `${Math.trunc(seconds / 60)}'${two(seconds % 60)}"${two(t % 100)}`;
}

// draw_result(); rank is 0, or 1..3 for a new record
export function drawResult(win, fonts, pictures, words, course, table, rank, time) {
  const font = fonts.italic;
  win.clear();
  const head = `${words.course}  ${course}`;
  win.text(font, centred(font, head), 30 + font.ascent, head, WHITE);
  const lines = table.map((r, i) => `${i + 1}    ${convTime(r.time)}  ${r.name.padEnd(10, ' ')}`);
  const left = Math.min(...lines.map((s) => centred(font, s)));
  lines.forEach((s, i) => win.text(font, left, 65 + font.ascent + i * 30, s, WHITE));
  if (rank > 0) {
    // the original uses the bearing of the last line it measured
    win.picture(pictures.ball3, left - 20 + extents(font, lines[2]).left, 68 + (rank - 1) * 30, 14, 14);
  }
  const result = `${words.result} :  ${convTime(time)}`;
  win.text(font, centred(font, result), 180, result, rank > 0 ? YELLOW : WHITE);
}

// set_fade(): 25 masks, each one point denser than the last
const POINTS = [
  [0, 0], [2, 2], [0, 2], [2, 0], [1, 1], [3, 3], [1, 3], [3, 1], [0, 4], [2, 4], [4, 2], [4, 0], [4, 4],
  [0, 1], [2, 3], [3, 0], [1, 2], [4, 3], [2, 1], [1, 4], [3, 2], [1, 0], [3, 4], [4, 1], [0, 3],
];

export const FADE = POINTS.map((_, i) => {
  const mask = new Uint8Array(25);
  for (const [x, y] of POINTS.slice(0, i + 1)) mask[y * 5 + x] = 1;
  return mask;
});
