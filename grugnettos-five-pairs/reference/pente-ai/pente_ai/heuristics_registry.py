"""Lookup table for the available Pente heuristic evaluators."""

from __future__ import annotations

from collections.abc import Callable

from .enums import HeuristicType
from .game import Move, PenteGame, Player
from .heuristics import evaluate_pattern
from .heuristics_threat import evaluate_threat

Evaluator = Callable[[PenteGame, Player, Move, int], int]


def get_evaluator(heuristic_type: HeuristicType) -> Evaluator:
    """Return the evaluator selected by ``heuristic_type``."""
    evaluators: dict[HeuristicType, Evaluator] = {
        HeuristicType.PATTERN: evaluate_pattern,
        HeuristicType.THREAT: evaluate_threat,
    }
    try:
        return evaluators[heuristic_type]
    except KeyError as error:
        raise ValueError(f"unknown heuristic type: {heuristic_type!r}") from error
