// SPDX-FileCopyrightText: 1997, 1998 Masao Shiraishi
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: LicenseRef-XRot
//
// The course, the ball and the turning view of XRot 2.0.0, translated from
// xrot.c and xwin.c. The licence of the original is in ../LICENSE-XRot.txt and
// the changes made by this port in ../CHANGES-FROM-XROT.txt.

export const MAP = 1024;
export const VIEW = 200;
export const MSPF = 30;
export const GOAL_COLOUR = 0xef1f1f; // XColor 0xf0*0xff, 0x20*0xff, 0x20*0xff
const DEG = 64;
const AC = 64;
const THR = 256;
const RT = 576;
const B_R = 10;
const BALL = 8;
const BOUND = [15, 11, 20];
const SUP_V = [THR * 8, THR * 9];

// init_table(), with the same accumulated angle
export const TCO = new Int32Array(DEG);
export const TSI = new Int32Array(DEG);
for (let i = 0, theta = 0; i < DEG; i++, theta += (2 * Math.PI) / DEG) {
  TCO[i] = Math.trunc(Math.cos(theta) * 65536);
  TSI[i] = Math.trunc(Math.sin(theta) * 65536);
}

// XCopyArea onto the course pixmap. Every pixel is copied, black (nothing
// there) included.
function copy(map, picture, sx, sy, w, h, dx, dy) {
  for (let y = 0; y < h; y++) {
    const ty = dy + y;
    if (ty < 0 || ty >= MAP || sy + y >= picture.h) continue;
    for (let x = 0; x < w; x++) {
      const tx = dx + x;
      if (tx < 0 || tx >= MAP || sx + x >= picture.w) continue;
      const value = picture.px[(sy + y) * picture.w + sx + x];
      map[ty * MAP + tx] = value < 0 ? 0 : value;
    }
  }
}

function fill(map, [x, y, w, h], colour) {
  for (let j = y; j < Math.min(MAP, y + h); j++) map.fill(colour, j * MAP + x, j * MAP + Math.min(MAP, x + w));
}

const WALL_NAMES = [
  'wall1', 'wall2', 'wall3', 'wall4', 'wall5', 'wall6', 'wall7', 'wall8', 'wall9', 'wall10',
  'down', 'left', 'right', 'up', 'down1', 'left1', 'right1', 'up1', 'left2', 'right2', 'pin',
];

export function wallPictures(pictures) {
  return WALL_NAMES.map((name) => pictures[name]);
}

// create_course(). number is 1..7; rand is only used by course 7.
export function buildCourse(courses, walls, number, rand) {
  const map = new Int32Array(MAP * MAP);
  const course = courses[number - 1];
  for (const goal of course.goals) fill(map, goal, GOAL_COLOUR);
  if (number !== 7) {
    for (const [x, y, pix] of course.cells) {
      const step = pix === 20 ? 5 : 25;
      copy(map, walls[pix], 0, 0, walls[pix].w, walls[pix].h, x * step, y * step);
    }
  } else {
    randomMaze(map, walls, rand);
  }
  return map;
}

// c7_make() and draw_c7()
function randomMaze(map, walls, rand) {
  const w = Array.from({ length: 29 }, () => new Uint8Array(29));
  const w2 = Array.from({ length: 29 }, () => new Uint8Array(29));
  const DX = [0, 1, 0, -1];
  const DY = [-1, 0, 1, 0];
  for (let x = 2; x < 28; x += 2) {
    for (let y = 2; y < 28; y += 2) {
      for (;;) {
        const a = x === 2 ? (rand() & 0x30) >> 4 : rand() % 3;
        const tx = x + DX[a];
        const ty = y + DY[a];
        if (w[tx][ty]) {
          if ((rand() & 0xff) > 0x80) continue;
        } else w[tx][ty] = 1;
        break;
      }
    }
  }
  const turn = rand() & 0x3;
  for (let x = 0; x < 29; x++) {
    for (let y = 0; y < 29; y++) {
      if (turn === 0) w2[x][y] = w[x][y];
      else if (turn === 1) w2[28 - y][x] = w[x][y];
      else if (turn === 2) w2[28 - x][28 - y] = w[x][y];
      else w2[y][28 - x] = w[x][y];
    }
  }
  const pin = walls[20];
  for (let x = 0; x < 29; x++) {
    for (let y = 0; y < 29; y++) {
      if (!w2[x][y]) continue;
      for (let i = 0; i < 8; i++) {
        if (y & 1) copy(map, pin, 0, 0, 10, 10, x * 35 + 15, (y - 1) * 35 + i * 10 + 15);
        else copy(map, pin, 0, 0, 10, 10, (x - 1) * 35 + i * 10 + 15, y * 35 + 15);
      }
    }
  }
  const across = walls[2];
  const down = walls[3];
  for (let i = 0; i < 950; i += 50) {
    copy(map, across, 0, 0, across.w, across.h, i, 995);
    copy(map, down, 0, 0, down.w, down.h, 0, i);
  }
  copy(map, across, 0, 0, across.w - 5, across.h, 950, 995);
  copy(map, down, 0, 0, down.w, down.h - 5, 0, 950);
  for (let i = 970; i > 25; i -= 50) {
    copy(map, across, 0, 0, across.w, across.h, i, 0);
    copy(map, down, 0, 0, down.w, down.h, 995, i);
  }
  copy(map, across, 5, 0, across.w - 5, across.h, 25, 0);
  copy(map, down, 0, 5, down.w, down.h - 5, 995, 25);
}

// init_val()
export function newBall(courses, number, rand) {
  const starts = courses[number - 1].starts;
  const start = starts.length > 1 ? starts[(rand() >> 3) % 3] : starts[0];
  return {
    x: start.x, y: start.y, deg: start.deg, sx: 0, sy: 0, vx: 0, vy: 0,
    left: 0, right: 0, space: 0, jump: 0, soft: 0, goal: false, escape: false, restart: false,
  };
}

// key_check()
export function key(ball, name, down) {
  const set = down ? 1 : 0;
  if (name === 'left') ball.left = set;
  else if (name === 'right') ball.right = set;
  else if (name === 'space') ball.space = set;
  else if (name === 'up') ball.jump = set;
  else if (name === 'down') ball.soft = set * 9;
  else if (name === 'enter') {
    if (down) ball.restart = true;
  } else if (name === 'escape') {
    if (down) ball.escape = true;
  }
}

// movex(): one step of 30 ms
export function move(ball, map) {
  ball.deg = (ball.deg + ball.right - ball.left) & 0x3f;
  let space = ball.space;

  let dx = (AC * TSI[ball.deg]) >> 16;
  let dy = (AC * TCO[ball.deg]) >> 16;
  ball.vx += dx + (dx >> 1) * space;
  ball.vy += dy + (dy >> 1) * space;
  if (ball.jump) {
    ball.jump = 0;
    if (Math.abs(ball.vx) < THR) ball.vx = 0 - (dx << 4); // never -0, as in C
    if (Math.abs(ball.vy) < THR) ball.vy = 0 - (dy << 4);
  }
  const top = SUP_V[space];
  ball.vx = Math.max(-top, Math.min(top, ball.vx));
  ball.vy = Math.max(-top, Math.min(top, ball.vy));

  ball.sx += ball.vx;
  dx = (ball.sx / THR) | 0;
  ball.sx -= dx << 8;
  ball.sy += ball.vy;
  dy = (ball.sy / THR) | 0;
  ball.sy -= dy << 8;

  const g = GOAL_COLOUR;
  let at = ball.x + dx + (ball.y + dy) * MAP;
  if (map[at + BALL] === g || map[at - BALL] === g || map[at - 0x2000] === g || map[at + 0x2000] === g
    || map[at + 6150] === g) {
    ball.goal = true;
    ball.x += dx;
    ball.y += dy;
    return;
  }

  // the bounces
  if (ball.soft > 0) {
    ball.soft--;
    space = 2;
  }
  const bounce = (v) => ((-v * B_R) / BOUND[space]) | 0;
  at = ball.x + ball.y * MAP;
  const resting = dx <= 1 && dx >= -1 && dy <= 1 && dy >= -1;
  // Walks one pixel at a time; step is +1 or -1.
  for (let step = Math.sign(dx), n = 0; n < Math.abs(dx); n++) {
    ball.x += step;
    at += step;
    let hit = step > 0
      ? map[at + BALL] || map[at + 6150] || map[at - 6138]
      : map[at - BALL] || map[at + 6138] || map[at - 6150];
    if (!hit && map[at - 0x2000]) {
      if (resting) ball.sy = RT;
      hit = true;
    } else if (!hit && map[at + 0x2000]) {
      if (resting) ball.sy = -RT;
      hit = true;
    }
    if (hit) {
      ball.vx = bounce(ball.vx);
      ball.sx = 0;
      ball.x -= step;
      at -= step;
      break;
    }
  }
  for (let step = Math.sign(dy), n = 0; n < Math.abs(dy); n++) {
    ball.y += step;
    at += step * MAP;
    let hit = step > 0
      ? map[at + 0x2000] || map[at + 6138] || map[at + 6150]
      : map[at - 0x2000] || map[at - 6138] || map[at - 6150];
    if (!hit && map[at - BALL]) {
      if (resting) ball.sx = RT;
      hit = true;
    } else if (!hit && map[at + BALL]) {
      if (resting) ball.sx = -RT;
      hit = true;
    }
    if (hit) {
      ball.vy = bounce(ball.vy);
      ball.sy = 0;
      ball.y -= step;
      break;
    }
  }
}

// screen(): the 200x200 view, turned about the ball. Where the course is
// empty the background shows.
export function renderView(out, map, back, ball) {
  const s = TSI[ball.deg];
  const c = TCO[ball.deg];
  const half = VIEW >> 1;
  let u = -half * c + -half * s;
  let v = half * s + -half * c;
  let i = 0;
  for (let y = 0; y < VIEW; y++) {
    const ub = u;
    const vb = v;
    for (let x = 0; x < VIEW; x++, i++) {
      const mx = (u >> 16) + ball.x;
      const my = (v >> 16) + ball.y;
      const a = (mx & 0xfffffc00) || (my & 0xfffffc00) ? 0 : map[mx + my * MAP];
      out[i] = a || back[i];
      u += c;
      v -= s;
    }
    u = ub + s;
    v = vb + c;
  }
  return out;
}

// screen_title(): the logo turning and growing on black
export function renderTitle(out, title, d, r, toy) {
  const s = Math.trunc(TSI[d] / r);
  const c = Math.trunc(TCO[d] / r);
  const half = VIEW >> 1;
  let u = -half * c + -half * s;
  let v = half * s + -half * c;
  let i = 0;
  for (let y = 0; y < VIEW; y++) {
    const ub = u;
    const vb = v;
    for (let x = 0; x < VIEW; x++, i++) {
      const tx = (u >> 16) + 100;
      const ty = (v >> 16) + (toy >> 7);
      const a = tx < 0 || tx > 199 || ty < 0 || ty > 99 ? 0 : title.px[tx + ty * 200];
      out[i] = a > 0 ? a : 0;
      u += c;
      v -= s;
    }
    u = ub + s;
    v = vb + c;
  }
  return out;
}
