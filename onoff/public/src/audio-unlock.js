// SPDX-License-Identifier: GPL-3.0-or-later
// Libre Arcade addition, not part of ONOFF. Loaded by game.html before the
// original game's modules.
//
// The original creates its AudioContext as soon as it loads
// (original/src/sound.js) and starts the music at once. Browsers keep a
// context made before any tap or key press suspended, and resume it only
// when asked to after one; the original never asks. Chrome resumes it by
// itself after a real key press in the game page (seen in testing); no other
// browser was checked. The touch buttons and the keys handed
// over by the toolbar page are not key presses in the game page, so the
// music could stay silent. This file records the contexts the game creates
// and resumes them after a real tap, click or key press, in the game page
// or (through LibreArcade.resumeAudio) in the toolbar page around it.
// Nothing is played that the game did not start, and no sound changes.
// See specs/design.md, "Audio unlock".
(function () {
  const LA = (window.LibreArcade = window.LibreArcade || {});
  const Native = window.AudioContext || window.webkitAudioContext;
  const contexts = [];

  LA.resumeAudio = function () {
    for (const context of contexts) {
      // "interrupted": Safari, after a phone call or another app's audio.
      if (context.state === 'suspended' || context.state === 'interrupted') {
        context.resume().catch(() => {});
      }
    }
  };

  if (!Native) return;
  window.AudioContext = class AudioContext extends Native {
    constructor(...args) {
      super(...args);
      contexts.push(this);
    }
  };

  const onGesture = (event) => {
    if (event.isTrusted) LA.resumeAudio();
  };
  for (const type of ['pointerdown', 'touchend', 'mousedown', 'keydown']) {
    document.addEventListener(type, onGesture, { capture: true, passive: true });
  }
})();
