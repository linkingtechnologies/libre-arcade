// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The eighteen rule files of the original, how the page lists them, and what it can say about
// each, worked out from the file itself.

export const DEFAULT_VARIANT = 'hnefatafl11_v1'; // as in the original's own settings file

// group: main (the program's rules), walker (Damian Walker's reconstructions), kingless.
export const VARIANTS = [
  { file: 'brandub', group: 'main' },
  { file: 'ard_ri', group: 'main' },
  { file: 'tablut', group: 'main' },
  { file: 'tawlbwrdd', group: 'main' },
  { file: 'hnefatafl11_v1', group: 'main', layout: 'cross' },
  { file: 'hnefatafl11_v2', group: 'main', layout: 'diamond' },
  { file: 'hnefatafl13_v1', group: 'main', layout: 'cross' },
  { file: 'hnefatafl13_v2', group: 'main', layout: 'diamond' },
  { file: 'alea_evangelii', group: 'main' },
  { file: 'recon_brandub', group: 'walker' },
  { file: 'recon_tablut', group: 'walker' },
  { file: 'recon_tawlbwrdd', group: 'walker' },
  { file: 'recon_gokstad', group: 'walker' },
  { file: 'recon_coppergate', group: 'walker' },
  { file: 'recon_vimose', group: 'walker' },
  { file: 'recon_alea_evangelii', group: 'walker' },
  { file: 'petteia', group: 'kingless' },
  { file: 'latrunculi', group: 'kingless' },
];

// White is the side that owns piece 1: the king's side in every game that has a king.
export const whitePlayer = (rules) => ((rules.owned[0] & 1) !== 0 ? 0 : 1);

// The deepest level offered: the fourth only where it answers in a few seconds.
export const maxLevel = (rules) => (rules.width <= 9 ? 4 : 3);

export function facts(rules) {
  const king = rules.pieceTypes.find((type) => type?.escape);
  const exits = rules.escapeSquares.filter((pos) => rules.squares[pos] !== 0);
  const corners = [0, rules.width - 1, rules.length - rules.width, rules.length - 1];
  const inMiddle = rules.squareTypes.some((type) => type && king && type.captSides === 4);
  return {
    first: whitePlayer(rules) === 0 ? 'white' : 'black',
    exit: !king ? null : exits.every((pos) => corners.includes(pos)) ? 'corners' : 'edge',
    king: !king ? null : king.captSides === 4 ? 'four' : inMiddle ? 'twoThrone' : 'two',
    // Crossed pieces that no enemy captures.
    untouchable: !king && rules.pieceTypes.some(
      (type) => type && !rules.pieceTypes.some((other) => other && (other.captures & type.bit) === type.bit)),
  };
}
