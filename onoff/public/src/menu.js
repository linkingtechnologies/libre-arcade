// SPDX-License-Identifier: GPL-3.0-or-later
// Toolbar, instructions, credits and the Italian/English switch for ONOFF.
// Libre Arcade addition, not part of the game. The game runs unchanged in
// the frame #game (game.html, same origin); this file only:
// - restarts it from the title screen (Game, New game);
// - keeps keyboard focus in the game after a menu or dialog, and hands it
//   the keys pressed while the toolbar page itself has focus;
// - lets the game's sound start after a real tap, click or key press on
//   this page (src/audio-unlock.js in the game page does the resuming).
// See specs/design.md.
(function () {
  const I18N = globalThis.ONI18N;
  let lang = 'en';

  const t = (key) => I18N[lang][key] ?? I18N.en[key] ?? key;
  const frame = document.getElementById('game');
  const bar = document.querySelector('.toolbar');
  const langBtn = document.getElementById('langBtn');
  const helpDialog = document.getElementById('helpDialog');
  const creditsDialog = document.getElementById('creditsDialog');

  // Keys the original reads (src/keys.js, index.js, title.js, controls.js,
  // editor.js); only these are handed over from the toolbar page.
  const GAME_KEYS = new Set(['w', 'a', 's', 'd', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Escape',
    'p', 'c', 'u', 'l', 'r', 'h', 'g']);

  function focusGame() {
    if (!document.querySelector('dialog[open]')) frame.contentWindow.focus();
  }

  function applyI18n() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    langBtn.textContent = lang === 'en' ? 'IT' : 'EN';
    document.dispatchEvent(new Event('onoff:language'));
  }

  function closeMenus() {
    document.querySelectorAll('.toolbarMenu[open]').forEach((d) => d.removeAttribute('open'));
  }

  function openDialog(dialog) {
    closeMenus();
    dialog.showModal();
  }

  function fitFrame() {
    document.documentElement.style.setProperty('--bar', bar.getBoundingClientRect().height + 'px');
  }

  document.querySelectorAll('dialog').forEach((dialog) => {
    dialog.querySelector('.close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', focusGame);
  });

  document.getElementById('newBtn').addEventListener('click', () => {
    closeMenus();
    // The original has no way back to the title from inside a level but a
    // reload; game.html without ?level= also leaves a shared level.
    frame.contentWindow.location.replace(new URL('game.html', location.href).href);
    focusGame();
  });
  document.getElementById('helpBtn').addEventListener('click', () => openDialog(helpDialog));
  document.getElementById('creditsBtn').addEventListener('click', () => openDialog(creditsDialog));
  langBtn.addEventListener('click', () => {
    lang = lang === 'en' ? 'it' : 'en';
    applyI18n();
    focusGame();
  });
  // Opening one menu closes the other.
  document.querySelectorAll('.toolbarMenu').forEach((menu) => {
    menu.addEventListener('toggle', () => {
      if (!menu.open) return;
      document.querySelectorAll('.toolbarMenu[open]').forEach((d) => { if (d !== menu) d.removeAttribute('open'); });
    });
  });

  // A key pressed while the toolbar page itself has focus (nothing in it
  // selected): pass it to the game, which listens on its document.
  function forward(e) {
    if (e.target !== document.body || document.querySelector('dialog[open]')) return;
    if (!GAME_KEYS.has(e.key)) return;
    e.preventDefault();
    const doc = frame.contentDocument;
    if (doc) doc.dispatchEvent(new KeyboardEvent(e.type, { key: e.key, code: e.code, bubbles: true, cancelable: true }));
    if (e.type === 'keyup') focusGame();
  }
  document.addEventListener('keydown', forward);
  document.addEventListener('keyup', forward);

  // A real gesture on this page lets the game's AudioContext resume: the
  // touch buttons and the keys handed over above are not gestures in the
  // game page itself.
  const resumeAudio = (e) => {
    const la = e.isTrusted && frame.contentWindow && frame.contentWindow.LibreArcade;
    if (la && la.resumeAudio) la.resumeAudio();
  };
  for (const type of ['pointerdown', 'touchend', 'mousedown', 'keydown']) {
    document.addEventListener(type, resumeAudio, { capture: true, passive: true });
  }

  // A link made by the original game or by Level, Share link carries the
  // level in the address (?level=...): hand it, and anything else after the
  // ?, to the game, as the original read it from its own address.
  if (location.search) frame.src = 'game.html' + location.search;

  frame.addEventListener('load', focusGame);
  window.addEventListener('resize', fitFrame);
  fitFrame();
  applyI18n();
})();
