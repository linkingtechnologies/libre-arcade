// Writes <game>/cover.webp, the light copy the arcade page serves, from <game>/cover.png.
//   node covers-tool/web.cjs [id ...]
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const root = path.join(__dirname, '..');
const only = process.argv.slice(2);
const names = require('./games.cjs').map(g => g.id).filter(id => !only.length || only.includes(id));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'covers-'));
const page = path.join(tmp, 'c.html');
const url = p => 'file:///' + p.replace(/\\/g, '/');
// Plain <img> tags and a synchronous onload, so that the DOM dump waits for the work.
fs.writeFileSync(page, `<body>${names.map(id => `<img data-id="${id}" src="${url(path.join(root, id, 'cover.png'))}" width="10">`).join('')}<script>
onload = () => {
  for (const i of [...document.images]) {
    const c = document.createElement('canvas'); c.width = c.height = 540;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, 540, 540);
    const p = document.createElement('p'); p.textContent = i.dataset.id + ' ' + c.toDataURL('image/webp', 0.82); document.body.append(p);
  }
};
</script>`);
const dom = cp.execFileSync(EDGE, ['--headless', '--allow-file-access-from-files', '--dump-dom', url(page)],
  { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
fs.rmSync(tmp, { recursive: true, force: true });
let n = 0, bytes = 0;
for (const [, name, data] of dom.matchAll(/<p>([\w-]+) data:image\/webp;base64,([^<]+)<\/p>/g)) {
  const b = Buffer.from(data, 'base64'); fs.writeFileSync(path.join(root, name, 'cover.webp'), b); n++; bytes += b.length;
}
if (n !== names.length) throw new Error(`converted ${n} of ${names.length}`);
console.log(n, 'covers,', Math.round(bytes / 1024), 'KB');
