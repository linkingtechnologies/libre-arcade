// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// As much of Tkinter as the program uses: a tree of widgets with their options. No drawing here: view.js draws the tree
// in the page, and the tests read it as it is. Names starting with "_" keep clear of the program's own attributes.

import { PyError, tup } from './py.js';

const CONSTANTS = {
  RAISED: 'raised', SUNKEN: 'sunken', RIDGE: 'ridge', FLAT: 'flat', NORMAL: 'normal', DISABLED: 'disabled', END: 'end',
  W: 'w', E: 'e', S: 's', N: 'n', EW: 'ew', RIGHT: 'right', LEFT: 'left', TOP: 'top', BOTTOM: 'bottom', VERTICAL: 'vertical',
  SINGLE: 'single', Y: 'y', FALSE: 0, TRUE: 1,
};

/** `host` answers what depends on the screen: sizes, message boxes. */
export function createTk(host) {
  const LATER = Symbol('constructed by __init__');
  let root = null;
  let nextId = 1;
  // Tk's short and long names of the same option.
  const ALIASES = { background: 'bg', foreground: 'fg', bd: 'borderwidth' };
  const plain = (options) => {
    const result = {};
    for (const [key, value] of Object.entries(options ?? {})) result[ALIASES[key] ?? key] = value;
    return result;
  };

  class Widget {
    constructor(a, b) {
      if (a === LATER) return;
      const [master, options] = a instanceof Widget ? [a, b] : [null, a];
      this._init(master, plain(options));
    }

    _init(master, options) {
      const parent = master ?? root;
      this._id = nextId++;
      this.master = parent;
      this._options = { ...options };
      this._children = [];
      this._bindings = {};
      this._manager = null; // 'grid' or 'pack'
      this._place = {};
      if (parent) parent._children.push(this);
    }

    grid(options) {
      this._manager = 'grid';
      this._place = plain(options);
    }
    pack(options) {
      this._manager = 'pack';
      this._place = plain(options);
    }
    grid_propagate(flag) {
      if (flag === 0) this._fixed = true;
    }
    propagate(flag) {
      this.grid_propagate(flag);
    }
    configure(options) {
      Object.assign(this._options, plain(options));
    }
    config(options) {
      this.configure(options);
    }
    cget(key) {
      return this._options[key];
    }
    _getitem(key) {
      return this._options[key];
    }
    _setitem(key, value) {
      this._options[key] = value;
    }
    destroy() {
      if (this._destroyed) return;
      this._destroyed = true;
      for (const child of [...this._children]) child.destroy();
      if (this.master) this.master._children = this.master._children.filter((c) => c !== this);
      for (const listener of this._onDestroy ?? []) listener();
    }
    _whenDestroyed(listener) {
      (this._onDestroy ??= []).push(listener);
    }
    bind(sequence, handler) {
      this._bindings[sequence] = handler;
    }
    toggle() {} // the little buttons draw no on/off state: their selected colour is their background
    update() {}
    update_idletasks() {}
    lift() {}
    withdraw() {}
    focus_set() {}
    grab_set() {}
    wait_window() {} // dialogs stay open; program.js waits for them without blocking
    geometry() {}
    resizable() {}
    iconname() {}
    title(text) {
      this._title = text;
    }
    quit() {}
    mainloop() {}
    winfo_width() {
      return host.width(this);
    }
    winfo_height() {
      return host.height(this);
    }
    winfo_rootx() {
      return 0;
    }
    winfo_rooty() {
      return 0;
    }
    winfo_screenwidth() {
      return 1920;
    }
    winfo_screenheight() {
      return 1080;
    }
    static __init__(self, master = null, options) {
      self._init(master instanceof Widget ? master : null, plain(options));
    }
  }

  class Tk extends Widget {
    constructor() {
      super(LATER);
      this._init(null, {});
      if (!root) root = this;
      else this.master = null;
    }
    _init(master, options) {
      const current = root;
      root = null; // a new main window has no parent
      super._init(null, options);
      root = current;
    }
  }
  class Frame extends Widget {}
  class Button extends Widget {}
  class Label extends Widget {}
  class Canvas extends Widget {}
  class Menubutton extends Widget {}
  class Checkbutton extends Widget {}
  class Scrollbar extends Widget {}
  class Toplevel extends Widget {}

  class Menu extends Widget {
    constructor(a, b) {
      super(a, b);
      if (a !== LATER) this._entries = [];
    }
    _init(master, options) {
      super._init(master, options);
      this._entries = [];
    }
    add_command(options) {
      this._entries.push({ type: 'command', ...plain(options) });
    }
    add_cascade(options) {
      this._entries.push({ type: 'cascade', ...plain(options) });
    }
  }

  class Listbox extends Widget {
    _init(master, options) {
      super._init(master, options);
      this._items = [];
      this._selected = null;
    }
    insert(index, text) {
      this._items.splice(index, 0, text);
    }
    curselection() {
      return this._selected === null ? tup([]) : tup([String(this._selected)]);
    }
    get(index) {
      return this._items[Number(Array.isArray(index) ? index[0] : index)];
    }
    yview() {}
  }

  class Text extends Widget {
    _init(master, options) {
      super._init(master, options);
      this._text = '';
    }
    insert(_index, text) {
      this._text += text;
    }
    get() {
      return `${this._text}\n`;
    }
  }

  class StringVar {
    constructor() {
      this._value = '';
    }
    set(value) {
      this._value = value;
    }
    get() {
      return this._value;
    }
  }

  const tk = {
    LATER, constants: CONSTANTS, Widget, Tk, Frame, Button, Label, Canvas, Menu, Menubutton, Checkbutton, Listbox, Scrollbar,
    Text, Toplevel, StringVar,
    get root() {
      return root;
    },
    font: { Font: (options) => ({ ...plain(options) }) },
    messagebox: {
      showinfo: (title, text) => void host.message('info', title, text),
      showwarning: (title, text) => void host.message('warning', title, text),
      askyesno: () => false,
    },
    filedialog: {
      askopenfilename: () => {
        throw new PyError('NotImplemented', 'file dialogs are asynchronous: see program.js');
      },
      asksaveasfilename: () => '',
    },
    // ---------------------------------------------------------------- what the person does
    /** A mouse button (1 left, 2 middle, 3 right) on a widget. */
    click(widget, number = 1) {
      if (widget._destroyed) return false;
      const handler = widget._bindings[`<Button-${number}>`];
      if (handler) {
        handler({ num: number, widget });
        return true;
      }
      if (widget._options.state === 'disabled') return false;
      if (number === 1 && widget instanceof Button && widget._options.command) {
        widget._options.command();
        return true;
      }
      return false;
    },
    doubleClick(widget, index) {
      if (widget instanceof Listbox) widget._selected = index;
      widget._bindings['<Double-1>']?.({ num: 1, widget });
    },
    /** The open windows above the main one, oldest first. */
    windows: () => (root ? root._children.filter((c) => c instanceof Toplevel) : []),
  };
  return tk;
}
