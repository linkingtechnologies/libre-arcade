import tkinter as tk
import customtkinter as ctk
from .enums import HeuristicType, Stone
from .game import PenteGame
from .heuristics_registry import get_evaluator

BOARD_SIZE = 19
CANVAS_SIZE = 650
MARGIN = 30                                              # empty space around the grid
spacing = (CANVAS_SIZE - 2 * MARGIN) / (BOARD_SIZE - 1)  # distance between intersections
STONE_RADIUS = spacing * 0.42                            # stone size scales with the grid
STAR_RADIUS = 4
STAR_POINTS = [(r, c) for r in (3, 9, 15) for c in (3, 9, 15)]


# Names shown in the selector, mapped to the evaluator they pick
HEURISTICS = {
    "Heuristic 1: Pattern": HeuristicType.PATTERN,
    "Heuristic 2: Threat": HeuristicType.THREAT,
}


# ---- Theme colors (edit these to restyle everything) ----
BG_DARK   = "#1E1E2E"   # window / frames
BG_PANEL  = "#302F42"   # label + button panels
BG_HOVER  = "#44435C"   # button hover
ACCENT    = "#F5C26B"   # title color
BOARD_BG  = "#DEB887"   # board wood color
GRID_COL  = "#5C4033"   # grid lines

class PenteApp:

    def __init__(self, game, ai_move_fn=None):
        self.game = game
        self.ai_move_fn = ai_move_fn

        self.ai_thinking = False
        self._ai_job = None

        self.window = tk.Tk()
        self.window.title("Pente AI")
        self.window.geometry("1000x750")
        self.window.configure(bg=BG_DARK)
        self.window.resizable(False, False)

        board_frame = tk.Frame(self.window, bg=BG_DARK)
        control_frame = tk.Frame(self.window, bg=BG_DARK,
                                highlightthickness=2,          # border width
                                highlightbackground=ACCENT,    # border color
                                highlightcolor=ACCENT)

        title = tk.Label(
            control_frame,
            text="PENTE AI",
            font=("Arial", 24, "bold"),
            bg=BG_DARK,
            fg=ACCENT
        )

        self.turn_label = ctk.CTkLabel(
            control_frame, text="White's Turn",
            font=("Arial", 14, "bold"),
            fg_color="#EDEDED", text_color=BG_DARK,
            corner_radius=18, height=56
        )

        self.white_captured_label = ctk.CTkLabel(
            control_frame, text="White Captured: 0",
            font=("Arial", 14, "bold"),
            fg_color=BG_PANEL, text_color="white",
            corner_radius=18, height=56
        )

        self.black_captured_label = ctk.CTkLabel(
            control_frame, text="Black Captured: 0",
            font=("Arial", 14, "bold"),
            fg_color=BG_PANEL, text_color="white",
            corner_radius=18, height=56
        )


        heuristic_label = ctk.CTkLabel(
            control_frame, text="AI heuristic",
            font=("Arial", 12, "bold"), text_color="white"
        )
        self.heuristic_name = tk.StringVar(value=next(iter(HEURISTICS)))
        heuristic_menu = ctk.CTkOptionMenu(
            control_frame, values=list(HEURISTICS), variable=self.heuristic_name,
            font=("Arial", 12, "bold"),
            fg_color=BG_PANEL, button_color=BG_PANEL, button_hover_color=BG_HOVER,
            text_color="white", corner_radius=14, height=44
        )

        self.board = tk.Canvas(
            board_frame,
            width=CANVAS_SIZE,
            height=CANVAS_SIZE,
            bg=BOARD_BG,
            highlightthickness=2,
            highlightbackground="#8B5A2B"
        )


        board_frame.pack(side="left")
        control_frame.pack(side="right")
        title.pack(pady=25)
        self.turn_label.pack(pady=20, padx=15, fill="x")
        self.black_captured_label.pack(pady=10, padx=15, fill="x")
        self.white_captured_label.pack(pady=10, padx=15, fill="x")
        heuristic_label.pack(pady=(20, 0))
        heuristic_menu.pack(pady=5, padx=15, fill="x")

        board_frame.configure(width=700, height=700)
        control_frame.configure(width=250, height=700)
        board_frame.pack_propagate(False)
        control_frame.pack_propagate(False)

        self.draw_grid()

        self.board.pack(padx=25, pady=25)

        self.reset_btn = ctk.CTkButton(
            control_frame, text="Reset the board", command=self.reset_board,
            font=("Arial", 12, "bold"),
            fg_color=BG_PANEL, hover_color=BG_HOVER, text_color="white",
            corner_radius=14, height=44
        )

        self.reset_btn.pack(pady=20, padx=15, fill="x")

        self.board.bind("<Button-1>",self.handle_board_click)
        self.refresh_panel()
        self.refresh_board()

    def draw_grid(self):
        start = MARGIN
        end = MARGIN + (BOARD_SIZE - 1) * spacing
        for i in range(BOARD_SIZE):
            offset = MARGIN + i * spacing
            self.board.create_line(start, offset, end, offset, fill=GRID_COL, width=1, tags="grid")
            self.board.create_line(offset, start, offset, end, fill=GRID_COL, width=1, tags="grid")

        for row, column in STAR_POINTS:
            x, y = self.board_to_pixel(row, column)
            self.board.create_oval(
                x - STAR_RADIUS, y - STAR_RADIUS,
                x + STAR_RADIUS, y + STAR_RADIUS,
                fill=GRID_COL, outline=GRID_COL, tags="grid")

    def board_to_pixel(self, row, column):
        return MARGIN + column * spacing, MARGIN + row * spacing

    def run(self):
        self.window.mainloop()

    
    def handle_board_click(self, event):

        if self.ai_thinking:
            return

        position = self.get_board_position(event)
        if position is None:
            return
        row, column = position

        if self.game.is_legal_move(row, column):
            self.game.make_move(row, column)
            self.refresh_board()
            self.refresh_panel()

            # let the AI reply
            if self.ai_move_fn and not self.game.is_game_over():
                self.ai_thinking = True
                self.turn_label.configure(text="AI thinking...")
                self._ai_job = self.window.after(500, self.play_ai_move)

    def play_ai_move(self):
        self._ai_job = None
        try:
            evaluator = get_evaluator(HEURISTICS[self.heuristic_name.get()])
            move = self.ai_move_fn(self.game, evaluator=evaluator)
            if move is not None:
                self.game.make_move(*move)
                self.refresh_board()
        finally:
            self.ai_thinking = False   # always unlock, even if the AI crashes
            self.refresh_panel()


    def get_board_position(self, event):
        column = round((event.x - MARGIN) / spacing)
        row = round((event.y - MARGIN) / spacing)
        if not (0 <= row < BOARD_SIZE and 0 <= column < BOARD_SIZE):
            return None
        return row, column

    def draw_stone(self, row, column, player: Stone):
        color_name, _ = self.stone_display_info(player)
        x, y = self.board_to_pixel(row, column)
        self.board.create_oval(
            x - STONE_RADIUS,
            y - STONE_RADIUS,
            x + STONE_RADIUS,
            y + STONE_RADIUS,
            fill=color_name,
            outline="#333333",
            width=2,
            tags="stone")

    def stone_display_info (self, player: Stone):
        if player == Stone.WHITE:
            return "white" , "White" 
        if player == Stone.BLACK:
            return "black", "Black"
        raise ValueError(f"Unsupported stone for display info: {player!r}")

    def update_turn_indicator(self ,player: Stone):
        color_name , label = self.stone_display_info(player)
        if color_name == "white":
            self.turn_label.configure(
                text=f"{label}'s Turn",
                fg_color="#EDEDED",
                text_color=BG_DARK,
            )
        elif color_name == "black":
            self.turn_label.configure(
                text=f"{label}'s Turn",
                fg_color="black",
                text_color="white",
            )
    def update_captured_stones(self, player: Stone, count: int):
        color_name, label = self.stone_display_info(player)
        if color_name == "white":
            self.white_captured_label.configure(text=f"{label} Captured: {count}")
        elif color_name == "black":
            self.black_captured_label.configure(text=f"{label} Captured: {count}")

    def refresh_board(self):
        self.board.delete("stone")

        for row in range(BOARD_SIZE):
            for column in range(BOARD_SIZE):
                stone = self.game.board[row][column]
                if stone != Stone.EMPTY:
                    self.draw_stone(row, column, stone)

    def refresh_panel(self):
        if self.game.is_game_over():
            if self.game.winner is not None:
                _, label = self.stone_display_info(self.game.winner)
                self.turn_label.configure(
                    text=f"{label} wins!",
                    fg_color=ACCENT,
                    text_color=BG_DARK,
                )
            else:
                self.turn_label.configure(
                    text="Draw",
                    fg_color=ACCENT,
                    text_color=BG_DARK,
                )
        else:
            self.update_turn_indicator(self.game.current_player)
        self.update_captured_stones(Stone.WHITE, self.game.captures[Stone.WHITE])
        self.update_captured_stones(Stone.BLACK, self.game.captures[Stone.BLACK])

    def reset_board(self):
        if self._ai_job is not None:
            self.window.after_cancel(self._ai_job)
            self._ai_job = None
        self.ai_thinking = False
        self.game = PenteGame()
        self.refresh_board()
        self.refresh_panel()
