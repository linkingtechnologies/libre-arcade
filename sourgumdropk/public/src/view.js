// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Draws the program's widget tree (tk.js) in the page and passes on what the person does. It knows Tk's layout rules,
// nothing about Kakuro.

const STICKY = (sticky) => {
  const s = String(sticky ?? '').toLowerCase();
  const across = s.includes('w') && s.includes('e') ? 'stretch' : s.includes('w') ? 'start' : s.includes('e') ? 'end' : 'center';
  const down = s.includes('n') && s.includes('s') ? 'stretch' : s.includes('n') ? 'start' : s.includes('s') ? 'end' : 'center';
  return { across, down };
};
const ANCHOR = { w: ['flex-start', 'center'], e: ['flex-end', 'center'], n: ['center', 'flex-start'], s: ['center', 'flex-end'], center: ['center', 'center'] };

// Windows' Tk: the face colour of a widget with none of its own, and the light and dark edges of its 3-D border.
export const FACE = '#f0f0f0';
const NAMED = { white: '#ffffff', black: '#000000', red: '#ff0000', orange: '#ffa500', yellow: '#ffff00', green: '#008000', blue: '#0000ff', violet: '#ee82ee', pink: '#ffc0cb', grey: '#bebebe', gray: '#bebebe', brown: '#a52a2a', purple: '#a020f0', cyan: '#00ffff', magenta: '#ff00ff' };
export function colour(name) {
  if (!name) return null;
  return NAMED[String(name).toLowerCase()] ?? name;
}
function shade(hex, factor) {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) return hex;
  const n = parseInt(match[1], 16);
  const channel = (c) => Math.min(255, Math.round(factor > 1 ? Math.max(c * factor, (255 + c) / 2) : c * factor));
  return `rgb(${channel(n >> 16)}, ${channel((n >> 8) & 255)}, ${channel(n & 255)})`;
}

function paintRelief(element, relief, width, face) {
  if (!width || !relief || relief === 'flat') {
    element.style.border = width ? `${width}px solid ${face}` : '0';
    return;
  }
  const light = shade(face, 1.4);
  const dark = shade(face, 0.6);
  const [top, bottom] = relief === 'sunken' ? [dark, light] : [light, dark];
  element.style.borderStyle = relief === 'ridge' ? 'ridge' : 'solid';
  element.style.borderWidth = `${width}px`;
  element.style.borderColor = `${top} ${bottom} ${bottom} ${top}`;
}

const pixels = (points) => Math.round((points * 96) / 72);
function applyFont(element, font) {
  if (!font) return;
  element.style.fontFamily = font.family === 'Courier' ? '"Courier New", Courier, "Liberation Mono", monospace' : font.family;
  element.style.fontSize = `${pixels(font.size)}px`;
  element.style.fontWeight = font.weight === 'bold' ? '700' : '400';
}

/**
 * game(): the running program. translate(text) -> text. describe(widget, element): the page's own additions.
 * press(widget, number), double(widget, index), choose(entry): what the person does.
 */
export function createView({ game, translate, press, double, choose, describe }) {
  let openMenu = null;

  const textOf = (options) => {
    const value = options.textvariable ? options.textvariable.get() : options.text;
    if (value === undefined || value === null) return '';
    return Array.isArray(value) ? value.join(' ') : String(value);
  };

  function mouse(element, widget) {
    let timer = null;
    let held = false;
    element.addEventListener('pointerdown', (event) => {
      if (event.button === 1) event.preventDefault();
      held = false;
      if (event.pointerType === 'mouse') return;
      timer = setTimeout(() => {
        held = true;
        press(widget, 3, element, { hold: true });
      }, 500);
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) element.addEventListener(type, () => clearTimeout(timer));
    element.addEventListener('click', (event) => {
      event.stopPropagation();
      if (held) return;
      press(widget, event.altKey ? 2 : event.ctrlKey || event.metaKey ? 3 : 1, element, { touch: event.pointerType === 'touch' });
    });
    element.addEventListener('auxclick', (event) => {
      event.preventDefault();
      if (event.button === 1) press(widget, 2, element, {});
    });
    element.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      if (event.pointerType !== 'touch' && !held) press(widget, 3, element, {});
    });
  }

  function build(widget) {
    const kind = widget.constructor.name;
    const options = widget._options;
    const pressable = kind === 'Button' || kind === 'Menubutton' || kind === 'Checkbutton';
    let element;
    if (pressable) {
      element = document.createElement('button');
      element.type = 'button';
    } else if (kind === 'Text') element = document.createElement('textarea');
    else if (kind === 'Listbox') element = document.createElement('ul');
    else element = document.createElement('div');
    element.className = `tk tk-${kind.toLowerCase()}${kind === 'Menubutton' && !options.font ? ' menubar' : ''}`;

    const face = colour(options.bg) ?? (kind === 'Listbox' || kind === 'Text' ? '#ffffff' : FACE);
    element.style.backgroundColor = face;
    const disabled = options.state === 'disabled';
    const foreground = colour(disabled ? (options.disabledforeground ?? '#6d6d6d') : options.fg) ?? '#000000';
    element.style.color = foreground;
    applyFont(element, options.font);
    if (kind === 'Menubutton' && options.font?.size >= 10) element.classList.add('big');

    const isButton = kind === 'Button';
    const relief = options.relief ?? (isButton ? 'raised' : kind === 'Listbox' || kind === 'Text' ? 'sunken' : 'flat');
    const raised = isButton || kind === 'Listbox' || kind === 'Text' || ((kind === 'Label' || kind === 'Menubutton') && relief !== 'flat');
    const border = options.borderwidth ?? (raised ? 2 : 0);
    paintRelief(element, relief, Number(border), face);

    if (pressable || kind === 'Label') {
      const label = document.createElement('span');
      label.textContent = translate(textOf(options));
      label.style.textAlign = options.justify === 'right' ? 'right' : options.justify === 'left' ? 'left' : 'center';
      element.append(label);
      const [across, down] = ANCHOR[options.anchor ?? 'center'] ?? ANCHOR.center;
      element.style.justifyContent = across;
      element.style.alignItems = down;
      element.style.padding = `${options.pady ?? (kind === 'Label' ? 1 : 0)}px ${options.padx ?? (kind === 'Label' ? 1 : isButton ? 3 : 2)}px`;
      if (options.width && !widget._fixed) element.style.minWidth = `calc(${options.width}ch + ${2 * Number(border)}px)`;
      if (options.height && !widget._fixed) element.style.minHeight = `${options.height * 1.15}em`;
    }
    if (pressable) {
      if (disabled) element.classList.add('is-disabled');
      else element.style.setProperty('--active', colour(options.activebackground) ?? '#ececec');
      element.tabIndex = -1;
      mouse(element, widget);
    }

    if (kind === 'Text') {
      element.value = widget._text;
      element.cols = options.width ?? 40;
      element.rows = options.height ?? 12;
      element.spellcheck = false;
      element.addEventListener('input', () => {
        widget._text = element.value;
      });
      return element;
    }
    if (kind === 'Listbox') {
      element.style.height = `${(options.height ?? 10) * 1.35}em`;
      // Room for the characters, the two borders, the padding and the scroll bar.
      if (options.width) element.style.width = `calc(${options.width}ch + 28px)`;
      widget._items.forEach((text, index) => {
        const item = document.createElement('li');
        item.textContent = translate(String(text));
        if (index === widget._selected) item.className = 'selected';
        // A second click or tap on the chosen line does what a double click does in the original.
        item.addEventListener('click', () => {
          if (widget._selected === index) double(widget, index);
          else {
            widget._selected = index;
            for (const other of element.children) other.classList.remove('selected');
            item.classList.add('selected');
          }
        });
        element.append(item);
      });
      return element;
    }

    if (widget._fixed) {
      element.style.width = `${options.width}px`;
      element.style.height = `${options.height}px`;
      element.classList.add('fixed');
    }
    arrange(element, widget);
    describe(widget, element);
    return element;
  }

  /** Put the children of a widget where its grid or pack calls say. */
  function arrange(element, widget) {
    const shown = widget._children.filter((c) => c._manager && c.constructor.name !== 'Scrollbar');
    if (!shown.length) return;
    if (shown[0]._manager === 'pack') {
      const side = (child) => child._place.side ?? 'top';
      const across = side(shown[0]) === 'left' || side(shown[0]) === 'right';
      element.classList.add(across ? 'pack-row' : 'pack-column');
      // Tk takes the widgets one by one: those packed to the far side pile up from that side inwards.
      const far = (child) => side(child) === 'bottom' || side(child) === 'right';
      for (const child of [...shown.filter((c) => !far(c)), ...shown.filter(far).reverse()]) {
        const built = build(child);
        built.style.margin = `${child._place.pady ?? 0}px ${child._place.padx ?? 0}px`;
        element.append(built);
      }
      return;
    }
    element.classList.add('grid');
    // As in Tk, what is gridded later on the same place lies over what was there.
    const places = new Map();
    let nextRow = 0;
    for (const child of shown) {
      const place = child._place;
      const row = Number(place.row ?? nextRow);
      const column = Number(place.column ?? 0);
      nextRow = Math.max(nextRow, row + Number(place.rowspan ?? 1));
      places.set(`${row},${column}`, { child, row, column });
    }
    for (const { child, row, column } of places.values()) {
      const place = child._place;
      const built = build(child);
      built.style.gridRow = `${row + 1} / span ${place.rowspan ?? 1}`;
      built.style.gridColumn = `${column + 1} / span ${place.columnspan ?? 1}`;
      const { across, down } = STICKY(place.sticky);
      built.style.justifySelf = across;
      built.style.alignSelf = down;
      if (place.padx || place.pady) built.style.margin = `${place.pady ?? 0}px ${place.padx ?? 0}px`;
      element.append(built);
    }
  }

  // ------------------------------------------------------------------ menus

  function closeMenus() {
    openMenu?.remove();
    openMenu = null;
  }

  function menuList(menu, onDone) {
    const list = document.createElement('ul');
    list.className = 'menu';
    list.setAttribute('role', 'menu');
    for (const entry of menu._entries) {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('role', 'menuitem');
      const label = Array.isArray(entry.label) ? entry.label.join(' ') : String(entry.label ?? '');
      button.textContent = translate(label);
      if (entry.fg) button.style.color = colour(entry.fg);
      applyFont(button, menu._options.font);
      if (entry.state === 'disabled') button.disabled = true;
      item.append(button);
      if (entry.type === 'cascade') {
        button.classList.add('cascade');
        button.addEventListener('click', (event) => {
          event.stopPropagation();
          const open = item.querySelector(':scope > ul');
          for (const other of list.querySelectorAll('ul')) other.remove();
          if (!open) item.append(menuList(entry.menu, onDone));
        });
      } else
        button.addEventListener('click', (event) => {
          event.stopPropagation();
          onDone();
          choose(entry);
        });
      list.append(item);
    }
    return list;
  }

  function popup(menu, anchor) {
    closeMenus();
    const list = menuList(menu, closeMenus);
    document.body.append(list);
    const at = anchor.getBoundingClientRect();
    const size = list.getBoundingClientRect();
    list.style.left = `${Math.max(4, Math.min(at.left, window.innerWidth - size.width - 4))}px`;
    list.style.top = `${Math.max(4, Math.min(at.bottom, window.innerHeight - size.height - 4))}px`;
    openMenu = list;
  }

  document.addEventListener('pointerdown', (event) => {
    if (openMenu && !openMenu.contains(event.target)) closeMenus();
  });

  return {
    popup,
    closeMenus,
    get menuOpen() {
      return openMenu !== null;
    },
    /** The main window: everything gridded or packed in the root. */
    main(container) {
      const window_ = document.createElement('div');
      window_.className = 'window-body';
      arrange(window_, game().tk.root);
      container.replaceChildren(window_);
      return window_;
    },
    /** One of the original's extra windows. */
    contents(container, toplevel) {
      const body = document.createElement('div');
      body.className = 'window-body';
      arrange(body, toplevel);
      container.replaceChildren(body);
      return body;
    },
  };
}
