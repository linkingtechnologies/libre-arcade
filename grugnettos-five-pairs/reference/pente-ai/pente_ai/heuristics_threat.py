"""Threat-oriented position evaluation, independent of the pattern heuristic."""

from __future__ import annotations

from .enums import HeuristicThreat, Stone
from .game import BOARD_SIZE, Move, PenteGame, Player

_WIN_SCORE = 1_000_000


def evaluate_threat(
    game: PenteGame,
    player: Player,
    move: Move,
    depth_remaining: int,
) -> int:
    
    if game is None or player not in (Stone.WHITE, Stone.BLACK):
        raise ValueError("invalid inputs")

    opponent = Stone.BLACK if player == Stone.WHITE else Stone.WHITE
    winner = game.winner
    row, col = move
    if (
        winner is None
        and PenteGame.in_bounds(row, col)
        and game.board[row][col] == player
    ):
        winner = game.check_winner(row, col, player)

    if winner is not None:
        terminal = _WIN_SCORE + max(depth_remaining, 0)
        return terminal if winner == player else -terminal

    player_score = _score_side(game, player)
    opponent_score = _score_side(game, opponent)
    tempo = (
        HeuristicThreat.TEMPO.value
        if game.current_player == player
        else -HeuristicThreat.TEMPO.value
    )
    return player_score - opponent_score + tempo


def _score_side(game: PenteGame, side: Player) -> int:
    open_fours, four_threats, open_threes, forks = _line_threats(game, side)
    opponent = Stone.BLACK if side == Stone.WHITE else Stone.WHITE
    capture_opportunities = _captureable_pairs(game, opponent, side)
    vulnerable_pairs = _captureable_pairs(game, side, opponent)
    captures = min(max(game.captures.get(side, 0), 0), 10)

    return (
        open_fours * HeuristicThreat.OPEN_FOUR.value
        + four_threats * HeuristicThreat.FOUR_THREAT.value
        + open_threes * HeuristicThreat.OPEN_THREE.value
        + forks * HeuristicThreat.FORK.value
        + capture_opportunities * HeuristicThreat.CAPTURE_OPPORTUNITY.value
        - vulnerable_pairs * HeuristicThreat.VULNERABLE_PAIR.value
        + captures * HeuristicThreat.CAPTURED_STONE.value
        + max(0, captures - 5) ** 2 * HeuristicThreat.NEAR_CAPTURE_WIN.value
        + _center_score(game, side)
    )


def _line_threats(
    game: PenteGame,
    side: Player,
) -> tuple[int, int, int, int]:
    """Count each threat once, identified by the stones that form it.

    Overlapping windows see the same stones several times, so threats are
    collected in sets rather than counted per window.
    """
    open_fours: set[frozenset[tuple[int, int]]] = set()
    fours: set[frozenset[tuple[int, int]]] = set()
    threes: set[frozenset[tuple[int, int]]] = set()

    for coordinates in _all_lines():
        line = [game.board[row][col] for row, col in coordinates]
        if line.count(side) < 3:
            continue
        for start in range(len(line)):
            for size in (5, 6):
                if start + size > len(line):
                    continue
                window = line[start : start + size]
                if window.count(side) < 3:
                    continue
                stones = frozenset(
                    coordinates[start + i]
                    for i, cell in enumerate(window)
                    if cell == side
                )
                if size == 5:
                    if len(stones) == 4 and window.count(Stone.EMPTY) == 1:
                        fours.add(stones)
                elif window[0] == Stone.EMPTY and window[5] == Stone.EMPTY:
                    middle = window[1:5]
                    if middle.count(side) == 4:
                        open_fours.add(stones)
                    elif middle.count(side) == 3 and middle.count(Stone.EMPTY) == 1:
                        threes.add(stones)

    # An open four is not also a simple four, and a three that is part of a
    # four is not a separate threat.
    four_threats = fours - open_fours
    all_fours = fours | open_fours
    open_threes = {three for three in threes if not any(three < four for four in all_fours)}

    forks = min(3, max(0, len(open_fours) + len(open_threes) - 1))
    return len(open_fours), len(four_threats), len(open_threes), forks


def _captureable_pairs(game, pair_owner, capturing_side):
    board = game.board
    found = set()
    for row, col in game.iter_occupied_positions():
        if board[row][col] != pair_owner:
            continue
        for dr, dc in ((0, 1), (1, 0), (1, 1), (1, -1)):
            r1, c1 = row + dr, col + dc
            if not (0 <= r1 < 19 and 0 <= c1 < 19) or board[r1][c1] != pair_owner:
                continue
            r0, c0 = row - dr, col - dc
            r2, c2 = row + 2 * dr, col + 2 * dc
            if not (0 <= r0 < 19 and 0 <= c0 < 19 and 0 <= r2 < 19 and 0 <= c2 < 19):
                continue
            a, z = board[r0][c0], board[r2][c2]
            if (a == Stone.EMPTY and z == capturing_side) or (a == capturing_side and z == Stone.EMPTY):
                found.add((row, col, dr, dc))
    return len(found)

def _build_center_table() -> list[list[int]]:
    center = BOARD_SIZE // 2
    weight = HeuristicThreat.CENTER_PROXIMITY.value
    return [
        [
            max(0, center - max(abs(row - center), abs(col - center))) * weight
            for col in range(BOARD_SIZE)
        ]
        for row in range(BOARD_SIZE)
    ]


_CENTER_TABLE = _build_center_table()


def _center_score(game: PenteGame, side: Player) -> int:
    """Reward stones near the center (table built once, looked up per stone)."""
    board = game.board
    return sum(
        _CENTER_TABLE[row][col]
        for row, col in game.iter_occupied_positions()
        if board[row][col] == side
    )


def _build_all_lines() -> tuple[tuple[tuple[int, int], ...], ...]:
    """Return each row, column, and diagonal exactly once."""
    lines = []
    for dr, dc in ((0, 1), (1, 0), (1, 1), (1, -1)):
        for row in range(BOARD_SIZE):
            for col in range(BOARD_SIZE):
                if PenteGame.in_bounds(row - dr, col - dc):
                    continue
                line = []
                current_row, current_col = row, col
                while PenteGame.in_bounds(current_row, current_col):
                    line.append((current_row, current_col))
                    current_row += dr
                    current_col += dc
                lines.append(tuple(line))
    return tuple(lines)


# The lines never change, so build them once instead of on every evaluation.
_LINES = _build_all_lines()


def _all_lines() -> tuple[tuple[tuple[int, int], ...], ...]:
    return _LINES
