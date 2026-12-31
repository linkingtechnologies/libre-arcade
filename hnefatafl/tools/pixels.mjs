// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Compares what the port draws with the X window of the original, pixel by pixel, on every rule
// file: the start, a position after some moves, a chosen piece and the marked moves of a piece.
// The console under the board is not part of the port and is not compared.
// Needs a Unix shell (WSL on Windows) with what tools/oracle/shots.sh lists.
//
// usage: node tools/pixels.mjs

import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { drawBoard, pictureNames } from '../public/src/draw.js';
import { from, legalMoves, makeMove, movesOfPiece, newBoard, to } from '../public/src/engine.js';
import { parseRules } from '../public/src/rules.js';
import { readXpm } from './xpm.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = `${root}evidence/pixels`;
const MOVES = 9;

const jobs = [];
for (const file of readdirSync(`${root}public/data/rules`).sort()) {
  const rules = parseRules(readFileSync(`${root}public/data/rules/${file}`, 'utf8'));
  const size = Number(rules.theme);
  const centre = (pos) => [(pos % rules.width) * size + (size >> 1), Math.floor(pos / rules.width) * size + (size >> 1)];
  const xy = (pos) => [pos % rules.width, Math.floor(pos / rules.width)];

  // A game of moves chosen in a fixed way, so the pictures are the same on every run.
  const board = newBoard(rules);
  const history = [];
  const played = [];
  let last = null;
  const job = (kind, button, click, view) => {
    jobs.push({
      name: `${file}-${kind}`, rules, file, pieces: board.pieces.slice(), view: { last, selected: -1, marked: [], ...view },
      line: [`${file}-${kind}`, file, button, ...click, ...played.flat()].join(' '),
    });
  };
  job('start', 0, [0, 0], {});
  for (let ply = 0; ply < MOVES; ply += 1) {
    const moves = legalMoves(rules, board, history);
    const move = moves[(ply * 7919 + 13) % moves.length];
    played.push([...xy(from(move)), ...xy(to(move))]);
    last = [from(move), to(move)];
    makeMove(rules, board, history, from(move), to(move));
  }
  const moves = legalMoves(rules, board, history);
  const piece = from(moves[moves.length >> 1]);
  job('moved', 0, [0, 0], {});
  job('chosen', 1, centre(piece), { selected: piece });
  job('marked', 3, centre(piece), { marked: [piece, ...movesOfPiece(rules, board, history, piece)] });
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
writeFileSync(`${out}/jobs.txt`, `${jobs.map((job) => job.line).join('\n')}\n`);
console.log(`The original draws ${jobs.length} windows...`);
const shell = (args) => {
  if (process.platform !== 'win32') return execFileSync('sh', args, { stdio: 'inherit' });
  const unix = (path) => execFileSync('wsl', ['-e', 'wslpath', '-a', path]).toString().trim();
  return execFileSync('wsl', ['-e', 'sh', ...args.map(unix)], { stdio: 'inherit' });
};
shell([`${root}tools/oracle/shots.sh`, `${root}reference/hnefatafl`, `${out}/jobs.txt`, `${out}/windows`]);

// The XWD format: a header of 32-bit words, the colour table, then the lines of the picture.
function readWindow(path) {
  const file = readFileSync(path);
  const word = (i) => file.readUInt32BE(i * 4);
  const [width, height, order, bits, bytesPerLine, colours] = [word(4), word(5), word(7), word(11), word(12), word(19)];
  if (bits !== 32 || order !== 0) throw new Error(`${path}: unexpected picture format`);
  const start = word(0) + colours * 12;
  return { width, height, at: (x, y) => file.readUInt32LE(start + y * bytesPerLine + x * 4) & 0xffffff };
}

function draw(job) {
  const size = Number(job.rules.theme);
  const width = job.rules.width * size;
  const height = job.rules.height * size;
  const pixels = new Uint32Array(width * height);
  const pictures = new Map(pictureNames(job.rules).map(
    (name) => [name, readXpm(`${root}reference/hnefatafl/data/xlib/${size}/${name}.xpm`)]));
  const fill = (colour, x, y, w, h) => {
    const value = parseInt(colour.slice(1), 16);
    for (let row = y; row < y + h; row += 1) pixels.fill(value, row * width + x, row * width + x + w);
  };
  const picture = (name, x, y) => {
    const { width: w, height: h, data } = pictures.get(name);
    for (let row = 0; row < h; row += 1) {
      for (let column = 0; column < w; column += 1) {
        const [r, g, b, a] = data.subarray((row * w + column) * 4, (row * w + column) * 4 + 4);
        if (a) pixels[(y + row) * width + x + column] = (r << 16) | (g << 8) | b;
      }
    }
  };
  drawBoard({ fill, picture }, job.rules, job.pieces, size, job.view);
  return { width, height, pixels };
}

let equal = 0;
let compared = 0;
const differences = [];
for (const job of jobs) {
  const theirs = readWindow(`${out}/windows/${job.name}.xwd`);
  const mine = draw(job);
  let different = 0;
  let first = '';
  if (theirs.width !== mine.width || theirs.height < mine.height) {
    differences.push(`${job.name}: window ${theirs.width}x${theirs.height}, board ${mine.width}x${mine.height}`);
    continue;
  }
  for (let y = 0; y < mine.height; y += 1) {
    for (let x = 0; x < mine.width; x += 1) {
      if (theirs.at(x, y) !== mine.pixels[y * mine.width + x]) {
        different += 1;
        first ||= `at ${x},${y}: ${theirs.at(x, y).toString(16)} there, ${mine.pixels[y * mine.width + x].toString(16)} here`;
      }
    }
  }
  compared += mine.width * mine.height;
  if (different === 0) equal += 1;
  else differences.push(`${job.name}: ${different} pixels, ${first}`);
}
console.log(`pictures equal: ${equal} of ${jobs.length}, ${compared} pixels compared`);
if (differences.length > 0) {
  console.log(differences.join('\n'));
  process.exitCode = 1;
}
