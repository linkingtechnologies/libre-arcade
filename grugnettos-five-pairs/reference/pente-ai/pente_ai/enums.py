from enum import Enum

class Stone(Enum):
    EMPTY = 0
    WHITE = 1
    BLACK = 2

class HeuristicType(Enum):
    PATTERN = 1
    THREAT = 2

class Heuristic(Enum):
    ONE_PAIR = 100
    TWO_PAIR = 200
    THREE_PAIR_OPPONENT_STONE = 400
    THREE_PAIR_NO_OPPONENT_STONE = 600
    FOUR_PAIR_OPPONENT_STONE = 800
    FOUR_PAIR_NO_OPPONENT_STONE = 1000
    FIVE_PAIR = 2000

    CAPTURE = 500
    VULNERABLE_PAIRS = -150

class HeuristicThreat(Enum):
    """Weights used by the threat-based evaluator (Heuristic 2)."""

    OPEN_FOUR = 12_000
    FOUR_THREAT = 5_000
    OPEN_THREE = 2_500
    FORK = 18_000
    CAPTURE_OPPORTUNITY = 1_200
    VULNERABLE_PAIR = 1_500
    CAPTURED_STONE = 400
    NEAR_CAPTURE_WIN = 700
    CENTER_PROXIMITY = 2
    TEMPO = 100



class Minimax(Enum):
    DEPTH = 3
    RADIUS = 2
    BRANCH_LIMIT = 12

