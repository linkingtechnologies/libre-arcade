// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The JavaScript side of the oracle: a host that writes the same lines as
// tools/oracle/stub.c, and a session that runs the game from the same script.

import { createMachine } from "../public/src/machine.js";
import { createXonix, KEYSYM } from "../public/src/xonix.js";

const hex = (c, n = 6) => (c >>> 0).toString(16).padStart(n, "0");

function fnv(h, bytes) {
  for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619);
  return h >>> 0;
}
const START = 2166136261;

const bytesOfInts = (values) => new Uint8Array(Int32Array.from(values).buffer);

export const KEYS = {
  u: { keycode: 1, keysym: KEYSYM.XK_Up },
  r: { keycode: 2, keysym: KEYSYM.XK_Right },
  d: { keycode: 3, keysym: KEYSYM.XK_Down },
  l: { keycode: 4, keysym: KEYSYM.XK_Left },
  o: { keycode: 5, keysym: 0x20 },
};

export function createTraceHost(emit, { seed = 1, pictures = [], screen = null } = {}) {
  let fg = 0;
  let ball = false;
  const line = (text) => {
    if (emit) emit(text);
  };
  return {
    time: () => seed,
    pictureCount: () => pictures.length,
    picture: (i) => pictures[i],
    setForeground(c) {
      fg = c;
      screen?.setForeground(c);
    },
    fillRectangle(c, x, y, w, h) {
      this.setForeground(c);
      this.fillRectangleGC(x, y, w, h);
    },
    fillRectangleGC(x, y, w, h) {
      line(`FR ${hex(fg)} ${x} ${y} ${w} ${h}`);
      screen?.fillRectangleGC(x, y, w, h);
    },
    fillPolygon(points) {
      line(`FP ${hex(fg)} ${points.length} ${points.flat().join(" ")}`);
      screen?.fillPolygon(points);
    },
    fillArc(c, x, y, w, h) {
      this.setForeground(c);
      line(`FA ${hex(fg)} ${x} ${y} ${w} ${h}`);
      screen?.fillArc(c, x, y);
    },
    drawArc(c, x, y, w, h) {
      this.setForeground(c);
      line(`DA ${hex(fg)} ${x} ${y} ${w} ${h}`);
      screen?.drawArc(c, x, y);
    },
    drawLine(x1, y1, x2, y2) {
      line(`L ${hex(fg)} ${x1} ${y1} ${x2} ${y2}`);
      screen?.drawLine(x1, y1, x2, y2);
    },
    drawString(c, x, y, text) {
      this.setForeground(c);
      line(`S ${hex(fg)} ${x} ${y} ${text}`);
      screen?.drawString(c, x, y, text);
    },
    textWidth: (text) => text.length * 10,
    fontHeight: () => 20,
    putImage(image, sx, sy, dx, dy, w, h) {
      if (image.width === 10) {
        if (!ball) {
          ball = true;
          line(`BALL ${Array.from(image.data, (v) => hex(v)).join(" ")}`);
        }
        line(`PB ${dx} ${dy}`);
      } else {
        let sum = START;
        for (let j = sy; j < sy + h; j++)
          for (let i = sx; i < sx + w; i++)
            if (i < image.width && j < image.height) sum = fnv(sum, [image.data[j * image.width + i] & 0xff]);
        line(`PI ${sx} ${sy} ${dx} ${dy} ${w} ${h} ${hex(sum, 8)}`);
      }
      screen?.putImage(image, sx, sy, dx, dy, w, h);
    },
  };
}

// Runs the game, one script line at a time.
export function createSession({ seed = 1, pictures = [], emit = null, screen = null } = {}) {
  const host = createTraceHost(emit, { seed, pictures, screen });
  const game = createXonix(host, { usegif: pictures.length > 0 });
  const wrapped = {
    ...game,
    main: game.main,
    pohyb: game.pohyb,
  };
  let steps = 0;
  const machine = createMachine(wrapped, host);
  // The stub prints "TIMER" at each setitimer(); wrap the machine's.
  const arm = host.setitimer;
  host.setitimer = (sec, usec) => {
    if (emit) emit(`TIMER ${sec} ${usec}`);
    arm(sec, usec);
  };

  function state() {
    const s = game.inspect();
    const balls = [];
    for (let i = 0; i < s.pocprisery && i < 100; i++) balls.push(...s.ps[i], ...s.pp[i]);
    emit?.(
      `ST ${steps} pole=${hex(fnv(START, s.pole), 8)} balls=${hex(fnv(START, bytesOfInts(balls)), 8)}` +
        ` at=${s.x},${s.y} safe=${s.xs},${s.ys} dir=${s.smer},${s.smer1} lives=${s.live} score=${s.score}` +
        ` level=${s.level} claimed=${s.zabrano} limit=${s.limit} n=${s.pocprisery} fills=${s.pocvybarv}` +
        ` stav=${s.stav} under=${s.pole2}`,
    );
  }

  return {
    game,
    machine,
    run(command) {
      const [op, ...args] = command.split(" ");
      if (op === "T") {
        if (machine.tick()) {
          steps++;
          state();
        }
        return;
      }
      if (op === "LIMIT") {
        game.setLimit(Number(args[0]));
        return;
      }
      if (op === "X") {
        const [x, y, width, height] = args.map(Number);
        machine.send({ type: "Expose", x, y, width, height });
      } else machine.send({ type: op === "D" ? "KeyPress" : "KeyRelease", ...KEYS[args[0]] });
      steps++;
      state();
    },
  };
}
