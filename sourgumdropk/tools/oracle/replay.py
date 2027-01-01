# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
"""Run the original SourGumdropK through the scripts of tools/scenarios.mjs and print what its windows show.

Usage (Python 3.12 or older, for lib2to3):  py -3.12 -I replay.py <SourGumdropK.pyw> <scripts.json> <out.json> [--dump N]

The program is the untouched file, changed in memory only:
  * lib2to3 makes it Python 3;
  * "/" keeps Python 2's meaning (whole numbers give a whole number);
  * `set` is walked in ascending order, as in the port (the original's order comes from Python's hash table);
  * `random` is the port's seeded generator, `time` stands still;
  * tkinter is faketk.py, which draws nothing and keeps the tree of widgets.
"""
import ast
import builtins
import hashlib
import io
import json
import os
import pathlib
import sys
import types
import warnings

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import faketk  # noqa: E402

warnings.filterwarnings('ignore')


class Div(ast.NodeTransformer):
    def visit_BinOp(self, node):
        self.generic_visit(node)
        if isinstance(node.op, ast.Div):
            return ast.copy_location(ast.Call(ast.Name('_div', ast.Load()), [node.left, node.right], []), node)
        return node


def div(a, b):
    return a // b if isinstance(a, int) and isinstance(b, int) else a / b


class SortedSet(set):
    def __iter__(self):
        return iter(sorted(set.__iter__(self)))

    def pop(self):
        value = min(set.__iter__(self))
        self.discard(value)
        return value

    def difference(self, *others):
        return SortedSet(set.difference(self, *others))

    def intersection(self, *others):
        return SortedSet(set.intersection(self, *others))

    def __or__(self, other):
        return SortedSet(set.__or__(self, other))

    def __and__(self, other):
        return SortedSet(set.__and__(self, other))

    def __sub__(self, other):
        return SortedSet(set.__sub__(self, other))

    def __xor__(self, other):
        return SortedSet(set.__xor__(self, other))


class Random:
    """public/src/random.js, mulberry32."""

    def __init__(self, seed):
        self.state = seed & 0xFFFFFFFF

    def next(self):
        mask = 0xFFFFFFFF
        self.state = (self.state + 0x6D2B79F5) & mask
        z = self.state
        z = ((z ^ (z >> 15)) * (z | 1)) & mask
        z = (z ^ (z + (((z ^ (z >> 7)) * (z | 61)) & mask))) & mask
        return (z ^ (z >> 14)) / 4294967296

    def randrange(self, n):
        return int(self.next() * n)

    def randint(self, a, b):
        return a + self.randrange(b - a + 1)

    def shuffle(self, items):
        for i in range(len(items) - 1, 0, -1):
            j = self.randrange(i + 1)
            items[i], items[j] = items[j], items[i]


def compile_original(path):
    from lib2to3.refactor import RefactoringTool, get_fixers_from_package
    source = pathlib.Path(path).read_text(encoding='ascii')
    converted = str(RefactoringTool(get_fixers_from_package('lib2to3.fixes')).refactor_string(source + '\n', 'original'))
    tree = ast.fix_missing_locations(Div().visit(ast.parse(converted)))
    return compile(tree, 'SourGumdropK.pyw', 'exec')


class Program:
    """A fresh start of the original, as its `__main__` block does it."""

    def __init__(self, code, puzzle, seed, work):
        faketk.State.root = None
        faketk.State.messages = []
        faketk.State.on_wait = None
        sys.modules.update(faketk.modules())
        self.saved = []
        self.work = pathlib.Path(work)
        self.m = types.ModuleType('original')
        g = self.m.__dict__
        g['_div'] = div
        exec(code, g)
        g['set'] = SortedSet
        g['random'] = Random(seed)
        g['time'] = types.SimpleNamespace(time=lambda: 0, sleep=lambda s: None)
        g['string'] = types.SimpleNamespace(split=str.split)
        g['sys'] = types.SimpleNamespace(argv=['SourGumdropK.pyw'])
        g['os'] = types.SimpleNamespace(sep='/', mkdir=lambda p: None, getcwd=lambda: '.',
                                        path=types.SimpleNamespace(realpath=lambda p: p, split=os.path.split,
                                                                   expanduser=lambda p: '/nowhere'))
        g['__file__'] = 'SourGumdropK.pyw'
        g['open'] = self.open
        m = self.m
        # The port's one change to a menu: no "Configure" (appearance), "Uninstall" or "Quit" entry.
        options = m.Options.__init__

        def without_removed(self):
            options(self)
            self.options = [o for o in self.options if not o.txt.startswith(('Configure ', 'Uninstall ', 'Quit'))]
            self.count = len(self.options)

        m.Options.__init__ = without_removed
        m.make_indexes()
        m.set_puzzle_set()
        solution = m.fetch_selected_puzzle(puzzle)
        sg = m.SGSudoku()
        m.SGG.sg = sg
        g['sg'] = sg
        sg.load_sg_sudoku(solution)
        sg.make_dic()
        m.SGG.hint = m.SGHint()
        m.SGG.hint.hint_on()
        m.init_SGWG(sg)
        m.SGWG.puzzle_index = puzzle
        m.SGG.button_status = m.SGHandleStatus()
        self.app = m.SGWidget()

    def open(self, name, mode='r'):
        if name.endswith('preferences.txt'):
            raise IOError(name)
        if 'w' in mode:
            saved = self.saved

            class Record(io.StringIO):
                def write(self, text):
                    saved.append(text)
                    return len(text)

            return Record()
        return builtins.open(name, mode)

    # ------------------------------------------------------------ what the person does
    def top(self):
        windows = [c for c in faketk.State.root._children if isinstance(c, faketk.Toplevel)]
        return windows[-1] if windows else None

    def find(self, window, cls, text=None):
        stack = [window]
        while stack:
            widget = stack.pop(0)
            if type(widget).__name__ == cls and (text is None or widget._options.get('text') == text):
                return widget
            stack.extend(widget._children)
        return None

    def find_all(self, window, cls):
        out, stack = [], [window]
        while stack:
            widget = stack.pop(0)
            if type(widget).__name__ == cls:
                out.append(widget)
            stack = list(widget._children) + stack
        return out

    def menu(self, label):
        buttons = [c for c in self.app.menubar._children if c._options.get('text') == label]
        return buttons[-1]._options['menu']

    def invoke(self, entry):
        if entry.get('state') != 'disabled' and entry.get('command'):
            entry['command']()

    def act(self, action, steps):
        """Do one action; `steps` gets the screen after each step taken inside a dialog."""
        m = self.m
        kind = action['a']
        cells = m.SGWG.grid_widgets.cells
        if kind == 'little':
            faketk.click(cells[action['cell']].little_buttons[action['button']], action['num'])
        elif kind == 'toolbar':
            faketk.click(m.SGWG.my_toolbar_buttons[action['index']], action['num'])
        elif kind == 'cellmenu':
            self.invoke(cells[action['cell']].menu_button._options['menu']._entries[action['entry']])
        elif kind == 'edit':
            self.invoke(self.menu('Edit')._entries[action['index']])
        elif kind == 'window':
            window = self.top()
            if window is not None:
                self.in_dialog(window, action['inner'])
        elif kind == 'file':
            entry = self.menu('File')._entries[action['index']]
            if 'choice' in action:
                if entry.get('state') != 'disabled':
                    self.invoke(entry['menu']._entries[action['choice']])
            else:
                if 'content' in action:
                    path = self.work / 'input.txt'
                    path.write_bytes(action['content'].encode('ascii'))
                    faketk.State.open_name = str(path)
                faketk.State.save_name = 'saved.xml'
                if 'dialog' in action:
                    pending = list(action['dialog'])

                    def on_wait():
                        faketk.State.on_wait = None
                        # The window that waits, not one it has opened on top (as tools/scenarios.mjs).
                        window = [c for c in faketk.State.root._children if type(c).__name__ in ('SelectPuzzle', 'EnterPuzzle')][-1]
                        steps.append(self.screen())
                        for inner in pending:
                            if window._destroyed:
                                break
                            failed = False
                            try:
                                self.in_dialog(window, inner)
                            except (Exception, SystemExit):  # as Tk: that handler stops, the dialog stays
                                failed = True
                            # After the window closes, compared at the end of the action (see tools/scenarios.mjs).
                            if not window._destroyed:
                                screen = self.screen()
                                if failed:
                                    screen['error'] = True
                                steps.append(screen)
                        if not window._destroyed:
                            window.destroy()

                    faketk.State.on_wait = on_wait
                self.invoke(entry)
                faketk.State.on_wait = None
        else:
            raise ValueError(kind)

    def in_dialog(self, window, action):
        kind = action['a']
        if kind == 'select':
            faketk.double_click(self.find(window, 'Listbox'), action['index'])
        elif kind == 'button':
            faketk.click(self.find(window, 'Button', action['text']), 1)
        elif kind == 'type':
            self.find(window, 'Text')._text = action['text']
        elif kind == 'score':
            button = self.find_all(window, 'Menubutton')[action['alg']]
            self.invoke(button._options['menu']._entries[action['value']])
        elif kind == 'close':
            window.destroy()
        else:
            raise ValueError(kind)

    # ------------------------------------------------------------ what the screen shows (tools/state.mjs does the same)
    def widget(self, w):
        options = {}
        entries = None
        for key, value in w._options.items():
            if key == 'menu':
                entries = self.entries(value)
            elif key in ('command', 'yscrollcommand'):
                continue
            elif key == 'textvariable' or isinstance(value, faketk.StringVar):
                options[key] = value.get()
            else:
                options[key] = value
        out = {'c': type(w).__name__}
        if options:
            out['o'] = options
        if w._manager:
            out['g'] = w._manager
            if w._place:
                out['p'] = w._place
        if entries is not None:
            out['m'] = entries
        if isinstance(w, faketk.Listbox):
            out['i'] = w._items
        if isinstance(w, faketk.Text):
            out['t'] = w._text
        kids = [self.widget(c) for c in w._children if not isinstance(c, faketk.Menu)]
        if kids:
            out['k'] = kids
        return out

    def entries(self, menu):
        out = []
        for e in menu._entries:
            entry = [e.get('label'), e.get('state'), e.get('fg')]
            if e['type'] == 'cascade':
                entry.append(self.entries(e['menu']))
            out.append(entry)
        return out

    def screen(self):
        sgg = self.m.SGG
        cells = [[c.solution, c.guess, c.info, ''.join('1' if x else '0' for x in c.candidates)] for c in sgg.sg.sg_sudoku]
        return {'window': self.widget(faketk.State.root), 'cells': cells, 'ops': len(sgg.OPS),
                'messages': list(faketk.State.messages), 'saved': ''.join(self.saved)}


def canonical(screen):
    return json.dumps(screen, sort_keys=True, separators=(',', ':'), ensure_ascii=False)


def main():
    original, scripts_path, out_path = sys.argv[1:4]
    dump = int(sys.argv[sys.argv.index('--dump') + 1]) if '--dump' in sys.argv else None
    code = compile_original(original)
    scripts = json.loads(pathlib.Path(scripts_path).read_text(encoding='utf-8'))
    work = pathlib.Path(out_path).resolve().parent
    results = []
    for number, script in enumerate(scripts):
        if dump is not None and number != dump:
            results.append(None)
            continue
        hashes, screens = [], []

        def take(screen):
            text = canonical(screen)
            hashes.append(hashlib.sha256(text.encode('utf-8')).hexdigest()[:16])
            if dump is not None:
                screens.append(text)

        try:
            program = Program(code, script['puzzle'], script['seed'], work)
            take(program.screen())
            for action in script['actions']:
                steps = []
                error = None
                try:
                    program.act(action, steps)
                # Tk would close the program at exit(1); here both sides go on, so that the states can be compared.
                except (Exception, SystemExit) as problem:
                    error = type(problem).__name__
                    faketk.State.on_wait = None
                    if dump is not None:
                        print('action', action, 'raised', error, problem, file=sys.stderr)
                for screen in steps:
                    take(screen)
                screen = program.screen()
                screen['error'] = error is not None
                take(screen)
        except Exception as problem:
            hashes.append(f'failed: {type(problem).__name__}: {problem}')
        results.append({'hashes': hashes, 'screens': screens} if dump is not None else {'hashes': hashes})
        if number % 10 == 9:
            print(number + 1, 'scripts run', file=sys.stderr, flush=True)
    pathlib.Path(out_path).write_text(json.dumps(results), encoding='utf-8')


if __name__ == '__main__':
    main()
