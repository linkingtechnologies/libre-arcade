// Writes comet-pinball.svg: the table's own walls, fixtures and flippers, taken
// from the port's physics module (a translation of the original's geometry),
// with a new comet drawn over it.
const fs=require('fs'),path=require('path');
global.window={};
require('../comet-pinball/public/data/playfield.js');
const P=require('../comet-pinball/public/js/physics.js');
const make=P.makeGeometry||(pf=>P.createEngine(pf).geometry);
const geo=make(window.COMET_PLAYFIELD);
const flippers=P.makeFlippers?P.makeFlippers():P.createEngine(window.COMET_PLAYFIELD).flippers;

// The table (.76 x 1.40) fills the height under the title.
const S=470, X=(1000-.76*S)/2, Y=246+1.40*S;
const x=v=>+(X+v*S).toFixed(1), y=v=>+(Y-v*S).toFixed(1);
const poly=(pts,attr)=>`<polygon points="${pts.map(p=>x(p.x)+','+y(p.y)).join(' ')}" ${attr}/>`;
const shapes=geo.polygons.map(p=>{
  const blue=/^bottom|flipper-corner/.test(p.kind);
  return poly(p.points,`fill="${blue?'#1c4a8c':/wall|ground|ceiling|curve|plunger/.test(p.kind)?'#7cf6a8':'#0b2a1b'}" stroke="${blue?'#8fd0ff':'#7cf6a8'}" stroke-width="2.5"`);
}).join('');
const bumpers=geo.circles.filter(c=>c.kind==='bumper').map(c=>
  `<circle cx="${x(c.x)}" cy="${y(c.y)}" r="${c.r*S}" fill="#0d3a2a" stroke="#9dffc4" stroke-width="5"/>`+
  `<path d="M${x(c.x)} ${y(c.y)}h${c.r*S*.9}" stroke="#d6ffe4" stroke-width="4"/>`).join('');
const flips=['left','right'].map(n=>{const f=P.flipperWorldShape(flippers[n]);
  return poly(f.poly,'fill="#eef3ff"')+[f.pivot,f.tip].map(c=>`<circle cx="${x(c.x)}" cy="${y(c.y)}" r="${c.r*S}" fill="#eef3ff"/>`).join('')+
    `<circle cx="${x(f.pivot.x)}" cy="${y(f.pivot.y)}" r="${f.pivot.r*S*.55}" fill="#e0455f"/>`;}).join('');
let seed=2013;const rnd=()=>(seed=(seed*48271)%2147483647)%1000;
const stars=Array.from({length:80},(_,i)=>`<circle cx="${rnd()}" cy="${rnd()}" r="${1+i%3}" fill="#fff" opacity="${.35+(i%5)/10}"/>`).join('');
// The comet: the ball sits between the three bumpers and the middle of the table.
const bx=x(.43), by=y(.78);
fs.writeFileSync(path.join(__dirname,'comet-pinball.svg'),`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000">
<defs>
<radialGradient id="sky" cx="50%" cy="55%" r="75%"><stop offset="0" stop-color="#2b2470"/><stop offset=".55" stop-color="#11143c"/><stop offset="1" stop-color="#05061a"/></radialGradient>
<linearGradient id="tail" gradientUnits="userSpaceOnUse" x1="20" y1="300" x2="${bx}" y2="${by}"><stop offset="0" stop-color="#2bd9ff" stop-opacity="0"/><stop offset=".55" stop-color="#2bd9ff" stop-opacity=".65"/><stop offset=".85" stop-color="#ffd35a"/><stop offset="1" stop-color="#fff"/></linearGradient>
<radialGradient id="ball" cx="36%" cy="32%" r="72%"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#e3e8f2"/><stop offset=".7" stop-color="#8b93a8"/><stop offset=".9" stop-color="#3f465c"/><stop offset="1" stop-color="#aab4cc"/></radialGradient>
<radialGradient id="glow"><stop offset=".3" stop-color="#ffe9a8" stop-opacity=".9"/><stop offset="1" stop-color="#ff8a2b" stop-opacity="0"/></radialGradient>
</defs>
<rect width="1000" height="1000" fill="url(#sky)"/>${stars}
<rect x="${x(0)}" y="${y(1.40)}" width="${.76*S}" height="${1.40*S}" rx="10" fill="#030a08" opacity=".9"/>
${shapes}${bumpers}${flips}
<g fill="none" stroke="url(#tail)" stroke-linecap="round">
<path d="M10 330 C 230 340, 400 420, ${bx} ${by}" stroke-width="78" opacity=".55"/>
<path d="M60 290 C 280 300, 440 380, ${bx+25} ${by-28}" stroke-width="18"/>
<path d="M20 420 C 210 430, 360 500, ${bx-30} ${by+22}" stroke-width="14"/>
</g>
<circle cx="${bx}" cy="${by}" r="100" fill="url(#glow)"/>
<circle cx="${bx}" cy="${by}" r="48" fill="url(#ball)"/>
</svg>
`);
console.log(geo.polygons.length,'polygons',geo.circles.length,'circles');
