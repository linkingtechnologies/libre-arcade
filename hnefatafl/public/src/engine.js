// SPDX-FileCopyrightText: 2013-2014 Alexander Söderlund, Alexander Dolgunin; 2014 Damian Walker
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: ISC
//
// The rules of the game: a translation of core/board.c of the original program.
//
// A board is { pieces: Uint8Array, turn: 0 | 1 }. A move is one number, pos | dest << 10, where a
// position is y * width + x. The history is an array of moves, with IRREVERSIBLE added to those
// that captured a piece or left a square it cannot go back to.

export const IRREVERSIBLE = 1 << 20;

export const move = (pos, dest) => pos | (dest << 10);
export const from = (packed) => packed & 1023;
export const to = (packed) => (packed >> 10) & 1023;

// The four directions, in the order the original tries them: east, west, south, north.
const DX = [1, -1, 0, 0];
const DY = [0, 0, 1, -1];

export function newBoard(rules) {
  return { pieces: Uint8Array.from(rules.pieces), turn: 0 };
}

export function copyBoard(source, target) {
  target.pieces.set(source.pieces);
  target.turn = source.turn;
  return target;
}

// Is the piece of type ptAdj on adj captured, now that a piece stands on dest? skipx and skipy are
// not zero when the piece is taken together with its neighbour in that direction (double trap).
function isCaptured(rules, pieces, dest, ptAdj, adj, skipx, skipy) {
  const dtrap = skipx !== 0 || skipy !== 0;
  const captEdge = dtrap ? ptAdj.dblTrapEdge : ptAdj.captEdge;
  let captSides = dtrap && ptAdj.dblTrapEncl ? 4 : ptAdj.captSides;
  let custodial = dtrap && ptAdj.dblTrapEncl ? false : ptAdj.custodial;
  const strict = !dtrap;
  const pbAdj = pieces[adj];
  const { width, height, squares } = rules;

  if (!(dtrap && ptAdj.dblTrapEncl)) {
    const sbAdj = squares[adj];
    if ((sbAdj & rules.tsCaptSides) === sbAdj) {
      const type = rules.squareType[sbAdj];
      if ((pbAdj & type.captSidesPieces) === pbAdj) {
        captSides = type.captSides;
        if (captSides >= 4 || captSides < 2) custodial = false;
      }
    }
  }

  const adjx = adj % width;
  const adjy = (adj - adjx) / width;
  let offx = adjx < 1 || adjx >= width - 1 ? 1 : 0;
  let offy = adjy < 1 || adjy >= height - 1 ? 1 : 0;
  let surroundX = 0;
  let surroundY = 0;
  for (let i = 0; i < 4; i += 1) {
    const axisX = i < 2;
    let x = adjx;
    let y = adjy;
    if (i === 0) x += skipx > 0 ? 2 : 1;
    else if (i === 1) x -= skipx < 0 ? 2 : 1;
    else if (i === 2) y += skipy > 0 ? 2 : 1;
    else y -= skipy < 0 ? 2 : 1;
    if (x < 0 || y < 0 || x >= width || y >= height) continue;
    const adjadj = y * width + x;
    const square = squares[adjadj];
    const piece = pieces[adjadj];
    if (square === 0) {
      if (axisX) offx += 1;
      else offy += 1;
    } else {
      let surrounds;
      if (dest === adjadj) surrounds = true;
      else if (piece !== 0) surrounds = (ptAdj.bit & rules.pieceType[piece].captures) === ptAdj.bit;
      else surrounds = (pbAdj & rules.squareType[square].captures) === pbAdj;
      if (surrounds) {
        if (axisX) surroundX += 1;
        else surroundY += 1;
      }
    }

    const emptyAdj = 4 - (offx + offy);
    if (captEdge && captSides > emptyAdj) captSides = emptyAdj;
    const total = surroundX + surroundY;
    if (total >= captSides) {
      if (custodial && !(captEdge && total >= emptyAdj) && !(captEdge && offx > 0 && offy > 0)) {
        if (strict) {
          const xAxisDest = dest % width !== adj % width;
          if ((surroundX > 1 && xAxisDest) || (surroundY > 1 && !xAxisDest)) return true;
        } else if (surroundX > 1 || surroundY > 1) {
          return true;
        }
      } else {
        return true;
      }
    }
  }
  return false;
}

function doubleTrap(rules, pieces, dest, ptAdj, adj, taken) {
  if (!ptAdj.dblTrap) return false;
  const { width, height, squares } = rules;
  const pbAdj = pieces[adj];
  const owned = rules.owned[ptAdj.owner];
  const adjx = adj % width;
  const adjy = (adj - adjx) / width;
  for (let i = 0; i < 4; i += 1) {
    const skipx = DX[i];
    const skipy = DY[i];
    const x = adjx + skipx;
    const y = adjy + skipy;
    if (x < 0 || y < 0 || x >= width || y >= height) continue;
    const adjadj = y * width + x;
    const square = squares[adjadj];
    const piece = pieces[adjadj];
    if (square === 0) continue;
    if (piece === 0
      || (owned & piece) !== piece
      || (rules.tpDblTrap & piece) !== piece
      || ((rules.tpDblTrapCapt & pbAdj) !== pbAdj && (rules.tpDblTrapCapt & piece) !== piece)
      || ((rules.tpDblTrapCompl & pbAdj) === pbAdj && (rules.tpDblTrapCompl & piece) === piece)) continue;
    const ptAdjAdj = rules.pieceType[piece];
    const sbAdj = squares[adj];
    if ((sbAdj & ptAdj.dblTrapSquares) !== sbAdj
      || (square & ptAdjAdj.dblTrapSquares) !== square) continue;
    if (isCaptured(rules, pieces, dest, ptAdj, adj, skipx, skipy)
      && isCaptured(rules, pieces, dest, ptAdjAdj, adjadj, -skipx, -skipy)) {
      if (ptAdj.dblTrapCapt) {
        pieces[adj] = 0;
        taken?.push(adj);
      }
      if (ptAdjAdj.dblTrapCapt) {
        pieces[adjadj] = 0;
        taken?.push(adjadj);
      }
      return true;
    }
  }
  return false;
}

function capture(rules, pieces, mover, dest, adj, taken) {
  const piece = pieces[adj];
  if (piece === 0 || (piece & mover.captures) !== piece) return false;
  const ptAdj = rules.pieceType[piece];
  if (doubleTrap(rules, pieces, dest, ptAdj, adj, taken)) return true;
  if (isCaptured(rules, pieces, dest, ptAdj, adj, 0, 0)) {
    pieces[adj] = 0;
    taken?.push(adj);
    return true;
  }
  return false;
}

function captures(rules, pieces, mover, dest, taken) {
  const { width, height } = rules;
  const destx = dest % width;
  const desty = (dest - destx) / width;
  let captured = false;
  for (let i = 0; i < 4; i += 1) {
    const x = destx + DX[i];
    const y = desty + DY[i];
    if (x < 0 || y < 0 || x >= width || y >= height) continue;
    if (capture(rules, pieces, mover, dest, y * width + x, taken)) captured = true;
  }
  return captured;
}

// Makes a move that is already known to be legal; fills taken with the squares emptied by it.
export function makeMove(rules, board, history, pos, dest, taken) {
  const { pieces } = board;
  const mover = rules.pieceType[pieces[pos]];
  pieces[dest] = pieces[pos];
  pieces[pos] = 0;
  const captured = captures(rules, pieces, mover, dest, taken);
  const irreversible = captured
    || ((mover.noreturn & rules.squares[pos]) === mover.noreturn
      && (mover.noreturn & rules.squares[dest]) !== mover.noreturn);
  board.turn = board.turn === 0 ? 1 : 0;
  history.push(move(pos, dest) | (irreversible ? IRREVERSIBLE : 0));
}

// The one move that would repeat the last two moves of both sides once more, or -1. The original
// asks this of every move it looks at; the answer depends only on the last four moves.
function repeatingMove(rules, history) {
  const count = history.length;
  if (!rules.forbidRepeat || count < 4) return -1;
  const one = history[count - 1];
  const two = history[count - 2];
  const three = history[count - 3];
  const four = history[count - 4];
  if ((one | two | three | four) & IRREVERSIBLE) return -1;
  if (to(three) !== from(one) || to(four) !== from(two)) return -1;
  return move(to(two), from(two));
}

// Walks the legal moves of one piece, adds them to list when there is one and says how many they
// are. With first set, stops at one.
function pieceMoves(rules, pieces, pos, type, banned, list, first) {
  const { width, height, squares } = rules;
  const posx = pos % width;
  const posy = (pos - posx) / width;
  const { occupies, noreturn } = type;
  let count = 0;
  for (let i = 0; i < 4; i += 1) {
    const dx = DX[i];
    const dy = DY[i];
    const step = dx + dy * width;
    let x = posx + dx;
    let y = posy + dy;
    let dest = pos + step;
    let previous = squares[pos];
    while (x >= 0 && y >= 0 && x < width && y < height) {
      const square = squares[dest];
      // A square it may not go back to, a piece in the way, or a square it may not stand on.
      if ((previous & noreturn) !== previous && (square & noreturn) === square) break;
      if (pieces[dest] !== 0 || square === 0 || (square & occupies) !== square) break;
      const packed = pos | (dest << 10);
      if (packed !== banned) {
        if (list !== null) list.push(packed);
        count += 1;
        if (first) return count;
      }
      previous = square;
      x += dx;
      y += dy;
      dest += step;
    }
  }
  return count;
}

// Every legal move of the side to move, in the order of the original.
export function legalMoves(rules, board, history, list = []) {
  const { pieces, turn } = board;
  const owned = rules.owned[turn];
  const banned = repeatingMove(rules, history);
  list.length = 0;
  for (let pos = 0; pos < rules.length; pos += 1) {
    const piece = pieces[pos];
    if (piece === 0 || (owned & piece) !== piece) continue;
    pieceMoves(rules, pieces, pos, rules.pieceType[piece], banned, list, false);
  }
  return list;
}

// The squares a piece could go to, whoever is to move (right click in the original).
export function movesOfPiece(rules, board, history, pos) {
  const piece = board.pieces[pos];
  const list = [];
  if (piece !== 0) {
    pieceMoves(rules, board.pieces, pos, rules.pieceType[piece], repeatingMove(rules, history), list, false);
  }
  return list.map(to);
}

// How many legal moves the pieces in mask have. With first set, stops at one.
export function moveCount(rules, board, history, mask, first) {
  const { pieces } = board;
  const banned = repeatingMove(rules, history);
  // The original has a shortcut for the case of one king: it moves that piece only.
  const kingOnly = mask === rules.tpEscape && rules.escapePieces === 1 && rules.tpEscape === rules.tpCaptLoss;
  if (kingOnly) {
    const king = pieces.indexOf(mask);
    return king < 0 ? 0 : pieceMoves(rules, pieces, king, rules.pieceType[mask], banned, null, first);
  }
  let count = 0;
  for (let pos = 0; pos < rules.length; pos += 1) {
    const piece = pieces[pos];
    if (piece === 0 || (mask & piece) !== piece) continue;
    count += pieceMoves(rules, pieces, pos, rules.pieceType[piece], banned, null, first);
    if (first && count > 0) break;
  }
  return count;
}

// The winner, or -1 while the game goes on.
export function winner(rules, board, history) {
  const { pieces, turn } = board;
  if (moveCount(rules, board, history, rules.owned[turn], true) < 1) return turn === 0 ? 1 : 0;
  for (const pos of rules.escapeSquares) {
    const piece = pieces[pos];
    if (piece !== 0 && (piece & rules.tpEscape) === piece) return rules.pieceType[piece].owner;
  }
  for (const type of rules.pieceTypes) {
    if (type.captLoss && !pieces.includes(type.bit)) return turn === 0 ? 1 : 0;
  }
  return -1;
}
