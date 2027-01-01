// SPDX-License-Identifier: GPL-2.0-only
// Transcribed from parse_data, parse_finances and parse_loan of src/client.c and
// from src/gtkhelp_reports.c and src/callbacks.c (Tim Martin, 2003): the figures of
// the report windows, made from what the server answers, and the orders that the
// loan and tax windows send.

import { money } from '../rules/server.js';

const lines = (reply) => reply.split('\r\n');

/** The answer to "finances": a row for each account, and the two totals. */
export function finances(reply) {
  const rows = [];
  const total = [0, 0, 0, 0, 0];
  const recurring = [0, 0, 0, 0, 0];
  const once = ['LAND_SALES', 'BORROW', 'LAND_PURCHASE', 'BUILD'];
  const line = lines(reply).find((text) => text.startsWith('* FINANCES'));
  for (const word of line?.split(' ').slice(2) ?? []) {
    const [name, values] = word.split('=');
    const five = values.split(',').map(Number);
    five.forEach((n, i) => {
      total[i] = (total[i] + n) | 0;
      if (!once.includes(name)) recurring[i] = (recurring[i] + n) | 0;
    });
    rows.push({ name, amounts: shown(five) });
  }
  return { rows, total: shown(total), recurring: shown(recurring) };
}

/**
 * This month, last month, this year and all time. The server also sends last
 * year, which the original's window never shows: its column of that name holds
 * all time.
 */
const shown = ([month, lastMonth, year, , all]) => [month, lastMonth, year, all];

/** The loans that come with the answer to "finances", newest first, by their number. */
export function loans(reply) {
  return lines(reply).filter((line) => line.startsWith('* LOAN ')).map((line) => {
    const [num, amount, term, made, rate] = line.split(' ').slice(2).map(Number);
    return { num, amount, rate, paid: Math.trunc((made * 100) / term) };
  });
}

/** A loan as the original's list words it. */
export const loanText = (loan) => `${money(loan.amount)} at ${loan.rate.toFixed(2)} - ${loan.paid}% paid off`;

/**
 * What the borrow field stands for: whole dollars up to the original's limit, or
 * null. The original takes an empty field for nothing; here nothing is not asked.
 */
export function borrowAmount(text) {
  const digits = text.trim();
  if (!/^\d+$/.test(digits)) return null;
  const amount = Number(digits);
  return amount <= 999999999 ? amount : null;
}

export const borrow = (amount) => `BORROW ${amount}`;
export const payback = (num) => `PAYBACK ${num}`;

/** The four taxes, by the server's names and in the order the window sends them. */
export const TAXES = ['Income', 'Property', 'Business_Income', 'Sales'];

export const askTax = (name) => `GETTAX ${name}`;
export const setTax = (name, rate) => `SETTAX ${name} ${rate}`;

/** Whether the server took an order. */
export const accepted = (reply) => /^OK\r$/m.test(reply);

/** The answer to "gettax". */
export const taxRate = (reply) => Number(/^\* TAXRATE (-?\d+)/m.exec(reply)?.[1]);

/** The command behind the window about one square. */
export const askSquare = (x, y) => `SPOTINFO ${x} ${y}`;

/**
 * The answer to "spotinfo", as the pairs the original's window lists. As the
 * client does, the line is cut at the spaces outside quotes, each part at its
 * first "=", and the quotes stay.
 */
export function square(reply) {
  const line = lines(reply).find((text) => text.startsWith('* SPOTINFO '));
  const parts = line?.slice('* SPOTINFO '.length).match(/(?:"[^"]*"?|[^ "])+/g) ?? [];
  return parts.filter((part) => part.includes('='))
    .map((part) => [part.slice(0, part.indexOf('=')), part.slice(part.indexOf('=') + 1)]);
}

/** The answer to "stats", as pairs of name and value. */
export function statistics(reply) {
  return lines(reply).filter((line) => line.startsWith('* STAT ')).map((line) => {
    const [, , name, ...rest] = line.split(' ');
    return [name, rest.join(' ')];
  });
}

/**
 * The answer to "populationstats", gathered by five years of age as the window
 * does, then everybody. Income and happiness are running averages in the
 * original's arithmetic: whole numbers and single precision.
 */
export function population(reply) {
  const group = () => ({ size: 0, adults: 0, income: 0, happy: 0, housed: 0, working: 0 });
  const groups = Array.from({ length: 20 }, group);
  const all = group();
  for (const line of lines(reply)) {
    if (!line.startsWith('* POPULATION ')) continue;
    const words = line.split(' ');
    const age = Number(words[2]);
    const said = Object.fromEntries(words.slice(4).map((word) => word.split('=')));
    const size = Number(said.SIZE);
    if (!size) continue;
    for (const g of [groups[Math.floor(age / 5)], all]) {
      const many = g.size + size;
      g.income = Math.trunc(((Math.imul(g.size, g.income) + Math.imul(Number(said.INCOME), size)) | 0) / many);
      g.happy = Math.fround(Math.fround(Math.fround(g.size * g.happy) + Math.fround(Number(said.HAPPINESS) * size)) / many);
      g.size = many;
      if (age >= 18) g.adults += size;
      g.housed += Number(said.HOUSED);
      g.working += Number(said.WORKING);
    }
  }
  const row = (g) => ({
    size: g.size,
    income: g.income,
    housed: g.size ? Math.trunc((g.housed * 100) / g.size) : 0,
    working: g.adults ? Math.trunc((g.working * 100) / g.adults) : 0,
    happy: Math.trunc(g.happy),
  });
  return { groups: groups.map((g, i) => ({ from: i * 5, to: i * 5 + 5, ...row(g) })), total: row(all) };
}

/**
 * The answer to "getgoal" or "gethappiness": the words of its VALUE. The client
 * keeps the quotes around the words; the page leaves them out.
 */
export function words(reply) {
  const literal = /^\* VALUE \{(\d+)\+\}\r\n/.exec(reply);
  if (literal) return reply.slice(literal[0].length, literal[0].length + Number(literal[1]));
  return /^\* VALUE (".*")\r\n/.exec(reply)?.[1] ?? '';
}

/** "Goal met!" or "You failed!", quoted, if the server has said so, else null. */
export function gameOver(said) {
  return /^\* GAMEOVER (".*")$/m.exec(said.replaceAll('\r', ''))?.[1] ?? null;
}
