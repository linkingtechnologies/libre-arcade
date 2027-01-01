// SPDX-License-Identifier: GPL-2.0-only
// Transcribed from lib/function.c (Tim Martin, 2003): the small expression language
// of the scenario files and of tiles.data. Operators have no precedence, they
// associate to the left, and only brackets group.

import { words, isSpace, idiv } from './c.js';

const VARIABLE = 0;
const NUMBER = 1;
const IF = 2;
const MULTIPLY = 3;
const DIVIDE = 4;
const ADD = 5;
const SUBTRACT = 6;
const MOD = 7;
const LPAREN = 8;
const RPAREN = 9;

function node(type, extra) {
  return { type, name: null, value: 0, arg1: null, arg2: null, ...extra };
}

function parseOp(str) {
  if (str === undefined) return null;
  switch (str[0]) {
    case '(': return node(LPAREN);
    case ')': return node(RPAREN);
    case '$': return node(VARIABLE, { name: str.slice(1).toLowerCase() });
    case '*': return node(MULTIPLY);
    case '/': return node(DIVIDE);
    case '+': return node(ADD);
    case '-':
      if (!/\d/.test(str[1] ?? '')) return node(SUBTRACT);
      break;
    case '%': return node(MOD);
    case 'i':
    case 'I':
      return str.toUpperCase() === 'IF' ? node(IF) : null;
    default:
  }
  let at = 0;
  while (isSpace(str[at])) at++;
  if (!/^[+-]?\d+$/.test(str.slice(at))) return null;
  return node(NUMBER, { value: Number(BigInt.asIntN(32, BigInt(str.slice(at)))) });
}

/** Returns the tree and, when a ")" closed it, the number of words used. */
function parse(argv, start, argc) {
  let cur = null;
  for (let i = 0; i < argc; i++) {
    let next = parseOp(argv[start + i]);
    if (!next) return { tree: null, parsed: 0 };
    if (next.type === RPAREN) return { tree: cur, parsed: i + 1 };
    if (next.type === LPAREN) {
      const inner = parse(argv, start + i + 1, argc - i - 1);
      next = inner.tree;
      i += inner.parsed;
    }
    if (!cur) {
      cur = next;
    } else if (cur.type === IF) {
      cur.arg1 = next;
      cur.arg2 = parseOp(argv[start + i + 1]);
      if (cur.arg2.type === LPAREN) {
        const inner = parse(argv, start + i + 2, argc - i - 2);
        cur.arg2 = inner.tree;
        i += inner.parsed;
      }
      i++;
    } else if (next.type >= MULTIPLY && next.type <= MOD) {
      next.arg1 = cur;
      next.arg2 = parseOp(argv[start + i + 1]);
      if (next.arg2.type === LPAREN) {
        const inner = parse(argv, start + i + 2, argc - i - 2);
        next.arg2 = inner.tree;
        i += inner.parsed;
      }
      i++;
      cur = next;
    } else {
      return { tree: null, parsed: 0 };
    }
  }
  return { tree: cur, parsed: 0 };
}

export function parseWords(argv) {
  return parse(argv, 0, argv.length).tree;
}

export function parseString(text) {
  return parseWords(words(text));
}

/**
 * @param getVariable (name in lower case) => integer
 * @param rand the game's rand(), for $random
 */
export function evaluate(tree, getVariable, rand) {
  if (!tree) return 0;
  switch (tree.type) {
    case IF:
      return evaluate(tree.arg1, getVariable, rand) ? evaluate(tree.arg2, getVariable, rand) : 0;
    case VARIABLE:
      if (tree.name === 'random') return rand();
      return getVariable ? getVariable(tree.name) : 0;
    case NUMBER:
      return tree.value;
    case MOD: {
      // The divisor is evaluated first, as the source writes it.
      const divisor = evaluate(tree.arg2, getVariable, rand);
      if (divisor === 0) return 0;
      return (evaluate(tree.arg1, getVariable, rand) % divisor) | 0;
    }
    case MULTIPLY:
    case DIVIDE:
    case ADD:
    case SUBTRACT: {
      // Left operand first: the order gcc uses, which matters with $random.
      const a = evaluate(tree.arg1, getVariable, rand);
      const b = evaluate(tree.arg2, getVariable, rand);
      if (tree.type === MULTIPLY) return Math.imul(a, b);
      if (tree.type === DIVIDE) return idiv(a, b);
      return tree.type === ADD ? (a + b) | 0 : (a - b) | 0;
    }
    default:
      return 0;
  }
}
