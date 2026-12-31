#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
"""Makes the drawing calls logged by curses.cpp on the real ncurses library and
writes the screen as curses.cpp does, to check that the stand-in draws alike.

usage: TERM=xterm LINES=24 COLUMNS=80 python3 replay.py LOG OUT > /dev/null
"""
import ctypes
import sys

lib = ctypes.CDLL("libncursesw.so.6")
lib.initscr.restype = ctypes.c_void_p
window = ctypes.c_void_p(lib.initscr())
lib.start_color()
for pair, colour in ((1, 3), (2, 2), (3, 4), (4, 1)):
    lib.init_pair(pair, colour, 0)
lib.waddch.argtypes = [ctypes.c_void_p, ctypes.c_uint]

A_REVERSE, A_BOLD, A_ALTCHARSET = 1 << 18, 1 << 21, 1 << 22
acs = (ctypes.c_uint * 128).in_dll(lib, "acs_map")
# the codes of the stand-in header, and the letters of the line characters
LINES = {0x2500: "q", 0x2502: "x", 0x250C: "l", 0x2510: "k", 0x2514: "m", 0x2518: "j"}
BACK = {ord(letter): chr(code) for code, letter in LINES.items()}


def add(code):
    lib.waddch(window, acs[ord(LINES[code])] if code in LINES else code)


def text(hexed):
    for byte in bytes.fromhex(hexed):
        add(byte)


def snapshot(out, frame):
    y, x = lib.getcury(window), lib.getcurx(window)
    chars, attrs = [], []
    for row in range(24):
        line, marks = "", ""
        cells = (ctypes.c_uint * 81)()  # one row, read at once
        lib.mvwinchnstr(window, row, 0, cells, 80)
        for cell in cells[:80]:
            code = cell & 0xFF
            line += BACK[code] if cell & A_ALTCHARSET else chr(code)
            value = (1 if cell & A_BOLD else 0) | (2 if cell & A_REVERSE else 0) | (((cell >> 8) & 0xFF) << 2)
            marks += chr(48 + value)
        chars.append(line)
        attrs.append(marks)
    lib.wmove(window, y, x)
    out.write("--- frame %d\n%s\n%s\ncursor %d %d\n" % (frame, "\n".join(chars), "\n".join(attrs), y, x))


def main(log, out_name):
    frame = 0
    with open(log) as calls, open(out_name, "w", encoding="utf-8") as out:
        for call in calls:
            op, *rest = call.split()
            if op == "E":
                lib.werase(window)
            elif op == "A":
                a = int(rest[0])
                lib.wattrset(window, (A_BOLD if a & 1 else 0) | (A_REVERSE if a & 2 else 0))
            elif op == "C":
                lib.wcolor_set(window, ctypes.c_short(int(rest[0])), None)
            elif op == "M":
                lib.wmove(window, int(rest[0]), int(rest[1]))
            elif op == "a":
                add(int(rest[0]))
            elif op == "W":
                if lib.wmove(window, int(rest[0]), int(rest[1])) == 0:
                    add(int(rest[2]))
            elif op == "S":
                text(rest[0] if rest else "")
            elif op == "V":
                if lib.wmove(window, int(rest[0]), int(rest[1])) == 0:
                    text(rest[2] if len(rest) > 2 else "")
            elif op == "G":
                snapshot(out, frame)
                frame += 1
    lib.endwin()


main(*sys.argv[1:3])
