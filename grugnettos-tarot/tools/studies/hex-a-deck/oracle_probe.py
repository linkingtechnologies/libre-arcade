"""Run UltraSol's own engine and hex-deck games with no window (M0 probe).

The sources are a 2to3 translation of the originals. Two things keep Python 2 behaviour:
`/` between integers stays integer division, and a few removed `string` functions are put back.
Everything graphical is a stand-in that accepts any call.
"""
import ast
import importlib.abc
import importlib.util
import pathlib
import random as _stdlib_random  # noqa: F401  (imported first, then replaced by the game's module)
import string
import sys
import time
import traceback
import types

ROOT = pathlib.Path(sys.argv[1]).resolve()
ENGINE = ["mfxtools", "mfxutil", "version", "util", "resource", "random", "gamedb",
          "stack", "layout", "hint", "move", "acard", "game"]


def py2div(a, b):
    return a // b if isinstance(a, int) and isinstance(b, int) else a / b


class Division(ast.NodeTransformer):
    def visit_BinOp(self, node):
        self.generic_visit(node)
        if isinstance(node.op, ast.Div):
            return ast.copy_location(ast.Call(ast.Name("_py2div", ast.Load()), [node.left, node.right], []), node)
        return node


class Loader(importlib.abc.Loader, importlib.abc.MetaPathFinder):
    def find_spec(self, name, path=None, target=None):
        if name in ENGINE:
            return importlib.util.spec_from_loader(name, self)
        return None

    def exec_module(self, module):
        file = ROOT / f"{module.__name__}.py"
        tree = ast.fix_missing_locations(Division().visit(ast.parse(file.read_text("latin-1"))))
        module.__dict__["_py2div"] = py2div
        module.__dict__["__file__"] = str(file)
        exec(compile(tree, str(file), "exec"), module.__dict__)


class Dummy:
    """Stands for any widget, image or setting."""

    def __init__(self, *args, **kw):
        self.__dict__.update(kw)

    def __getattr__(self, name):
        if name.startswith("__"):
            raise AttributeError(name)
        value = Dummy()
        self.__dict__[name] = value
        return value

    def __call__(self, *args, **kw):
        return Dummy()

    def __iter__(self):
        return iter(())

    def __int__(self):
        return 0

    __index__ = __int__

    def __getitem__(self, key):
        return Dummy()


def fake_module(name, **values):
    module = types.ModuleType(name)
    module.__dict__.update(values)
    module.__getattr__ = lambda attr: Dummy
    sys.modules[name] = module
    return module


for extra, function in {"lower": str.lower, "upper": str.upper, "strip": str.strip, "atoi": int, "atol": int,
                        "split": str.split, "replace": str.replace, "find": str.find,
                        "join": lambda words, sep=" ": sep.join(words)}.items():
    setattr(string, extra, function)
time.clock = time.perf_counter  # removed in Python 3.8
fake_module("imp")
fake_module("help", helpAbout=Dummy)
tk = fake_module("pysoltk", EVENT_HANDLED="break", EVENT_PROPAGATE=None)
del sys.modules["random"]
sys.meta_path.insert(0, Loader())

import acard  # noqa: E402


class Card(acard.AbstractCard):
    def __init__(self, *args, **kw):
        acard.AbstractCard.__init__(self, *args, **kw)
        self.item = Dummy()

    def showFace(self, unhide=1):
        self.face_up = 1

    def showBack(self, unhide=1):
        self.face_up = 0


tk.Card = Card

import gamedb  # noqa: E402
import layout  # noqa: E402,F401
from random import LCRandom31  # noqa: E402

registered = []
_register = gamedb.registerGame


def record(info):
    registered.append(info)
    return _register(info)


gamedb.registerGame = record
hexfile = ROOT / "games" / "hexadeck.py"
hexadeck = types.ModuleType("hexadeck")
hexadeck._py2div = py2div
exec(compile(ast.fix_missing_locations(Division().visit(ast.parse(hexfile.read_text("latin-1")))), str(hexfile), "exec"),
     hexadeck.__dict__)

# Python 2 unbound methods stored on a class did not bind `self`; Python 3 functions do.
for value in list(hexadeck.__dict__.values()):
    if isinstance(value, type) and "Layout_Method" in value.__dict__:
        value.Layout_Method = staticmethod(value.__dict__["Layout_Method"])

import game as engine  # noqa: E402

engine.Game.updateStatus = lambda self, **kw: None  # status bar only


def make_app():
    images = Dummy(CARDW=82, CARDH=122, CARD_XOFFSET=12, CARD_YOFFSET=20, SHADOW_XOFFSET=7, SHADOW_YOFFSET=7,
                   CARD_DX=0, CARD_DY=0)
    app = Dummy(images=images)
    app.opt = Dummy(animations=0, sound=0, player="probe", autodrop=0, autofaceup=0, autodeal=0,
                    shadow=0, shade=0, wm_maximized=0, dragcursor=0, stickymouse=0, demo_logo=0)
    app.intro = Dummy(progress=None)
    app.getGameTitleName = lambda game_id: str(game_id)
    app.toolbar = None
    app.canvas = Dummy(preview=0)
    return app


def play(info, seed):
    game = info.gameclass(info)
    game.create(make_app())
    game.newGame(random=LCRandom31(seed), autoplay=0)
    return game


def snapshot(game):
    return [(type(s).__name__, tuple((c.suit, c.rank, c.face_up) for c in s.cards)) for s in game.allstacks]


def legal_moves(game):
    moves = []
    for source in game.allstacks:
        for count in range(1, len(source.cards) + 1):
            cards = source.cards[-count:]
            if not source.canMoveCards(cards):
                continue
            for target in game.allstacks:
                if target is not source and target.acceptsCards(source, cards):
                    moves.append((source.id, target.id, count))
    return moves


ok = 0
for info in registered:
    try:
        first, again, other = play(info, 1), play(info, 1), play(info, 2)
        assert snapshot(first) == snapshot(again), "same seed, different deal"
        assert snapshot(first) != snapshot(other), "different seeds, same deal"
        dealt = sum(len(s.cards) for s in first.allstacks)
        assert dealt == info.ncards, f"{dealt} cards on the table, {info.ncards} expected"
        sizes = [len(s.cards) for s in first.s.rows]
        print(f"OK   {info.id:5d} {info.name:22s} cards={dealt:3d} rows={len(sizes):2d} "
              f"first row sizes={sizes[:10]} legal moves at start={len(legal_moves(first))}")
        ok += 1
    except Exception as error:
        where = traceback.extract_tb(error.__traceback__)[-1]
        print(f"FAIL {info.id:5d} {info.name:22s} {type(error).__name__}: {error} "
              f"[{pathlib.Path(where.filename).name}:{where.lineno} {where.line}]")
print(f"{ok}/{len(registered)} games deal")
