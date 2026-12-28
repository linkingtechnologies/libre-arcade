// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// M7: what the collection requires of a game that ships (AGENTS.md at the repository root): the files, the page
// carrying the visit counter and no other remote call, the Play here link, the arcade tile, the STORY rules.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arcade = join(root, '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

const SNIPPET = '<script data-goatcounter="https://grugnetto.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>';

test('the files the collection requires of a ported game are there', () => {
  for (const f of ['README.md', 'LICENSE', 'PROVENANCE.md', 'THIRD_PARTY_NOTICES.md', 'SOFTWARE_ARCHAEOLOGY.md', 'STORY.md',
    'CHANGELOG.md', 'specs/port-map.md', 'public/index.html', 'scripts/serve.mjs', 'scripts/build.mjs', '.gitignore']) {
    assert.ok(existsSync(join(root, f)), f);
  }
  assert.ok(!existsSync(join(root, 'public', 'asylum')), 'the game is at the root of public/, with no nesting');
  assert.match(read('.gitignore'), /^\.claude\/$/m);
});

test('package.json exposes the collection\'s script names', () => {
  const { scripts } = JSON.parse(read('package.json'));
  for (const k of ['dev', 'build', 'start', 'test', 'lint', 'check']) assert.ok(scripts[k], k);
  assert.match(scripts.check, /lint/);
});

test('the page carries the GoatCounter snippet once, before </body>, and calls no other remote host', () => {
  const html = read('public/index.html');
  assert.equal(html.split(SNIPPET).length - 1, 1);
  assert.ok(html.indexOf(SNIPPET) < html.indexOf('</body>'));
  // links the visitor may follow (credits) are not calls: only scripts, styles and images count
  const rest = html.replace(SNIPPET, '').replace(/<a [^>]*>/g, '');
  assert.deepEqual(rest.match(/https?:\/\/[^\s"')]+/g) ?? [], []);
});

test('no script under public/src makes a remote call', () => {
  const walk = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
  for (const f of walk(join(root, 'public', 'src')).filter((p) => p.endsWith('.js'))) {
    const text = readFileSync(f, 'utf8');
    assert.ok(!/\bfetch\(\s*['"`]https?:/.test(text) && !/new WebSocket|XMLHttpRequest/.test(text), f);
  }
});

test('the README carries the Play here link and the page link matches the root tile', () => {
  const link = 'https://linkingtechnologies.github.io/libre-arcade/asylum/public/index.html';
  assert.ok(read('README.md').split('\n').slice(0, 5).join('\n').includes(`[▶ Play here](${link})`));
  const index = readFileSync(join(arcade, 'index.html'), 'utf8');
  assert.ok(index.includes("href: 'asylum/public/index.html'"));
  assert.ok(index.includes("shot: 'asylum/screenshots/01-in-play.png'"));
  assert.ok(existsSync(join(root, 'screenshots', '01-in-play.png')));
  assert.ok(readFileSync(join(arcade, 'README.md'), 'utf8').includes(link));
});

test('STORY.md follows the collection\'s rules', () => {
  const story = read('STORY.md');
  const lines = story.split('\n');
  assert.match(lines[0], /^# Asylum$/);
  assert.ok(lines[1].length > 0 && !lines[1].startsWith('#'));
  assert.ok(!story.includes('\u2014'), 'no em dashes');
  for (const h of lines.filter((l) => l.startsWith('## '))) {
    const words = h.slice(3).split(' ');
    assert.ok(words.slice(1).every((w) => w === w.toLowerCase() || /^[A-Z]{2,}$/.test(w)), `sentence case: ${h}`);
  }
  const n = story.split(/\s+/).length;
  assert.ok(n >= 500 && n <= 1800, `${n} words`);
});

test('the public-domain game files are not relabelled', () => {
  for (const f of ['PROVENANCE.md', 'THIRD_PARTY_NOTICES.md']) assert.match(read(f), /not relicensed|Not relicensed|public domain/i);
  assert.ok(!/CC0/.test(read('PROVENANCE.md').replace(/not .*CC0.*/gi, '')));
});
