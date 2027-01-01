// SPDX-License-Identifier: GPL-2.0-only
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fingerprint, render, SCENES } from '../tools/views.mjs';
import { Server } from '../public/src/rules/server.js';
import { loadData } from '../tools/transcript.mjs';

const recorded = JSON.parse(readFileSync(new URL('./fixtures/pictures.json', import.meta.url), 'utf8'));
const seen = new Set();

// The fingerprints are of pictures the original's own drawing code painted:
// tools/oracle/draw.c, compared and recorded by tools/views.mjs.
for (const scene of SCENES) {
  test(`draws ${scene} as the original does`, async () => {
    await render(scene, (view, picture, picking) => {
      seen.add(view.name);
      assert.equal(fingerprint(picture), recorded[view.name], view.name);
      if (!picking) return;
      seen.add(`${view.name}.pick`);
      assert.equal(fingerprint(JSON.stringify(picking())), recorded[`${view.name}.pick`], `${view.name}: squares`);
    });
  });
}

test('every recorded view is still drawn', () => {
  assert.deepEqual(Object.keys(recorded).filter((name) => !seen.has(name)), []);
});

test('the pictures are the original files', () => {
  const server = new Server({ ...loadData(), seed: 1 });
  server.command('login tester x');
  server.command('selectgame iowa.game');
  const files = [...server.tiles.shapes.values()].flatMap((shape) => (shape.colour ? [] : shape.file.split(',')));
  assert.ok(files.length > 100);
  for (const file of files) {
    const mine = readFileSync(new URL(`../public/data/img/${file}`, import.meta.url));
    const theirs = readFileSync(new URL(`../reference/senken-0.3.0/img/${file}`, import.meta.url));
    assert.ok(mine.equals(theirs), file);
  }
});
