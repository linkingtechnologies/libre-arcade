# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
"""Plays scripts on the original xawele script, run by the Tcl/Tk of Python, with its four C commands answered by the
original C code (tools/oracle/engine.c, running under WSL). The window is never shown.

    py -3.12 -I tools/oracle/window.py SCRIPTS.json OUT.json [--dump N]

`update` records the screen and `after` does not wait. Everything else is the script's own."""
import hashlib
import json
import pathlib
import subprocess
import sys
import tkinter

ROOT = pathlib.Path(__file__).resolve().parents[2]
SCRIPT = ROOT / 'reference' / 'awele-1.0' / 'xawele'


class Engine:
    def __init__(self):
        self.process = subprocess.Popen(['wsl', '-e', '/tmp/xawele-engine'], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)

    def run(self, line):
        self.process.stdin.write(line + '\n')
        self.process.stdin.flush()
        return self.process.stdout.readline().split()


class Window:
    def __init__(self, engine, seed, keep):
        self.engine, self.keep = engine, keep
        self.hashes, self.screens = [], []
        engine.run(f'seed {seed}')
        self.root = root = tkinter.Tk()
        root.withdraw()  # never shown: the canvas and its items work without a window on screen
        tk = root.tk

        def command(name):
            def answer(*args):
                awstr, level = engine.run(' '.join([name, *args]))
                tk.globalsetvar('awcur', awstr)
                if name == 'setlevel':  # only this one changes the name: elsewhere C's copy may be a previous script's
                    tk.globalsetvar('levelname', level)
                return ''
            tk.createcommand(name, answer)

        for name in ('setlevel', 'computer_play', 'computer_rand_play', 'human_play'):
            command(name)
        self.recording = False
        tk.createcommand('snapshot', lambda: self.take() if self.recording else None)
        tk.eval('rename update real_update; proc update {args} { snapshot; real_update idletasks }')
        tk.eval('rename after real_after; proc after {args} {}')
        tk.call('source', '-encoding', 'iso8859-1', str(SCRIPT))
        root.update_idletasks()
        self.recording = True

    def screen(self):
        tk = self.root.tk
        items = []
        for item in tk.splitlist(tk.eval('.c find all')):
            kind = tk.eval(f'.c type {item}')
            coords = [int(float(x)) for x in tk.splitlist(tk.eval(f'.c coords {item}'))]
            # the default colour of outlines is named after the system on Windows: black, as under X11
            option = lambda name: tk.eval(f'.c itemcget {item} {name}').replace('SystemButtonText', 'black')
            outline = None if kind == 'text' else option('-outline')
            width = None if kind == 'text' else int(float(option('-width')))
            text = option('-text') if kind == 'text' else None
            items.append([kind, coords, option('-fill'), outline, width, text, ' '.join(tk.splitlist(option('-tags')))])
        var = tk.globalgetvar
        return {'items': items, 'pris1': int(var('pris1')), 'pris2': int(var('pris2')), 'status': str(var('status_str')),
                'level': str(var('levelname')), 'awcur': str(var('awcur')), 'cursor': tk.eval('.c cget -cursor')}

    def take(self):
        text = json.dumps(self.screen(), separators=(',', ':'), ensure_ascii=False)
        self.hashes.append(hashlib.sha256(text.encode('utf-8')).hexdigest()[:16])
        if self.keep:
            self.screens.append(text)

    def act(self, action):
        tk = self.root.tk
        kind = action['a']
        if kind in ('click', 'middle'):
            x, y = action['x'], action['y']
            # the binding is on the things: it fires for the topmost item under the pointer
            under = tk.splitlist(tk.eval(f'.c find overlapping {x} {y} {x} {y}'))
            if under and 'thing' in tk.splitlist(tk.eval(f'.c gettags {under[-1]}')):
                tk.eval(f"button{1 if kind == 'click' else 2}action .c {x} {y}")
        elif kind == 'undo':
            tk.eval('.status.undo invoke')
        elif kind == 'level':
            index = ['BEGINNER', 'NOVICE', 'REGULAR', 'FAIR', 'GOOD', 'EXPERT'].index(action['name'])
            tk.eval(f'.menu.level.m invoke {index + int(tk.eval(".menu.level.m cget -tearoff"))}')
        elif kind == 'new':
            tk.eval(f".menu.file.m invoke {action['who'] - 1 + int(tk.eval('.menu.file.m cget -tearoff'))}")
        else:
            raise ValueError(kind)


def main():
    scripts_path, out_path = sys.argv[1:3]
    dump = int(sys.argv[sys.argv.index('--dump') + 1]) if '--dump' in sys.argv else None
    scripts = json.loads(pathlib.Path(scripts_path).read_text(encoding='utf-8'))
    engine = Engine()
    results = []
    for number, script in enumerate(scripts):
        if dump is not None and number != dump:
            results.append(None)
            continue
        window = Window(engine, script['seed'], dump is not None)
        window.take()
        for action in script['actions']:
            window.act(action)
            window.take()
        result = {'hashes': window.hashes}
        if dump is not None:
            result['screens'] = window.screens
        results.append(result)
        window.root.destroy()
        if number % 10 == 9:
            print(number + 1, 'scripts run', file=sys.stderr, flush=True)
    pathlib.Path(out_path).write_text(json.dumps(results), encoding='utf-8')
    engine.process.stdin.close()


if __name__ == '__main__':
    main()
