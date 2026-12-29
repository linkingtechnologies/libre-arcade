"""Candidate generation and alpha-beta search for Pente."""

from __future__ import annotations

from collections.abc import Generator
from contextlib import contextmanager
from dataclasses import dataclass
from math import inf
from time import perf_counter

from .enums import HeuristicType, Minimax, Stone
from .game import BOARD_SIZE, Move, PenteGame, Player
from .heuristics import score_patterns
from .heuristics_registry import Evaluator, get_evaluator

WIN_SCORE = 1_000_000
DEFAULT_EVALUATOR = get_evaluator(HeuristicType.PATTERN)


@dataclass
class SearchStats:
    """Measurements collected during one search."""

    nodes_visited: int = 0
    cutoffs: int = 0
    leaf_evals: int = 0
    max_depth_reached: int = 0
    elapsed_seconds: float = 0.0
    best_score: float | None = None
    chosen_move: Move | None = None


def candidate_moves(game: PenteGame, radius: int = Minimax.RADIUS.value) -> list[Move]:
    """Return empty points within ``radius`` of a stone, in board order.

    With an empty board, the center is the only useful first move. A negative
    radius is treated as zero.
    """
    if game.is_game_over():
        return []
    radius = max(0, int(radius))
    if game.occupied_count() == 0:
        center = BOARD_SIZE // 2
        return [(center, center)]

    points: set[Move] = set()
    for row, col in game.iter_occupied_positions():
        for dr in range(-radius, radius + 1):
            for dc in range(-radius, radius + 1):
                r, c = row + dr, col + dc
                if game.in_bounds(r, c) and game.board[r][c] == Stone.EMPTY:
                    points.add((r, c))
    return sorted(points)


@contextmanager
def _project_move(
    game: PenteGame, move: Move, player: Player
) -> Generator[PenteGame, None, None]:
    """Temporarily play ``move`` for ``player`` on ``game`` and undo it."""
    previous_player = game.current_player
    previous_pattern_cache = game._pattern_cache
    previous_occupied_cache = game._occupied_cache
    previous_occupied_positions = (
        None if previous_occupied_cache is None else previous_occupied_cache.copy()
    )

    pattern_lines = {}
    pattern_totals = None
    vulnerable_totals = None
    if previous_pattern_cache is not None:
        row, col = move
        previous_cell = game.board[row][col]
        game.board[row][col] = player
        try:
            captured_positions = game.find_captures(row, col, player)
        finally:
            game.board[row][col] = previous_cell
        affected_lines = set()
        for changed_row, changed_col in ((row, col), *captured_positions):
            for dr, dc in ((0, 1), (1, 0), (1, 1), (1, -1)):
                start_row, start_col = changed_row, changed_col
                while game.in_bounds(start_row - dr, start_col - dc):
                    start_row -= dr
                    start_col -= dc
                affected_lines.add((dr, dc, start_row, start_col))
        pattern_lines = {
            key: previous_pattern_cache["lines"][key] for key in affected_lines
        }
        pattern_totals = previous_pattern_cache["totals"].copy()
        vulnerable_totals = previous_pattern_cache["vulnerable_totals"].copy()

    game.current_player = player
    try:
        game.make_move(*move)
        try:
            yield game
        finally:
            game._pattern_cache = None
            game.undo_move()
            game._pattern_cache = previous_pattern_cache
            if previous_pattern_cache is not None:
                assert pattern_totals is not None
                assert vulnerable_totals is not None
                previous_pattern_cache["lines"].update(pattern_lines)
                previous_pattern_cache["totals"].clear()
                previous_pattern_cache["totals"].update(pattern_totals)
                previous_pattern_cache["vulnerable_totals"].clear()
                previous_pattern_cache["vulnerable_totals"].update(
                    vulnerable_totals
                )
            game._occupied_cache = previous_occupied_cache
            if previous_occupied_cache is not None:
                assert previous_occupied_positions is not None
                previous_occupied_cache.clear()
                previous_occupied_cache.update(previous_occupied_positions)
    finally:
        game.current_player = previous_player


def immediate_winning_moves(game: PenteGame, player: Player) -> list[Move]:
    """Find legal candidate moves that win immediately for ``player``."""
    if player not in (Stone.WHITE, Stone.BLACK) or game.is_game_over():
        return []
    winning = []
    for move in candidate_moves(game):
        with _project_move(game, move, player) as projected:
            if projected.winner == player:
                winning.append(move)
    return winning


def order_moves(
    game: PenteGame,
    moves: list[Move],
    player: Player,
    evaluator: Evaluator = DEFAULT_EVALUATOR,
    stats: SearchStats | None = None,
) -> list[Move]:
    """Order moves by wins, urgent blocks, captures, then positional value."""
    if not moves:
        return []
    score_patterns(game, player)
    opponent = Stone.BLACK if player == Stone.WHITE else Stone.WHITE
    opponent_wins = set(immediate_winning_moves(game, opponent))
    scored: list[tuple[float, Move]] = []
    for move in moves:
        if not game.is_legal_move(*move):
            continue
        with _project_move(game, move, player) as projected:
            if projected.winner == player:
                score = WIN_SCORE
            else:
                # Occupying an opponent's immediate winning point prevents that
                # threat; evaluation also rewards creating our own threats.
                if stats is not None:
                    stats.leaf_evals += 1
                score = evaluator(projected, player, move, 0)
                if move in opponent_wins:
                    score += WIN_SCORE // 2
                captured = projected.captures[player] - game.captures[player]
                score += captured * 2_000
        scored.append((score, move))
    scored.sort(key=lambda item: (-item[0], item[1]))
    return [move for _, move in scored]


def node_score(
    game: PenteGame,
    player: Player,
    move: Move,
    depth_remaining: int,
    evaluator: Evaluator = DEFAULT_EVALUATOR,
    stats: SearchStats | None = None,
) -> float:
    """Score a terminal win or loss, preferring faster wins and slower losses."""
    if game.winner is not None:
        winner = game.winner
    else:
        winner = game.check_winner(*move, player)
    if winner is None:
        if stats is not None:
            stats.leaf_evals += 1
        return float(evaluator(game, player, move, depth_remaining))
    bonus = max(0, depth_remaining)
    return float(WIN_SCORE + bonus if winner == player else -WIN_SCORE - bonus)


def _minimax(
    game: PenteGame,
    depth: int,
    ai_player: Player,
    alpha: float,
    beta: float,
    branch_limit: int = Minimax.BRANCH_LIMIT.value,
    evaluator: Evaluator = DEFAULT_EVALUATOR,
    use_pruning: bool = True,
    stats: SearchStats | None = None,
    ply: int = 0,
) -> float:
    """Recursive Minimax implementation shared by the public entry points."""
    if stats is not None:
        stats.nodes_visited += 1
        stats.max_depth_reached = max(stats.max_depth_reached, ply)
    if game.winner is not None:
        return float(WIN_SCORE + depth if game.winner == ai_player else -WIN_SCORE - depth)
    if depth <= 0 or game.is_game_over():
        move = game.last_move or (BOARD_SIZE // 2, BOARD_SIZE // 2)
        return node_score(game, ai_player, move, 0, evaluator, stats)

    moves = order_moves(
        game, candidate_moves(game), game.current_player, evaluator, stats
    )
    moves = moves[:max(1, int(branch_limit))]
    if not moves:
        move = game.last_move or (BOARD_SIZE // 2, BOARD_SIZE // 2)
        return node_score(game, ai_player, move, 0, evaluator, stats)

    maximizing = game.current_player == ai_player
    best = -inf if maximizing else inf
    for move in moves:
        game.make_move(*move)
        try:
            score = _minimax(
                game,
                depth - 1,
                ai_player,
                alpha,
                beta,
                branch_limit,
                evaluator,
                use_pruning,
                stats,
                ply + 1,
            )
        finally:
            game.undo_move()
        if maximizing:
            best = max(best, score)
        else:
            best = min(best, score)
        if use_pruning:
            if maximizing:
                alpha = max(alpha, best)
            else:
                beta = min(beta, best)
            if alpha >= beta:
                if stats is not None:
                    stats.cutoffs += 1
                break
    return best


def minimax(
    game: PenteGame,
    depth: int,
    ai_player: Player,
    alpha: float,
    beta: float,
    branch_limit: int = Minimax.BRANCH_LIMIT.value,
    evaluator: Evaluator = DEFAULT_EVALUATOR,
    use_pruning: bool = True,
    stats: SearchStats | None = None,
) -> float:
    """Search from ``ai_player``'s perspective, optionally using alpha-beta."""
    started = perf_counter()
    try:
        score = _minimax(
            game,
            depth,
            ai_player,
            alpha,
            beta,
            branch_limit,
            evaluator,
            use_pruning,
            stats,
        )
        if stats is not None:
            stats.best_score = score
        return score
    finally:
        if stats is not None:
            stats.elapsed_seconds = perf_counter() - started


def _choose_move(
    game: PenteGame,
    depth: int,
    branch_limit: int,
    evaluator: Evaluator,
    use_pruning: bool,
    stats: SearchStats | None,
) -> tuple[Move | None, float | None]:
    """Choose a move and retain the root score for reporting."""
    if game.is_game_over():
        return None, None
    moves = candidate_moves(game)
    if not moves:
        return None, None
    player = game.current_player

    # Never overlook a one-move win or leave an immediate win unblocked.
    wins = immediate_winning_moves(game, player)
    if wins:
        return wins[0], float(WIN_SCORE + max(0, int(depth) - 1))
    opponent = Stone.BLACK if player == Stone.WHITE else Stone.WHITE
    threats = immediate_winning_moves(game, opponent)
    if threats:
        safe = []
        for move in moves:
            with _project_move(game, move, player) as projected:
                if (
                    projected.winner == player
                    or not immediate_winning_moves(projected, opponent)
                ):
                    safe.append(move)
        if safe:
            ordered_safe = order_moves(game, safe, player, evaluator, stats)
            chosen = ordered_safe[0]
            with _project_move(game, chosen, player) as resulting_game:
                score = node_score(
                    resulting_game, player, chosen, 0, evaluator, stats
                )
            return chosen, score

    ordered = order_moves(game, moves, player, evaluator, stats)[
        :max(1, int(branch_limit))
    ]
    if not ordered:
        return None, None
    best_move = ordered[0]
    best_score = -inf
    alpha, beta = -inf, inf
    for move in ordered:
        game.make_move(*move)
        try:
            score = _minimax(
                game,
                max(0, int(depth) - 1),
                player,
                alpha,
                beta,
                branch_limit,
                evaluator,
                use_pruning,
                stats,
                1,
            )
        finally:
            game.undo_move()
        if score > best_score:
            best_score, best_move = score, move
        if use_pruning:
            alpha = max(alpha, best_score)
    return best_move, best_score


def choose_move(
    game: PenteGame,
    depth: int = Minimax.DEPTH.value,
    branch_limit: int = Minimax.BRANCH_LIMIT.value,
    evaluator: Evaluator = DEFAULT_EVALUATOR,
    use_pruning: bool = True,
    stats: SearchStats | None = None,
) -> Move | None:
    """Choose a move, optionally collecting search statistics."""
    started = perf_counter()
    try:
        move, score = _choose_move(
            game, depth, branch_limit, evaluator, use_pruning, stats
        )
        if stats is not None:
            stats.chosen_move = move
            stats.best_score = score
        return move
    finally:
        if stats is not None:
            stats.elapsed_seconds = perf_counter() - started


def choose_move_with_stats(
    game: PenteGame,
    depth: int,
    branch_limit: int,
    evaluator: Evaluator,
    use_pruning: bool,
) -> tuple[Move | None, SearchStats]:
    """Choose a move and return its search measurements."""
    stats = SearchStats()
    move = choose_move(
        game,
        depth,
        branch_limit,
        evaluator,
        use_pruning=use_pruning,
        stats=stats,
    )
    return move, stats
