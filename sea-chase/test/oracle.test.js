// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The rules of the game, observed by running the cartridge on tools/lib/atari.mjs. Where a test places
// something (the submarine on a treasure, say) the collision still comes from the drawn pixels.
import assert from 'node:assert/strict';
import test from 'node:test';
import { boot, bonus, clearCharges, moveSub, protect, S, score, screenText, setLevel, startGame, takeTreasure, toBcd } from '../tools/lib/drive.mjs';

const AUXSCREEN = 0x2000;

test('a new game: level 1, five submarines, fuel and bonus full', () => {
  const m = startGame();
  assert.equal(m.ram[S.LEVEL], 0);
  assert.equal(m.ram[S.SUBS], 4);
  assert.equal(score(m), 0);
  assert.ok(m.ram[S.FUEL] >= 0x52);
  assert.ok(bonus(m) > 990);
  assert.equal(screenText(m, 0x0600, 6), 'SCORE:');
});

test('fuel lasts about 22 seconds, then the submarine sinks and one is lost', () => {
  const m = startGame();
  // hold the collision latches clear but let the fuel run
  m.beforeVblank = () => { m.coll.ppf[0] = 0; };
  const frames = m.until(() => m.ram[S.FUEL] === 0, 1500);
  assert.ok(frames > 1300 && frames < 1335, `${frames} frames`);
  const depth = m.ram[S.YLOC];
  m.run(30);
  assert.ok(m.ram[S.YLOC] > depth, 'sinking');
});

test('the time limit counter drops its borrow and climbs back on level 3, not on level 1', () => {
  for (const [level, climbs] of [[1, false], [3, true]]) {
    const m = startGame();
    protect(m);
    setLevel(m, level);
    let previous = bonus(m), rose = false;
    for (let i = 0; i < 400; i++) {
      m.run(1);
      rose ||= bonus(m) > previous;
      previous = bonus(m);
    }
    assert.equal(rose, climbs, `level ${level}`);
  }
});

test('when the time limit runs out the game is over', () => {
  const m = startGame();
  protect(m);
  m.ram[S.BONUS + 2] = 0;
  m.ram[S.BONUS] = 0x05;
  m.until(() => m.ram[S.SUBS] === 0xff, 100);
});

test('a mine costs a submarine', () => {
  const m = startGame();
  moveSub(m, 0x48, 0x54);
  m.until(() => m.ram[S.SUBEX] !== 0, 10);
  m.until(() => m.ram[S.SUBS] === 3, 200);
});

test('open water does not', () => {
  const m = startGame();
  m.run(20);
  assert.equal(m.ram[S.SUBEX], 0);
});

test('eleven treasures, then the missile arms the submarine; each scores 20 x level', () => {
  for (const level of [1, 4]) {
    const m = startGame();
    protect(m);
    setLevel(m, level);
    m.run(2);
    for (let i = 0; i < 11; i++) takeTreasure(m);
    assert.equal(m.ram[S.TCOUNT], 11);
    assert.equal(m.ram[S.POLARM], 0);
    takeTreasure(m);
    assert.equal(m.ram[S.POLARM], 0xff);
    assert.equal(m.ram[0x02c0], 0x1f, 'the submarine changes colour');
    assert.equal(score(m), 12 * 20 * level);
  }
});

// Open water between the columns of mines, as the submarine's position: the missile's way up is clear.
const GAPS = [81, 109, 137, 165];

function armed() {
  const m = startGame();
  protect(m);
  for (let i = 0; i < 12; i++) takeTreasure(m);
  return m;
}

test('the missile that hits the ship wins the level and pays the bonus', () => {
  const m = armed();
  // wait for the ship to come over a gap, then fire from below it
  m.until(() => Math.abs(m.ram[S.SXLOC1] - (GAPS[2] - 2)) <= 1, 1500);
  moveSub(m, GAPS[2], 0x50);
  m.run(2);
  clearCharges(m);
  m.run(2, { fire: true });
  m.until(() => m.ram[S.SHIPSUNK] !== 0, 40);
  const before = score(m);
  let paid = 0;
  m.until(() => { paid ||= m.ram[S.LEVEL] === 1 ? score(m) - before : 0; return m.ram[S.LEVEL] === 1; }, 200);
  assert.ok(paid > 900 && paid <= 1000, `bonus paid: ${paid}`);
  m.until(() => screenText(m, AUXSCREEN, 160).includes('ADVANCE TO LEVEL 2'), 400);
  assert.match(screenText(m, AUXSCREEN, 160), /MISSION SUCCESSFUL/);
  m.until(() => m.ram[S.INITFLAG] === 0 && m.ram[S.TCOUNT] === 0, 600);
  assert.equal(m.ram[S.ROUND], 1);
});

test('the missile that misses repeats the level', () => {
  const m = armed();
  moveSub(m, m.ram[S.SXLOC1] < 0x80 ? GAPS[3] : GAPS[0], 0x50);
  m.run(2);
  clearCharges(m);
  m.run(2, { fire: true });
  m.until(() => m.ram[S.POLPOS] === 0x30, 40);                      // all the way to the top
  m.until(() => screenText(m, AUXSCREEN, 160).includes('REPEAT LEVEL 1'), 600);
  assert.match(screenText(m, AUXSCREEN, 160), /MISSION FAILED/);
  assert.equal(m.ram[S.LEVEL], 0);
  assert.equal(m.ram[S.POLARM], 0);
});

test('an extra submarine at 10,000 points', () => {
  const m = startGame();
  protect(m);
  m.ram[S.SCORE1 + 2] = toBcd(99);
  m.ram[S.SCORE1] = toBcd(90);
  takeTreasure(m);
  assert.equal(score(m), 10010);
  assert.equal(m.ram[S.SUBS], 5);
});

// drones appear at once on the hardest step of the odds table
function withDrone() {
  const m = startGame();
  protect(m);
  m.ram[S.DIFFICULTY] = 3;
  m.ram[S.ROUND] = 4;
  m.until(() => m.ram[S.DXLOC] !== 0 && m.ram[S.DMODE] < 0x80, 2000);
  m.run(2);
  return m;
}

test('a drone that runs into a mine still pays 250', () => {
  const m = withDrone();
  const before = score(m);
  m.ram.fill(0, 0x2600, 0x2700);
  m.ram[S.DXLOC] = 0x48;
  m.ram[S.DYLOC] = 0x54;
  m.until(() => m.ram[S.DMODE] >= 0x80, 20);
  assert.equal(score(m) - before, 250);
});

test('a torpedoed drone pays 250', () => {
  const m = withDrone();
  const before = score(m);
  moveSub(m, m.ram[S.DXLOC] - 4, m.ram[S.DYLOC]);
  m.run(1);
  m.run(2, { fire: true });
  m.until(() => m.ram[S.DMODE] >= 0x80 || m.ram[S.DMODE + 1] >= 0x80, 20);
  assert.equal(score(m) - before, 250);
});

test('a torpedoed depth charge pays 5', () => {
  const m = startGame();
  protect(m);
  const columns = [0x36, 0x52, 0x6e, 0x8a, 0xa6, 0xc2];
  let i = -1;
  m.until(() => {
    i = columns.findIndex((_, k) => k > 0 && m.ram[S.DCMODE + k] < 4 && m.ram[S.DCYLOC + k] >= 2 && m.ram[S.DCYLOC + k] <= 5);
    return i > 0;
  }, 3000);
  moveSub(m, columns[i] - 4, 48 + 16 * m.ram[S.DCYLOC + i]);
  m.run(1);
  m.run(2, { fire: true });
  m.until(() => score(m) === 5, 20);
});

test('game over goes back to the title, and the high score stays', () => {
  const m = startGame();
  protect(m);
  takeTreasure(m);
  m.ram[S.SUBS] = 0;
  m.beforeVblank = null;
  moveSub(m, 0x48, 0x54);
  m.until(() => /GAME +OVER/.test(screenText(m, AUXSCREEN, 160)), 600);
  m.until(() => m.ram[0x0231] >= 0xb9, 600);                        // the title's display list again
  m.run(30);
  m.run(2, { fire: true });
  m.until(() => m.ram[S.INITFLAG] === 0 && m.ram[S.FUEL] !== 0, 120);
  m.run(2);
  assert.equal(score(m), 0);
  assert.equal(screenText(m, 0x0600 + 27, 6), '000020');
});

test('SELECT chooses the difficulty on the title screen', () => {
  const m = boot();
  m.run(60);
  m.run(2, { console: 2 });
  m.run(20);
  assert.equal(m.ram[S.DIFFICULTY], 1);
  m.run(2, { fire: true });
  m.until(() => m.ram[S.INITFLAG] === 0 && m.ram[S.FUEL] !== 0, 120);
  assert.equal(m.ram[S.FRICVAL], 6);
});

test('OPTION pauses and resumes', () => {
  const m = startGame();
  protect(m);
  m.run(4, { console: 4 });
  m.run(4);
  const held = bonus(m), ship = m.ram[S.SXLOC1];
  m.run(120);
  assert.equal(bonus(m), held);
  assert.equal(m.ram[S.SXLOC1], ship);
  m.run(4, { console: 4 });
  m.run(60);
  assert.ok(bonus(m) < held);
});

test('when the title tune ends the game plays itself', () => {
  const m = boot();
  m.until(() => m.ram[S.DEMO] === 5 && m.ram[S.SUBS] === 0 && m.ram[S.INITFLAG] === 0 && m.cpu.pc < 0xb000, 6000);
  const ship = m.ram[S.SXLOC1];
  m.run(60);
  assert.notEqual(m.ram[S.SXLOC1], ship);
});
