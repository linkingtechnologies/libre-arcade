// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Italian and English. The game keeps drawing the English text of the C; this
// layer translates what reaches the screen. The 10x20 font has no accented
// letters here, so the in-game Italian does without them.

export const LANGUAGES = ["it", "en"];

// Every text the game draws with numbers in it, and the fixed ones.
const ITALIAN = [
  [
    /^Lives(.{3}) {3}Percent(.{3}) {3}Limit(.{3}) {3}Level(.{3}) {3}Score(.{6,})$/,
    "Vite$1   Coperto$2   Soglia$3   Livello$4   Punti$5",
  ],
  [/^Up to limit:(.{3,}) score:(.{3,})$/, "Oltre soglia:$1 punti:$2"],
  [/^ {6}limit:(.{3,}) score:(.{3,})$/, "      soglia:$1 punti:$2"],
  [/^Total score:(.{3,}) {3}now:(.{3,})$/, "Punti totali:$1   ora:$2"],
  [/^Total score:(.{3,})$/, "Punti totali:$1"],
  [/^Game Over$/, "Fine partita"],
  [/^Next Level$/, "Livello successivo"],
  [/^Loading next level$/, "Caricamento del livello"],
  [/^Press any key$/i, "Premi un tasto"],
  [/^Copyright \(C\) Jan Hubicka 1993$/, "Copyright (C) Jan Hubicka 1993"],
];

// On a touch screen there may be no key to press.
const TOUCH = [
  [/^Press any key$/i, { en: "Tap to continue", it: "Tocca per continuare" }],
];

export function translate(text, language, touch = false) {
  if (touch) for (const [pattern, to] of TOUCH) if (pattern.test(text)) return to[language];
  if (language === "it")
    for (const [pattern, to] of ITALIAN) if (pattern.test(text)) return text.replace(pattern, to);
  return text;
}

export const isKnown = (text) => ITALIAN.some(([pattern]) => pattern.test(text));

export const UI = {
  en: {
    pause: "Pause",
    resume: "Resume",
    help: "Help",
    close: "Close",
    language: "IT",
    paused: "Paused",
    field: "Xonix playing field",
    up: "Up",
    right: "Right",
    down: "Down",
    left: "Left",
    helpTitle: "How to play",
    goal: "Claim more than 75% of the field. Draw a line into the free area and close it on claimed ground or on the edge: every region without a ball becomes yours.",
    danger: "A ball that touches you or your unfinished line costs a life. Do not cross your own line. There is no safe border at the start.",
    keys: "Keyboard: hold an arrow key to move; any key starts or continues. P or Esc pauses.",
    touch: "Touch: hold the arrows, or put a finger on the field and slide it; you move while it stays down. Tap to continue.",
    credits: "XONIX by Jan Hubicka (JAHUSOFT), 1995, free software under the GNU GPL. Brought to the browser from its original code.",
    creditsLink: "Credits",
  },
  it: {
    pause: "Pausa",
    resume: "Riprendi",
    help: "Aiuto",
    close: "Chiudi",
    language: "EN",
    paused: "In pausa",
    field: "Campo di gioco di Xonix",
    up: "Su",
    right: "Destra",
    down: "Giù",
    left: "Sinistra",
    helpTitle: "Come si gioca",
    goal: "Conquista più del 75% del campo. Traccia una linea nell'area libera e chiudila su terreno conquistato o sul bordo: ogni zona senza palle diventa tua.",
    danger: "Una palla che tocca te o la tua linea ancora aperta ti costa una vita. Non attraversare la tua linea. All'inizio non c'è un bordo sicuro.",
    keys: "Tastiera: tieni premuta una freccia per muoverti; un tasto qualsiasi avvia o continua. P o Esc mettono in pausa.",
    touch: "Touch: tieni premute le frecce, oppure appoggia un dito sul campo e trascinalo; ti muovi finché resta appoggiato. Tocca per continuare.",
    credits: "XONIX di Jan Hubicka (JAHUSOFT), 1995, software libero sotto GNU GPL. Portato nel browser dal suo codice originale.",
    creditsLink: "Crediti",
  },
};
