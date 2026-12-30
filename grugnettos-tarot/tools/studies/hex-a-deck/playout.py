"""Random playouts of the 17 games on the original engine, with undo, and the engine lines they reach."""
import ast
import pathlib
import random
import runpy
import sys
import traceback

HERE = pathlib.Path(__file__).resolve().parent
ROOT = pathlib.Path(sys.argv[1]).resolve()
TRACED = ["game", "stack", "layout", "hint", "move", "util", "gamedb", "random", "acard", "mfxutil", "mfxtools"]
rng_class = random.Random  # keep the standard generator before the probe replaces the module

hit = {}


def tracer(frame, event, arg):
    name = frame.f_code.co_filename
    if not name.startswith(str(ROOT)):
        return None
    if event in ("call", "line"):
        hit.setdefault(name, set()).add(frame.f_lineno)
    return tracer


sys.argv = [sys.argv[0], str(ROOT)]
sys.settrace(tracer)
probe = runpy.run_path(str(HERE / "oracle_probe.py"), run_name="probe")
play, snapshot, legal_moves = probe["play"], probe["snapshot"], probe["legal_moves"]


def step(game, chooser):
    moves = legal_moves(game)
    if game.canDealCards() and (not moves or chooser.random() < 0.15):
        game.dealCards()
    elif moves:
        source_id, target_id, count = chooser.choice(moves)
        source = game.allstacks[source_id]
        source.moveMove(count, game.allstacks[target_id])
    else:
        return False
    for stack in game.s.rows:
        if stack.canFlipCard():
            game.flipMove(stack)
    game.finishMove()
    return True


total_moves = 0
problems = []
for info in probe["registered"]:
    for seed in range(1, 11):
        try:
            game = play(info, seed)
            game.finishMove()
            start = snapshot(game)
            floor = game.moves.index
            chooser = rng_class(seed)
            done = 0
            while done < 150 and step(game, chooser):
                done += 1
                assert sum(len(s.cards) for s in game.allstacks) == info.ncards, "a card was lost"
            game.isGameWon()
            game.getHighlightPilesStacks()
            while game.moves.index > floor:
                game.undo()
            assert snapshot(game) == start, "undoing everything does not give the deal back"
            total_moves += done
        except Exception as error:
            where = traceback.extract_tb(error.__traceback__)[-1]
            problems.append((info.name, seed, type(error).__name__, str(error)[:80],
                             f"{pathlib.Path(where.filename).name}:{where.lineno} {where.line}"))
            break
sys.settrace(None)

print(f"moves played and undone: {total_moves} over {len(probe['registered'])} games x 10 seeds")
for problem in problems:
    print("PROBLEM", *problem)


def executable(path):
    tree = ast.parse(path.read_text("latin-1"))
    inside = set()
    for node in ast.walk(tree):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            for child in node.body:
                inside.update(n.lineno for n in ast.walk(child) if isinstance(n, ast.stmt))
    return inside


print("\nstatements inside functions reached by deal + playout + undo:")
reached_total = all_total = 0
for module in TRACED:
    path = ROOT / f"{module}.py"
    body = executable(path)
    reached = len(body & hit.get(str(path), set()))
    reached_total, all_total = reached_total + reached, all_total + len(body)
    print(f"  {module:9s} {reached:5d} of {len(body):5d}")
print(f"  {'total':9s} {reached_total:5d} of {all_total:5d}")
