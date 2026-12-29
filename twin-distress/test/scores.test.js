import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyTables, addResult, formatTime, NO_TIME } from '../public/src/scores.js';

const result = { skill: 3, gravity: true, name: 'a', score: 100, level: 2, bestTime: 61234 };

test('a result goes into the table of its skill level and gravity', () => {
  const tables = addResult(emptyTables(), result);
  assert.deepEqual(tables[9].scores[0], { name: 'a', score: 100, level: 2 });
  assert.deepEqual(tables[9].times[0], { name: 'a', time: 61234 });
  assert.equal(tables[3].scores[0].score, 0);
});

test('a later equal result goes below the earlier one, and ten are kept', () => {
  const tables = emptyTables();
  for (let i = 0; i < 12; i++) addResult(tables, { ...result, name: `p${i}`, score: 50, bestTime: 70000 });
  assert.equal(tables[9].scores.length, 10);
  assert.equal(tables[9].scores[0].name, 'p0');
  assert.equal(tables[9].times[9].name, 'p9');
});

test('a game with no score and no finished level leaves the tables empty', () => {
  const tables = addResult(emptyTables(), { ...result, score: 0, bestTime: 500000 });
  assert.equal(tables[9].scores[0].name, '');
  assert.equal(tables[9].times[0].time, NO_TIME);
});

test('times are printed as the original prints them', () => {
  assert.equal(formatTime(990), '990');
  assert.equal(formatTime(61234), '61.234');
  assert.equal(formatTime(123456), '123.456');
});
