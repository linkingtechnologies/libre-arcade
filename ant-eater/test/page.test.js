// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The page around the game: what is deployed, the preferences, the controls it announces.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile, readdir, stat } from 'node:fs/promises';
import { DEFAULT_UI_PREFS, normalizeUiPrefs, loadUiPrefs, saveUiPrefs, resetUiPrefs, UI_PREFS_KEY } from '../public/src/ui-preferences.js';
import { KEYS } from '../public/src/controls.js';

const here = (path) => new URL(path, import.meta.url);
const text = (path) => readFile(here(path), 'utf8');
const modules = async () => ['app.js', ...(await readdir(here('../public/src/'))).map((n) => `src/${n}`)];
class MemoryStorage {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.get(k) ?? null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}

test('preferences: English and sound on by default, bad values are replaced, a round trip and a reset', () => {
  assert.deepEqual(normalizeUiPrefs({ language: 'xx', audio: 'no' }), DEFAULT_UI_PREFS);
  const storage = new MemoryStorage();
  saveUiPrefs({ language: 'it', audio: false }, storage);
  assert.deepEqual(loadUiPrefs(storage), { language: 'it', audio: false });
  assert.deepEqual(resetUiPrefs(storage), DEFAULT_UI_PREFS);
  assert.equal(storage.getItem(UI_PREFS_KEY), null);
  storage.setItem(UI_PREFS_KEY, '{');
  assert.deepEqual(loadUiPrefs(storage), DEFAULT_UI_PREFS);
});

test('the shell has the pad, the egg button, the three console keys, the toolbar and a link to the arcade', async () => {
  const html = await text('../public/index.html');
  for (const control of ['up', 'down', 'left', 'right', 'fire', 'start', 'select', 'option']) assert.match(html, new RegExp(`data-control="${control}"`));
  for (const id of ['audioToggle', 'languageToggle', 'infoButton', 'panelBackdrop', 'infoPanel']) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(await text('../public/app.js'), /linkingtechnologies\.github\.io\/libre-arcade/);
  assert.deepEqual([...new Set(Object.values(KEYS))].sort(), ['down', 'fire', 'left', 'option', 'right', 'select', 'start', 'up']);
});

test('the information panel stops the game and the sound, and gives the focus back', async () => {
  const app = await text('../public/app.js');
  for (const pattern of [/if \(panelOpen\(\)\) pending = 0/, /suspendForUi\(true\)/, /setAttribute\('inert', ''\)/, /removeAttribute\('inert'\)/, /panelReturnFocus/, /suspendForVisibility\(document\.hidden\)/]) assert.match(app, pattern);
});

test('the deployed tree is the page and its modules, every import exists and every file carries its licence', async () => {
  assert.deepEqual((await readdir(here('../public/'))).sort(), ['app.js', 'index.html', 'src']);
  for (const name of await modules()) {
    const url = here(`../public/${name}`);
    const source = await readFile(url, 'utf8');
    assert.match(source, /^\/\/ SPDX-License-Identifier: (GPL-3\.0-or-later( AND MIT)?|MIT)$/m, `${name} has no SPDX line`);
    for (const m of source.matchAll(/from\s+['"](\.[^'"]+)['"]/g)) assert.ok((await stat(new URL(m[1], url))).isFile(), `${name} imports ${m[1]}`);
  }
});

test('the page loads nothing from outside but the counter that the whole collection uses, and uses no eval', async () => {
  const html = await text('../public/index.html');
  assert.deepEqual([...html.matchAll(/(?:src|href)="((?:https?:)?\/\/[^"]+)"/g)].map((m) => m[1]), ['https://gc.zgo.at/count.js']);
  assert.match(html, /<script data-goatcounter="https:\/\/grugnetto\.goatcounter\.com\/count" async src="https:\/\/gc\.zgo\.at\/count\.js"><\/script>\s*<\/body>/);
  for (const name of await modules()) {
    const source = await text(`../public/${name}`);
    assert.doesNotMatch(source, /\beval\s*\(|new Function\(|document\.write/, name);
    assert.doesNotMatch(source, /https?:\/\/(?!linkingtechnologies\.github\.io)/, `${name} has a remote address`);
  }
});

test('what a player reads has no development vocabulary, in English and in Italian', async () => {
  const html = await text('../public/index.html');
  const app = await text('../public/app.js');
  const strings = app.slice(app.indexOf('const STRINGS = {'), app.indexOf('const audioToggle'));
  assert.ok(strings.length > 1000);
  const visible = `${html.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!--[\s\S]*?-->/g, '')}\n${strings}`;
  assert.doesNotMatch(visible, /oracle|sha-?256|cartridge image|\bROM\b|provenance|archaeolog|debug|checksum/i);
});
