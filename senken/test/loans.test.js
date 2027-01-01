// SPDX-License-Identifier: GPL-2.0-only
// The orders of the loan and tax windows, as the page sends them and reads what
// the server answers. The figures themselves are compared in tools.test.js.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Server } from '../public/src/rules/server.js';
import * as reports from '../public/src/view/reports.js';
import { loadData } from '../tools/transcript.mjs';

function town(name) {
  const server = new Server({ ...loadData(), seed: 1 });
  server.command('login tester x');
  server.command(`selectgame ${name}.game`);
  server.read();
  return (command) => {
    server.command(command);
    return server.read();
  };
}

test('a loan is taken within the limit and refused over it', () => {
  const ask = town('makemoney');
  assert.equal(reports.accepted(ask(reports.borrow(5000))), true);
  assert.equal(reports.accepted(ask(reports.borrow(999999999))), false);
  assert.deepEqual(reports.loans(ask('finances')), [{ num: 0, amount: 5000, rate: 0.07, paid: 0 }]);
});

test('paying back needs the money', () => {
  const ask = town('makemoney');
  ask(reports.borrow(5000));
  assert.equal(reports.accepted(ask(reports.payback(0))), true);
  assert.deepEqual(reports.loans(ask('finances')), []);
});

test('the rates set are the rates read back', () => {
  const ask = town('growcity');
  for (const [i, name] of reports.TAXES.entries()) assert.equal(reports.accepted(ask(reports.setTax(name, 20 + i))), true);
  assert.deepEqual(reports.TAXES.map((name) => reports.taxRate(ask(reports.askTax(name)))), [20, 21, 22, 23]);
});

test('the borrow field takes whole dollars up to the original limit', () => {
  assert.equal(reports.borrowAmount(' 10000 '), 10000);
  assert.equal(reports.borrowAmount('999999999'), 999999999);
  for (const text of ['', 'abc', '-5', '1.5', '1000000000']) {
    assert.equal(reports.borrowAmount(text) || null, null, text);
  }
});
