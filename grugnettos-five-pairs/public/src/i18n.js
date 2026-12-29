// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

export const STRINGS = {
  it: {
    subtitle: "Cinque in fila o cinque coppie",
    arcade: "Libre Arcade",
    rules: "Regole",
    lab: "Laboratorio IA",
    game: "Gioca",
    skill: "Bravura avversario",
    levelNames: ["Allenamento", "Principiante", "Intermedio", "Esperto", "Maestro"],
    advanced: "Opzioni avanzate",
    engine: "Programma specifico",
    masked: "Automatico · nascosto",
    levelsTitle: "I programmi di ogni livello",
    levelsIntro: "A ogni partita ne gioca uno del livello scelto, senza dire quale. La divisione viene dai tornei tra programmi, non da partite contro persone.",
    human: "Due giocatori",
    youPlay: "Tu giochi",
    first: "per primo (bianco)",
    second: "per secondo (nero)",
    newGame: "Nuova partita",
    undo: "Annulla",
    sound: "Suoni",
    pairs: "Coppie catturate",
    white: "Bianco",
    black: "Nero",
    turn: "Tocca a {player}",
    thinking: "{player} sta pensando…",
    wins: "{player} vince con cinque in fila",
    winsCaptures: "{player} vince con cinque coppie",
    draw: "Patta: la griglia è piena",
    center: "La prima pietra va al centro.",
    outside: "La seconda pietra del primo giocatore va fuori dal quadrato 5×5.",
    failed: "Il computer si è fermato per un errore: {error}",
    boardLabel: "Tavoliere 19 per 19. Frecce per muoversi, Invio per posare.",
    close: "Chiudi",
    rulesTitle: "Come si gioca",
    rulesList: [
      "A turno si posa una pietra su un incrocio libero. Le pietre non si spostano.",
      "Vince chi ne mette cinque o più in fila: orizzontale, verticale o diagonale.",
      "Se chiudi esattamente due pietre avversarie tra due delle tue, le catturi. Cinque coppie vincono.",
      "Infilarti tra due pietre avversarie non fa perdere nulla.",
      "La prima pietra va al centro. La seconda del primo giocatore va fuori dal quadrato 5×5 centrale.",
    ],
    credits: "Regole e avversario «Shubert» vengono da Pente 2.2.5 di William Shubert (1994-2001), portati in JavaScript. Anche i tre suoni sono i suoi.",
    a: "Primo programma",
    b: "Secondo programma",
    games: "Partite",
    start: "Avvia",
    stop: "Ferma",
    labIntro: "Fai giocare due programmi tra loro. Si alternano a chi muove per primo.",
    played: "Partite giocate",
    program: "Programma",
    won: "Vinte",
    asFirst: "di cui muovendo per primo",
    captureWins: "di cui per catture",
    ms: "ms a mossa",
    draws: "Patte",
    avgMoves: "Mosse medie per partita",
    labNote: "Perceptron Pente è addestrato su una griglia 9×9 e Pente-AI non conosce la regola di apertura: qui giocano entrambi sul 19×19 con le regole di Shubert.",
  },
  en: {
    subtitle: "Five in a row or five pairs",
    arcade: "Libre Arcade",
    rules: "Rules",
    lab: "AI lab",
    game: "Play",
    skill: "Opponent skill",
    levelNames: ["Training", "Beginner", "Intermediate", "Expert", "Master"],
    advanced: "Advanced options",
    engine: "Specific program",
    masked: "Automatic · hidden",
    levelsTitle: "Programs behind each level",
    levelsIntro: "Each game is played by one program of the chosen level, without saying which. The grouping comes from tournaments between programs, not from games against people.",
    human: "Two players",
    youPlay: "You play",
    first: "first (white)",
    second: "second (black)",
    newGame: "New game",
    undo: "Undo",
    sound: "Sound",
    pairs: "Pairs captured",
    white: "White",
    black: "Black",
    turn: "{player} to move",
    thinking: "{player} is thinking…",
    wins: "{player} wins with five in a row",
    winsCaptures: "{player} wins with five pairs",
    draw: "Draw: the board is full",
    center: "The first stone goes in the centre.",
    outside: "The first player's second stone goes outside the central 5×5 square.",
    failed: "The computer stopped on an error: {error}",
    boardLabel: "19 by 19 board. Arrows to move, Enter to place.",
    close: "Close",
    rulesTitle: "How to play",
    rulesList: [
      "Take turns placing a stone on a free intersection. Stones do not move.",
      "Five or more in a row wins: across, down or diagonally.",
      "Close exactly two opposing stones between two of yours and you capture them. Five pairs win.",
      "Moving in between two opposing stones loses nothing.",
      "The first stone goes in the centre. The first player's second stone goes outside the central 5×5 square.",
    ],
    credits: "The rules and the “Shubert” opponent come from Pente 2.2.5 by William Shubert (1994-2001), ported to JavaScript. The three sounds are his too.",
    a: "First program",
    b: "Second program",
    games: "Games",
    start: "Start",
    stop: "Stop",
    labIntro: "Let two programs play each other. They take turns moving first.",
    played: "Games played",
    program: "Program",
    won: "Won",
    asFirst: "of which moving first",
    captureWins: "of which by captures",
    ms: "ms per move",
    draws: "Draws",
    avgMoves: "Average moves per game",
    labNote: "Perceptron Pente was trained on a 9×9 board and Pente-AI does not know the opening rule: here both play on 19×19 under Shubert's rules.",
  },
};

export function initLanguage(select, apply) {
  let language = "en";
  try {
    language = localStorage.getItem("five-pairs-lang") ?? (navigator.language.startsWith("it") ? "it" : "en");
  } catch {
    // Storage can be unavailable; the choice then lasts only for this page.
  }
  if (!STRINGS[language]) language = "en";
  const show = () => {
    const t = STRINGS[language];
    document.documentElement.lang = language;
    for (const node of document.querySelectorAll("[data-t]")) node.textContent = t[node.dataset.t];
    select.textContent = language === "it" ? "EN" : "IT";
    select.setAttribute("aria-label", language === "it" ? "English" : "Italiano");
    apply(t);
  };
  select.addEventListener("click", () => {
    language = language === "it" ? "en" : "it";
    try {
      localStorage.setItem("five-pairs-lang", language);
    } catch {
      // See above.
    }
    show();
  });
  show();
}
