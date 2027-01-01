// SPDX-License-Identifier: GPL-3.0-or-later
//
// Builds the functions of KSirtet's sources that its computer player runs
// through, from reference/ksirtet/, and compares their answers with the port's.
//
//   node tests/oracle/ksirtet.mjs            compare many boards
//   node tests/oracle/ksirtet.mjs --write    rewrite the test fixtures instead
//
// Needs g++ (in WSL on Windows).

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildAndRun } from "./gcc.mjs";
import { randomBoards, rows, STANDARD_PIECES } from "../ai_cases.mjs";
import { ksirtetForm, ksirtetTries } from "../../public/src/ai/ksirtet.js";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const source = (file) => readFileSync(at(`../../reference/ksirtet/${file}`), "utf8").replace(/\r\n/g, "\n");

// The functions named, as written: from the line that opens each to its brace.
function functions(file, names) {
  const text = source(file);
  return names.map((name) => {
    const head = new RegExp(`^[^\\s/].*\\b${name}\\(|^${name}\\(`, "m").exec(text);
    if (!head) throw new Error(`${name} is not in ${file}`);
    // A return type may sit on the line above.
    return text.slice(head.index, text.indexOf("\n}\n", head.index) + 3);
  }).join("\n");
}

const pasted = {
  MATRIX: source("common/matrix.h").replace("#include <qarray.h>", ""),
  PIECE_INLINE: source("common/gpiece.h").split("\n")
    .filter((line) => /uint (col|line)\(uint i|int {2}(width|height)\(\) const/.test(line)).join("\n"),
  FUNCTIONS: [
    functions("common/gtetris.cpp", ["GenericTetris::newPiece", "GenericTetris::canPosition", "GenericTetris::moveTo",
      "GenericTetris::rotate", "GenericTetris::dropDown", "GenericTetris::computeClearLines", "GenericTetris::setBlock",
      "GenericTetris::removeBlock", "GenericTetris::moveBlock", "GenericTetris::gluePiece"]),
    functions("common/gpiece.cpp", ["Piece::rotate", "Piece::minX", "Piece::maxX", "Piece::minY", "Piece::maxY"]),
    functions("common/gboard.cpp", ["GenericBoard::firstColumnBlock", "GenericBoard::_beforeRemove",
      "GenericBoard::_afterRemove"]),
    functions("common/board.cpp", ["Board::pieceDropped", "Board::_beforeGlue", "Board::gluePiece", "Board::_afterGlue"]),
    functions("ksirtet/board.cpp", ["TLBoard::needRemoving", "TLBoard::gluePiece", "TLBoard::removeLine",
      "TLBoard::moveLine", "TLBoard::remove", "TLBoard::afterRemove"]),
    functions("common/ai.cpp", ["AIPiece::AIPiece", "AIPiece::reset", "AIPiece::increment", "AIPiece::setPoints",
      "AIPiece::place", "AI::think", "AI::nbOccupiedLines", "AI::nbHoles", "AI::nbRemoved", "AIElement::points"]),
  ].join("\n").replace(/\bGenericBoard::/g, "Board::"),
  ELEMENTS: source("ksirtet/ai.cpp").match(/^const AIElementInfo[^;]*;/gm).join("\n"),
  FORMS: "const int TL_NB_BLOCKS = 4;\nstruct TLForm { int i[4]; int j[4]; uint nbConfigs; };\n" +
    source("ksirtet/piece.cpp").match(/^const TLForm TL_FORMS[\s\S]*?\n};/m)[0].replace("[TL_NB_FORMS]", "[7]"),
};

const write = process.argv.includes("--write");
const boards = randomBoards(1996, write ? 100 : 3000, 18);
const asked = [];
boards.forEach((grid, number) => STANDARD_PIECES.forEach((shape, piece) =>
  asked.push({ number, piece, grid, form: ksirtetForm(shape) })));

const output = buildAndRun({
  compiler: "g++",
  write: {
    "oracle.cpp": readFileSync(at("./ksirtet_oracle.cpp"), "utf8")
      .replace(/\/\*(MATRIX|PIECE_INLINE|FUNCTIONS|ELEMENTS|FORMS)\*\//g, (_, name) => pasted[name]),
  },
  build: ["-O2", "-w", "oracle.cpp"],
  input: asked.map((a) => `${a.form} ${Array.from({ length: 22 }, (_, r) =>
    (a.grid[r] ? a.grid[r].map((c) => (c ? "#" : ".")).join("") : "..........")).join("")}\n`).join(""),
});
const answers = output.trim().split(/\r?\n/);

let differences = 0;
const cases = asked.map(({ number, piece, grid, form }, i) => {
  const tries = ksirtetTries(grid, form);
  const best = tries.reduce((a, b) => (b.value > a.value ? b : a));
  const mine = `${tries.map((t) => t.value).join(" ")} | ${best.turn} ${best.shift} ${best.value}`;
  if (mine !== answers[i]) differences++;
  return [number, piece, answers[i]];
});
if (write) {
  writeFileSync(at("../fixtures/ksirtet.json"), `${JSON.stringify({ boards: boards.map(rows), cases })}\n`);
}
console.log(`${boards.length} boards, ${cases.length} choices, ${differences} differences`);
if (differences) process.exitCode = 1;
