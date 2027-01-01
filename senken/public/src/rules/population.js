// SPDX-License-Identifier: GPL-2.0-only
// Transcribed from server/population.c (Tim Martin, 2003): people, one by one, in
// one list per year of age. The order of each list matters as much as its content.

import { f32, toInt, i16, idiv, MAXFLOAT } from './c.js';
import { LABOR, SKILLS } from './tiles.js';
import { TYPE } from './objects.js';
import { landValue } from './landvalue.js';
import { populationVariable } from './vars.js';
import { WHY, down, upTo, startSurvey } from './happy.js';

export const MAXAGE = 80;
const HAS_CHILD = 1;
const DAYS_MONTH = 30;

const savingsAfter = (savings, change) => i16(toInt(f32(savings + change)));

export class Population {
  constructor(game) {
    this.game = game;
    this.ages = Array.from({ length: MAXAGE + 1 }, () => []);
    this.nextUid = 1;
    this.changeThisMonth = 0;
    this.leftThisMonth = 0;
    this.foodThisMonth = 0;
    this.immigrantRemainder = 0;
  }

  /** The first people of a new game. */
  settle() {
    const { config } = this.game;
    const initial = config.evaluate('initial_population', populationVariable(this.game), 0);
    for (let i = 0; i < initial; i++) this.addRandomPerson();
  }

  get minWorkingAge() {
    return this.game.config.getInt('min_work_age', 18);
  }

  addPerson(age, edlevel, parent) {
    let uid;
    if (parent) uid = parent.uid;
    else {
      uid = this.nextUid;
      this.nextUid = i16(this.nextUid + 1);
    }
    // The education level is five bits without sign: a child under four starts at 28 or more.
    const person = {
      uid, livex: -1, livey: -1, workx: -1, worky: -1, savings: 100, happy: 100, flags: 0,
      edlevel: edlevel & 31, worklevel: 0,
    };
    this.ages[age].push(person);
    return person;
  }

  addRandomPerson() {
    const { rand, config } = this.game;
    const minAge = this.minWorkingAge;
    const age = (rand() % (MAXAGE - minAge)) + minAge;
    // The original rolls once per year of life for a death that never happens.
    for (let i = 0; i < age; i++) rand();
    const first = rand() % 6;
    const second = rand() % 6;
    const parent = this.addPerson(age, 8 + first + second, null);
    if (age >= 18) {
      this.findHouse(parent);
      this.findJob(parent);
    } else this.findSchool(parent);
    if (rand() % 100 <= config.getInt('probability_have_kids', 50)) {
      const childAge = rand() % this.minWorkingAge;
      const child = this.addPerson(childAge, childAge - 4, parent);
      parent.flags |= HAS_CHILD;
      this.findSchool(child);
    }
  }

  findHouse(person) {
    const { game } = this;
    const list = game.availHouses;
    const found = list?.findWithin(0, 0, MAXFLOAT, (x, y) => {
      if (!game.map.rent(x, y)) return false;
      person.livex = x;
      person.livey = y;
      upTo(game, person, 100, 5, WHY.FIND_HOUSING);
      return true;
    });
    if (!found) return false;
    if (!game.map.isVacant(person.livex, person.livey)) list.remove(person.livex, person.livey);
    return true;
  }

  findSchool(person) {
    const { game } = this;
    const list = game.schools;
    const found = list?.findWithin(0, 0, MAXFLOAT, (x, y) => {
      if (!game.map.attendSchool(x, y)) return false;
      person.livex = x;
      person.livey = y;
      upTo(game, person, 100, 5, WHY.FIND_HOUSING);
      return true;
    });
    if (!found) return false;
    if (game.map.isSchoolFull(person.livex, person.livey)) list.remove(person.livex, person.livey);
    return true;
  }

  findJob(person) {
    const { game } = this;
    const list = game.availJobs;
    const found = list?.findWithin(0, 0, MAXFLOAT, (x, y, skill) => {
      const needed = LABOR[skill].edlevel;
      if (person.edlevel < needed) return false;
      // The over-qualified only step down when they are unhappy.
      if (person.edlevel - 4 > needed && person.happy > 80) return false;
      if (!game.companies.takeJob(x, y, skill)) return false;
      person.workx = x;
      person.worky = y;
      person.worklevel = skill;
      upTo(game, person, 100, 5, WHY.FIND_WORK);
      return true;
    });
    if (!found) return false;
    if (game.companies.openings(person.workx, person.worky, person.worklevel) <= 0) {
      list.remove(person.workx, person.worky, person.worklevel);
    }
    return true;
  }

  quitJob(person) {
    if (person.workx !== -1) this.game.companies.quitJob(person.workx, person.worky, person.worklevel);
    person.workx = -1;
    person.worky = -1;
  }

  moveOut(person, age) {
    if (person.livex !== -1) {
      if (age < 18) this.game.map.leaveSchool(person.livex, person.livey);
      else this.game.map.unrent(person.livex, person.livey);
    }
    person.livex = -1;
    person.livey = -1;
  }

  removeOne(age, group, index) {
    const person = group[index];
    this.quitJob(person);
    this.moveOut(person, age);
    group.splice(index, 1);
  }

  forEachChild(uid, visit) {
    const minAge = this.minWorkingAge;
    for (let age = 0; age < minAge; age++) {
      for (const child of this.ages[age]) {
        if (child.uid === uid) visit(child);
      }
    }
  }

  findParent(uid) {
    for (let age = 18; age < MAXAGE; age++) {
      for (const parent of this.ages[age]) {
        if (parent.uid === uid && parent.flags & HAS_CHILD) return parent;
      }
    }
    return null;
  }

  removeChildren(uid) {
    for (let age = 0; age < 18; age++) {
      const group = this.ages[age];
      // As in the original, the child after a removed one is not looked at.
      for (let k = 0; k < group.length; k++) {
        if (group[k].uid === uid) this.removeOne(age, group, k);
      }
    }
  }

  removePerson(age, group, index, andChildren) {
    const parent = group[index];
    if (andChildren && parent.flags & HAS_CHILD) this.removeChildren(parent.uid);
    this.removeOne(age, group, index);
  }

  immigrate(days) {
    const { config } = this.game;
    const wanted = config.evaluate('immigrants_month', populationVariable(this.game), 0);
    let exact = f32(f32(f32(f32(wanted) * days) / DAYS_MONTH) + this.immigrantRemainder);
    if (exact < 0) exact = 0;
    const count = toInt(exact);
    this.immigrantRemainder = f32(exact - count);
    for (let i = 0; i < count; i++) this.addRandomPerson();
    return count;
  }

  emigrate() {
    const { game } = this;
    const minAge = this.minWorkingAge;
    let left = 0;
    let total = 0;
    game.totalKids = 0;
    for (let age = 0; age < minAge; age++) {
      total += this.ages[age].length;
      game.totalKids += this.ages[age].length;
    }
    for (let age = minAge; age < MAXAGE; age++) {
      const group = this.ages[age];
      for (let k = 0; k < group.length; k++) {
        const person = group[k];
        if (person.happy <= 50 || person.savings < 0) {
          this.removePerson(age, group, k, true);
          k--;
          left++;
          continue;
        }
        total++;
      }
    }
    game.totalPop = total;
    this.leftThisMonth += left;
    return left;
  }

  production() {
    return toInt(this.foodThisMonth);
  }

  homelessRate() {
    const { game } = this;
    return game.totalPop ? f32(f32(game.homeless) / f32(game.totalPop)) : 0;
  }

  unemploymentRate() {
    const { game } = this;
    const need = game.needJobs.reduce((sum, n) => sum + n, 0);
    return game.totalPop ? f32(f32(need) / f32(game.totalPop)) : 0;
  }

  ageOneYear() {
    const { game } = this;
    const minAge = this.minWorkingAge;
    while (this.ages[MAXAGE].length > 0) this.removePerson(MAXAGE, this.ages[MAXAGE], 0, false);
    for (let age = MAXAGE; age >= 1; age--) {
      this.ages[age] = this.ages[age - 1];
      if (age <= minAge) {
        for (const person of this.ages[age]) {
          if (person.livex !== -1) person.edlevel = (person.edlevel + 1) & 31;
        }
      }
      if (age === minAge) {
        for (const child of this.ages[age]) {
          const parent = this.findParent(child.uid);
          if (parent) {
            parent.flags &= ~HAS_CHILD;
            parent.uid = 0;
          }
          child.uid = 0;
          // The school's square stays the child's address until a house is found.
          if (child.livex !== -1) game.map.leaveSchool(child.livex, child.livey);
          this.findHouse(child);
          this.findJob(child);
        }
      }
    }
    this.ages[0] = [];
  }

  born(days) {
    const { rand, config } = this.game;
    const birthRate = config.getInt('birth_rate', 0);
    let born = 0;
    for (let age = 20; age < 40; age++) {
      for (const parent of this.ages[age]) {
        if (rand() % idiv(12 * 1000 * DAYS_MONTH, days) <= birthRate) {
          parent.flags |= HAS_CHILD;
          this.addPerson(0, 0, parent);
          born++;
        }
      }
    }
    return born;
  }

  /** Every week: children look for a school, adults for a home. */
  moveHousing() {
    const { game } = this;
    const minAge = this.minWorkingAge;
    game.schoolless = 0;
    game.schools = game.map.findType(TYPE.SCHOOL);
    for (let age = 0; age < minAge; age++) {
      for (const child of this.ages[age]) {
        if (child.livex === -1 && !this.findSchool(child)) game.schoolless++;
      }
    }
    game.availHouses = game.map.findVacant();
    for (let age = minAge; age < MAXAGE; age++) {
      for (const person of this.ages[age]) {
        if (person.livex === -1) this.findHouse(person);
      }
    }
  }

  changeJobs() {
    this.game.availJobs = this.game.companies.openingsList();
    for (let age = this.minWorkingAge; age < MAXAGE; age++) {
      for (const person of this.ages[age]) {
        if (person.workx === -1) this.findJob(person);
      }
    }
  }

  /** Asks a sample of every age how happy it is. */
  happiness() {
    const { game } = this;
    const ask = startSurvey(game);
    let total = 0;
    let count = 0;
    const perAge = idiv(1000, MAXAGE - game.minWorkingAge);
    for (let age = game.minWorkingAge; age < MAXAGE; age++) {
      const group = this.ages[age];
      const asked = Math.min(perAge, group.length);
      for (let k = 0; k < asked; k++) {
        total += ask(group[game.rand() % group.length]);
        count++;
      }
    }
    if (count) {
      const average = toInt(f32(f32(total) / f32(count)));
      game.avgHappy = f32(f32(f32(game.avgHappy + average) + 1) / 2);
    } else game.avgHappy = 100;
  }

  *everybody() {
    for (let age = 0; age < MAXAGE; age++) yield* this.ages[age];
  }

  *grownUps(from) {
    for (let age = from; age < MAXAGE; age++) yield* this.ages[age];
  }

  paySalaries() {
    const { game } = this;
    for (const person of this.everybody()) {
      if (person.workx === -1) continue;
      const owner = game.map.owner(person.workx, person.worky);
      let salary = idiv(LABOR[person.worklevel].salary, 12);
      game.monthGdp = toInt(f32(f32(game.monthGdp) + salary));
      game.reduceMoney(owner, 'COST_SALARY', salary);
      const tax = f32(salary * (f32(game.taxRates[0]) / 100));
      salary = f32(salary - tax);
      // The tax is taken off the savings a second time.
      person.savings = savingsAfter(person.savings, f32(f32(salary - tax) / 100));
      game.addMoney(game.governmentPlayer, 'INCOME_TAX', tax);
    }
  }

  payRent() {
    const { game } = this;
    for (const person of this.everybody()) {
      if (person.livex === -1) continue;
      const rent = idiv(game.map.rentOf(person.livex, person.livey), 12);
      const owner = game.map.ownerBits(person.livex, person.livey);
      person.savings = savingsAfter(person.savings, -f32(rent / 100));
      game.addMoney(owner, 'INCOME_RENT', rent);
      game.monthGdp = toInt(f32(f32(game.monthGdp) + rent));
    }
  }

  patronize() {
    const { game } = this;
    const { map, tiles, rand } = game;
    map.patronsOf.fill(0);
    const shops = game.commercialTypes.map((type) => ({
      list: map.find((obj) => obj === type),
      chance: f32(tiles.patronPercent(type) * 100),
      range: tiles.get(type).range,
    }));
    for (const person of this.everybody()) {
      let nowhere = 0;
      for (const { list, chance, range } of shops) {
        if (rand() % 100 > chance) continue;
        let visits = 0;
        list?.findWithin(person.livex, person.livey, range, (x, y) => {
          if (visits > 0) return true;
          if (map.patronize(x, y)) visits++;
          return false;
        });
        if (visits === 0) nowhere++;
      }
      if (nowhere) down(game, person, nowhere, WHY.NOBUY);
    }
  }

  payUpkeep() {
    const { game } = this;
    const { map } = game;
    for (let x = 0; x < map.sizex; x++) {
      for (let y = 0; y < map.sizey; y++) {
        const owner = map.ownerBits(x, y);
        let upkeep = map.upkeep(x, y);
        if (!upkeep) continue;
        upkeep = idiv(upkeep, 12);
        game.monthGdp = (game.monthGdp + upkeep) | 0;
        game.reduceMoney(owner, 'COST_UPKEEP', upkeep);
      }
    }
  }

  settleAccounts(company, owner, yearlyRevenue, yearlyCosts, food) {
    const { game } = this;
    let revenue = idiv(yearlyRevenue, 12);
    const costs = idiv(yearlyCosts, 12);
    game.monthGdp = (game.monthGdp + revenue) | 0;
    const salesTax = toInt(revenue * (f32(game.taxRates[3]) / 100));
    revenue = (revenue - salesTax) | 0;
    const profit = (revenue - costs) | 0;
    if (company) {
      company.lastProfit = profit;
      company.cash = (company.cash + idiv(profit, 100)) | 0;
    }
    if (profit > 0) {
      const incomeTax = toInt(profit * (f32(game.taxRates[2]) / 100));
      revenue = (revenue - incomeTax) | 0;
      game.addMoney(game.governmentPlayer, 'INCOME_TAX', incomeTax);
    }
    game.addMoney(owner, 'INCOME_REVENUE', revenue);
    game.addMoney(game.governmentPlayer, 'INCOME_TAX', salesTax);
    this.foodThisMonth = f32(this.foodThisMonth + f32(food / 12));
  }

  revenue() {
    const { game } = this;
    const { map, tiles, objects } = game;
    const field = objects.byName('Field');
    game.monthGdp = 0;
    this.foodThisMonth = 0;
    game.companies.monthAll((...accounts) => this.settleAccounts(...accounts));
    map.columns((x, y, owner, obj) => {
      if (obj !== field) return;
      const variable = (name) => map.variable(name, x, y);
      const revenue = tiles.revenue(obj, variable);
      const food = f32(tiles.production(obj, variable));
      const upkeep = tiles.upkeep(obj, variable);
      this.settleAccounts(null, map.owner(x, y), revenue, upkeep, food);
    });
  }

  adults() {
    let count = 0;
    for (let age = 20; age < MAXAGE; age++) count += this.ages[age].length;
    return count;
  }

  needHousing() {
    let count = 0;
    for (const person of this.grownUps(20)) if (person.livex === -1) count++;
    return count;
  }

  /** The unemployed by the best skill they could offer. */
  unemployed() {
    const labor = [0, 0, 0, 0, 0];
    for (const person of this.grownUps(18)) {
      if (person.workx !== -1) continue;
      let skill = 1;
      while (skill < SKILLS && person.edlevel >= LABOR[skill].edlevel) skill++;
      labor[skill - 1]++;
    }
    return labor;
  }

  /** The middle of the inhabited land. */
  center() {
    let x = 0;
    let y = 0;
    let count = 0;
    for (const person of this.everybody()) {
      if (person.livex === -1) continue;
      x += person.livex;
      y += person.livey;
      count++;
    }
    return count ? [idiv(x, count), idiv(y, count)] : [0, 0];
  }

  propertyTax() {
    const { game } = this;
    const nominal = game.config.getInt('nominal_property_taxrate', 1);
    const rate = f32(f32(game.taxRates[1]) / 100);
    for (const person of this.grownUps(game.minWorkingAge)) {
      if (person.livex === -1) continue;
      const value = idiv(landValue(game.map, person.livex, person.livey), 12);
      const living = game.map.occupancy(person.livex, person.livey);
      if (!living) continue;
      const tax = toInt(f32(f32(idiv(value, living)) * rate));
      person.savings = i16(person.savings - idiv(tax, 100));
      if (game.taxRates[1] > nominal) down(game, person, (game.taxRates[1] - nominal) * 2, WHY.TAXES);
      game.addMoney(game.governmentPlayer, 'INCOME_TAX', tax);
    }
    // The original's tax on companies returns before it does anything.
  }

  fireEverybody(x, y) {
    for (const person of this.everybody()) {
      if (person.workx === x && person.worky === y) {
        person.workx = -1;
        person.worky = -1;
        down(this.game, person, 30, WHY.UNEMPLOYED);
      }
    }
  }

  evictEverybody(x, y) {
    for (const person of this.everybody()) {
      if (person.livex === x && person.livey === y) {
        person.livex = -1;
        person.livey = -1;
        down(this.game, person, 30, WHY.HOMELESS);
      }
    }
  }

  newMonth() {
    const { game } = this;
    game.reasonsLast = game.reasons;
    game.reasons = new Array(game.reasons.length).fill(0);
    game.leftLastMonth = this.leftThisMonth;
    this.leftThisMonth = 0;
    game.popChangeLastMonth = this.changeThisMonth;
    this.changeThisMonth = 0;
  }

  /** Housed, working, mean salary and mean happiness of one year of age. */
  statistics(age) {
    const group = this.ages[age];
    let housed = 0;
    let working = 0;
    let income = 0;
    let happy = 0;
    for (const person of group) {
      if (person.livex >= 0) housed++;
      if (person.workx >= 0) {
        income += LABOR[person.worklevel].salary;
        working++;
      }
      happy += person.happy;
    }
    return {
      size: group.length,
      income: group.length ? Math.trunc(income / group.length) : 0,
      housed,
      working,
      happiness: group.length ? Math.trunc(happy / group.length) : 0,
    };
  }
}

