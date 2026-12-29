// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

import { ENGINES, engineById } from "./engines.js";
import { initLanguage } from "./i18n.js";

const $ = (id) => document.getElementById(id);
let t;
let worker = null;
let tally = null;

for (const select of [$("a"), $("b")]) for (const engine of ENGINES) select.add(new Option(engine.label, engine.id));
$("a").value = "shubert-3";
$("b").value = "penteai-pattern";

function show() {
  if (!tally) return;
  $("progress").textContent = tally.error ?? `${t.played}: ${tally.played} / ${tally.total}`;
  $("results").replaceChildren(...[0, 1].map((i) => {
    const row = document.createElement("tr");
    const ms = tally.played ? (tally.ms[i] / tally.played).toFixed(1) : "–";
    for (const value of [engineById(tally.ids[i]).label, tally.won[i], tally.first[i], tally.captures[i], ms]) {
      row.append(Object.assign(document.createElement("td"), { textContent: value }));
    }
    return row;
  }));
  $("summary").textContent = tally.played
    ? `${t.draws}: ${tally.draws}. ${t.avgMoves}: ${Math.round(tally.moves / tally.played)}.`
    : "";
}

function finish() {
  worker?.terminate();
  worker = null;
  $("start").disabled = false;
  $("stop").disabled = true;
}

function next() {
  const n = tally.played;
  if (n >= tally.total) return finish();
  // Colours alternate; each pair of games shares a seed.
  const swap = n % 2;
  worker.onmessage = ({ data }) => {
    if (data.error) {
      tally.error = data.error;
      show();
      return finish();
    }
    const { winner, byCaptures, moves, msPerMove } = data.result;
    if (winner === null) tally.draws++;
    else {
      const who = winner ^ swap;
      tally.won[who]++;
      if (winner === 0) tally.first[who]++;
      if (byCaptures) tally.captures[who]++;
    }
    tally.ms[0] += msPerMove[swap];
    tally.ms[1] += msPerMove[1 - swap];
    tally.moves += moves;
    tally.played++;
    show();
    next();
  };
  worker.postMessage({ type: "match", id: n, first: tally.ids[swap], second: tally.ids[1 - swap], seed: tally.seed + (n >> 1) });
}

$("setup").addEventListener("submit", (event) => {
  event.preventDefault();
  tally = {
    ids: [$("a").value, $("b").value],
    total: Math.min(1000, Math.max(1, Math.round(Number($("games").value)) || 1)),
    seed: crypto.getRandomValues(new Uint16Array(1))[0],
    played: 0, won: [0, 0], first: [0, 0], captures: [0, 0], ms: [0, 0], moves: 0, draws: 0,
  };
  $("start").disabled = true;
  $("stop").disabled = false;
  worker = new Worker(new URL("worker.js", import.meta.url), { type: "module" });
  show();
  next();
});
$("stop").addEventListener("click", finish);

initLanguage($("language"), (strings) => {
  t = strings;
  show();
});
