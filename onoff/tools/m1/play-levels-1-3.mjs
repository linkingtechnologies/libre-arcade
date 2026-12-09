// SPDX-License-Identifier: GPL-3.0-or-later
// M1 evaluation tooling for ONOFF, not part of the game. Plays levels 1 to 3
// of the restored page in real time: Chrome's own requestAnimationFrame, the
// real fixed-step shim, keys held and released by watching the guy's
// position (closed loop), not by fixed timings.
//   npm run dev   (in another shell), then
//   node tools/m1/play-levels-1-3.mjs [base URL, default http://localhost:8097/]
import { launch, evaluate, open } from "../m0/harness.mjs";

const url = new URL("game.html", process.argv[2] ?? "http://localhost:8097/").href;
const b = await launch();
const errors = [];
b.cdp.on((m) => { if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.text); });
await open(b.cdp, url, { virtual: false });
const result = await evaluate(b.cdp, String.raw`(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const key = (t, k) => document.dispatchEvent(new KeyboardEvent(t, { key: k, bubbles: true }));
  const tap = async (k) => { key('keydown', k); await sleep(60); key('keyup', k); };
  const num = (id) => [...document.querySelectorAll('#' + id + ' rect')].map((r) => ((r.getAttribute('fill') || '').match(/\d+/) || [''])[0]).join('');
  const st = () => { const g = document.getElementById('guy').parentNode; return { x: +g.getAttribute('x'), y: +g.getAttribute('y'), level: num('level-counter'), deaths: num('death-counter'), on: document.body.classList.contains('on') }; };
  const until = async (cond, ms) => { const t = Date.now(); while (!cond()) { if (Date.now() - t > ms) return false; await sleep(5); } return true; };
  const log = [];
  const g0 = performance.now(), r0 = Date.now();
  await tap('Enter'); await sleep(1000);
  // After a level is won, advance() pauses 2 s (index.js): the 1300 ms waits
  // below start each level once the guy can move.
  const lv = () => st().level;
  // Level 1: walk, jump at the edge of the gap.
  let start = lv(); log.push(['level 1 start', st()]);
  key('keydown', 'd'); await until(() => st().x >= 280, 3000);
  key('keydown', 'w'); await sleep(350); key('keyup', 'w');
  log.push(['level 1 done', await until(() => lv() !== start, 4000), st()]); key('keyup', 'd');
  // Level 2: three toggles drop through the floors, then walk.
  await until(() => st().x === 371, 3000); await sleep(1300);
  start = lv(); log.push(['level 2 start', st()]);
  for (let i = 0; i < 3; i++) { await tap(' '); await sleep(600); log.push(['  toggle ' + (i + 1), st()]); }
  key('keydown', 'd');
  log.push(['level 2 done', await until(() => lv() !== start, 4000), st()]); key('keyup', 'd');
  // Level 3: as level 1, toggling in mid-air so the dark far block appears.
  await until(() => st().x === 24, 3000); await sleep(1300);
  start = lv(); log.push(['level 3 start', st()]);
  key('keydown', 'd'); await until(() => st().x >= 280, 3000);
  key('keydown', 'w'); await sleep(150); await tap(' '); await sleep(200); key('keyup', 'w');
  log.push(['level 3 done', await until(() => lv() !== start, 4000), st()]); key('keyup', 'd');
  return { log, gameMsPerRealMs: +((performance.now() - g0) / (Date.now() - r0)).toFixed(3) };
})()`);
for (const [what, ...rest] of result.log) console.log(what.padEnd(14), rest.map((r) => JSON.stringify(r)).join(" "));
console.log("game ms per real ms:", result.gameMsPerRealMs, "page errors:", errors);
await b.close();
