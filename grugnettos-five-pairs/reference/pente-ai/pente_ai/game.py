"""Interface stubs for Pente board state and rules; no rules are implemented."""

from __future__ import annotations

from collections.abc import Iterator
from dataclasses import dataclass, field
from typing import TypedDict
from .enums import Stone

BOARD_SIZE = 19
Player = Stone
Coordinate = tuple[int, int]
Move = Coordinate
Board = list[list[Stone]]
LineKey = tuple[int, int, int, int]
PatternScores = dict[Player, int]


class PatternCache(TypedDict):
    lines: dict[LineKey, tuple[PatternScores, PatternScores]]
    totals: PatternScores
    vulnerable_totals: PatternScores


def _empty_board() -> Board:
    """Create a fresh empty board for a new game state."""
    return [[Stone.EMPTY for _ in range(BOARD_SIZE)] for _ in range(BOARD_SIZE)]


def _initial_captures() -> dict[Player, int]:
    """Create independent capture counters for both players."""
    return {Stone.WHITE: 0, Stone.BLACK: 0}


@dataclass(frozen=True)
class MoveRecord:
    """Prior state needed to undo a move during search."""

    move: Move
    player: Player
    captured_positions: tuple[Coordinate, ...]
    previous_current_player: Player
    previous_winner: Player | None
    previous_last_move: Move | None
    previous_capture_count: int
    previous_move_count: int


@dataclass
class PenteGame:
    """Shared game state and planned rules API used by the UI and AI."""

    board: Board = field(default_factory=_empty_board)
    current_player: Player = Stone.WHITE
    captures: dict[Player, int] = field(default_factory=_initial_captures)
    winner: Player | None = None
    last_move: Move | None = None
    move_count: int = 0
    _history: list[MoveRecord] = field(default_factory=list, repr=False, compare=False)
    _pattern_cache: PatternCache | None = field(default=None, repr=False, compare=False)
    _occupied_cache: set[Coordinate] | None = field(default=None, repr=False, compare=False)

    @staticmethod
    # start legal moves fns
    def in_bounds(row: int, col: int) -> bool:
        """Return whether a board coordinate is within the 19×19 grid."""
        return 0 <= row < BOARD_SIZE and 0 <= col < BOARD_SIZE

    def is_legal_move(self, row: int, col: int) -> bool:
        """Check bounds, vacancy, and whether the game is still active."""
        return self.in_bounds(row, col) and self.board[row][col] == Stone.EMPTY and self.winner is None
    # end legal moves fns

    # start game state fns
    def make_move(self, row: int, col: int) -> MoveRecord:
        """Place a stone, resolve captures, update the turn, and check victory."""
        if not self.is_legal_move(row, col):
            raise ValueError(f"Illegal move: ({row}, {col})")

        player = self.current_player
        self.board[row][col] = player
        captured = tuple(self.find_captures(row, col, player))

        record = MoveRecord(
            move=(row, col),
            player=player,
            captured_positions=captured,
            previous_current_player=self.current_player,
            previous_winner=self.winner,
            previous_last_move=self.last_move,
            previous_capture_count=self.captures[player],
            previous_move_count=self.move_count,
        )

        if captured != ():
            self.captures[player] += 2
            
            for captured_row, captured_col in captured:
                self.board[captured_row][captured_col] = Stone.EMPTY

        self.last_move = (row, col)
        self.move_count += 1
        self.winner = self.check_winner(row, col, player)
        self._refresh_pattern_cache((record.move, *record.captured_positions))
        if self._occupied_cache is not None:
            self._occupied_cache.add(record.move)
            self._occupied_cache.difference_update(record.captured_positions)
        if not self.is_game_over():
            self.current_player = (
                Stone.BLACK if player == Stone.WHITE else Stone.WHITE
            )
        self._history.append(record)
        
        return record

    def undo_move(self) -> None:
        """Restore the entire position to the state before ``record``."""
        if not self._history:
            raise ValueError("No moves to undo.")

        record = self._history.pop()
        row, col = record.move
        self.board[row][col] = Stone.EMPTY

        if record.captured_positions != ():
            for captured_row, captured_col in record.captured_positions:
                self.board[captured_row][captured_col] = (
                    Stone.BLACK if record.player == Stone.WHITE else Stone.WHITE
                )

        self.current_player = record.previous_current_player
        self.winner = record.previous_winner
        self.last_move = record.previous_last_move
        self.captures[record.player] = record.previous_capture_count
        self.move_count = record.previous_move_count
        self._refresh_pattern_cache((record.move, *record.captured_positions))
        if self._occupied_cache is not None:
            self._occupied_cache.discard(record.move)
            self._occupied_cache.update(record.captured_positions)
    # end game state fns

    def _refresh_pattern_cache(self, changed_positions: tuple[Coordinate, ...]) -> None:
        """Update an initialized heuristic cache for lines touched by a move."""
        if self._pattern_cache is None:
            return
        from .heuristics import _update_pattern_cache

        _update_pattern_cache(self, changed_positions)

    def invalidate_pattern_cache(self) -> None:
        """Discard board-derived caches after direct edits to ``board``."""
        self._pattern_cache = None
        self._occupied_cache = None

    def occupied_positions(self) -> frozenset[Coordinate]:
        """Return occupied coordinates, building the index on first use."""
        if self._occupied_cache is None:
            self._occupied_cache = {
                (row, col)
                for row in range(BOARD_SIZE)
                for col in range(BOARD_SIZE)
                if self.board[row][col] != Stone.EMPTY
            }
        return frozenset(self._occupied_cache)

    def iter_occupied_positions(self) -> Iterator[Coordinate]:
        """Iterate occupied points without copying the cached index."""
        if self._occupied_cache is None:
            self.occupied_positions()
        return iter(self._occupied_cache)

    def occupied_count(self) -> int:
        """Return the number of occupied points, building the index once."""
        if self._occupied_cache is None:
            self.occupied_positions()
        return len(self._occupied_cache)


    # start capture and win checking fns
    def find_captures(self, row: int, col: int, player: Player) -> list[Coordinate]:
        """Find enemy stone coordinates captured by a move at this point."""

        if not self.in_bounds(row, col):
            return []

        if self.board[row][col] != player:
            return []

        opponent = Stone.BLACK if player == Stone.WHITE else Stone.WHITE

        directions = [
            (-1, -1), (-1, 0), (-1, 1),
            (0, -1),           (0, 1),
            (1, -1),  (1, 0),  (1, 1),
        ]

        captured_positions = []

        for dr, dc in directions:
            positions = [
                (row + dr * distance, col + dc * distance)
                for distance in (1, 2, 3)
            ]

            if not all(
                self.in_bounds(r, c)
                for r, c in positions
            ):
                continue

            first, second, third = positions

            if (
                self.board[first[0]][first[1]] == opponent
                and self.board[second[0]][second[1]] == opponent
                and self.board[third[0]][third[1]] == player
            ):
                captured_positions.extend([first, second])

        return list(dict.fromkeys(captured_positions))


    def is_line_win(self, row: int, col: int, player: Player) -> bool:
        """Check for five or more contiguous stones through a given point."""

        if not self.in_bounds(row, col):
            return False

        if self.board[row][col] != player:
            return False

        directions = [
            (0, 1),
            (1, 0),
            (1, 1),
            (1, -1),
        ]

        for dr, dc in directions:
            count = 1

            for direction in (1, -1):
                r = row + dr * direction
                c = col + dc * direction

                while (
                    self.in_bounds(r, c)
                    and self.board[r][c] == player
                ):
                    count += 1
                    r += dr * direction
                    c += dc * direction

            if count >= 5:
                return True

        return False


    def is_capture_win(self, player: Player) -> bool:
        """Check whether the player has captured at least ten stones."""

        return self.captures[player] >= 10


    def check_winner(self, row: int, col: int, player: Player) -> Player | None:
        """Return the winner after a move, or None if play continues."""

        if self.is_line_win(row, col, player):
            return player

        if self.is_capture_win(player):
            return player

        return None


    def has_line_win(self, player: Player) -> bool:
        """Check whether the player's current board position contains a five."""

        for row in range(BOARD_SIZE):
            for col in range(BOARD_SIZE):
                if (
                    self.board[row][col] == player
                    and self.is_line_win(row, col, player)
                ):
                    return True

        return False


    def is_game_over(self) -> bool:
        """Return whether a winner exists or no legal moves remain."""

        if self.winner is not None:
            return True

        return self.occupied_count() == BOARD_SIZE * BOARD_SIZE


    def is_draw(self) -> bool:
        """Return whether the board is full and neither player has won."""

        board_full = self.occupied_count() == BOARD_SIZE * BOARD_SIZE

        if not board_full:
            return False

        if self.winner is not None:
            return False

        for player in (Stone.WHITE, Stone.BLACK):
            if self.has_line_win(player) or self.is_capture_win(player):
                return False

        return True

    # end capture and win checking fns


    # copy of game state for analysis or display
    def copy(self) -> PenteGame:
        """Return an independent copy of the position for analysis or display."""
        new_game = PenteGame()
        new_game.board = [row.copy() for row in self.board]
        new_game.current_player = self.current_player
        new_game.captures = self.captures.copy()
        new_game.winner = self.winner
        new_game.last_move = self.last_move
        new_game.move_count = self.move_count
        if self._pattern_cache is not None:
            new_game._pattern_cache = {
                "lines": self._pattern_cache["lines"].copy(),
                "totals": self._pattern_cache["totals"].copy(),
                "vulnerable_totals": self._pattern_cache["vulnerable_totals"].copy(),
            }
        new_game._occupied_cache = (
            self._occupied_cache.copy() if self._occupied_cache is not None else None
        )
        return new_game
