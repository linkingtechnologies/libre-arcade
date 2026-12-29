// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Touch controls, turned into the same key presses and releases the game gets
// from a keyboard. Two ways: the four buttons, or a finger slid on the field.

const SLIDE = 14; // CSS pixels before a slide counts
const DIRECTIONS = ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"];

// Which way a finger went from where it rested; null while too close.
export function direction(dx, dy, threshold = SLIDE) {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "ArrowRight" : "ArrowLeft";
  return dy > 0 ? "ArrowDown" : "ArrowUp";
}

// The direction held by one finger. The new key goes down before the old one
// comes up: the game stops only on the release of the last key pressed.
function holder(keys, id) {
  let held = null;
  return (next) => {
    if (next === held) return;
    if (next) keys.press(`${id} ${next}`, next);
    if (held) keys.release(`${id} ${held}`);
    held = next;
  };
}

// keys: { press(id, key), release(id), waiting() }
export function bindField(element, keys) {
  const fingers = new Map();

  element.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    element.setPointerCapture(event.pointerId);
    // On a screen that waits for a key, a tap is that key.
    if (keys.waiting()) {
      keys.press(`tap ${event.pointerId}`, "Tap");
      keys.release(`tap ${event.pointerId}`);
      return;
    }
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY, hold: holder(keys, event.pointerId) });
  });

  element.addEventListener("pointermove", (event) => {
    const finger = fingers.get(event.pointerId);
    if (!finger) return;
    const next = direction(event.clientX - finger.x, event.clientY - finger.y);
    if (!next) return;
    // The resting point follows the finger, so that a turn needs a short slide.
    finger.x = event.clientX;
    finger.y = event.clientY;
    finger.hold(next);
  });

  const end = (event) => {
    fingers.get(event.pointerId)?.hold(null);
    fingers.delete(event.pointerId);
  };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) element.addEventListener(type, end);
}

export function bindPad(element, keys) {
  const fingers = new Map();
  const under = (event) => {
    const button = element.ownerDocument.elementFromPoint(event.clientX, event.clientY)?.closest("[data-key]");
    return button && element.contains(button) && DIRECTIONS.includes(button.dataset.key) ? button.dataset.key : null;
  };

  element.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    element.setPointerCapture(event.pointerId);
    const hold = holder(keys, `pad ${event.pointerId}`);
    fingers.set(event.pointerId, hold);
    hold(under(event));
  });
  element.addEventListener("pointermove", (event) => {
    const hold = fingers.get(event.pointerId);
    const next = hold && under(event);
    if (next) hold(next);
  });
  const end = (event) => {
    fingers.get(event.pointerId)?.(null);
    fingers.delete(event.pointerId);
  };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) element.addEventListener(type, end);
  element.addEventListener("contextmenu", (event) => event.preventDefault());
}
