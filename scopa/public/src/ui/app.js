// SPDX-FileCopyrightText: 2011 Aldo Cumani
// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

import { chooseMove } from "../core/ai.js";
import { countCoins, COINS, suit } from "../core/cards.js";
import { COMPUTER, createMatch, HUMAN, legalMoves, nextRound, observe, play } from "../core/game.js";
import { cardSrc, DECK_NAMES, DECKS } from "../decks.js";
import { cardName, format, pickLanguage, STRINGS } from "../i18n.js";
import { bestPrimeCards, captureSum, select, tablePlace, updateSlots } from "./table.js";

const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "scopa.language";

function storedLanguage() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

let language = pickLanguage(storedLanguage(), navigator.languages);
let strings = STRINGS[language];
let screen = "menu";
let deckName = DECK_NAMES[0];
let state = null;
let phase = "choose"; // choose | reply | summary | tie
let selection = null;
let pending = null; // the computer's move, shown but not yet played
let lastHuman = null;
let scopaBy = null;
let slots = { table: [], hands: [[], []] };
let lastEscape = 0;

// ---- cards ----

const name = (card) => cardName(strings, card, DECKS[deckName].suits);

function face(card, { frame = false, label } = {}) {
  const img = document.createElement("img");
  img.src = cardSrc(deckName, card);
  img.width = 52;
  img.height = 84;
  img.alt = label ?? (card ? name(card) : strings.hidden);
  img.draggable = false;
  img.className = frame ? "card framed" : "card";
  return img;
}

function empty() {
  const div = document.createElement("div");
  div.className = "card empty";
  return div;
}

// The whole deck up front, so that a move never shows up blank (or missing
// when the connection has gone). The images are kept so they stay in memory.
const preloaded = new Map();

function preload() {
  if (preloaded.has(deckName)) return;
  const images = Array.from({ length: 41 }, (_, card) => Object.assign(new Image(), { src: cardSrc(deckName, card) }));
  preloaded.set(deckName, images);
  Promise.allSettled(images.map((img) => img.decode()));
}

// ---- screens ----

function show(name) {
  screen = name;
  if (name !== "game") $("status").textContent = "";
  for (const section of document.querySelectorAll("[data-screen]")) {
    section.hidden = section.dataset.screen !== name;
  }
}

function translate() {
  document.documentElement.lang = language;
  for (const node of document.querySelectorAll("[data-i18n]")) node.textContent = strings[node.dataset.i18n];
  for (const node of document.querySelectorAll("[data-i18n-list]")) {
    node.replaceChildren(
      ...strings[node.dataset.i18nList].map((text) => Object.assign(document.createElement("p"), { textContent: text })),
    );
  }
  for (const button of document.querySelectorAll("[data-lang]")) {
    button.setAttribute("aria-pressed", String(button.dataset.lang === language));
  }
  for (const button of document.querySelectorAll("[data-deck]")) {
    button.querySelector("span").textContent = strings.decks[button.dataset.deck];
  }
}

function setLanguage(next) {
  language = next;
  strings = STRINGS[language];
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // private mode: the choice lasts until the page is closed
  }
  translate();
  if (state) render();
}

// ---- game flow ----

function resetSlots() {
  slots = { table: [], hands: [[], []] };
}

function start(deck) {
  deckName = deck;
  preload();
  state = createMatch();
  resetSlots();
  lastHuman = scopaBy = null;
  show("game");
  advance();
}

function quit() {
  state = null;
  show("menu");
  document.querySelector(`[data-deck="${deckName}"]`).focus();
}

function advance() {
  selection = null;
  pending = null;
  if (state.result) {
    phase = "summary";
  } else if (state.turn === HUMAN) {
    phase = "choose";
  } else {
    phase = "reply";
    pending = chooseMove(observe(state));
  }
  render();
}

function apply(move) {
  const seat = state.turn;
  const before = state.scopas[seat];
  state = play(state, move);
  scopaBy = state.scopas[seat] > before ? seat : null;
  lastHuman = seat === HUMAN ? move : null;
}

function confirm() {
  if (phase === "choose" && selection) apply(selection.move);
  else if (phase === "reply") apply(pending);
  else if (phase === "summary") return closeSummary();
  else return;
  advance();
  focusNext();
}

function closeSummary() {
  const { winner } = state.result;
  if (winner === "tie") {
    phase = "tie";
    render();
    $("tie-yes").focus();
  } else if (winner === null) {
    goOn();
  } else {
    quit();
  }
}

function goOn() {
  state = nextRound(state);
  resetSlots();
  lastHuman = scopaBy = null;
  advance();
  focusNext();
}

// Keeps keyboard play going without stealing the focus from a mouse user.
function focusNext() {
  if (!document.body.classList.contains("keyboard") || screen !== "game") return;
  if (phase === "choose") $("my-hand").querySelector("button")?.focus();
  else if (phase === "tie") $("tie-yes").focus();
  else $("ok").focus();
}

function choose(card) {
  if (phase !== "choose") return;
  selection = select(selection, card, legalMoves(state));
  render();
  $("my-hand").querySelector(`[data-card="${card}"]`)?.focus();
}

// ---- drawing ----

const names = (cards) => cards.map(name).join(", ");

function describe(prefix, move) {
  const card = name(move.card);
  const text = move.captured.length
    ? format(strings.takes, { card, cards: names(move.captured) })
    : format(strings.lays, { card });
  return prefix + text;
}

function renderPile(node, seat, label) {
  const pile = state.piles[seat];
  const scopas = state.scopas[seat];
  node.setAttribute("aria-label", format(label, { n: pile.length, s: scopas }));
  node.style.setProperty("--fan", scopas);
  // The capturing cards of the scopas are at the front of the pile.
  const fan = pile.slice(0, scopas).map((card, i) => {
    const img = face(card);
    img.style.setProperty("--i", scopas - i);
    return img;
  });
  node.replaceChildren(...(pile.length ? [...fan.reverse(), face(0, { label: "" })] : []));
}

function render() {
  const move = phase === "choose" ? selection?.move : pending;
  slots.table = updateSlots(slots.table, state.table, 12);
  for (const seat of [HUMAN, COMPUTER]) slots.hands[seat] = updateSlots(slots.hands[seat], state.hands[seat], 3);

  $("table").replaceChildren(
    ...slots.table.map((card, i) => {
      const node = card ? face(card, { frame: move?.captured.includes(card) }) : empty();
      const { column, row } = tablePlace(i);
      node.style.gridColumn = column;
      node.style.gridRow = row;
      return node;
    }),
  );

  $("their-hand").replaceChildren(
    ...slots.hands[COMPUTER].map((card) => {
      if (!card) return empty();
      const played = card === pending?.card;
      return face(played ? card : 0, { frame: played });
    }),
  );

  $("my-hand").replaceChildren(
    ...slots.hands[HUMAN].map((card) => {
      if (!card) return empty();
      const button = document.createElement("button");
      const chosen = selection?.card === card;
      button.type = "button";
      button.className = "pick";
      button.dataset.card = card;
      button.setAttribute("aria-pressed", String(chosen));
      button.disabled = phase !== "choose";
      button.append(face(card, { frame: chosen }));
      button.addEventListener("click", () => choose(card));
      return button;
    }),
  );

  renderPile($("their-pile"), COMPUTER, strings.myCards);
  renderPile($("my-pile"), HUMAN, strings.yourCards);

  // The deck lies beside the dealer's hand.
  const deck = state.deck.length ? [face(0, { label: format(strings.deck, { n: state.deck.length }) })] : [];
  const dealerIsHuman = state.leader === COMPUTER;
  $("my-deck").replaceChildren(...(dealerIsHuman ? deck : []));
  $("their-deck").replaceChildren(...(dealerIsHuman ? [] : deck));

  $("sum").textContent = move ? captureSum(move) : "";
  $("scopa").textContent = scopaBy === null ? "" : strings.scopa;

  const ok = $("ok");
  ok.textContent = phase === "choose" && !selection ? strings.choose : strings.ok;
  ok.disabled = phase === "choose" && !selection;
  ok.hidden = phase === "summary" || phase === "tie";

  $("status").textContent = phase === "reply" ? strings.myMove : phase === "choose" ? strings.yourTurn : "";
  let news = "";
  if (phase === "reply") news = describe(strings.iPlay, pending);
  else if (phase === "choose") {
    news = selection ? describe("", selection.move) : lastHuman ? describe(strings.youPlay, lastHuman) : strings.yourTurn;
  }
  $("announce").textContent = news;
  // "Your turn" alone is already at the top: keep it for screen readers only.
  $("announce").classList.toggle("unseen", news === $("status").textContent);

  renderSummary();
}

function row(cards, label) {
  const div = document.createElement("div");
  div.className = "fan";
  div.append(Object.assign(document.createElement("b"), { textContent: label }));
  div.append(...cards.map((card) => (card ? face(card) : empty())));
  return div;
}

function renderSummary() {
  const open = phase === "summary" || phase === "tie";
  $("summary").hidden = !open;
  if (!open) return;
  const { sides, winner } = state.result;
  $("coins-title").textContent = DECKS[deckName].suits === "french" ? strings.coinsFrench : strings.coinsTitle;
  // The computer's line comes first, as in the original.
  const order = [COMPUTER, HUMAN];
  $("score-rows").replaceChildren(
    ...order.map((seat) => {
      const side = sides[seat];
      const tr = document.createElement("tr");
      const cells = [side.scopas, side.cards, countCoins(state.piles[seat]), side.primiera, side.settebello];
      tr.append(Object.assign(document.createElement("th"), { textContent: seat === HUMAN ? strings.yours : strings.mine }));
      tr.append(...cells.map((n) => Object.assign(document.createElement("td"), { textContent: n })));
      return tr;
    }),
  );
  $("coins").replaceChildren(
    ...order.map((seat) => {
      const coins = state.piles[seat].filter((c) => suit(c) === COINS).sort((a, b) => a - b);
      return row(coins, coins.length);
    }),
  );
  $("primes").replaceChildren(...order.map((seat) => row(bestPrimeCards(state.piles[seat]), sides[seat].primiera)));
  $("totals").replaceChildren(
    ...order.map((seat) => {
      const side = sides[seat];
      return Object.assign(document.createElement("p"), {
        textContent: format(seat === HUMAN ? strings.yourScore : strings.myScore, {
          h: side.points,
          p: side.points - side.scopas,
          s: side.scopas,
          t: state.totals[seat],
        }),
      });
    }),
  );
  $("winner").textContent = winner === HUMAN ? strings.youWin : winner === COMPUTER ? strings.iWin : "";
  $("tie").hidden = phase !== "tie";
  $("summary-ok").hidden = phase === "tie";
}

// ---- input ----

for (const button of document.querySelectorAll("[data-deck]")) {
  button.addEventListener("click", () => start(button.dataset.deck));
}
$("ok").addEventListener("click", confirm);
$("summary-ok").addEventListener("click", confirm);
$("tie-yes").addEventListener("click", goOn);
$("tie-no").addEventListener("click", quit);
$("abort").addEventListener("click", quit);
for (const button of document.querySelectorAll("[data-goto]")) {
  button.addEventListener("click", () => show(button.dataset.goto));
}
for (const button of document.querySelectorAll("[data-lang]")) {
  button.addEventListener("click", () => setLanguage(button.dataset.lang));
}

addEventListener("pointerdown", () => document.body.classList.remove("keyboard"));
addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  document.body.classList.add("keyboard");
  if (event.key === "Escape") {
    if (screen === "help" || screen === "credits") return show("menu");
    if (screen !== "game") return;
    if (event.timeStamp - lastEscape < 2000) quit();
    lastEscape = event.timeStamp;
  }
  if (screen !== "game") return;
  if (["1", "2", "3"].includes(event.key)) {
    const card = slots.hands[HUMAN][Number(event.key) - 1];
    if (card) choose(card);
  } else if (event.key === "Enter" && !event.target.closest("#ok, #summary-ok, #abort, #tie, [data-lang], a")) {
    // Enter on a hand card confirms the selection instead of cycling it.
    event.preventDefault();
    confirm();
  }
});

translate();
show("menu");
