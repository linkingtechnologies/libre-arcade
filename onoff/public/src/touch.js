// SPDX-License-Identifier: GPL-3.0-or-later
// Touch buttons for ONOFF. Libre Arcade addition, not part
// of the game. The original needs a keyboard (or a gamepad); on a touch
// screen this file shows four buttons that send the game the same key
// events a keyboard would, so the unmodified game reads them as keys.
//
// - In play: ◀ ▶ (Left and Right arrows), ◐ (Space, switch layer), ▲ (Up
//   arrow, jump). On the menu screens (title, controls, editor, the final
//   screen): ▲ ▼, Esc and OK (Enter). The key is chosen when a finger
//   lands, from the screen the game shows at that moment, and released
//   with the same finger, so a button never leaves a key stuck when its
//   role changes.
// - Multi-touch: every finger is followed on its own (pointer events), so
//   walking, jumping and switching work together. No auto-repeat: one tap
//   of ◐ is one switch, like one press of Space.
// - Placement: outside the 16:10 picture when the screen leaves room for
//   buttons at least MIN px wide (below it in portrait, beside it in
//   landscape), translucent over its bottom corners otherwise. The picture
//   is never stretched: the game keeps its own 768 x 480 viewBox.
// - The buttons show on devices with a coarse pointer, or after the first
//   touch anywhere on the page.
// See specs/design.md, "Touch controls".
(function () {
  const I18N = globalThis.ONI18N;
  const MIN = 48; // px: smallest button worth placing outside the picture
  const MAX = 88;
  const MARGIN = 12;
  const GAP = 12;
  const RATIO = 768 / 480;

  const ROLES = {
    play: [
      { key: 'ArrowLeft', label: '◀', aria: 'touchLeft' },
      { key: 'ArrowRight', label: '▶', aria: 'touchRight' },
      { key: ' ', label: '◐', aria: 'touchToggle' },
      { key: 'ArrowUp', label: '▲', aria: 'touchJump' },
    ],
    menu: [
      { key: 'ArrowUp', label: '▲', aria: 'touchUp' },
      { key: 'ArrowDown', label: '▼', aria: 'touchDown' },
      { key: 'Escape', label: 'Esc', aria: 'touchBack' },
      { key: 'Enter', label: 'OK', aria: 'touchOk' },
    ],
  };

  const frame = document.getElementById('game');
  const bar = document.querySelector('.toolbar');
  const pad = document.getElementById('touchControls');
  const buttons = [...pad.querySelectorAll('button')];
  const coarse = matchMedia('(any-pointer: coarse)');
  let enabled = false;
  let observer = null;
  const fingers = new Map(); // pointerId -> { button, key }
  const holding = new Map(); // key -> number of fingers holding it

  const t = (key) => {
    const lang = document.documentElement.lang === 'it' ? 'it' : 'en';
    return I18N[lang][key] ?? I18N.en[key];
  };

  function screen() {
    const la = frame.contentWindow && frame.contentWindow.LibreArcade;
    return la && la.screen ? la.screen() : 'loading';
  }

  const roles = () => (screen() === 'play' ? ROLES.play : ROLES.menu);

  function label() {
    pad.dataset.screen = screen(); // the editor hides the buttons (menu.css)
    const current = roles();
    buttons.forEach((button, i) => {
      button.textContent = current[i].label;
      button.setAttribute('aria-label', t(current[i].aria));
    });
  }

  function send(type, key) {
    const doc = frame.contentDocument;
    if (doc) doc.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true }));
  }

  function press(event) {
    event.preventDefault();
    if (fingers.has(event.pointerId)) return;
    const button = event.currentTarget;
    const { key } = roles()[buttons.indexOf(button)];
    try {
      button.setPointerCapture(event.pointerId);
    } catch {
      // A synthetic pointer cannot be captured; the release still arrives.
    }
    fingers.set(event.pointerId, { button, key });
    button.classList.add('pressed');
    const count = holding.get(key) || 0;
    holding.set(key, count + 1);
    if (count === 0) send('keydown', key);
  }

  function release(event) {
    const finger = fingers.get(event.pointerId);
    if (!finger) return;
    fingers.delete(event.pointerId);
    if (![...fingers.values()].some((f) => f.button === finger.button)) finger.button.classList.remove('pressed');
    const count = holding.get(finger.key) - 1;
    if (count > 0) {
      holding.set(finger.key, count);
    } else {
      holding.delete(finger.key);
      send('keyup', finger.key);
    }
  }

  // Where the buttons go: below the picture, beside it, or over it.
  function layout() {
    if (!enabled) return;
    const top = bar.getBoundingClientRect().height;
    const width = window.innerWidth;
    const height = window.innerHeight - top;
    const gameWidth = Math.min(width, height * RATIO);
    const gameHeight = gameWidth / RATIO;
    const side = (width - gameWidth) / 2;
    const besideSize = Math.min(MAX, (side - 2 * MARGIN - GAP) / 2);
    // Below: four buttons in a row, two gaps, margins and a gap twice as
    // wide between the two pairs.
    const belowSize = Math.min(MAX, height - gameHeight - 2 * MARGIN, (width - 2 * MARGIN - 4 * GAP) / 4);
    let place = 'over';
    let size = Math.max(MIN, Math.min(72, Math.min(width, height) * 0.16, (width - 2 * MARGIN - 4 * GAP) / 4));
    if (Math.max(besideSize, belowSize) >= MIN) {
      place = belowSize >= besideSize ? 'below' : 'beside';
      size = Math.floor(Math.max(besideSize, belowSize));
    }
    document.body.dataset.touch = place;
    const style = document.documentElement.style;
    style.setProperty('--touch-size', size + 'px');
    style.setProperty('--touch-side', side + 'px');
    style.setProperty('--frame-height', gameHeight + 'px');
  }

  function enable() {
    if (enabled) return;
    enabled = true;
    pad.hidden = false;
    layout();
    label();
  }

  // The game page: no scrolling, zooming, text selection or callouts on
  // touch (the original's page allows them), and the button roles follow
  // the screen it shows (its state setter toggles hidden attributes).
  function prepareFrame() {
    const doc = frame.contentDocument;
    if (!doc || !doc.body) return; // the frame is between documents; its load event comes later
    const root = doc.documentElement.style;
    root.touchAction = 'none';
    root.overscrollBehavior = 'none';
    root.userSelect = 'none';
    root.webkitUserSelect = 'none';
    root.webkitTouchCallout = 'none';
    root.webkitTapHighlightColor = 'transparent';
    doc.addEventListener('gesturestart', (e) => e.preventDefault());
    doc.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') enable(); }, true);
    if (observer) observer.disconnect();
    observer = new MutationObserver(label);
    observer.observe(doc.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
    label();
  }

  buttons.forEach((button) => {
    button.addEventListener('pointerdown', press);
    button.addEventListener('lostpointercapture', release);
    button.addEventListener('contextmenu', (e) => e.preventDefault());
  });
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  document.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') enable(); }, true);
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('onoff:language', label);
  coarse.addEventListener('change', () => { if (coarse.matches) enable(); });
  window.addEventListener('resize', layout);
  frame.addEventListener('load', prepareFrame);
  if (frame.contentDocument && frame.contentDocument.readyState === 'complete') prepareFrame();
  if (coarse.matches) enable();
})();
