// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The page's own words in English and Italian, as the collection's other pages have them. The game itself draws no
// text, so its pictures do not depend on the language. The help and the credits are written in both languages in
// index.html (data-lang blocks); everything shorter is here.

export const LANGS = ["en", "it"];

export const TEXT = {
  en: {
    canvasLabel: "Caph: draw objects with the mouse or a finger",
    loading: "Loading…",
    controlsLabel: "Game controls", penLabel: "Pen", gameLabel: "Game", editorLabel: "Editor",
    solid: "Solid", solidTitle: "Solid object (A)",
    rope: "Rope", ropeTitle: "Rope (S)",
    bend: "Bend", bendTitle: "Bendable wire (B)",
    undo: "Undo", undoTitle: "Delete the last object (D or Esc)",
    time: "Time", timeTitle: "Stop or restart time (T)",
    restart: "Restart", restartTitle: "Reload the level (R)",
    prev: "Prev", prevTitle: "Previous level (M)",
    next: "Next", nextTitle: "Next level (N)",
    edit: "Edit", editTitle: "Level editor on or off (P)",
    tilt: "Tilt", tiltTitle: "The pencil tilts as it follows the pointer, on or off (U)",
    help: "Help", credits: "Credits", close: "Close",
    move: "Move", moveTitle: "While on, presses pick objects up and move them (the right mouse button does the same)",
    fixed: "Fixed", fixedTitle: "Motionless object (C)",
    phantom: "Phantom", phantomTitle: "Phantom object (X), coloured with 1, 2, 3",
    fly: "Fly", flyTitle: "Flying object (F)",
    red: "Red", redTitle: "Phantom red (1)",
    green: "Green", greenTitle: "Phantom green (2)",
    blue: "Blue", blueTitle: "Phantom blue (3)",
    player: "Player", playerTitle: "Player flag, red (4)",
    target: "Target", targetTitle: "Target flag, green (5)",
    loop: "Loop", loopTitle: "Loop flag, ropes only (L)",
    back: "Back", backTitle: "Background object flag (G)",
    noLink: "No link", noLinkTitle: "Do not link the object (H)",
    erase: "Erase all", eraseTitle: "Erase everything (E)",
    level: "Level", timeStopped: "time stopped", editMode: "edit mode",
    penSolid: "solid", penRope: "rope", penBend: "bendable", penFixed: "motionless", penPhantom: "phantom",
    penFly: "flying",
  },
  it: {
    canvasLabel: "Caph: disegna oggetti con il mouse o con un dito",
    loading: "Caricamento…",
    controlsLabel: "Comandi di gioco", penLabel: "Penna", gameLabel: "Gioco", editorLabel: "Editor",
    solid: "Solido", solidTitle: "Oggetto solido (A)",
    rope: "Corda", ropeTitle: "Corda (S)",
    bend: "Filo", bendTitle: "Filo pieghevole (B)",
    undo: "Annulla", undoTitle: "Cancella l’ultimo oggetto (D o Esc)",
    time: "Tempo", timeTitle: "Ferma o riavvia il tempo (T)",
    restart: "Ricomincia", restartTitle: "Ricarica il livello (R)",
    prev: "Prec.", prevTitle: "Livello precedente (M)",
    next: "Succ.", nextTitle: "Livello successivo (N)",
    edit: "Editor", editTitle: "Editor dei livelli sì o no (P)",
    tilt: "Inclina", tiltTitle: "La matita si inclina seguendo il puntatore, sì o no (U)",
    help: "Aiuto", credits: "Crediti", close: "Chiudi",
    move: "Sposta", moveTitle: "Quando è attivo, premere afferra gli oggetti e li sposta (come il tasto destro del mouse)",
    fixed: "Immobile", fixedTitle: "Oggetto immobile (C)",
    phantom: "Fantasma", phantomTitle: "Oggetto fantasma (X), colorato con 1, 2, 3",
    fly: "Volante", flyTitle: "Oggetto volante (F)",
    red: "Rosso", redTitle: "Fantasma rosso (1)",
    green: "Verde", greenTitle: "Fantasma verde (2)",
    blue: "Blu", blueTitle: "Fantasma blu (3)",
    player: "Giocatore", playerTitle: "Bandiera del giocatore, rossa (4)",
    target: "Obiettivo", targetTitle: "Bandiera dell’obiettivo, verde (5)",
    loop: "Anello", loopTitle: "Bandiera anello, solo per le corde (L)",
    back: "Sfondo", backTitle: "Bandiera oggetto di sfondo (G)",
    noLink: "Non legare", noLinkTitle: "Non legare l’oggetto (H)",
    erase: "Cancella tutto", eraseTitle: "Cancella tutto (E)",
    level: "Livello", timeStopped: "tempo fermo", editMode: "editor",
    penSolid: "solido", penRope: "corda", penBend: "pieghevole", penFixed: "immobile", penPhantom: "fantasma",
    penFly: "volante",
  },
};

// A language chosen before wins; otherwise the first of the browser's languages that the page has, else English.
export function pickLanguage(stored, browserLanguages) {
  if (LANGS.includes(stored)) return stored;
  for (const l of browserLanguages ?? []) {
    const code = String(l || "").toLowerCase().slice(0, 2);
    if (LANGS.includes(code)) return code;
  }
  return "en";
}

// Puts one language's words into the page: text, titles, labels, and the help and credits blocks.
export function applyLanguage(doc, lang) {
  const t = TEXT[lang];
  doc.documentElement.lang = lang;
  for (const el of doc.querySelectorAll("[data-i18n]")) el.textContent = t[el.dataset.i18n];
  for (const el of doc.querySelectorAll("[data-i18n-title]")) el.title = t[el.dataset.i18nTitle];
  for (const el of doc.querySelectorAll("[data-i18n-aria]")) el.setAttribute("aria-label", t[el.dataset.i18nAria]);
  for (const el of doc.querySelectorAll("[data-lang]")) el.hidden = el.dataset.lang !== lang;
}
