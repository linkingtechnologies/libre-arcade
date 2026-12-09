// SPDX-License-Identifier: GPL-3.0-or-later
// Touch editing for ONOFF's level editor. Libre Arcade addition, not
// part of the game. The authors' editor listens to mouse events only
// (mousedown, mousemove, mouseup, dblclick, shift-click), so on a touch
// screen it could not drag or resize anything. While the editor is on
// screen, this file turns a finger into the mouse events the editor reads,
// dispatched on the game's document:
//
// - touch down, move, up  ->  mousedown (left button), mousemove, mouseup;
//   the editor then moves and resizes exactly as it does for a mouse;
// - two quick taps on one item  ->  dblclick (switches the item's layer);
// - Level, Remove arms the next click or tap on an item as a shift-click
//   (removes it). A mouse user can arm it too; shift-click still works.
//
// Only the first finger is followed. The browser's own mouse emulation for
// touch is suppressed (preventDefault on pointerdown), and a native
// dblclick that follows a touch is dropped, so nothing happens twice.
// See specs/design.md, "Level editor".
(function () {
  const MOVE = 8; // px: a finger that moved further than this is a drag, not a tap
  const DOUBLE_MS = 400;
  const DOUBLE_PX = 30;

  const frame = document.getElementById('game');
  let armed = false;
  let finger = null; // { id, x, y, moved, target }
  let lastTap = { time: 0, x: 0, y: 0, target: null };
  let lastTouch = 0;

  const inEditor = () => {
    const la = frame.contentWindow && frame.contentWindow.LibreArcade;
    return !!la && !!la.screen && la.screen() === 'editor';
  };

  function setRemove(value) {
    armed = !!value;
    document.dispatchEvent(new CustomEvent('onoff:remove', { detail: armed }));
  }

  function mouse(doc, target, type, from, extra) {
    const win = doc.defaultView;
    target.dispatchEvent(new win.MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      view: win,
      button: 0,
      buttons: type === 'mouseup' ? 0 : 1,
      clientX: from.clientX,
      clientY: from.clientY,
      ...extra,
    }));
  }

  function attach() {
    const doc = frame.contentDocument;
    if (!doc || doc.__editorTouch) return;
    doc.__editorTouch = true;

    doc.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      lastTouch = Date.now();
      if (!e.isPrimary || !inEditor()) return;
      e.preventDefault();
      finger = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, target: e.target };
      mouse(doc, e.target, 'mousedown', e);
    }, true);

    doc.addEventListener('pointermove', (e) => {
      if (!finger || e.pointerId !== finger.id) return;
      e.preventDefault();
      if (Math.hypot(e.clientX - finger.x, e.clientY - finger.y) > MOVE) finger.moved = true;
      mouse(doc, doc, 'mousemove', e);
    }, true);

    const end = (e) => {
      if (!finger || e.pointerId !== finger.id) return;
      const { moved, target } = finger;
      finger = null;
      mouse(doc, doc, 'mouseup', e);
      if (e.type !== 'pointerup' || moved) return;
      const now = Date.now();
      const again = now - lastTap.time < DOUBLE_MS && lastTap.target === target &&
        Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < DOUBLE_PX;
      if (again) {
        lastTap = { time: 0, x: 0, y: 0, target: null };
        mouse(doc, target, 'dblclick', e, { detail: 2 });
      } else {
        lastTap = { time: now, x: e.clientX, y: e.clientY, target };
      }
    };
    doc.addEventListener('pointerup', end, true);
    doc.addEventListener('pointercancel', end, true);

    // The browser's own double-tap (it may send one) would switch the layer a
    // second time: drop a real dblclick that follows a touch.
    doc.addEventListener('dblclick', (e) => {
      if (e.isTrusted && Date.now() - lastTouch < 1000) e.stopImmediatePropagation();
    }, true);

    // Level, Remove: the next click or tap on an item is a shift-click.
    doc.addEventListener('click', (e) => {
      if (!armed || !e.isTrusted || e.shiftKey || !inEditor()) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      setRemove(false);
      mouse(doc, e.target, 'click', e, { shiftKey: true, buttons: 0 });
    }, true);
  }

  globalThis.ONEditorTouch = { setRemove, get armed() { return armed; } };
  frame.addEventListener('load', attach);
  if (frame.contentDocument && frame.contentDocument.readyState === 'complete') attach();
})();
