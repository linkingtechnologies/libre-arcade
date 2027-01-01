// SPDX-License-Identifier: GPL-2.0-only
// Transcribed from server/happy.c (Tim Martin, 2003). Happiness is one byte: a
// "happy_up" by a negative number can wrap it round, and here it does too.

import { f32, toInt } from './c.js';
import { TYPE } from './objects.js';
import { distance } from './spots.js';
import { LABOR } from './tiles.js';
import { NOPOWER, NOWATER } from './map.js';

export const REASONS = Object.freeze([
  'Found housing', 'Found work', 'Employed', 'Unemployed', 'Taxes', 'Economy', 'Homeless',
  'Nature', 'Police', 'Fire', 'Hospital', 'Housed', 'Schools', 'Nowhere to shop', 'Social',
  'Not enough schools', 'Underemployed', 'Not enough power', 'Not enough water',
  'Garbage not being collected',
]);

export const WHY = Object.freeze({
  FIND_HOUSING: 0, FIND_WORK: 1, EMPLOYED: 2, UNEMPLOYED: 3, TAXES: 4, ECONOMY: 5,
  HOMELESS: 6, NATURE: 7, POLICE: 8, FIRE: 9, HOSPITAL: 10, HOUSED: 11, NOSCHOOL: 12,
  NOBUY: 13, SOCIAL: 14, SCHOOLS: 15, UNDEREMPLOYED: 16, NOPOWER: 17, NOWATER: 18, GARBAGE: 19,
});

export function up(game, person, n, why) {
  person.happy = person.happy + n > 255 ? 255 : (person.happy + n) & 255;
  game.reasons[why] += n;
}

export function down(game, person, n, why) {
  person.happy = person.happy - n < 0 ? 0 : (person.happy - n) & 255;
  game.reasons[why] -= n;
}

export function upTo(game, person, to, n, why) {
  if (person.happy < to) {
    game.reasons[why] += to - person.happy;
    person.happy = to;
  } else up(game, person, n, why);
}

export function downTo(game, person, to, n, why) {
  if (person.happy > to) {
    game.reasons[why] -= person.happy - to;
    person.happy = to;
  } else down(game, person, n, why);
}

/** What is the same for everybody in one week. */
function survey(game) {
  const { config, map, tiles } = game;
  const employed = (list) => {
    let count = 0;
    list?.forEach((x, y, obj) => { count += tiles.numEmploy(obj); });
    return count;
  };
  const police = map.findType(TYPE.POLICE);
  const fire = map.findType(TYPE.FIRE);
  const hospital = map.findType(TYPE.HOSPITAL);
  const perPolice = config.getInt('policeofficer_per_citizen', 100);
  const perHospital = config.getInt('hospitalworker_per_citizen', 100);
  return {
    nominalIncomeTax: config.getInt('nominal_income_taxrate', 10),
    nominalLeave: config.getInt('nominal_leave_percentage', 3),
    needServicesDensity: config.getInt('needservices_density', 50),
    unemployment: toInt(game.population.unemploymentRate()),
    police,
    fire,
    hospital,
    entertainment: map.find((obj) => game.entertainmentTypes.includes(obj)),
    policeCover: Math.min(Math.imul(perPolice, employed(police)), 2),
    hospitalCover: Math.min(Math.imul(perHospital, employed(hospital)), 2),
  };
}

function served(game, list, x, y) {
  if (!list || x < 0 || y < 0) return false;
  return list.items.some((item) => (item.x !== -1 || item.y !== -1)
    && distance(item.x - x, item.y - y) <= game.tiles.get(game.map.typeAt(item.x, item.y)).range);
}

function person(game, week, who) {
  const { map, tiles, population } = game;
  if (who.workx === -1) {
    down(game, who, 5, WHY.UNEMPLOYED);
  } else {
    if (LABOR[who.worklevel].edlevel < who.edlevel - 4) down(game, who, 3, WHY.UNDEREMPLOYED);
    else up(game, who, 2, WHY.EMPLOYED);
    up(game, who, week.nominalIncomeTax - game.taxRates[0], WHY.TAXES);
  }
  up(game, who, week.policeCover, WHY.POLICE);
  up(game, who, week.hospitalCover, WHY.HOSPITAL);
  if (week.unemployment > 6) down(game, who, week.unemployment - 6, WHY.ECONOMY);

  let density = 0;
  if (who.livex === -1) {
    down(game, who, 10, WHY.HOMELESS);
  } else {
    up(game, who, 1, WHY.HOUSED);
    density = toInt(f32(map.density(who.livex, who.livey, 5) * 25));
    if (map.flag(who.livex, who.livey, NOPOWER)) down(game, who, 5, WHY.NOPOWER);
    if (map.flag(who.livex, who.livey, NOWATER)) down(game, who, 7, WHY.NOWATER);
    const water = map.countWithinType(who.livex, who.livey, 15, TYPE.WATER);
    if (water > 5) up(game, who, 3, WHY.NATURE);
    else if (water > 0) up(game, who, 1, WHY.NATURE);
  }
  if (game.garbageExcess > 750) down(game, who, 4, WHY.GARBAGE);
  if (game.totalPop) {
    let leaving = f32((f32(game.leftLastMonth) * 100) / f32(game.totalPop));
    leaving = f32(leaving - week.nominalLeave);
    if (leaving >= 1) {
      leaving = f32(f32(leaving / 2) + 1);
      if (leaving > 5) leaving = 5;
      down(game, who, toInt(leaving), WHY.SOCIAL);
    }
  }
  population.forEachChild(who.uid, (child) => {
    if (child.livex === -1) down(game, who, 10, WHY.NOSCHOOL);
  });
  if (game.totalKids) {
    let without = f32((f32(game.schoolless) * 100) / f32(game.totalKids));
    if (without > 1) {
      if (without > 5) without = 5;
      down(game, who, toInt(without), WHY.SCHOOLS);
    }
  }
  if (density > week.needServicesDensity) {
    if (!served(game, week.police, who.livex, who.livey)) downTo(game, who, 95, 8, WHY.POLICE);
    else up(game, who, 1, WHY.POLICE);
    if (!served(game, week.fire, who.livex, who.livey)) downTo(game, who, 95, 5, WHY.FIRE);
    else up(game, who, 1, WHY.FIRE);
    if (!served(game, week.hospital, who.livex, who.livey)) downTo(game, who, 95, 8, WHY.HOSPITAL);
    else up(game, who, 1, WHY.HOSPITAL);
  }
  week.entertainment?.findWithin(who.livex, who.livey, 50, (x, y, obj, dist) => {
    if (dist <= tiles.get(obj).range) up(game, who, 1, WHY.NATURE);
    return false;
  });
  return who.happy;
}

export function startSurvey(game) {
  const week = survey(game);
  return (who) => person(game, week, who);
}
