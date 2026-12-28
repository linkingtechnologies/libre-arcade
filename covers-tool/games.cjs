// The arcade page's own game list, read from index.html (never written).
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..');
const h=fs.readFileSync(path.join(root,'index.html'),'utf8');
const src=h.slice(h.indexOf('const GAMES = ['),h.indexOf('function storageGet'));
module.exports=eval(src.replace('const GAMES =','')).map(g=>({...g,id:g.href.split('/')[0]}));
