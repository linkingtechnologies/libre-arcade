// SPDX-License-Identifier: GPL-3.0-or-later
// Writes, from the game list in index.html:
//   - the plain list of games inside <div id="categories">, for readers that do
//     not run JavaScript (the page's own script replaces it with the cards);
//   - sitemap.xml.
// Run it after adding or changing a game:  node scripts/static-list.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SITE = 'https://linkingtechnologies.github.io/libre-arcade/';
const START = '<!-- static-list:start, written by scripts/static-list.mjs -->';
const END = '<!-- static-list:end -->';

const at = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url));
const page = readFileSync(at('index.html'), 'utf8');
const eol = page.includes('\r\n') ? '\r\n' : '\n';

// The two arrays are this repository's own code, so evaluating them is safe.
const array = (name) => {
  const found = page.match(new RegExp(`const ${name} = (\\[[\\s\\S]*?\\r?\\n    \\]);`));
  if (!found) throw new Error(`index.html: ${name} not found`);
  return new Function(`return ${found[1]};`)();
};
const categories = array('CATEGORIES');
const games = array('GAMES');

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const list = categories.flatMap((category) => [
  `      <h2>${escape(category.label.en)}</h2>`,
  '      <ul>',
  ...games
    .filter((game) => game.category === category.id)
    .map((game) => `        <li><a href="${escape(game.href)}">${escape(game.title)}</a>: ${escape(game.desc.en)}</li>`),
  '      </ul>',
]);
const listed = list.filter((line) => line.includes('<li>')).length;
if (listed !== games.length) throw new Error(`${games.length - listed} games have an unknown category`);

const block = [`<div id="categories">`, `      ${START}`, ...list, `      ${END}`, '    </div>'].join(eol);
const current = new RegExp(`<div id="categories">(?:\\s*${START}[\\s\\S]*?${END}\\s*)?</div>`);
if (!current.test(page)) throw new Error('index.html: <div id="categories"> not found');
writeFileSync(at('index.html'), page.replace(current, () => block));

const urls = [SITE, ...games.map((game) => SITE + game.href)];
writeFileSync(at('sitemap.xml'), [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...urls.map((url) => `  <url><loc>${escape(url)}</loc></url>`),
  '</urlset>',
  '',
].join('\n'));

console.log(`${games.length} games listed, ${urls.length} addresses in sitemap.xml`);
