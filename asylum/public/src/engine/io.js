// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The machine's keyboard and the waits the menus make (the RISC OS calls D2's UI routines use), for the host to drive. The
// routines of M5 are generators: each time the original waits for a vertical sync (Blitz_Wait, a timed OS_Byte 129 read, a
// loop that polls the keyboard) the generator yields once, and the host runs the next step after the next 50 Hz tick.
//
// g.io is the keyboard: the host calls keyDown(internal key number, ascii) and keyUp(n) (escape: keyDown(0x70, 27, true));
// the engine reads it as OS_Byte does: inkey(n) is OS_Byte 129 with R1 = n and R2 = &FF (n the low byte of the negative
// INKEY number, so the internal key number is n EOR &FF), scan(from) OS_Byte 121/122, getchar() the key buffer,
// escape() OS_ReadEscapeState. joystick(n) answers Joystick_Read (null: the call fails, there is no joystick module).

export function makeIO() {
  const keys = new Uint8Array(256);
  const buf = [];
  let esc = false;
  return {
    keys,
    buf,
    keyDown(k, ascii, isEscape = false) {
      keys[k] = 1;
      if (isEscape) esc = true; else if (ascii !== undefined) buf.push(ascii);
    },
    keyUp(k) { keys[k] = 0; },
    inkey: (n) => keys[(n ^ 0xff) & 0xff] === 1,
    scan(from) { for (let i = from; i < 128; i++) if (keys[i]) return i; return 0xff; },
    getchar: () => (buf.length ? buf.shift() : null),
    flush() { buf.length = 0; },
    escape: () => esc,
    clearEscape() { esc = false; },
    joystick: () => null,
  };
}

// Blitz_Wait(n) (measured on the module run by the oracle, tools/m5/blitz-probe.mjs): waits until n frames have passed since
// the last Blitz_Wait returned, but for at least one; g.vs counts the frames (the host calls vsync(g) once per tick)
export function* wait(g, n) {
  do { yield; } while (g.vs - g.lastWait < n);
  g.lastWait = g.vs;
}

// a frame has passed: the host calls this before it resumes the generator
export function vsync(g) {
  g.vs++;
  g.polls = 0;
}

// a keyboard poll: a loop that reads the keyboard for as long as a key is held gets a frame after 256 reads (the oracle's
// model of a machine whose loop is fast enough to matter; g.polls restarts at every frame)
export function* poll(g) {
  if (++g.polls > 256) yield;
}

// OS_Byte 129 with a time limit of cs centiseconds (time passes 2 cs per frame): R2 = 0 with the key in R1, &FF on timeout, &1B on
// escape (the escape condition is left set, as RISC OS does)
export function* timedkey(g, cs) {
  const r = g.r;
  for (;;) {
    if (g.io.escape()) { r[2] = 0x1b; return; }
    const k = g.io.getchar();
    if (k !== null) { r[1] = k; r[2] = 0; return; }
    if (cs <= 0) { r[2] = 0xff; return; }
    yield;
    cs -= 2;
  }
}
