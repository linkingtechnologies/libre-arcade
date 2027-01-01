// SPDX-License-Identifier: GPL-2.0-only
// Transcribed from server/companies.c (Tim Martin, 2003). The hash table is kept
// because its order is the order in which companies pay, hire and close, and a
// square can hold more than one company.

import { f32, toInt, idiv } from './c.js';
import { TYPE, DEMOLISH } from './objects.js';
import { LABOR, SKILLS } from './tiles.js';
import { NOPOWER, NOWATER } from './map.js';
import { SpotList } from './spots.js';
import { companyVariable, anyVariable } from './vars.js';

const BUCKETS = 107;
const HIRECOST = 5000;

export { HIRECOST };

export const employees = (company) => company.labor.reduce((sum, n) => sum + n, 0);

export class Companies {
  constructor(game) {
    this.game = game;
    this.buckets = Array.from({ length: BUCKETS }, () => []);
  }

  bucket(x, y) {
    return this.buckets[(x * 63 + y * 43) % BUCKETS] ?? [];
  }

  find(x, y) {
    return this.bucket(x, y).find((c) => c.x === x && c.y === y) ?? null;
  }

  *all() {
    for (const bucket of this.buckets) yield* bucket;
  }

  add(x, y, obj) {
    const { tiles, config } = this.game;
    const company = { obj, x, y, labor: [0, 0, 0, 0, 0], cash: 0, lastProfit: 0, margin: 0 };
    const variable = companyVariable(this.game, company);
    let start = config.evaluate('company_startcash', variable, -1);
    if (start === -1) {
      // Enough to hire everybody and to run for three months.
      const need = tiles.employ(obj);
      start = Math.imul(3, tiles.upkeep(obj, variable));
      for (let i = 0; i < SKILLS; i++) {
        start = (start + Math.imul(idiv(Math.imul(need[i], LABOR[i].salary), 12), 3)) | 0;
        start = (start + Math.imul(need[i], HIRECOST)) | 0;
      }
    }
    company.cash = idiv(start, 100);
    const margin = config.evaluate('company_startmargin', anyVariable(this.game, company), 125);
    company.margin = f32(f32(margin) / 100);
    this.bucket(x, y).unshift(company);
  }

  remove(x, y) {
    const bucket = this.bucket(x, y);
    const at = bucket.findIndex((c) => c.x === x && c.y === y);
    if (at >= 0) bucket.splice(at, 1);
  }

  openings(x, y, skill) {
    const company = this.find(x, y);
    if (!company) return 0;
    return this.game.tiles.employ(company.obj)[skill] - company.labor[skill];
  }

  takeJob(x, y, skill) {
    const company = this.find(x, y);
    if (!company || this.openings(x, y, skill) <= 0) return false;
    company.labor[skill]++;
    company.cash = (company.cash - HIRECOST / 100) | 0;
    return true;
  }

  quitJob(x, y, skill) {
    const company = this.find(x, y);
    if (company && company.labor[skill] > 0) company.labor[skill]--;
  }

  /** One entry for every company and skill with a place free. */
  openingsList() {
    let list = null;
    for (const company of this.all()) {
      const need = this.game.tiles.employ(company.obj);
      for (let skill = 0; skill < SKILLS; skill++) {
        if (need[skill] > company.labor[skill]) {
          list ??= new SpotList();
          list.push(company.x, company.y, skill);
        }
      }
    }
    return list;
  }

  totalSalary(x, y) {
    const company = this.find(x, y);
    if (!company) return 0;
    return company.labor.reduce((sum, n, i) => (sum + Math.imul(n, LABOR[i].salary)) | 0, 0);
  }

  positionsAvailable() {
    const labor = [0, 0, 0, 0, 0];
    for (const company of this.all()) {
      for (let skill = 0; skill < SKILLS; skill++) labor[skill] += this.openings(company.x, company.y, skill);
    }
    return labor;
  }

  totalPositions() {
    let count = 0;
    for (const company of this.all()) count += employees(company);
    return count;
  }

  revenueOf(company) {
    return this.game.tiles.revenue(company.obj, companyVariable(this.game, company));
  }

  /** A month of one company: what it takes in, what it pays. */
  month(company, settle) {
    const { map, tiles, rand } = this.game;
    const variable = companyVariable(this.game, company);
    let revenue = 0;
    let food = 0;
    if (!map.flag(company.x, company.y, NOPOWER) && !map.flag(company.x, company.y, NOWATER)) {
      revenue = toInt(f32(f32(tiles.revenue(company.obj, variable)) * company.margin));
      food = f32(f32(tiles.production(company.obj, variable)) * company.margin);
    }
    company.margin = f32(company.margin - 0.01);
    if (company.lastProfit < 0 && company.cash < Math.abs(Math.imul(3, company.lastProfit))) {
      // A chance of turning things around.
      if (rand() % 3 === 0) company.margin = f32(company.margin + f32((rand() % 12) / 100));
    }
    let costs = tiles.upkeep(company.obj, variable);
    for (let i = 0; i < SKILLS; i++) costs = (costs + Math.imul(company.labor[i], LABOR[i].salary)) | 0;
    const places = tiles.numEmploy(company.obj);
    const owner = map.owner(company.x, company.y);
    if (places > 0) {
      // Integer division: a company that is not fully staffed sells nothing.
      const staffed = idiv(employees(company), places);
      revenue = Math.imul(revenue, staffed);
      food = f32(food * staffed);
    }
    settle(company, owner, revenue, costs, food);
  }

  monthAll(settle) {
    for (const company of this.all()) this.month(company, settle);
  }

  revenueAt(x, y) {
    const company = this.find(x, y);
    return company ? this.revenueOf(company) : 0;
  }

  cashAt(x, y) {
    const company = this.find(x, y);
    return company ? Math.imul(company.cash, 100) : -1;
  }

  lastProfitAt(x, y) {
    return this.find(x, y)?.lastProfit ?? -1;
  }

  /**
   * Demolishes the companies that are in debt on land that nobody owns. Farms are
   * spared, but the original forgets to step past them: the farms standing just
   * before a closed company in its list leave the list with it, and are never
   * paid or staffed again.
   */
  closeBankrupt() {
    const { map, tiles, objects } = this.game;
    for (const bucket of this.buckets) {
      let kept = 0;
      for (let i = 0; i < bucket.length; i++) {
        const company = bucket[i];
        if (objects.type(company.obj) === TYPE.FARM) continue;
        if (!(company.cash < 0 && map.owner(company.x, company.y) === 0)) {
          kept = i + 1;
          continue;
        }
        this.game.population.fireEverybody(company.x, company.y);
        const [sizex, sizey] = tiles.size(company.obj);
        for (let j = 0; j < sizex; j++) {
          for (let k = 0; k < sizey; k++) {
            map.setType(company.x + j, company.y + k, DEMOLISH, true);
            this.game.sendSpot(company.x + j, company.y + k, { mapobj: DEMOLISH });
          }
        }
        bucket.splice(kept, i - kept + 1);
        i = kept - 1;
      }
    }
  }
}
