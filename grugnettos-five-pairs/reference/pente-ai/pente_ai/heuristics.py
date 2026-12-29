"""Interface stubs for non-terminal Pente position evaluation."""

from __future__ import annotations

from .game import BOARD_SIZE, LineKey, Move, PatternCache, PenteGame, Player
from .enums import Stone, Heuristic

_WIN_SCORE = 1_000_000


def evaluate(game: PenteGame, player: Player, move: Move, depth_remaining: int) -> int:
    """Score a non-terminal position from ``player``'s perspective."""
    _BoardHelper.validate_inputs(game, player)

    opponent = Stone.BLACK if player == Stone.WHITE else Stone.WHITE

    winner = game.winner
    row, col = move
    if (
        winner is None
        and _BoardHelper.in_bounds(row, col)
        and game.board[row][col] == player
    ):
        winner = game.check_winner(row, col, player)

    if winner is not None:
        terminal = _WIN_SCORE + max(depth_remaining, 0)
        return terminal if winner == player else -terminal

    pattern_scores, vulnerable_scores = _score_patterns_for_both(game)
    player_score = (
        pattern_scores[player]
        + score_capture_progress(game, player)
        + vulnerable_scores[player]
    )
    opponent_score = (
        pattern_scores[opponent]
        + score_capture_progress(game, opponent)
        + vulnerable_scores[opponent]
    )

    return player_score - opponent_score


evaluate_pattern = evaluate


def score_patterns(game: PenteGame, player: Player) -> int:
    """Score maximal runs plus one-gap threes and fours in four directions."""
    _BoardHelper.validate_inputs(game, player)

    return _score_patterns_for_both(game)[0][player]


def _score_patterns_for_both(
    game: PenteGame,
) -> tuple[dict[Player, int], dict[Player, int]]:
    """Return cached pattern and vulnerable-pair totals for both players."""
    cache = game._pattern_cache
    if cache is None:
        line_scores = {}
        totals = {Stone.WHITE: 0, Stone.BLACK: 0}
        vulnerable_totals = {Stone.WHITE: 0, Stone.BLACK: 0}
        for key in _all_line_keys():
            pattern_scores, vulnerable_scores = _line_scores_for_both(game, key)
            line_scores[key] = (pattern_scores, vulnerable_scores)
            for side, value in pattern_scores.items():
                totals[side] += value
            for side, value in vulnerable_scores.items():
                vulnerable_totals[side] += value
        cache: PatternCache = {
            "lines": line_scores,
            "totals": totals,
            "vulnerable_totals": vulnerable_totals,
        }
        game._pattern_cache = cache
    return cache["totals"], cache["vulnerable_totals"]


def _all_line_keys() -> list[LineKey]:
    """List each row, column, and diagonal exactly once."""
    directions = ((0, 1), (1, 0), (1, 1), (1, -1))
    keys = []
    for dr, dc in directions:
        for row in range(BOARD_SIZE):
            for col in range(BOARD_SIZE):
                if not _BoardHelper.in_bounds(row - dr, col - dc):
                    keys.append((dr, dc, row, col))
    return keys


def _line_coordinates(key: LineKey) -> list[tuple[int, int]]:
    dr, dc, row, col = key
    coordinates = []
    while _BoardHelper.in_bounds(row, col):
        coordinates.append((row, col))
        row += dr
        col += dc
    return coordinates


def _line_scores_for_both(
    game: PenteGame,
    key: LineKey,
) -> tuple[dict[Player, int], dict[Player, int]]:
    """Score patterns and vulnerable pairs for both players on one line."""
    line = [game.board[row][col] for row, col in _line_coordinates(key)]
    scores = {Stone.WHITE: 0, Stone.BLACK: 0}
    vulnerable = {Stone.WHITE: 0, Stone.BLACK: 0}
    for side in scores:
        index = 0
        while index < len(line):
            if line[index] != side:
                index += 1
                continue

            end = index + 1
            while end < len(line) and line[end] == side:
                end += 1
            length = end - index
            open_ends = int(index > 0 and line[index - 1] == Stone.EMPTY) + int(
                end < len(line) and line[end] == Stone.EMPTY
            )
            opponent = Stone.BLACK if side == Stone.WHITE else Stone.WHITE

            if (
                length == 2
                and index > 0
                and end < len(line)
                and (
                    (line[index - 1] == Stone.EMPTY and line[end] == opponent)
                    or (line[index - 1] == opponent and line[end] == Stone.EMPTY)
                )
            ):
                vulnerable[side] += Heuristic.VULNERABLE_PAIRS.value

            if length >= 5:
                scores[side] += Heuristic.FIVE_PAIR.value
            elif length == 4:
                if open_ends == 2:
                    scores[side] += Heuristic.FOUR_PAIR_NO_OPPONENT_STONE.value
                elif open_ends == 1:
                    scores[side] += Heuristic.FOUR_PAIR_OPPONENT_STONE.value
            elif length == 3:
                if open_ends == 2:
                    scores[side] += Heuristic.THREE_PAIR_NO_OPPONENT_STONE.value
                elif open_ends == 1:
                    scores[side] += Heuristic.THREE_PAIR_OPPONENT_STONE.value
            elif length == 2 and open_ends >= 1:
                scores[side] += Heuristic.TWO_PAIR.value
            elif length == 1 and open_ends >= 1:
                scores[side] += Heuristic.ONE_PAIR.value
            index = end

        broken_fours: set[int] = set()
        broken_threes: dict[int, int] = {}
        for start in range(len(line)):
            if start + 5 <= len(line):
                window = line[start : start + 5]
                if window.count(side) == 4 and window.count(Stone.EMPTY) == 1:
                    gap = window.index(Stone.EMPTY)
                    if gap not in (0, 4):
                        broken_fours.add(start + gap)

            if start + 4 <= len(line):
                window = line[start : start + 4]
                if window.count(side) == 3 and window.count(Stone.EMPTY) == 1:
                    gap = window.index(Stone.EMPTY)
                    if gap in (0, 3):
                        continue

                    open_ends = int(start > 0 and line[start - 1] == Stone.EMPTY) + int(
                        start + 4 < len(line) and line[start + 4] == Stone.EMPTY
                    )
                    if open_ends == 2:
                        value = Heuristic.THREE_PAIR_NO_OPPONENT_STONE.value
                    elif open_ends == 1:
                        value = Heuristic.THREE_PAIR_OPPONENT_STONE.value
                    else:
                        value = 0
                    gap_index = start + gap
                    broken_threes[gap_index] = max(broken_threes.get(gap_index, 0), value)

        scores[side] += len(broken_fours) * Heuristic.FOUR_PAIR_NO_OPPONENT_STONE.value
        scores[side] += sum(broken_threes.values())
    return scores, vulnerable


def _update_pattern_cache(
    game: PenteGame,
    changed_positions: tuple[tuple[int, int], ...],
) -> None:
    """Recompute only cached lines touched by placed or removed stones."""
    cache = game._pattern_cache
    if cache is None:
        return

    affected = set()
    for row, col in changed_positions:
        for dr, dc in ((0, 1), (1, 0), (1, 1), (1, -1)):
            start_row, start_col = row, col
            while _BoardHelper.in_bounds(start_row - dr, start_col - dc):
                start_row -= dr
                start_col -= dc
            affected.add((dr, dc, start_row, start_col))

    for key in affected:
        previous_patterns, previous_vulnerable = cache["lines"][key]
        current_patterns, current_vulnerable = _line_scores_for_both(game, key)
        for side in (Stone.WHITE, Stone.BLACK):
            cache["totals"][side] += current_patterns[side] - previous_patterns[side]
            cache["vulnerable_totals"][side] += (
                current_vulnerable[side] - previous_vulnerable[side]
            )
        cache["lines"][key] = (current_patterns, current_vulnerable)


def score_capture_progress(game: PenteGame, player: Player) -> int:
    """Score captured stones and proximity to the capture-win threshold."""
    _BoardHelper.validate_inputs(game, player)

    captured_stones = min(max(game.captures.get(player, 0), 0), 10)
    if captured_stones == 0:
        return 0

    pairs = captured_stones // 2
    base_score = pairs * Heuristic.CAPTURE.value
    proximity_bonus = (pairs * (pairs - 1) // 2) * 100
    return base_score + proximity_bonus


def score_vulnerable_pairs(game: PenteGame, player: Player) -> int:
    """Return the cached heuristic penalty for pairs vulnerable to capture."""
    _BoardHelper.validate_inputs(game, player)
    return _score_patterns_for_both(game)[1][player]


class _BoardHelper:
    """Internal board scanning helpers for heuristic evaluation."""

    @staticmethod
    def validate_inputs(game: PenteGame, player: Player) -> None:
        if game is None or player not in (Stone.WHITE, Stone.BLACK):
            raise ValueError("invalid inputs")

    @staticmethod
    def in_bounds(row: int, col: int) -> bool:
        return 0 <= row < BOARD_SIZE and 0 <= col < BOARD_SIZE

    @staticmethod
    def count_run(
        board: list[list[Stone]],
        row: int,
        col: int,
        dr: int,
        dc: int,
        player: Player,
    ) -> int:
        count = 0
        r, c = row, col
        while _BoardHelper.in_bounds(r, c) and board[r][c] == player:
            count += 1
            r += dr
            c += dc
        return count

    @staticmethod
    def is_open(board: list[list[Stone]], row: int, col: int) -> bool:
        return _BoardHelper.in_bounds(row, col) and board[row][col] == Stone.EMPTY
