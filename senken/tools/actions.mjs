#!/usr/bin/env node
// SPDX-License-Identifier: GPL-2.0-only
// The sessions in which the port's tools are compared with the original's: the
// same button presses, on the same points of the same pictures, and the same
// days passing, to both.
//
//   node tools/actions.mjs script GAME     commands for the drawing oracle (draw.c)
//   node tools/actions.mjs compare DIR     against DIR/actions.sha256, the sha256sum of
//                                          what the oracle wrote
//   node tools/actions.mjs record DIR      keeps those fingerprints for the tests

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Server } from '../public/src/rules/server.js';
import { NOPOWER, NOWATER } from '../public/src/rules/map.js';
import { drawMap, squareAt } from '../public/src/view/draw.js';
import { decodeFont } from '../public/src/view/font.js';
import { money } from '../public/src/rules/server.js';
import * as reports from '../public/src/view/reports.js';
import { Pictures } from '../public/src/view/pictures.js';
import { Frame } from '../public/src/view/raster.js';
import { Screen } from '../public/src/view/screen.js';
import { ACTION, Tools } from '../public/src/view/tools.js';
import { loadData } from './transcript.mjs';
import { fingerprint, ppm, read } from './views.mjs';

const fixture = fileURLToPath(new URL('../test/fixtures/tools.json', import.meta.url));

/** The scenario of a session: its name up to the first hyphen. */
const scenario = (session) => session.split('-')[0];

/** One game, played the same way by the port and, from the script, by the original. */
class Session {
  constructor(game, pictures, font, server) {
    this.game = game;
    this.pictures = pictures;
    this.font = font;
    this.server = server;
    this.tools = new Tools(server);
    this.map = server.map;
    this.script = ['login tester x', `selectgame ${scenario(game)}.game`];
    this.outputs = new Map();
    this.sent = [];
    this.used = new Set();
    this.shots = 0;
  }

  view(x, y, { dirview = 0, zoom = 0, width = 640, height = 400 } = {}) {
    this.seen = { x, y, dirview, zoom, width, height };
    this.script.push(`!view ${width} ${height} ${dirview} ${zoom} ${x} ${y}`);
  }

  screen() {
    const { x, y, dirview, zoom, width, height } = this.seen;
    const screen = new Screen(this.map, width, height);
    screen.rotate(dirview);
    for (let i = 0; i < Math.abs(zoom); i++) screen.zoom(Math.sign(zoom));
    screen.centreOn(x, y);
    return screen;
  }

  /** A picture that is compared. */
  shot(what) {
    const name = `${this.game}-${String(++this.shots).padStart(3, '0')}-${what}.ppm`;
    this.script.push(`!shot ../${name}`);
    const screen = this.screen();
    const frame = new Frame(screen.width, screen.height);
    const tools = this.tools.activity === null ? null : this.tools;
    drawMap(frame, screen, this.server.tiles, this.pictures, tools, this.font);
    this.outputs.set(name, ppm(frame));
  }

  tool(activity) {
    const number = typeof activity === 'number' ? activity : this.server.objects.byName(activity);
    if (number === -1) throw new Error(`no object ${activity}`);
    this.script.push(`!tool ${number}`);
    this.missed = false;
    this.tools.select(number);
  }

  /**
   * A button or pointer event on the middle of a square. The original asks its
   * last picture which square that is, so it draws one first.
   */
  event(what, [x, y], held) {
    const screen = this.screen();
    const [sx, sy] = screen.toScreen(x, y);
    const px = sx - screen.x + screen.tilex / 2;
    const py = sy - screen.y + screen.tiley / 2 - screen.tileheight * this.map.height(x, y);
    // A session must not press where the original would read at random.
    if (px < 0 || px >= screen.width || py < 0 || py >= screen.height) {
      throw new Error(`${this.game}: ${px},${py}, meant for ${x},${y}, is off the window`);
    }
    const square = squareAt(screen, this.server.tiles, px, py);
    // Parts of a large building answer to no square: neither program does anything,
    // and a press there starts no stroke.
    if (what === 'press') this.missed = !square;
    if (!square || (this.missed && what !== 'press' && held !== 0)) return;
    this.script.push('!shot ../scratch.ppm', `!${what} ${px} ${py}${what === 'move' ? ` ${held}` : ''}`);
    this.tools.sent = undefined;
    if (what === 'press') this.tools.press(...square);
    else if (what === 'move') this.tools.move(...square, held === 1);
    else this.tools.release(...square);
    if (this.tools.sent) {
      this.sent.push('TXN_START', ...this.tools.sent.map((order) => `SET${order.slice(3)}`), 'TXN_COMMIT');
    }
  }

  hover(square) { this.event('move', square, 0); }

  press(square) { this.event('press', square); }

  drag(square) { this.event('move', square, 1); }

  release(square) { this.event('release', square); }

  /** Press, drag, look, let go, look again. */
  stroke(what, from, to = from) {
    this.press(from);
    if (to !== from) this.drag(to);
    this.shot(`${what}-held`);
    this.release(to);
    this.state();
    this.shot(`${what}-done`);
  }

  /** Lets time pass, one day after another. */
  days(count) {
    this.script.push(`!days ${count}`);
    for (let i = 0; i < count; i++) {
      this.server.passDay();
      const over = reports.gameOver(this.server.read());
      if (over && this.alerts) this.append(`${this.game}.alerts`, `${this.server.time} ${over}\n`);
    }
  }

  /** An order of the loan or tax windows: to the port as the client writes it. */
  order(script, command) {
    this.script.push(script);
    this.server.read();
    this.server.command(command);
    this.server.read();
    this.sent.push(command);
  }

  borrow(amount) { this.order(`!borrow ${amount}`, reports.borrow(amount)); }

  payback(num) { this.order(`!payback ${num}`, reports.payback(num)); }

  taxes(...rates) {
    for (const [i, name] of reports.TAXES.entries()) {
      this.order(`!tax ${name} ${rates[i]}`, reports.setTax(name, rates[i]));
    }
  }

  /**
   * The window about a square, on two squares of every kind there is: by object,
   * owner, power and water. The parts of a large building count as kinds of their
   * own, and one square of the last row and column is asked too.
   */
  squares() {
    const { map } = this;
    const found = new Map();
    const chosen = [];
    for (let y = 0; y < map.sizey; y++) {
      for (let x = 0; x < map.sizex; x++) {
        const kind = [map.at(x, y), map.ownerBits(x, y), map.flag(x, y, NOPOWER), map.flag(x, y, NOWATER),
          ...map.tileTop(x, y).map((corner, i) => [x, y][i] - corner)].join();
        const many = found.get(kind) ?? 0;
        if (many >= 2) continue;
        found.set(kind, many + 1);
        chosen.push([x, y]);
      }
    }
    chosen.push([map.sizex - 1, map.sizey - 1]);
    for (const [x, y] of chosen) {
      this.script.push(`!spot ../${this.game}.spots ${x} ${y}`);
      this.server.read();
      this.server.command(reports.askSquare(x, y));
      const rows = reports.square(this.server.read()).map(([name, value]) => `${name} = ${value}\n`);
      this.append(`${this.game}.spots`, `spot ${x} ${y}\n${rows.join('')}`);
    }
  }

  /** From now on the alerts are compared, with the day each comes. */
  watch() {
    this.alerts = true;
    this.script.push(`!alerts ../${this.game}.alerts`);
  }

  /** What the report windows would show, written as the oracle writes it. */
  report() {
    this.script.push(`!report ../${this.game}.report`);
    const ask = (command) => {
      this.server.read();
      this.server.command(command);
      return this.server.read();
    };
    const answer = ask('finances');
    const accounts = reports.finances(answer);
    const people = reports.population(ask('populationstats'));
    const row = (name, amounts) => [name, ...amounts.map(money)].join(' | ');
    const group = (name, g) => [name, g.size, money(g.income), `${g.housed}%`, `${g.working}%`, g.happy].join(' | ');
    this.append(`${this.game}.report`, `${[
      'finances',
      ...accounts.rows.map((r) => row(r.name, r.amounts)),
      row('Total', accounts.total),
      row('Total (excluding one time charges)', accounts.recurring),
      ...reports.loans(answer).map((loan) => `loan ${loan.num} | ${reports.loanText(loan)}`),
      'statistics',
      ...reports.statistics(ask('stats')).map(([name, value]) => `${name} = ${value}`),
      'population',
      ...people.groups.map((g) => group(`${g.from}-${g.to}`, g)),
      group('Total', people.total),
      'goal',
      reports.words(ask('getgoal')),
      'mood',
      reports.words(ask('gethappiness')),
      'taxes',
      ...reports.TAXES.map((name) => `${name} = ${reports.taxRate(ask(reports.askTax(name)))}`),
    ].join('\n')}\n`);
  }

  append(file, text) {
    this.outputs.set(file, (this.outputs.get(file) ?? '') + text);
  }

  state() {
    this.script.push(`!state ../${this.game}.state`);
    const lines = [`money ${this.server.player.cash()} cost ${this.tools.cost}`, ...this.sent];
    this.append(`${this.game}.state`, `${lines.join('\n')}\n`);
    this.sent = [];
  }

  board() {
    this.script.push(`!board ../${this.game}.board`);
    const { map } = this;
    const lines = [`money ${this.server.player.cash()}`];
    for (let y = 0; y < map.sizey; y++) {
      for (let x = 0; x < map.sizex; x++) {
        lines.push(`${map.at(x, y)} ${map.height(x, y) & 255} ${map.ownerBits(x, y)} ${map.occupancy(x, y)}`);
      }
    }
    this.append(`${this.game}.board`, `${lines.join('\n')}\n`);
  }

  /** The first free, flat, empty block of the player's land. */
  block(wide, tall) {
    const { map } = this;
    const free = (x, y) => map.inside(x, y) && !this.used.has(`${x},${y}`) && map.ownerBits(x, y) === 1
      && map.objects.isEmptyLand(map.at(x, y)) && map.isLevel(x, y);
    for (let x = 1; x < map.sizex - wide; x++) {
      for (let y = 1; y < map.sizey - tall; y++) {
        let all = true;
        for (let i = 0; i < wide && all; i++) {
          for (let j = 0; j < tall && all; j++) all = free(x + i, y + j);
        }
        if (!all) continue;
        for (let i = 0; i < wide; i++) {
          for (let j = 0; j < tall; j++) this.used.add(`${x + i},${y + j}`);
        }
        return (i, j) => [x + i, y + j];
      }
    }
    throw new Error(`${this.game}: no free block of ${wide} by ${tall}`);
  }
}

const ZONES = ['ZoneHouse', 'ZoneOffice', 'ZoneIndustrial', 'ZoneCommercial', 'ZoneFarm'];
const BUILDINGS = [
  'MiniSchool', 'School', 'University', 'Sheriff', 'Police', 'Clinic', 'Hospital', 'FireStation',
  'PowerGas', 'PowerCoal', 'PowerNuclear', 'Well', 'Tower', 'Trees', 'Park', 'Pool', 'Golf', 'DumpEmpty',
];

/** Borrows, puts one of each on free land, lets a month pass and looks around. */
function build(s, names) {
  s.borrow(3400000);
  for (const [i, name] of names.entries()) {
    const [wide, tall] = s.server.tiles.size(s.server.objects.byName(name));
    const land = s.block(wide + 2, tall + 2);
    s.view(...land(1, 1), { dirview: i % 4 });
    s.tool(name);
    s.stroke(name, land(1, 1));
  }
  s.days(35);
  s.state();
  s.report();
  s.board();
  s.squares();
}

const PLANS = {
  growcity(s) {
    const road = s.block(10, 10);
    s.view(...road(5, 5));
    s.tool('Road');
    s.hover(road(1, 1));
    s.shot('road-cursor');
    s.stroke('road', road(1, 1), road(6, 4));
    s.stroke('road-back', road(8, 8), road(3, 2));
    s.stroke('road-again', road(1, 1), road(1, 6));
    for (const [i, zone] of ZONES.entries()) {
      const land = s.block(4, 5);
      s.view(...land(2, 2), { dirview: i % 4 });
      s.tool(zone);
      s.stroke(zone, land(0, 0), land(2, 3));
    }
    const mixed = s.block(8, 8);
    s.view(...mixed(4, 4));
    s.tool('School');
    s.stroke('school', mixed(1, 1));
    s.tool('Road');
    s.stroke('road-beside', mixed(0, 6), mixed(6, 6));
    // Over what is built: the road must show red, and nothing happens.
    s.tool('Road');
    s.stroke('road-over', mixed(1, 0), mixed(1, 7));
    s.tool(ACTION.DEMOLISH);
    for (const dirview of [0, 1, 2, 3]) {
      s.view(...mixed(3, 4), { dirview });
      s.hover(mixed(1, 6));
      s.shot(`demolish-cursor-${dirview}`);
      s.press(mixed(0, 0));
      s.drag(mixed(6, 7));
      s.shot(`demolish-marked-${dirview}`);
    }
    s.release(mixed(6, 7));
    s.state();
    s.shot('demolished');
    // Demolishing zones and buildings put down above.
    s.view(...road(5, 5));
    s.stroke('demolish-road', road(0, 0), road(9, 9));
    s.board();
    s.squares();
  },

  justplay(s) {
    // The largest first, while there is room.
    const area = (name) => s.server.tiles.size(s.server.objects.byName(name)).reduce((a, b) => a * b);
    for (const [i, name] of [...BUILDINGS].sort((a, b) => area(b) - area(a)).entries()) {
      // Room for two of them each way, with a square around.
      const [wide, tall] = s.server.tiles.size(s.server.objects.byName(name));
      const land = s.block(2 * wide + 2, 2 * tall + 2);
      s.view(...land(wide, tall), { dirview: i % 4, zoom: (i % 3) - 1 });
      s.tool(name);
      s.hover(land(1, 1));
      s.shot(`${name}-cursor`);
      s.stroke(name, land(1, 1), land(wide + 1, tall + 1));
      // Where it now stands nothing more can go.
      s.hover(land(1, 1));
      s.shot(`${name}-taken`);
    }
    s.board();
    s.squares();
  },

  // One of every building, and then the window about what stands. The session
  // above runs out of money after the first; these two borrow. The university
  // takes nearly all that can be had, so it has a session of its own; golf is the
  // session above's.
  'justplay-built'(s) {
    build(s, BUILDINGS.filter((name) => name !== 'University' && name !== 'Golf'));
  },

  'justplay-university'(s) {
    build(s, ['University']);
  },

  iowa(s) {
    // The player's land is a corner of 21 by 21; the rest is for sale.
    for (const [i, [zoom, dirview]] of [[0, 0], [1, 1], [-1, 2], [0, 3]].entries()) {
      s.view(22, 4 * i + 2, { zoom, dirview });
      s.tool(ACTION.BUYLAND);
      s.hover([23, 4 * i + 2]);
      s.shot(`buy-cursor-${i}`);
      s.stroke(`buy-${i}`, [21, 4 * i + 1], [23, 4 * i + 3]);
      s.tool(ACTION.BUYALL);
      s.stroke(`buyall-${i}`, [24, 4 * i], [25, 4 * i + 2]);
      s.tool(ACTION.SELLLAND);
      s.hover([20, 4 * i + 1]);
      s.shot(`sell-cursor-${i}`);
      s.stroke(`sell-${i}`, [22, 4 * i + 1], [23, 4 * i + 2]);
    }
    s.board();
    s.squares();
  },

  easy(s) {
    const land = s.block(14, 14);
    s.view(...land(6, 6));
    s.tool(ACTION.RAISE);
    s.hover(land(5, 5));
    s.shot('raise-cursor');
    for (let i = 0; i < 4; i++) s.stroke(`raise-${i}`, land(5, 5));
    s.stroke('raise-beside', land(7, 5));
    s.tool(ACTION.LOWER);
    for (let i = 0; i < 2; i++) s.stroke(`lower-${i}`, land(5, 5));
    s.stroke('lower-flat', land(11, 11));
    s.tool(ACTION.FLATTEN);
    s.hover(land(2, 2));
    s.shot('flatten-cursor');
    s.stroke('flatten', land(1, 1), land(8, 8));
    s.tool(ACTION.RAISE);
    s.stroke('raise-again', land(3, 9));
    s.tool(ACTION.FLATTEN);
    s.stroke('flatten-click', land(3, 9));
    s.tool(ACTION.RAISE);
    for (let i = 0; i < 2; i++) s.stroke(`hill-${i}`, land(8, 3));
    for (const dirview of [0, 1, 2, 3]) {
      for (const zoom of [-2, 1]) {
        const [from, to] = zoom > 0 ? [land(7, 3), land(8, 5)] : [land(5, 2), land(10, 5)];
        s.view(...land(7, 4), { dirview, zoom });
        s.tool('Road');
        s.press(from);
        s.drag(to);
        s.shot(`hill-road-${dirview}-${zoom}`);
        s.tool('School');
        s.press(from);
        s.drag(to);
        s.shot(`hill-school-${dirview}-${zoom}`);
      }
    }
    s.view(...land(8, 3));
    s.tool('ZoneHouse');
    s.stroke('zone-on-hill', land(6, 1), land(11, 6));
    s.tool(ACTION.RAISE);
    s.view(75, 75);
    s.hover([75, 75]);
    s.shot('raise-unowned');
    s.stroke('raise-unowned', [75, 75]);
    s.board();
    s.squares();
  },

  bigcity(s) {
    // Everything is owned and built, and money is short: large marks turn red.
    const places = [[50, 40], [21, 4], [35, 27], [56, 26], [100, 100]];
    for (const [i, [x, y]] of places.entries()) {
      for (const dirview of [0, 1, 2, 3]) {
        const zoom = [0, 1, -1, -2][(i + dirview) % 4];
        s.view(x, y, { dirview, zoom });
        s.tool(ACTION.DEMOLISH);
        s.hover([x, y]);
        s.shot(`cursor-${i}-${dirview}`);
        const near = zoom > 0 ? 1 : 3;
        s.press([x - near, y - near]);
        s.drag([x + near, y + near]);
        s.shot(`marked-${i}-${dirview}`);
        s.tool('PowerNuclear');
        s.press([x - near, y - near]);
        s.drag([x + near, y + near]);
        s.shot(`refused-${i}-${dirview}`);
      }
    }
    s.view(50, 40);
    s.tool(ACTION.DEMOLISH);
    s.stroke('demolish', [47, 37], [52, 42]);
    s.tool('Park');
    s.stroke('park', [48, 38], [50, 40]);
    s.tool(ACTION.SELLLAND);
    s.stroke('sell', [46, 36], [53, 43]);
    s.tool(ACTION.BUYALL);
    s.stroke('buy-back', [46, 36], [53, 43]);
    for (const [i, place] of places.entries()) {
      s.view(...place);
      s.tool(ACTION.DEMOLISH);
      s.stroke(`clear-${i}`, [place[0] - 3, place[1] - 3], [place[0] + 3, place[1] + 3]);
    }
    s.board();
    s.squares();
  },

  makemoney(s) {
    // No money and no land.
    s.view(60, 60);
    s.tool('Road');
    s.hover([60, 60]);
    s.shot('road-cursor');
    s.stroke('road', [58, 58], [63, 61]);
    s.tool(ACTION.BUYLAND);
    s.hover([60, 60]);
    s.shot('buy-cursor');
    s.stroke('buy', [59, 59], [61, 61]);
    s.tool(ACTION.RAISE);
    s.stroke('raise', [60, 60]);
    s.tool(ACTION.FLATTEN);
    s.stroke('flatten', [58, 58], [62, 62]);
    s.board();
    s.squares();
  },

  // Time passing: a town left to grow, and built on while it does.
  // The alerts: a deadline that passes, and a goal that is met (a scenario of
  // ours, tools/scenarios/won.game). Both come back every month.
  'easy-deadline'(s) {
    s.watch();
    s.days(800);
    s.state();
    s.report();
  },

  won(s) {
    s.watch();
    s.days(70);
    s.state();
    s.report();
  },

  'growcity-years'(s) {
    const { startx, starty } = s.server;
    const look = (what) => {
      for (const [i, zoom] of [0, -2].entries()) {
        s.view(startx, starty, { dirview: i * 2, zoom });
        s.shot(`${what}-${i}`);
      }
      s.state();
    };
    look('start');
    for (const [what, count] of [['day', 1], ['week', 6], ['month', 24], ['quarter', 60], ['year', 275]]) {
      s.days(count);
      look(what);
      s.report();
    }
    s.board();
    const land = s.block(8, 8);
    s.view(...land(4, 4));
    s.tool('Road');
    s.stroke('road', land(0, 3), land(7, 3));
    s.tool('ZoneHouse');
    s.stroke('houses', land(0, 1), land(7, 2));
    s.tool('ZoneCommercial');
    s.stroke('shops', land(0, 4), land(7, 5));
    s.days(365);
    s.shot('grown');
    // A release after days have passed, with the button held while they did.
    s.tool(ACTION.DEMOLISH);
    s.press(land(0, 1));
    s.drag(land(3, 4));
    s.days(40);
    s.shot('held');
    s.release(land(3, 4));
    s.state();
    s.shot('demolished');
    s.days(90);
    look('later');
    s.board();
    s.squares();
  },

  // A town from nothing: a road, power, water and every kind of zone.
  'iowa-town'(s) {
    const land = s.block(11, 11);
    s.view(...land(5, 5));
    s.tool('Road');
    s.stroke('road', land(0, 5), land(10, 5));
    s.tool('PowerGas');
    s.stroke('gas', land(0, 4));
    s.tool('Well');
    s.stroke('well', land(1, 4));
    for (const [what, zone, from, to] of [
      ['houses', 'ZoneHouse', [2, 3], [6, 4]], ['shops', 'ZoneCommercial', [7, 3], [8, 4]],
      ['offices', 'ZoneOffice', [9, 3], [10, 4]], ['industry', 'ZoneIndustrial', [0, 6], [4, 7]],
      ['farms', 'ZoneFarm', [5, 6], [10, 10]],
    ]) {
      s.tool(zone);
      s.stroke(what, land(...from), land(...to));
    }
    for (const [i, count] of [8, 30, 60, 270, 365, 365].entries()) {
      s.days(count);
      for (const dirview of [0, 2]) {
        s.view(...land(5, 5), { dirview });
        s.shot(`grown-${i}-${dirview}`);
      }
      s.state();
      s.report();
    }
    s.board();
    s.squares();
  },

  // Money borrowed and paid back, in a town that goes on. The second loan over the
  // limit is refused; the loan of nothing is the original's empty field.
  'growcity-loans'(s) {
    const look = () => { s.state(); s.report(); };
    s.borrow(10000);
    s.borrow(250000);
    look();
    s.days(31);
    look();
    s.borrow(999999999);
    s.borrow(0);
    look();
    s.days(100);
    look();
    s.payback(1);
    look();
    s.days(300);
    look();
    s.board();
  },

  // No money to begin with: what is borrowed is spent, and cannot be paid back.
  'makemoney-loans'(s) {
    const look = () => { s.state(); s.report(); };
    s.borrow(5000);
    look();
    s.view(60, 60);
    s.tool(ACTION.BUYLAND);
    s.stroke('buy', [59, 59], [60, 60]);
    s.payback(0);
    look();
    s.days(100);
    look();
    s.borrow(900000);
    s.payback(0);
    look();
    s.board();
  },

  // The rates at their highest, then at nothing, then a mix.
  'growcity-taxes'(s) {
    const look = () => { s.state(); s.report(); };
    for (const [rates, count] of [[[100, 100, 100, 100], 100], [[100, 100, 100, 100], 300], [[0, 0, 0, 0], 200],
      [[25, 3, 40, 12], 365]]) {
      s.taxes(...rates);
      look();
      s.days(count);
      look();
    }
    s.board();
    s.squares();
  },

  // Money going under: the large town, left to run.
  'bigcity-years'(s) {
    for (const count of [31, 60, 400]) {
      s.days(count);
      for (const [x, y] of [[50, 40], [35, 27], [56, 26]]) {
        s.view(x, y);
        s.shot(`after-${count}-${x}`);
      }
      s.state();
      s.report();
    }
    s.view(50, 40);
    s.tool('Road');
    s.hover([50, 40]);
    s.shot('road-without-money');
    s.stroke('road', [47, 37], [52, 40]);
    s.board();
    s.squares();
  },
};

export const SCENES = Object.keys(PLANS);

/** Plays one session with the port. */
export async function play(game) {
  const data = loadData();
  data.games['won.game'] = readFileSync(new URL('./scenarios/won.game', import.meta.url), 'latin1');
  const server = new Server({ ...data, seed: 1 });
  server.command('login tester x');
  server.command(`selectgame ${scenario(game)}.game`);
  server.read();
  const pictures = await new Pictures(server.tiles.shapes).load(read);
  const session = new Session(game, pictures, decodeFont(await read('f_small_green.bmp')), server);
  session.report();
  PLANS[game](session);
  return session;
}

async function main([what, where]) {
  if (what === 'script') {
    process.stdout.write(`${(await play(where)).script.join('\n')}\n`);
    return;
  }
  const hashes = new Map(readFileSync(`${where}/actions.sha256`, 'utf8').trim().split('\n')
    .map((line) => line.split(/\s+/).reverse()));
  const recorded = {};
  let same = 0;
  let different = 0;
  for (const game of SCENES) {
    const session = await play(game);
    for (const [name, mine] of session.outputs) {
      const expected = hashes.get(name);
      if (!expected) throw new Error(`the original did not write ${name}`);
      recorded[name] = expected;
      if (fingerprint(mine) === expected) {
        same++;
        continue;
      }
      different++;
      console.log(`DIFFERENT ${name}`);
      if (existsSync(`${where}/${name}`)) writeFileSync(`${where}/${name}.port`, mine);
    }
  }
  console.log(`${same} identical, ${different} different`);
  if (what === 'record') {
    if (different) throw new Error('not recording: the port differs');
    writeFileSync(fixture, `${JSON.stringify(recorded, null, 1)}\n`);
  }
  process.exitCode = different ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main(process.argv.slice(2));
