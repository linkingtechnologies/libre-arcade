// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Runs recorded from the original program (tools/record.mjs): the port has to
// give the same state, the same random draws and the same pixels on each frame.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { compare, parseInput } from '../tools/compare.mjs';

const dir = new URL('./fixtures/', import.meta.url);
const runs = readdirSync(dir).filter((name) => name.endsWith('.in'));

test('there are recorded runs, winning and losing ones', () => {
  const results = runs.map((name) => JSON.parse(gunzipSync(readFileSync(new URL(name.replace(/in$/, 'jsonl.gz'), dir))).toString().trim().split('\n').at(-1)).r);
  assert.ok(results.includes(1) && results.includes(2));
});

for (const name of runs) {
  const [, story, number] = name.match(/^(\w+?)-(\d+)-/);
  test(`${story} level ${number} plays as the original (${name})`, () => {
    const input = parseInput(readFileSync(new URL(name, dir), 'utf8'));
    const oracle = gunzipSync(readFileSync(new URL(name.replace(/in$/, 'jsonl.gz'), dir))).toString();
    const run = compare(story, Number(number), input, oracle);
    assert.equal(run.state, null);
    assert.equal(run.badPictures, 0);
  });
}

test('the comparison notices a difference', () => {
  const name = runs[0];
  const [, story, number] = name.match(/^(\w+?)-(\d+)-/);
  const input = parseInput(readFileSync(new URL(name, dir), 'utf8'));
  const lines = gunzipSync(readFileSync(new URL(name.replace(/in$/, 'jsonl.gz'), dir))).toString().trim().split('\n').map((line) => JSON.parse(line));
  lines[5].c[1] += 1;
  lines[7].h = '00000000';
  const run = compare(story, Number(number), input, lines.map((line) => JSON.stringify(line)).join('\n'));
  assert.match(run.state, /^frame 6: c:/);
  assert.equal(run.badPictures, 1);
});
