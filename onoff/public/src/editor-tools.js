// SPDX-License-Identifier: GPL-3.0-or-later
// The Level menu: the level editor's commands, level files and share links
// Libre Arcade addition, not part of the game.
//
// - Editor commands (Add platform, Add spikes, Play, Back) send the editor
//   the same key events a keyboard does (P, S with U/D/L/R, G, Esc), so
//   the authors' editor runs them itself. They exist for touch screens,
//   which have no keys, and as a menu for everyone.
// - Export, Import and Share use the editor registered by the derived
//   editor (src/editor-fixed.js): export is JSON.stringify of
//   the editor, the authors' own serialisation; import fills it through its
//   own level setter. A level being played from a ?level= link can be
//   exported and shared too. Nothing is stored in the browser.
// - Without import maps (the derived editor not loaded) the editor still
//   works as in the original; the export, import and command items are off
//   and the menu says why.
// See specs/design.md, "Level editor".
(function () {
  const I18N = globalThis.ONI18N;
  const Level = globalThis.ONLevelFile;
  const Touch = globalThis.ONEditorTouch;

  const frame = document.getElementById('game');
  const menu = document.getElementById('levelMenu');
  const note = document.getElementById('levelNote');
  const fileInput = document.getElementById('levelFile');
  const shareDialog = document.getElementById('shareDialog');
  const shareLink = document.getElementById('shareLink');
  const copyStatus = document.getElementById('copyStatus');
  const errorDialog = document.getElementById('importErrorDialog');
  const errorText = document.getElementById('importErrorText');
  const editorDialog = document.getElementById('editorDialog');
  const actions = {};
  document.querySelectorAll('[data-action]').forEach((button) => {
    (actions[button.dataset.action] = actions[button.dataset.action] || []).push(button);
  });

  const t = (key) => {
    const lang = document.documentElement.lang === 'it' ? 'it' : 'en';
    return I18N[lang][key] ?? I18N.en[key] ?? key;
  };
  const la = () => frame.contentWindow && frame.contentWindow.LibreArcade;
  const screen = () => (la() && la().screen ? la().screen() : 'loading');
  const editor = () => (la() && la().editor) || null;

  // The level on screen as text: the editor's own export, or the ?level=
  // text of a level being played from a link.
  function levelText() {
    if (screen() === 'editor' && editor()) return JSON.stringify(editor());
    if (screen() === 'play') {
      const text = new URL(frame.contentWindow.location.href).searchParams.get('level');
      if (text) return text;
    }
    return null;
  }

  function enable(name, on) {
    for (const button of actions[name] || []) button.disabled = !on;
  }

  function update() {
    const bridge = !!editor();
    const inEditor = bridge && screen() === 'editor';
    enable('openEditor', bridge && !inEditor);
    for (const name of ['addPlatform', 'spike', 'remove', 'play', 'back']) enable(name, inEditor);
    enable('import', bridge);
    const text = bridge || screen() === 'play' ? levelText() : null;
    enable('export', text !== null);
    enable('share', text !== null);
    // Say why, once the game page is up and the derived editor is missing.
    note.hidden = bridge || screen() === 'loading';
    if (!inEditor && Touch.armed) Touch.setRemove(false);
  }

  function key(type, value) {
    const doc = frame.contentDocument;
    if (doc) doc.dispatchEvent(new KeyboardEvent(type, { key: value, bubbles: true, cancelable: true }));
  }
  const press = (value) => { key('keydown', value); key('keyup', value); };
  const DIRECTION_KEYS = { u: 'u', d: 'd', l: 'l', r: 'r' };

  function afterAction() {
    menu.removeAttribute('open');
    if (!document.querySelector('dialog[open]') && frame.contentWindow) frame.contentWindow.focus();
  }

  function open(dialog) {
    document.querySelectorAll('.toolbarMenu[open]').forEach((d) => d.removeAttribute('open'));
    dialog.showModal();
  }

  function fail(problem, n) {
    errorText.textContent = t('problem' + problem[0].toUpperCase() + problem.slice(1)).replace('{n}', n);
    open(errorDialog);
  }

  async function importFile(file) {
    if (!file || !editor()) return;
    if (file.size > Level.MAX_BYTES) return fail('big');
    const result = Level.parse(await file.text());
    if (!result.ok) return fail(result.problem, result.n);
    const ed = editor();
    ed.levels = [result.level];
    if (screen() !== 'editor') ed.game.state = 'edit';
    ed.level = 0;
    afterAction();
    update();
  }

  function exportFile() {
    const text = levelText();
    if (text === null) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    link.download = Level.FILE_NAME;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    afterAction();
  }

  function share() {
    const text = levelText();
    if (text === null) return;
    shareLink.value = Level.shareLink(location.href, text);
    copyStatus.textContent = '';
    open(shareDialog);
    shareLink.select();
  }

  async function copyLink() {
    shareLink.select();
    try {
      await navigator.clipboard.writeText(shareLink.value);
      copyStatus.textContent = t('copied');
    } catch {
      let done = false;
      try { done = document.execCommand('copy'); } catch { /* the message below says what to do */ }
      copyStatus.textContent = done ? t('copied') : t('copyFailed');
    }
  }

  const handlers = {
    openEditor() {
      if (editor()) editor().game.state = 'edit';
      afterAction();
      update();
    },
    addPlatform() { press('p'); afterAction(); },
    spike(button) {
      key('keydown', 's');
      press(DIRECTION_KEYS[button.dataset.dir]);
      key('keyup', 's');
      afterAction();
    },
    remove() {
      Touch.setRemove(!Touch.armed);
      afterAction();
    },
    play() { press('g'); afterAction(); },
    back() { press('Escape'); afterAction(); },
    editorHelp() { open(editorDialog); },
    import() { fileInput.click(); },
    export: exportFile,
    share,
  };
  for (const [name, buttons] of Object.entries(actions)) {
    for (const button of buttons) button.addEventListener('click', () => handlers[name](button));
  }
  document.getElementById('copyLinkBtn').addEventListener('click', copyLink);
  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    importFile(file);
  });
  document.addEventListener('onoff:remove', (e) => {
    for (const button of actions.remove) button.setAttribute('aria-pressed', String(e.detail));
  });

  // The menu follows the screen the game shows (its hidden attributes).
  let observer = null;
  function watch() {
    const doc = frame.contentDocument;
    if (!doc || !doc.body) return;
    if (observer) observer.disconnect();
    observer = new MutationObserver(update);
    observer.observe(doc.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
    update();
  }
  frame.addEventListener('load', watch);
  menu.addEventListener('toggle', update);
  watch();
})();
