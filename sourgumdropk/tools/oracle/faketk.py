# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
"""A tkinter that draws nothing: the same tree of widgets as public/src/tk.js, for the original program."""
import types

ALIASES = {'background': 'bg', 'foreground': 'fg', 'bd': 'borderwidth'}
CONSTANTS = dict(RAISED='raised', SUNKEN='sunken', RIDGE='ridge', FLAT='flat', NORMAL='normal', DISABLED='disabled', END='end',
                 W='w', E='e', S='s', N='n', EW='ew', RIGHT='right', LEFT='left', TOP='top', BOTTOM='bottom', VERTICAL='vertical',
                 SINGLE='single', Y='y', FALSE=0, TRUE=1)


class State:
    root = None
    messages = []
    on_wait = None  # called while a dialog is "open": does what the person does in it
    open_name = ''
    save_name = ''


def plain(options):
    return {ALIASES.get(k, k): v for k, v in options.items()}


class Widget:
    def __init__(self, master=None, cnf=None, **options):
        parent = master if master is not None else State.root
        self.master = parent
        self._options = plain(options)
        self._children = []
        self._bindings = {}
        self._manager = None
        self._place = {}
        self._destroyed = False
        if parent is not None:
            parent._children.append(self)

    def grid(self, **options):
        self._manager, self._place = 'grid', plain(options)

    def pack(self, **options):
        self._manager, self._place = 'pack', plain(options)

    def configure(self, **options):
        self._options.update(plain(options))

    config = configure

    def __getitem__(self, key):
        return self._options.get(key)

    def __setitem__(self, key, value):
        self._options[key] = value

    def destroy(self):
        if self._destroyed:
            return
        self._destroyed = True
        for child in list(self._children):
            child.destroy()
        if self.master is not None:
            self.master._children = [c for c in self.master._children if c is not self]

    def bind(self, sequence, handler):
        self._bindings[sequence] = handler

    def wait_window(self):
        if State.on_wait:
            State.on_wait()

    def winfo_width(self):
        return 50

    def winfo_height(self):
        return 60

    def winfo_rootx(self):
        return 0

    winfo_rooty = winfo_rootx

    def winfo_screenwidth(self):
        return 1920

    def winfo_screenheight(self):
        return 1080

    def title(self, text=None):
        self._title = text

    def __getattr__(self, name):
        if name in ('toggle', 'update', 'update_idletasks', 'lift', 'withdraw', 'focus_set', 'grab_set', 'geometry', 'resizable',
                    'iconname', 'quit', 'mainloop', 'grid_propagate', 'propagate'):
            return lambda *a, **k: None
        raise AttributeError(name)


class Tk(Widget):
    def __init__(self):
        current, State.root = State.root, None
        super().__init__(None)
        State.root = current or self


class Frame(Widget):
    pass


class Button(Widget):
    pass


class Label(Widget):
    pass


class Canvas(Widget):
    pass


class Menubutton(Widget):
    pass


class Checkbutton(Widget):
    pass


class Scrollbar(Widget):
    def set(self, *a):
        pass


class Toplevel(Widget):
    pass


class Menu(Widget):
    def __init__(self, master=None, **options):
        super().__init__(master, **options)
        self._entries = []

    def add_command(self, **options):
        self._entries.append(dict(type='command', **plain(options)))

    def add_cascade(self, **options):
        self._entries.append(dict(type='cascade', **plain(options)))


class Listbox(Widget):
    def __init__(self, master=None, **options):
        super().__init__(master, **options)
        self._items, self._selected = [], None

    def insert(self, index, text):
        self._items.insert(index, text)

    def curselection(self):
        return () if self._selected is None else (str(self._selected),)

    def get(self, index):
        return self._items[int(index[0] if isinstance(index, tuple) else index)]

    def yview(self, *a):
        pass


class Text(Widget):
    def __init__(self, master=None, **options):
        super().__init__(master, **options)
        self._text = ''

    def insert(self, _index, text):
        self._text += text

    def get(self, *_):
        return self._text + '\n'


class StringVar:
    def __init__(self):
        self._value = ''

    def set(self, value):
        self._value = value

    def get(self):
        return self._value


def click(widget, number=1):
    """A mouse button on a widget; tk.js does the same."""
    if widget._destroyed:
        return False
    handler = widget._bindings.get('<Button-%d>' % number)
    if handler:
        handler(types.SimpleNamespace(num=number, widget=widget))
        return True
    if widget._options.get('state') == 'disabled':
        return False
    if number == 1 and isinstance(widget, Button) and widget._options.get('command'):
        widget._options['command']()
        return True
    return False


def double_click(widget, index):
    if isinstance(widget, Listbox):
        widget._selected = index
    handler = widget._bindings.get('<Double-1>')
    if handler:
        handler(types.SimpleNamespace(num=1, widget=widget))


def modules():
    """The entries for sys.modules."""
    tkinter = types.ModuleType('tkinter')
    for name, value in CONSTANTS.items():
        setattr(tkinter, name, value)
    for cls in (Widget, Tk, Frame, Button, Label, Canvas, Menu, Menubutton, Checkbutton, Listbox, Scrollbar, Text, Toplevel,
                StringVar):
        setattr(tkinter, cls.__name__, cls)
    tkinter.__all__ = [n for n in vars(tkinter) if not n.startswith('_')]
    messagebox = types.ModuleType('tkinter.messagebox')
    messagebox.showinfo = lambda title, text: State.messages.append(['info', title, text])
    messagebox.showwarning = lambda title, text: State.messages.append(['warning', title, text])
    messagebox.askyesno = lambda title, text: False
    font = types.ModuleType('tkinter.font')
    font.Font = lambda **options: dict(options)
    filedialog = types.ModuleType('tkinter.filedialog')
    filedialog.askopenfilename = lambda **k: State.open_name
    filedialog.asksaveasfilename = lambda **k: State.save_name
    dialog = types.ModuleType('tkinter.dialog')
    dialog.Dialog = object
    tkinter.messagebox, tkinter.font, tkinter.filedialog, tkinter.dialog = messagebox, font, filedialog, dialog
    return {'tkinter': tkinter, 'tkinter.messagebox': messagebox, 'tkinter.font': font, 'tkinter.filedialog': filedialog,
            'tkinter.dialog': dialog}
