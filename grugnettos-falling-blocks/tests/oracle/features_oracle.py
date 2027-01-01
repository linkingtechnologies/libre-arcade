# SPDX-License-Identifier: GPL-3.0-or-later
"""Writes tests/fixtures/features.json from PyTetris's own board.py and tetromino.py.

PyTetris (MIT, https://github.com/janmaltel/pytetris) is not part of this
repository. Clone it at the commit below and pass its folder:

    python -I features_oracle.py <pytetris folder>

Only numpy is needed. numba is replaced by a stub that leaves every function and
class as plain Python: the numbers are those of the same source code, run
without compilation. The boards are random but reproducible (fixed seed).
"""
import json
import os
import subprocess
import sys
import types

import numpy as np

COMMIT = "a60475c89ed0fd9666c6e0f1df42c63f62a5b2aa"
ROWS, COLUMNS = 20, 10
BOARDS = 120
SEED = 2009
NAMES = ["rowsWithHoles", "columnTransitions", "holes", "landingHeight",
         "cumulativeWells", "rowTransitions", "erodedCells", "holeDepth"]


def stub_numba():
    class Type:
        def __getitem__(self, key):
            return self

        def __call__(self, *args):
            return self

    def jitclass(spec):
        def wrap(cls):
            cls.class_type = types.SimpleNamespace(instance_type=None)
            return cls
        return wrap

    def njit(*args, **kwargs):
        if len(args) == 1 and callable(args[0]):
            return args[0]
        return lambda function: function

    numba = types.ModuleType("numba")
    numba.jitclass, numba.njit = jitclass, njit
    numba.float64, numba.bool_, numba.int64 = Type(), Type(), Type()
    numba.types = types.SimpleNamespace(string=None)
    sys.modules["numba"] = numba


def main(folder):
    head = subprocess.run(["git", "-C", folder, "rev-parse", "HEAD"], capture_output=True, text=True)
    if head.returncode == 0 and head.stdout.strip() != COMMIT:
        sys.exit(f"PyTetris must be at commit {COMMIT}")
    stub_numba()
    sys.path.insert(0, os.path.abspath(folder))
    from tetris import board, tetromino

    placed = []
    original = board.Board

    class Recording(original):
        """Keeps the grid as PyTetris filled it, before it removes full rows."""

        def __init__(self, representation, *args, **kwargs):
            grid = representation.copy()
            super().__init__(representation, *args, **kwargs)
            placed.append((grid, self))

    board.Board = Recording
    np.random.seed(SEED)
    pieces = tetromino.Tetromino("bcts", 8, COLUMNS)

    def empty():
        return original(np.zeros((ROWS, COLUMNS), dtype=np.bool_), np.zeros(COLUMNS, dtype=np.int64),
                        np.array([0], dtype=np.int64), np.array([0], dtype=np.int64), 0.0, 8, "bcts", False, False)

    cases = []
    state = empty()
    while len(cases) < BOARDS:
        piece = int(np.random.choice(7))
        pieces.current_tetromino_index = piece
        grid = state.representation.copy()
        placed.clear()
        after = pieces.get_after_states(state)
        results = {id(made): filled for filled, made in placed}
        # A placement that reaches above the board has 24 rows: left out.
        legal = [s for s in after if results[id(s)].shape[0] == ROWS]
        height = int(state.lowest_free_rows.max())
        if legal and np.random.random() < 0.5:
            placements = []
            for s in legal:
                cells = np.argwhere(results[id(s)] & ~grid)
                placements.append({
                    "cells": cells.tolist(),
                    "lines": int(s.n_cleared_lines),
                    "features": [float(v) for v in s.get_features(False)],
                })
            cases.append({"piece": piece, "rows": ["".join("#" if c else "." for c in row)
                                                   for row in grid[:max(height, 1)]],
                          "placements": placements})
        if not legal or height > 14:
            state = empty()
            continue
        # Go on with a low placement most of the time, so lines get cleared, and
        # a random one otherwise, so there are holes and wells to count.
        if np.random.random() < 0.6:
            state = max(legal, key=lambda s: np.dot(s.get_features(False), [-24, -19, -13, -12, -10, -9, 6, -1.6]))
        else:
            state = legal[int(np.random.choice(len(legal)))]

    target = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "fixtures", "features.json")
    with open(target, "w", newline="\n") as out:
        json.dump({"source": f"PyTetris {COMMIT}", "features": NAMES, "rows": ROWS, "columns": COLUMNS,
                   "cases": cases}, out, separators=(",", ":"))
        out.write("\n")
    total = sum(len(c["placements"]) for c in cases)
    lines = sum(1 for c in cases for p in c["placements"] if p["lines"])
    print(f"{len(cases)} boards, {total} placements, {lines} of them clearing lines")


if __name__ == "__main__":
    main(sys.argv[1])
