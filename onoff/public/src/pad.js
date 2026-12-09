// SPDX-License-Identifier: GPL-3.0-or-later
// Libre Arcade addition, not part of ONOFF. Loaded by
// game.html after src/fixed-step.js and before the original game's modules.
//
// The original reads gamepad 0 in a requestAnimationFrame loop
// (original/src/keys.js) that stops for good on its first frame if no pad
// is connected: a pad plugged in later, or one the browser only reports
// after its first button press (every browser does so), never works. And
// its menus answer the keyboard only. This file, without editing the game:
//
// - gives the game a stand-in pad, all buttons released, while no real pad
//   is connected, so the game's loop keeps polling and picks up a real pad
//   whenever one appears (the first connected pad takes slot 0);
// - turns pad buttons into the keys the menus read, on the menu screens
//   only: d-pad up and down are the arrows; Start, and A on the title and
//   final screens, is Enter; Back (Select) is Esc (Enter on the controls
//   screen, whose only way out is Enter). A is not Enter on the controls
//   screen, which shows the pad's buttons lighting up as they are pressed;
// - hides from the game a button that has just acted as a menu key, until
//   it is released: A pressed to start a game does not also jump.
//
// Its own loop is queued before the game's, so in every 60 Hz step the
// menu keys and the masks are settled before the game reads the pad.
// See specs/design.md, "Gamepad".
(function () {
  const LA = (window.LibreArcade = window.LibreArcade || {});
  const BUTTONS = 17; // the standard mapping
  const A = 0, BACK = 8, START = 9, UP = 12, DOWN = 13;
  const RELEASED = Object.freeze({ pressed: false, touched: false, value: 0 });

  const native = typeof navigator.getGamepads === 'function'
    ? navigator.getGamepads.bind(navigator)
    : () => [];

  const STAND_IN = Object.freeze({
    id: 'Libre Arcade stand-in (no gamepad connected)',
    index: 0,
    connected: false,
    mapping: 'standard',
    timestamp: 0,
    axes: Object.freeze([0, 0, 0, 0]),
    buttons: Object.freeze(Array.from({ length: BUTTONS }, () => RELEASED)),
  });

  const masked = new Set(); // buttons hidden from the game until released
  const held = new Map(); // button -> the menu key it pressed
  let previous = [];

  function realPad() {
    const pads = native() || [];
    for (let i = 0; i < pads.length; i++) if (pads[i]) return pads[i];
    return null;
  }

  // Which screen the game shows, from its own DOM (the hidden attributes
  // the original's state setter maintains).
  LA.screen = function () {
    const shown = (id) => {
      const element = document.getElementById(id);
      return !!element && !element.hasAttribute('hidden');
    };
    if (shown('title')) return 'title';
    if (shown('controls')) return 'controls';
    if (shown('editor')) return 'editor';
    if (shown('game')) return shown('congrats') ? 'finished' : 'play';
    return 'loading';
  };

  function menuKey(button, screen) {
    switch (screen) {
      case 'title':
        if (button === UP) return 'ArrowUp';
        if (button === DOWN) return 'ArrowDown';
        if (button === A || button === START) return 'Enter';
        if (button === BACK) return 'Escape';
        return null;
      case 'controls':
        if (button === UP) return 'ArrowUp';
        if (button === DOWN) return 'ArrowDown';
        if (button === START || button === BACK) return 'Enter';
        return null;
      case 'finished':
        if (button === A || button === START) return 'Enter';
        if (button === BACK) return 'Escape';
        return null;
      case 'play':
      case 'editor':
        // Esc leaves a shared level and the editor; nothing else here.
        return button === BACK ? 'Escape' : null;
      default:
        return null;
    }
  }

  function key(type, value) {
    document.dispatchEvent(new KeyboardEvent(type, { key: value, bubbles: true, cancelable: true }));
  }

  requestAnimationFrame(function poll() {
    const pad = realPad();
    const now = pad ? Array.from(pad.buttons, (b) => b.pressed) : [];
    for (let i = 0; i < BUTTONS; i++) {
      if (now[i] && !previous[i]) {
        const value = menuKey(i, LA.screen());
        if (value) {
          held.set(i, value);
          masked.add(i);
          key('keydown', value);
        }
      } else if (!now[i] && previous[i]) {
        masked.delete(i);
        if (held.has(i)) {
          key('keyup', held.get(i));
          held.delete(i);
        }
      }
    }
    previous = now;
    requestAnimationFrame(poll);
  });

  function forGame(pad) {
    if (!masked.size) return pad;
    return {
      id: pad.id,
      index: pad.index,
      connected: pad.connected,
      mapping: pad.mapping,
      timestamp: pad.timestamp,
      axes: pad.axes,
      buttons: Array.from(pad.buttons, (b, i) => (masked.has(i) ? RELEASED : b)),
    };
  }

  // The game reads slot 0 only: the first real pad, or the stand-in.
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: function getGamepads() {
      const pad = realPad();
      return [pad ? forGame(pad) : STAND_IN, null, null, null];
    },
  });
})();
