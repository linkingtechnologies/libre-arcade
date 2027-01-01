// SPDX-License-Identifier: GPL-3.0-or-later
//
// The "autoplaying tetris" screensaver mode of xlockmore, modes/tetris.c 5.01.
// It does not decide anything: now and then it rotates or shifts the falling
// piece at random. Port of that part of moveOne(), in reference/xlockmore/.
//
//   Copyright (c) 1998 by Jouk Jansen <joukj AT hrem.nano.tudelft.nl>
//   David Bagley changed much of it to look more like altetris code, of which
//   a significant portion belongs to Q. Alex Zhao.
//   Copyright (c) 1992 - 95 Q. Alex Zhao, azhao AT cc.gatech.edu
//
// Permission to use, copy, modify, and distribute this software and its
// documentation for any purpose and without fee is hereby granted, provided that
// the above copyright notice appear in all copies and that both that copyright
// notice and this permission notice appear in supporting documentation, and that
// the name of the author not be used in advertising or publicity pertaining to
// distribution of the software without specific, written prior permission.
//
// This program is distributed in the hope that it will be "playable", but
// WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or
// FITNESS FOR A PARTICULAR PURPOSE.

// The original draws from the C library's generator; here the piece number and
// its height are scrambled, so that a game can be replayed.
function scramble(serial, row) {
  let a = (Math.imul(serial, 0x9e3779b1) + Math.imul(row + 1, 0x85ebca6b)) | 0;
  a = Math.imul(a ^ (a >>> 16), 0x45d9f3b);
  return (a ^ (a >>> 16)) >>> 0;
}

// moveOne(), once per fall step: "if (!NRAND(4))" then rotate half of the times,
// left or right otherwise.
export function xlockMove(random) {
  if (random % 4 !== 0) return null;
  if (random & 4) return "Rotate";
  return random & 8 ? "Left" : "Right";
}

export class XlockRobot {
  constructor(game) {
    this.game = game;
    this.last = "";
  }

  timeStamp() {
    const { pieceSerial, curY } = this.game;
    const step = `${pieceSerial}:${curY}`;
    if (step === this.last) return null;
    this.last = step;
    return xlockMove(scramble(pieceSerial, curY));
  }
}
