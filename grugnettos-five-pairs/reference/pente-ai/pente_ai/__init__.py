"""Public interfaces for the Pente rules engine and AI scaffold."""

from .ai_engine import (
    candidate_moves,
    choose_move,
    choose_move_with_stats,
    immediate_winning_moves,
    minimax,
    order_moves,
    node_score,
    SearchStats,
)
from .game import (
    BOARD_SIZE,
    Board,
    Coordinate,
    Move,
    MoveRecord,
    PenteGame,
    Player,
)
from .heuristics import (
    evaluate,
    evaluate_pattern,
    score_capture_progress,
    score_patterns,
    score_vulnerable_pairs,
)
from .heuristics_registry import get_evaluator
from .heuristics_threat import evaluate_threat
from .enums import Stone, Minimax, Heuristic, HeuristicType

__all__ = [
    "Stone",
    "Minimax",
    "Heuristic",
    "HeuristicType",
    "BOARD_SIZE",
    "Board",
    "Coordinate",
    "Move",
    "MoveRecord",
    "Player",
    "PenteGame",
    "BOARD_SIZE",
    "Board",
    "Coordinate",
    "Move",
    "MoveRecord",
    "Player",
    "PenteGame",
    "candidate_moves",
    "choose_move",
    "choose_move_with_stats",
    "immediate_winning_moves",
    "minimax",
    "order_moves",
    "node_score",
    "SearchStats",
    "evaluate",
    "evaluate_pattern",
    "evaluate_threat",
    "get_evaluator",
    "score_capture_progress",
    "score_patterns",
    "score_vulnerable_pairs",
]
