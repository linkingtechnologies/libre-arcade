// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright 2026 Libre Arcade.
// The page: drawing, input, texts. Rules, graphs and the computer player are
// in the other files.

(function (GG) {
  "use strict";

  const SVG = "http://www.w3.org/2000/svg";
  const COMPUTER_DELAY = 550; // ms, so that the reply can be seen
  const MARGIN = 6; // graph units around the field

  const $ = (selector) => document.querySelector(selector);
  const board = $("#board");
  const setup = $("#setup");
  const help = $("#help");
  const title = $("#title");
  const form = setup.querySelector("form");

  const storage = {
    get(key) {
      try { return localStorage.getItem(key); } catch { return null; }
    },
    set(key, value) {
      try { localStorage.setItem(key, value); } catch { /* private mode or file: */ }
    },
  };

  let language = storage.get("graph-game.language") ??
    (navigator.language?.toLowerCase().startsWith("it") ? "it" : "en");
  const t = (key, values) => GG.translate(language, key, values);

  let match = null;
  let names = { short: "", cut: "" }; // as typed; empty means the default
  let choice = null; // the highlighted edge
  let armed = false; // true after a first tap, waiting for the second
  let portrait = false;
  let computerTimer = 0;
  let elapsed = 0;
  let resultSeen = false;
  const lines = new Map();
  let choiceLine = null;
  let nodeShapes = [];

  const nameOf = (role) => {
    if (role === GG.SHORT) {
      if (match.mode === "computer") return t("computer");
      return names.short || t("short");
    }
    return names.cut || t("cut");
  };

  // ---- drawing ----

  function element(tag, attributes, parent = board) {
    const node = document.createElementNS(SVG, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    parent.append(node);
    return node;
  }

  // On a tall screen the field is turned on its side. Only the picture
  // changes: the graph keeps its own coordinates.
  const at = (node) => (portrait ? [node.y, node.x] : [node.x, node.y]);

  function ends(edge) {
    const [x1, y1] = at(edge.node1);
    const [x2, y2] = at(edge.node2);
    return { x1, y1, x2, y2 };
  }

  function draw() {
    const box = board.getBoundingClientRect();
    portrait = box.height > box.width;
    const { width, height } = match.graph;
    const [w, h] = portrait ? [height, width] : [width, height];
    board.setAttribute("viewBox", `${-MARGIN} ${-MARGIN} ${w + 2 * MARGIN} ${h + 2 * MARGIN}`);
    board.replaceChildren();
    lines.clear();
    for (const edge of match.allEdges) lines.set(edge, element("line", ends(edge)));
    choiceLine = element("line", { class: "choice" });
    nodeShapes = [];
    for (const node of match.graph.nodes) {
      const [cx, cy] = at(node);
      const terminal = node === match.graph.start ? "A" : node === match.graph.finish ? "B" : "";
      const circle = element("circle", { cx, cy, r: terminal ? 3.4 : 1.4 });
      if (terminal) element("text", { x: cx, y: cy, class: "letter" }).textContent = terminal;
      nodeShapes.push([node, circle, terminal]);
    }
    update();
  }

  function update() {
    const present = new Set(match.graph.edges);
    const won = new Set(match.winningPath());
    for (const [edge, line] of lines) {
      const classes = ["edge"];
      if (edge.shorted) classes.push("shorted");
      if (!present.has(edge)) classes.push("removed");
      if (match.last?.edge === edge) classes.push("last");
      if (won.has(edge)) classes.push("won");
      line.setAttribute("class", classes.join(" "));
    }
    const { start, finish } = match.graph;
    for (const [node, circle, terminal] of nodeShapes) {
      const group = node.multiNode === start.multiNode ? "with-a"
        : node.multiNode === finish.multiNode ? "with-b" : "";
      circle.setAttribute("class", terminal ? "terminal" : `node ${group}`);
    }
    drawChoice();
    drawStatus();
  }

  function drawChoice() {
    const shown = choice !== null;
    choiceLine.style.display = shown ? "" : "none";
    if (shown) {
      for (const [key, value] of Object.entries(ends(choice))) choiceLine.setAttribute(key, value);
    }
    $("#confirm").hidden = !(shown && armed);
    $("#confirm").textContent = t(match.turn === GG.SHORT ? "confirmShort" : "confirmCut");
  }

  function drawStatus() {
    for (const [role, id] of [[GG.SHORT, "#side-short"], [GG.CUT, "#side-cut"]]) {
      const side = $(id);
      side.querySelector(".name").textContent = nameOf(role);
      side.querySelector(".count").textContent = `${t("moves")}: ${match.moves[role]}`;
      side.classList.toggle("active", match.winner === 0 && match.turn === role);
    }
    const name = nameOf(match.winner || match.turn);
    $("#turn").textContent = match.winner ? t("wins", { name })
      : match.isComputerTurn() ? t("thinking", { name }) : t("turn", { name });
    drawClock();
    $("#result").hidden = !match.winner || resultSeen;
    if (match.winner) {
      $("#result-title").textContent = t("wins", { name });
      $("#result-text").textContent = t(match.winner === GG.SHORT ? "shortWon" : "cutWon");
    }
  }

  function drawClock() {
    const seconds = Math.floor(elapsed / 1000);
    const two = (n) => String(n).padStart(2, "0");
    $("#clock").textContent = `${t("time")} ${two(Math.floor(seconds / 60))}:${two(seconds % 60)}`;
  }

  // ---- playing ----

  // Before the first game the pointer can already cross the empty board.
  const personMoves = () => match !== null && match.winner === 0 && !match.isComputerTurn();

  function select(edge, waiting = false) {
    if (!match) return;
    choice = edge;
    armed = waiting && edge !== null;
    drawChoice();
  }

  function play(edge) {
    if (!personMoves() || !match.play(edge)) return;
    choice = null;
    armed = false;
    update();
    scheduleComputer();
  }

  function scheduleComputer() {
    clearTimeout(computerTimer);
    if (!match.isComputerTurn() || setup.open || help.open) return;
    computerTimer = setTimeout(() => {
      match.playComputer();
      update();
    }, COMPUTER_DELAY);
  }

  // The edge the original would highlight for a pointer at this place.
  function edgeAt(event) {
    const matrix = board.getScreenCTM();
    if (!matrix) return null;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const [x, y] = portrait ? [point.y, point.x] : [point.x, point.y];
    const edge = GG.nearestEdge(match.graph, Math.round(x), Math.round(y));
    return edge && !edge.shorted ? edge : null;
  }

  board.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse" && personMoves()) select(edgeAt(event));
  });
  board.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse") select(null);
  });
  // A mouse click plays at once. A finger or pen first shows its choice.
  let pointerType = "mouse";
  board.addEventListener("pointerdown", (event) => { pointerType = event.pointerType; });
  board.addEventListener("click", (event) => {
    if (!personMoves() || event.button !== 0) return;
    const edge = edgeAt(event);
    if (pointerType === "mouse") {
      if (edge) play(edge);
    } else if (edge && armed && edge === choice) {
      play(edge);
    } else {
      select(edge, true);
    }
  });

  // Keyboard: walk through the legal edges from left to right.
  board.addEventListener("keydown", (event) => {
    if (!personMoves()) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (choice) play(choice);
      return;
    }
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const middle = (edge) => {
      const { x1, y1, x2, y2 } = ends(edge);
      return (x1 + x2) * 1000 + y1 + y2;
    };
    const legal = match.graph.edges.filter((edge) => !edge.shorted).sort((a, b) => middle(a) - middle(b));
    const from = legal.indexOf(choice);
    const next = from < 0 ? (step > 0 ? 0 : legal.length - 1) : (from + step + legal.length) % legal.length;
    select(legal[next]);
  });

  $("#confirm").addEventListener("click", () => { if (choice) play(choice); });

  // ---- menus ----

  function texts() {
    document.documentElement.lang = language;
    for (const node of document.querySelectorAll("[data-t]")) node.textContent = t(node.dataset.t);
    for (const button of document.querySelectorAll(".language")) {
      button.textContent = language === "it" ? "EN" : "IT";
      button.lang = language === "it" ? "en" : "it";
      button.setAttribute("aria-label", language === "it" ? "English" : "Italiano");
    }
    board.setAttribute("aria-label", t("boardLabel"));
    $("#hint").textContent = matchMedia("(pointer: coarse)").matches ? t("tapHint") : "";
    form.elements.shortName.placeholder = t("short");
    form.elements.cutName.placeholder = t("cut");
    levelText();
  }

  function levelText() {
    $("#level-output").textContent = t("level", { n: form.elements.level.value });
  }

  function modeFields() {
    $("#short-name-field").hidden = form.elements.mode.value === "computer";
  }

  function newMatch({ mode, level }) {
    clearTimeout(computerTimer);
    match = new GG.Match({ mode, level });
    choice = null;
    armed = false;
    elapsed = 0;
    resultSeen = false;
    draw();
    scheduleComputer();
  }

  function settings() {
    const data = new FormData(form);
    return { mode: data.get("mode"), level: Number(data.get("level")) };
  }

  function openDialog(dialog) {
    clearTimeout(computerTimer);
    dialog.returnValue = "";
    dialog.showModal();
  }

  $("#open-setup").addEventListener("click", () => {
    $("#resume").hidden = match === null;
    openDialog(setup);
  });
  $("#open-help").addEventListener("click", () => openDialog(help));

  setup.addEventListener("close", () => {
    if (setup.returnValue === "start" || match === null) {
      names = { short: form.elements.shortName.value.trim(), cut: form.elements.cutName.value.trim() };
      const chosen = settings();
      storage.set("graph-game.settings", JSON.stringify(chosen));
      newMatch(chosen);
      board.focus({ preventScroll: true });
    } else {
      scheduleComputer();
    }
  });
  help.addEventListener("close", scheduleComputer);
  title.addEventListener("close", () => openDialog(setup));

  form.addEventListener("input", () => {
    levelText();
    modeFields();
  });

  function changeLanguage() {
    language = language === "it" ? "en" : "it";
    storage.set("graph-game.language", language);
    texts();
    if (match) update();
  }
  for (const button of document.querySelectorAll(".language")) button.addEventListener("click", changeLanguage);

  $("#again").addEventListener("click", () => newMatch({ mode: match.mode, level: match.level }));
  $("#see-board").addEventListener("click", () => {
    resultSeen = true;
    drawStatus();
  });

  // The clock stops while the board is not in front of the player.
  let previous = performance.now();
  setInterval(() => {
    const now = performance.now();
    if (match && !match.winner && !document.hidden && !setup.open && !help.open) {
      elapsed += now - previous;
      drawClock();
    }
    previous = now;
  }, 200);

  new ResizeObserver(() => {
    if (!match) return;
    const box = board.getBoundingClientRect();
    if (box.height > box.width !== portrait) draw();
  }).observe(board);

  // ---- start ----

  try {
    const saved = JSON.parse(storage.get("graph-game.settings"));
    if (saved?.mode === "computer" || saved?.mode === "two") form.elements.mode.value = saved.mode;
    if (Number.isInteger(saved?.level) && saved.level >= 1 && saved.level <= 5) {
      form.elements.level.value = saved.level;
    }
  } catch { /* nothing saved, or damaged: keep the defaults */ }
  modeFields();
  texts();
  $("#resume").hidden = true;
  openDialog(title);
})(globalThis.GraphGame);
