// SPDX-License-Identifier: GPL-2.0-only
// Transcribed from server/investment.c (Tim Martin, 2003): what the townspeople
// build on their own on zoned land.

import { f32, toInt, i16, idiv, INT_MAX } from './c.js';
import { TYPE, INVALID, DEMOLISH } from './objects.js';
import { SKILLS } from './tiles.js';
import { addSpot, extractSpot } from './spots.js';
import { landValue } from './landvalue.js';
import { populationVariable } from './vars.js';
import { NO_OWNER } from './map.js';

const DAYS_MONTH = 30;
const sum = (labor) => labor.reduce((total, n) => total + n, 0);

export function setUpInvestment(game) {
  const { objects, tiles } = game;
  // Neither comparison ever says "equal".
  const larger = (size) => (a, b) => (size(a) > size(b) ? -1 : 1);
  game.houseTypes = objects.typeList(TYPE.HOUSE, larger((obj) => tiles.house(obj)));
  game.commercialTypes = objects.typeList(TYPE.COMMERCIAL);
  game.entertainmentTypes = objects.typeList(TYPE.ENTERTAINMENT);
  game.officeTypes = objects.typeList(TYPE.OFFICE, larger((obj) => tiles.numEmploy(obj)));
  game.industryTypes = objects.typeList(TYPE.INDUSTRIAL, larger((obj) => tiles.numEmploy(obj)));
  game.zones = {
    commercial: objects.byName('ZoneCommercial'),
    house: objects.byName('ZoneHouse'),
    farm: objects.byName('ZoneFarm'),
    office: objects.byName('ZoneOffice'),
    industrial: objects.byName('ZoneIndustrial'),
  };
  game.farmObj = objects.byName('Farm');
  game.fieldObj = objects.byName('Field');
}

function laborEnough(game, labor, obj) {
  const need = game.tiles.employ(obj);
  for (let i = 0; i < SKILLS; i++) {
    if (!need[i]) continue;
    let have = labor[i];
    // Half of the surplus one level up will do.
    if (i < SKILLS - 1) have += idiv(labor[i + 1] - need[i + 1], 2);
    if (have < need[i]) return false;
  }
  return true;
}

function enoughRoom(game, obj, x, y, zone, list) {
  const [sizex, sizey] = game.tiles.size(obj);
  for (let i = x; i < x + sizex; i++) {
    for (let j = y; j < y + sizey; j++) if (game.map.typeAt(i, j) !== zone) return false;
  }
  for (let i = x; i < x + sizex; i++) {
    for (let j = y; j < y + sizey; j++) if (i !== x && j !== y) list?.remove(i, j);
  }
  return true;
}

function hasMarket(game, plan, x, y, density, obj) {
  const { range, maxPatrons } = game.tiles.get(obj);
  const customers = toInt(f32(density * (range * range)));
  const rivals = plan.shops.get(obj)?.countWithin(x, y, range) ?? 0;
  const market = toInt(f32(f32(f32(customers) * game.tiles.patronPercent(obj)) - maxPatrons * rivals));
  return market >= idiv(maxPatrons, 2);
}

function findMarket(game, plan, x, y, list) {
  const types = game.commercialTypes;
  const start = game.rand() % types.length;
  const density = game.map.density(x, y, 10);
  let i = start;
  do {
    const obj = types[i];
    if (enoughRoom(game, obj, x, y, game.zones.commercial, list) && hasMarket(game, plan, x, y, density, obj)) return obj;
    i = (i + 1) % types.length;
  } while (i !== start);
  return INVALID;
}

/** A house of the same size, picked at random. */
function houseOfSize(game, size, fallback) {
  const { houseTypes, tiles, rand } = game;
  let first = -1;
  let last = -1;
  let i = 0;
  for (; i < houseTypes.length; i++) {
    if (tiles.house(houseTypes[i]) === size) {
      if (first === -1) first = i;
    } else if (first !== -1 && last === -1) last = i;
  }
  if (last === -1) last = i - 1;
  if (first === -1) return fallback;
  // `last` is one past the sizes wanted, so a smaller house can be picked.
  return houseTypes[(rand() % (last - first + 1)) + first] ?? INVALID;
}

function buildHousing(game, plan, at) {
  const { map, tiles, objects, houseTypes } = game;
  const entry = (i) => houseTypes[i] ?? INVALID;
  if (plan.houses) {
    Object.assign(at, extractSpot(plan, 'houses') ?? {});
    const spots = plan.houses?.length ?? 0;
    for (let i = 0; entry(i) !== INVALID; i++) {
      const current = entry(i);
      const next = entry(i + 1);
      if (spots * tiles.house(next) < plan.needHousing || next === INVALID) {
        if (enoughRoom(game, current, at.x, at.y, game.zones.house, plan.houses)) {
          return houseOfSize(game, tiles.house(current), current);
        }
      }
    }
  }
  while (plan.upgrades) {
    const taken = extractSpot(plan, 'upgrades');
    Object.assign(at, taken ?? {});
    const spots = plan.houses?.length ?? 0;
    const present = map.typeAt(at.x, at.y);
    for (let i = 0; entry(i) !== present && entry(i) !== INVALID; i++) {
      const current = entry(i);
      const next = entry(i + 1);
      if (!(spots * tiles.house(next) < plan.needHousing || next === present)) continue;
      const [sizex, sizey] = tiles.size(current);
      if (!allSingleHouses(game, at.x, at.y, sizex, sizey)) continue;
      for (let x = at.x; x < at.x + sizex - 1; x++) {
        for (let y = at.y; y < at.y + sizey - 1; y++) {
          if (x !== at.x && y !== at.y) plan.upgrades?.remove(x, y);
        }
      }
      return current;
    }
    // With nothing left to take, the original would go round for ever.
    if (!taken) break;
  }
  return INVALID;

  function allSingleHouses(g, left, top, sizex, sizey) {
    for (let x = left; x < left + sizex; x++) {
      for (let y = top; y < top + sizey; y++) {
        if (objects.type(map.typeAt(x, y)) !== TYPE.HOUSE || map.isMulti(x, y)) return false;
      }
    }
    return true;
  }
}

function buildFarm(game, plan, at) {
  const { map } = game;
  while (plan.farms) {
    const taken = extractSpot(plan, 'farms');
    if (!taken) break;
    Object.assign(at, taken);
    if (landValue(map, at.x, at.y) >= plan.farmMaxLandPay) continue;
    if (map.within(at.x, at.y, plan.farmWithin, game.farmObj, -1)) return game.fieldObj;
    const fields = map.countWithin(at.x, at.y, plan.farmWithin, game.fieldObj)
      + map.countWithin(at.x, at.y, plan.farmWithin, game.zones.farm);
    if (fields >= plan.farmWithin * plan.farmWithin * 0.75 && map.isLevel(at.x, at.y)) return game.farmObj;
  }
  return INVALID;
}

function buildOffice(game, plan, at) {
  const { map, tiles, officeTypes, rand } = game;
  Object.assign(at, extractSpot(plan, 'offices') ?? {});
  const density = toInt(map.density(at.x, at.y, 5));
  for (let i = 0; i < officeTypes.length; i++) {
    const places = tiles.numEmploy(officeTypes[i]);
    const roll = (rand() % (density * 2 + 1)) + density;
    if ((i === officeTypes.length - 1 || roll > places) && laborEnough(game, plan.unemployed, officeTypes[i])) {
      return officeTypes[i];
    }
  }
  return INVALID;
}

function buildShop(game, plan, at) {
  while (plan.commerce) {
    const taken = extractSpot(plan, 'commerce');
    Object.assign(at, taken ?? {});
    const obj = findMarket(game, plan, at.x, at.y, plan.commerce);
    if (obj !== INVALID) return obj;
    if (!taken) break;
  }
  return INVALID;
}

function buildIndustry(game, plan, at) {
  const { map, tiles, industryTypes, rand } = game;
  Object.assign(at, extractSpot(plan, 'industries') ?? {});
  const density = toInt(map.density(at.x, at.y, 5));
  const nearby = map.countWithinType(at.x, at.y, 3, TYPE.INDUSTRIAL);
  for (let i = 0; i < industryTypes.length; i++) {
    const obj = industryTypes[i];
    if (!enoughRoom(game, obj, at.x, at.y, game.zones.industrial, plan.industries)) continue;
    const places = tiles.numEmploy(obj);
    const roll = (rand() % (density * 2 + nearby + 1)) + density;
    if ((i === industryTypes.length - 1 || roll > places) && laborEnough(game, plan.unemployed, obj)) return obj;
  }
  return INVALID;
}

/** What to build next and where: `at` receives the square. */
function choose(game, plan, at) {
  const adults = f32(plan.adults);
  const vacancy = plan.adults ? f32(f32(-plan.needHousing) / adults) : 0;
  const unemployment = plan.adults ? f32(f32(sum(plan.unemployed)) / adults) : 0;
  let choice;
  do {
    choice = game.rand() % 5;
    let obj = INVALID;
    if (choice === 0) obj = buildFarm(game, plan, at);
    if (obj === INVALID && choice <= 1 && vacancy < 0.05) obj = buildHousing(game, plan, at);
    if (obj === INVALID && choice <= 2 && plan.offices && unemployment > -0.03) obj = buildOffice(game, plan, at);
    if (choice === 3) obj = buildShop(game, plan, at);
    if (choice === 4 && plan.industries && unemployment > -0.03) obj = buildIndustry(game, plan, at);
    if (obj !== INVALID) return obj;
  } while (choice !== 0);
  return INVALID;
}

function findZoned(game, plan) {
  const { map, objects, zones } = game;
  const road = (x, y, dist) => map.withinType(x, y, dist, TYPE.ROAD, -1);
  return (x, y, owner, obj) => {
    if (obj === zones.house) {
      if (road(x, y, 3)) addSpot(plan, 'houses', x, y);
    } else if (obj === zones.office) {
      if (road(x, y, 3)) addSpot(plan, 'offices', x, y);
    } else if (obj === zones.industrial) {
      if (road(x, y, 4)) addSpot(plan, 'industries', x, y);
    } else if (obj === zones.commercial) {
      if (road(x, y, 2)) addSpot(plan, 'commerce', x, y);
    } else if (obj === zones.farm) {
      if (!road(x, y, 15)) return;
      if (map.within(x, y, 3, game.farmObj, -1)
        || map.countWithin(x, y, 3, game.fieldObj) + map.countWithin(x, y, 3, zones.farm) >= 8) {
        addSpot(plan, 'farms', x, y);
      }
    } else if (objects.type(obj) === TYPE.HOUSE) {
      if (owner === NO_OWNER) addSpot(plan, 'upgrades', x, y);
    } else if (objects.type(obj) === TYPE.COMMERCIAL) {
      const holder = { list: plan.shops.get(obj) ?? null };
      addSpot(holder, 'list', x, y);
      plan.shops.set(obj, holder.list);
    }
  };
}

export function invest(game, days, initial) {
  const { map, tiles, objects, config, companies, population } = game;
  const plan = {
    houses: null, upgrades: null, offices: null, commerce: null, industries: null, farms: null,
    shops: new Map(), needHousing: 0, unemployed: [0, 0, 0, 0, 0], adults: 0,
  };
  const [cx, cy] = population.center();
  map.radial(cx, cy, findZoned(game, plan));

  const people = populationVariable(game);
  const funds = Math.imul(idiv(config.evaluate('investment_month', people, 0), DAYS_MONTH), days);
  const ceiling = Math.imul(idiv(config.evaluate('max_investment_month', people, Math.imul(funds, 12)), DAYS_MONTH), days);
  game.totalToInvest = (game.totalToInvest + funds) | 0;
  if (game.totalToInvest > ceiling) game.totalToInvest = ceiling;
  if (initial) game.totalToInvest = INT_MAX;

  game.vacancies = map.vacancies();
  game.homeless = population.needHousing();
  plan.needHousing = game.homeless - game.vacancies;
  game.jobsAvail = companies.positionsAvailable().map(i16);
  game.needJobs = population.unemployed().map(i16);
  plan.adults = population.adults();
  plan.farmMaxLandPay = config.getInt('maxfarm_payforland', 2000);
  plan.farmWithin = config.getInt('maxfarm_fromfield', 4);
  for (let i = 0; i < SKILLS; i++) {
    let wanted = game.needJobs[i] - game.jobsAvail[i];
    if (wanted <= 0 && game.jobsAvail[i] < 10) {
      const growth = game.popChangeLastMonth * 0.05;
      if (wanted < growth) wanted = Math.trunc(growth);
      if (wanted < 2) wanted = game.rand() % 10;
    }
    plan.unemployed[i] = i16(wanted);
  }

  while (game.totalToInvest > 0) {
    const at = { x: -1, y: -1 };
    const obj = choose(game, plan, at);
    if (obj === INVALID) break;
    const power = tiles.get(obj).powerUse;
    if (game.powerExcess < power) break;
    if (game.totalPop > 50 && game.waterExcess < 50) break;
    game.powerExcess = (game.powerExcess - power) | 0;

    const [sizex, sizey] = tiles.size(obj);
    let value = 0;
    for (let x = at.x; x < at.x + sizex; x++) {
      for (let y = at.y; y < at.y + sizey; y++) {
        const owner = map.owner(x, y);
        value = (value + landValue(map, x, y)) | 0;
        const present = map.typeAt(x, y);
        if (!objects.isEmptyLand(present)) {
          map.setType(x, y, DEMOLISH, false);
          if (!initial) game.sendSpot(x, y, { mapobj: DEMOLISH });
          const cost = tiles.get(present).demolishCost;
          game.totalToInvest = (game.totalToInvest - cost) | 0;
          game.monthGdp = (game.monthGdp + cost) | 0;
        }
        // Paid again for every square, on the running total.
        game.addMoney(owner, 'INCOME_LAND', value);
      }
    }
    if (!game.setSpot(null, at.x, at.y, { mapobj: obj, height: 255, owner: 0, extra: 255 })) return;
    if (!initial) game.sendSpot(at.x, at.y, { mapobj: obj, owner: 0 });
    const cost = (value + tiles.get(obj).cost) | 0;
    if (game.totalToInvest < cost) break;
    game.totalToInvest = (game.totalToInvest - cost) | 0;
    game.monthGdp = (game.monthGdp + cost) | 0;
    const rooms = tiles.house(obj);
    if (rooms) {
      plan.needHousing -= rooms;
      if (!game.availHouses?.has(at.x, at.y)) addSpot(game, 'availHouses', at.x, at.y);
    }
    if (tiles.numEmploy(obj) > 0) {
      const need = tiles.employ(obj);
      for (let j = 0; j < SKILLS; j++) plan.unemployed[j] = i16(plan.unemployed[j] - need[j]);
      // The new jobs are listed as unskilled ones, whatever they are.
      if (!game.availJobs?.has(at.x, at.y)) addSpot(game, 'availJobs', at.x, at.y, 0);
    }
  }
  if (initial) game.totalToInvest = 0;
}
