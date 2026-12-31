// SPDX-FileCopyrightText: 2013-2014 Alexander Söderlund, Alexander Dolgunin; 2014 Damian Walker
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: ISC
//
// Reads a rule file of the original program, as shipped (core/line.c, core/rread.c) and works out
// the values the rules need (core/ruleset.c, core/player.c). It reads the files that come with the
// game; it does not repeat the original's checks against broken files.

const FLAGS = {
  capt_edge: 'captEdge',
  capt_loss: 'captLoss',
  custodial: 'custodial',
  dbl_trap: 'dblTrap',
  dbl_trap_capt: 'dblTrapCapt',
  dbl_trap_compl: 'dblTrapCompl',
  dbl_trap_edge: 'dblTrapEdge',
  dbl_trap_encl: 'dblTrapEncl',
  escape: 'escape',
};

const NUMBERS = {
  captures: 'captures',
  capt_sides: 'captSides',
  capt_sides_pieces: 'captSidesPieces',
  dbl_trap_squares: 'dblTrapSquares',
  noreturn: 'noreturn',
  occupies: 'occupies',
  owner: 'owner',
  ui_bit: 'uiBit',
};

// Comments run from '#' or '%' to the end of the line; '\' takes the next character as it is,
// and joins two lines when that character is the end of the line.
function lines(text) {
  const out = [];
  let line = '';
  let comment = false;
  for (let i = 0; i < text.length; i += 1) {
    let c = text[i];
    if (c === '\r') continue;
    if (c === '\n') {
      out.push(line);
      line = '';
      comment = false;
      continue;
    }
    if (comment) continue;
    if (c === '\\') {
      i += 1;
      if (text[i] === '\r') i += 1;
      c = text[i];
      if (c === '\n' || c === undefined) continue;
    } else if (c === '#' || c === '%') {
      comment = true;
      continue;
    }
    line += c;
  }
  if (line) out.push(line);
  return out;
}

function number(word, what) {
  const value = Number(word);
  if (!Number.isInteger(value) || value < 0) throw new Error(`rules: bad number for ${what}`);
  return value;
}

function typeIndex(bit) {
  return 31 - Math.clz32(bit);
}

function newPieceType(bit) {
  return {
    bit, captures: 0, captEdge: false, captLoss: false, captSides: 2, custodial: false,
    dblTrap: false, dblTrapCapt: false, dblTrapCompl: false, dblTrapEdge: false,
    dblTrapEncl: false, dblTrapSquares: 0, escape: false, noreturn: 0, occupies: 0, owner: -1,
    uiBit: 0,
  };
}

function newSquareType(bit) {
  return { bit, captures: 0, captSides: 0, captSidesPieces: 0, escape: false, uiBit: 0 };
}

export function parseRules(text) {
  const rules = {
    id: '', name: '', theme: '', width: 0, height: 0, pieces: null, squares: null,
    forbidRepeat: false,
  };
  const pieceTypes = [];
  const squareTypes = [];

  for (const line of lines(text)) {
    const words = line.split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    const [key, ...rest] = words;
    if (key === 'id') rules.id = rest[0];
    else if (key === 'name') rules.name = line.replace(/^\s*name\s+/, '').trim();
    else if (key === 'ui_theme') rules.theme = rest[0];
    else if (key === 'width') rules.width = number(rest[0], key);
    else if (key === 'height') rules.height = number(rest[0], key);
    else if (key === 'forbid_repeat') rules.forbidRepeat = true;
    else if (key === 'pieces' || key === 'squares') {
      if (rest.length !== rules.width * rules.height) throw new Error(`rules: wrong number of ${key}`);
      rules[key] = Uint8Array.from(rest, (word) => number(word, key));
    } else if (key === 'piece' || key === 'square') {
      const types = key === 'piece' ? pieceTypes : squareTypes;
      if (rest[0] === 'bit') {
        const bit = number(rest[1], key);
        types[typeIndex(bit)] = key === 'piece' ? newPieceType(bit) : newSquareType(bit);
        continue;
      }
      const type = types[typeIndex(number(rest[0], key))];
      const property = rest[1];
      if (!type) throw new Error(`rules: ${key} ${rest[0]} used before its bit`);
      if (property in FLAGS) type[FLAGS[property]] = true;
      else if (property in NUMBERS) type[NUMBERS[property]] = number(rest[2], property);
      else throw new Error(`rules: unknown property ${property}`);
    } else {
      throw new Error(`rules: unknown word ${key}`);
    }
  }
  return derive(rules, pieceTypes, squareTypes);
}

// ruleset.c (hnef_ruleset_initopt) and player.c (hnef_player_initopt).
function derive(rules, pieceTypes, squareTypes) {
  const pieceType = new Array(129).fill(null);
  const squareType = new Array(129).fill(null);
  for (const type of pieceTypes) pieceType[type.bit] = type;
  for (const type of squareTypes) squareType[type.bit] = type;

  const bitsWhere = (types, test) => types.reduce((bits, type) => (test(type) ? bits | type.bit : bits), 0);
  Object.assign(rules, {
    pieceTypes,
    squareTypes,
    pieceType,
    squareType,
    length: rules.width * rules.height,
    tpDblTrap: bitsWhere(pieceTypes, (type) => type.dblTrap),
    tpDblTrapCapt: bitsWhere(pieceTypes, (type) => type.dblTrapCapt),
    tpDblTrapCompl: bitsWhere(pieceTypes, (type) => type.dblTrapCompl),
    tpEscape: bitsWhere(pieceTypes, (type) => type.escape),
    tpCaptLoss: bitsWhere(pieceTypes, (type) => type.captLoss),
    tsCaptSides: bitsWhere(squareTypes, (type) => type.captSides !== 0),
    tsEscape: bitsWhere(squareTypes, (type) => type.escape),
    owned: [0, 1].map((player) => bitsWhere(pieceTypes, (type) => type.owner === player)),
    ownedEscape: [0, 1].map((player) => bitsWhere(pieceTypes, (type) => type.owner === player && type.escape)),
  });
  rules.escapeSquares = [];
  for (let pos = 0; pos < rules.length; pos += 1) {
    if ((rules.squares[pos] & rules.tsEscape) === rules.squares[pos]) rules.escapeSquares.push(pos);
  }
  rules.escapePieces = rules.pieces.reduce(
    (count, bit) => count + (bit !== 0 && (bit & rules.tpEscape) === bit ? 1 : 0), 0);
  return rules;
}
