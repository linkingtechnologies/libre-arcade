# SPDX-License-Identifier: GPL-3.0-or-later
"""Asks the original Pente AI (reference/pente-ai) for its moves.

Run as: python -I -B penteai_oracle.py < queries.jsonl
Each query: {"board": [361 of 0/1/2], "captures": [w, b], "current", "last",
"evaluator": "pattern"|"threat", "depth"}. Answers: move and two scores.
"""
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "reference", "pente-ai"))

from pente_ai import HeuristicType, PenteGame, Stone, choose_move, get_evaluator  # noqa: E402

for text in sys.stdin:
    query = json.loads(text)
    game = PenteGame()
    game.board = [[Stone(query["board"][r * 19 + c]) for c in range(19)] for r in range(19)]
    game.captures = {Stone.WHITE: query["captures"][0], Stone.BLACK: query["captures"][1]}
    game.current_player = Stone(query["current"])
    last = query["last"]
    game.last_move = None if last < 0 else divmod(last, 19)
    evaluator = get_evaluator(HeuristicType[query["evaluator"].upper()])
    where = game.last_move or (9, 9)
    scores = [evaluator(game, side, where, 0) for side in (Stone.WHITE, Stone.BLACK)]
    move = choose_move(game, depth=query["depth"], evaluator=evaluator)
    print(json.dumps([None if move is None else move[0] * 19 + move[1], *scores]), flush=True)
