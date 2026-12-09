// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The browser's keys as the Archimedes keyboard's: KeyboardEvent.code (the physical key, whatever the layout) to the internal
// key number that INKEY(-n-1) and OS_Byte 121 report. The game's own defaults are Z (97) left, X (66) right, the apostrophe key
// (79) up, slash (104) down, Return (73) fire; the others are the Archimedes' table, so that a key defined in the menus is a
// distinct number and is kept in the Config file as the original keeps it.

export const KEY_NUMBERS = {
  KeyQ: 0x10, KeyW: 0x21, KeyE: 0x22, KeyR: 0x33, KeyT: 0x23, KeyY: 0x44, KeyU: 0x35, KeyI: 0x25, KeyO: 0x36, KeyP: 0x37,
  KeyA: 0x41, KeyS: 0x51, KeyD: 0x32, KeyF: 0x43, KeyG: 0x53, KeyH: 0x54, KeyJ: 0x45, KeyK: 0x46, KeyL: 0x56,
  KeyZ: 0x61, KeyX: 0x42, KeyC: 0x52, KeyV: 0x63, KeyB: 0x64, KeyN: 0x55, KeyM: 0x65,
  Digit1: 0x30, Digit2: 0x31, Digit3: 0x11, Digit4: 0x12, Digit5: 0x13, Digit6: 0x34, Digit7: 0x24, Digit8: 0x15, Digit9: 0x26, Digit0: 0x27,
  Numpad1: 0x30, Numpad2: 0x31, Numpad3: 0x11, Numpad4: 0x12, Numpad5: 0x13, Numpad6: 0x34, Numpad7: 0x24, Numpad8: 0x15, Numpad9: 0x26, Numpad0: 0x27,
  Space: 0x62, Enter: 0x49, NumpadEnter: 0x49, Escape: 0x70,
  Quote: 0x4f, Slash: 0x68, Semicolon: 0x57, Comma: 0x66, Period: 0x67, Minus: 0x17, Backspace: 0x59,
  ArrowLeft: 0x19, ArrowRight: 0x79, ArrowUp: 0x39, ArrowDown: 0x29,
};

// the arrow keys also act as the controls as they are defined at the moment (a player who has not redefined them has Z, X,
// the apostrophe key and slash): the key number is the variable's byte EOR &FF
export const ARROW_ALIAS = { ArrowLeft: 'leftkey', ArrowRight: 'rightkey', ArrowUp: 'upkey', ArrowDown: 'downkey' };

// the character the key puts in the key buffer, as OS_Byte 129 reports it: the one the key types, Return 13, Backspace 127;
// none for the keys with no character (arrows, shift, ...) and none with Control or Alt held
export function asciiOf(e) {
  if (e.ctrlKey || e.altKey || e.metaKey) return undefined;
  if (e.key === 'Enter') return 13;
  if (e.key === 'Backspace') return 127;
  if (e.key.length === 1) { const c = e.key.charCodeAt(0); return c < 128 ? c : undefined; }
  return undefined;
}
