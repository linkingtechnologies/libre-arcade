// Builds cover.html (all covers, one per #id) and, with --png, <game>/cover.png.
// It writes cover.html here and each cover.png into its game's folder.
//   node covers-tool/build.cjs --png [id ...]
const fs = require('fs');
const path = require('path');
const url = require('url');
const cp = require('child_process');
const games = require('./games.cjs');
const specs = require('./specs.cjs');

const root = path.join(__dirname, '..');
const missing = [];
const data = games.map(g => {
  const s = specs[g.id];
  if (!s) throw new Error('no spec for ' + g.id);
  const layers = s.layers.map(l => {
    if (l.css) return l;
    let src = l.src;
    if (l.shot) src = `${g.id}/screenshots/${l.shot}`;
    if (!fs.existsSync(path.join(root, src))) missing.push(`${g.id}: ${src}`);
    return { ...l, src: '../' + src };
  });
  return { id: g.id, title: s.title ?? g.title, showTitle: s.showTitle !== false, year: s.year ?? g.year,
    category: g.category, bg: s.bg || '#101014', authors: s.authors, licence: s.licence, layers };
});
if (missing.length) throw new Error('missing files:\n' + missing.join('\n'));

const template = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
fs.writeFileSync(path.join(__dirname, 'cover.html'), template.replace('/*DATA*/[]', JSON.stringify(data)));

if (process.argv.includes('--png')) {
  const only = process.argv.slice(process.argv.indexOf('--png') + 1);
  const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
  const page = url.pathToFileURL(path.join(__dirname, 'cover.html')).href;
  for (const d of data.filter(d => !only.length || only.includes(d.id))) {
    cp.spawnSync(edge, ['--headless', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files',
      '--virtual-time-budget=4000', '--window-size=1000,1000',
      `--screenshot=${path.join(root, d.id, 'cover.png')}`, `${page}#${d.id}`], { timeout: 60000 });
  }
}
console.log(data.length, 'covers');
