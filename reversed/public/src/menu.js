// Menu, instructions, credits and the Italian/English switch for Reversed.
// Not part of upstream. The game runs unchanged in the frame #game
// (original/index.html, same origin); this file reaches into it only to:
// - translate its text: the title screen's three DOM strings, and the level
//   names, tips and ending it paints on a canvas (by wrapping fillText and
//   measureText on that one canvas context);
// - repaint the current level after a language switch, replaying the coin
//   flips paintLevel() used so the background pattern stays the same;
// - turn the music on and off, and resume the music's AudioContext on the
//   first click or key press (upstream creates it before any user gesture,
//   which browsers now start suspended);
// - send focus back to the game after a menu or dialog, so Space works.
// See specs/design.md.
(function () {
  const I18N = globalThis.RVI18N;
  let lang = 'en';

  const t = (key) => I18N[lang][key] ?? I18N.en[key] ?? key;
  const frame = document.getElementById('game');
  const bar = document.querySelector('.toolbar');
  const langBtn = document.getElementById('langBtn');
  const musicBtn = document.getElementById('musicBtn');
  const helpDialog = document.getElementById('helpDialog');
  const creditsDialog = document.getElementById('creditsDialog');

  // The exact lines paintEnding() writes (paint-ending.js), and the prefix
  // paintLevel() puts before each tip (paint.js).
  const ENDING = ["You've beat the game,", 'ASCII person.', 'But your princess is', 'in another castle.'];
  const PROTIP = 'PROTIP: ';

  let game = null; // the hooked game window and its helpers
  const hooked = new WeakSet(); // documents: the frame's window object survives a reload

  // Canvas text in the current language. Upstream's own lists (levelNames,
  // tutorials) are the keys, so English is always exactly upstream's text.
  function canvasText(w, text) {
    if (lang === 'en' || typeof text !== 'string') return text;
    const it = I18N.it;
    for (let i = 1; i < w.levelNames.length; i++) {
      if (w.levelNames[i] && text === '"' + w.levelNames[i] + '"') return '"' + it.levelNames[i] + '"';
      if (w.tutorials[i] && text === PROTIP + w.tutorials[i]) return it.protip + it.tutorials[i];
    }
    const line = ENDING.indexOf(text);
    return line >= 0 ? it.ending[line] : text;
  }

  function hook(w) {
    if (!w || !w.canvas || !w.paintLevel || hooked.has(w.document)) return;
    const doc = w.document;
    hooked.add(doc);

    const ctx = w.canvas; // paint.js: the 2D context of the level layer
    const fillText = ctx.fillText;
    const measureText = ctx.measureText;
    ctx.fillText = function (text, ...rest) { return fillText.call(this, canvasText(w, text), ...rest); };
    ctx.measureText = function (text) { return measureText.call(this, canvasText(w, text)); };

    const coin = w.coin;
    const paintLevel = w.paintLevel;
    let flips = [];
    let replay = null;
    w.coin = function () {
      if (replay) return replay.length ? replay.shift() : coin();
      const flip = coin();
      flips.push(flip);
      return flip;
    };
    w.paintLevel = function (n) {
      if (!replay) flips = [];
      return paintLevel.call(this, n);
    };

    const label = doc.querySelector('label[for="m"]');
    const starring = w.$t.querySelector('i');
    const hero = w.$t.querySelectorAll('b')[1];
    const english = {
      newGameButton: w.$s.textContent,
      starring: starring.textContent,
      hero: hero.textContent,
      musicLabel: label.textContent,
    };

    game = {
      w,
      translate() {
        const pick = (key) => (lang === 'en' ? english[key] : I18N[lang][key]);
        w.$s.textContent = pick('newGameButton');
        starring.textContent = pick('starring');
        hero.textContent = pick('hero');
        label.textContent = pick('musicLabel');
        if (w.currentLevel === undefined) return;
        replay = flips.slice();
        try {
          w.paintLevel(w.currentLevel);
          if (w.currentLevel === w.levels.length - 1) w.paintEnding();
        } finally {
          replay = null;
        }
      },
    };

    const resume = () => {
      const ac = w.audioContext;
      if (ac && ac.state === 'suspended') ac.resume();
    };
    ['pointerdown', 'touchstart', 'keydown'].forEach((type) => doc.addEventListener(type, resume, true));

    // No music on phones and tablets, or without Web Audio (music.js).
    musicBtn.hidden = !w.audioContext;
    w.$m.addEventListener('change', syncMusic);
    syncMusic();

    game.translate();
  }

  function syncMusic() {
    if (game) musicBtn.setAttribute('aria-pressed', String(!!game.w.enableMusic));
  }

  function tryHook() {
    try {
      hook(frame.contentWindow);
    } catch {
      // Not loaded yet (or not same-origin): the load event tries again.
    }
  }

  function focusGame() {
    if (!document.querySelector('dialog[open]')) frame.contentWindow.focus();
  }

  function applyI18n() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    langBtn.textContent = lang === 'en' ? 'IT' : 'EN';
    if (game) game.translate();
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
    game = null;
    // Upstream has no way back to the title screen but a reload.
    frame.contentWindow.location.reload();
    frame.focus();
  });
  musicBtn.addEventListener('click', () => {
    closeMenus();
    if (!game) return;
    game.w.enableMusic = !game.w.enableMusic;
    game.w.$m.checked = game.w.enableMusic;
    syncMusic();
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

  // Space pressed while the toolbar page itself has focus (nothing in it
  // selected): hand it to the game as upstream's own Space handler would.
  document.addEventListener('keyup', (e) => {
    if (e.code !== 'Space' || e.target !== document.body || !game) return;
    if (document.querySelector('dialog[open]')) return;
    e.preventDefault();
    game.w.flipGravity();
    focusGame();
  });
  document.addEventListener('pointerdown', () => {
    const ac = game && game.w.audioContext;
    if (ac && ac.state === 'suspended') ac.resume();
  }, true);

  frame.addEventListener('load', () => {
    tryHook();
    focusGame();
  });
  window.addEventListener('resize', fitFrame);
  fitFrame();
  applyI18n();
  tryHook();
})();
