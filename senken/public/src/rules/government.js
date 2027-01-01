// SPDX-License-Identifier: GPL-2.0-only
// Transcribed from server/government.c (Tim Martin, 2003): the making of a new map.
// Every rand() is called in the original's order.

import { f32, toInt, idiv, INT_MAX } from './c.js';
import { TYPE, INVALID } from './objects.js';
import { distance, addSpot } from './spots.js';

const PI = 3.1416;
const FARM_SIZE = 3;
const [UP, DOWN, RIGHT, LEFT] = [0, 1, 2, 3];

function circle(map, x, y, radius, visit) {
  for (let j = x - radius; j <= x + radius; j++) {
    for (let k = y - radius; k <= y + radius; k++) {
      const away = distance(x - j, y - k);
      if (away > radius || !map.inside(j, k)) continue;
      visit(j, k, away);
    }
  }
}

function fill(game, x, y, radius, visit) {
  const { map, rand } = game;
  const startHeight = map.height(x, y);
  const spread = (i, j) => {
    if (map.height(i, j) !== startHeight || !map.isLevel(i, j)) return;
    const away = distance(i - x, j - y);
    if (away > radius + (rand() % (idiv(radius, 4) + 1))) return;
    if (visit(i, j)) return;
    spread(i + 1, j);
    spread(i - 1, j);
    spread(i, j + 1);
    spread(i, j - 1);
  };
  spread(x, y);
}

function makeMountain(map, x, y, radius, height) {
  const change = f32(f32(radius) / f32(height));
  let current = f32(radius);
  for (let i = 0; i < height; i++) {
    circle(map, x, y, toInt(current), (j, k) => {
      if (map.objects.isEmptyLand(map.at(j, k))) map.raise(j, k);
    });
    current = f32(current - change);
    if (current <= 1) current = 1;
  }
}

function makeMountains(game, cover, radiusMean, radiusSpread, heightMean, heightSpread) {
  const { map, rand } = game;
  const area = f32(PI * radiusMean * radiusMean);
  const count = toInt(f32(f32(map.sizex * map.sizey) / area) * (f32(cover) / 100));
  for (let i = 0; i < count; i++) {
    let radius = radiusMean - radiusSpread;
    let height = heightMean - heightSpread;
    if (radiusSpread) radius += rand() % (2 * radiusSpread);
    if (heightSpread) height += rand() % (2 * heightSpread);
    const x = rand() % map.sizex;
    const y = rand() % map.sizey;
    makeMountain(map, x, y, radius, height);
  }
}

const farmable = (map, x, y) => x < map.sizex && y < map.sizey && map.isLevel(x, y) && map.maptypeAt(x, y) !== TYPE.WATER;

function farmFits(map, x, y) {
  if (x + FARM_SIZE >= map.sizex || y + FARM_SIZE >= map.sizey) return false;
  for (let i = x; i < x + FARM_SIZE; i++) {
    for (let j = y; j < y + FARM_SIZE; j++) if (!farmable(map, i, j)) return false;
  }
  return true;
}

function setFarm(game, x, y) {
  const { map, rand } = game;
  const scale = (rand() % 3) + 1;
  for (let i = x; i < x + FARM_SIZE * scale; i++) {
    for (let j = y; j < y + FARM_SIZE * scale; j++) {
      if (farmable(map, i, j)) map.setByName(i, j, 'Field', false);
    }
  }
  let i;
  let j;
  do {
    i = (rand() % FARM_SIZE) + x;
    j = (rand() % FARM_SIZE) + y;
  } while (!farmable(map, i, j));
  map.setByName(i, j, 'Farm', false);
}

function addFarms(game, amount) {
  const { map, rand } = game;
  const farms = Math.imul(amount, idiv(map.sizex * map.sizey, 1000));
  let added = 0;
  for (let i = 0; i < farms * 100 && added < farms; i++) {
    const x = rand() % map.sizex;
    const y = rand() % map.sizey;
    if (farmFits(map, x, y)) {
      setFarm(game, x, y);
      added++;
    }
  }
}

function calcDistance(x1, y1, x2, y2) {
  return Math.trunc(distance(x2 - x1, y2 - y1));
}

function makeRoads(game, owner, originX, originY, startX, startY, direction, length) {
  const { map, objects, rand } = game;
  let x = startX;
  let y = startY;
  let moved = 0;
  const [dx, dy] = [[0, -1], [0, 1], [1, 0], [-1, 0]][direction];
  const road = (i, j) => map.maptypeAt(i, j) === TYPE.ROAD;
  const branch = (i, j, towards) => makeRoads(game, owner, originX, originY, i, j, towards, length);
  while (calcDistance(originX, originY, x, y) < length) {
    if (!objects.isEmptyLand(map.typeAt(x, y))) return;
    if (!map.setByName(x, y, 'Road', false)) return;
    map.setOwner(owner, null, x, y, true);
    x += dx;
    y += dy;
    moved++;
    if (moved >= 5 + (rand() % 3)) {
      if (direction === UP || direction === DOWN) {
        if (!road(x + 1, y + 1) && !road(x + 1, y - 1)) branch(x + 1, y, RIGHT);
        if (!road(x - 1, y + 1) && !road(x - 1, y - 1)) branch(x - 1, y, LEFT);
      } else {
        if (!road(x + 1, y - 1) && !road(x - 1, y - 1)) branch(x, y - 1, UP);
        if (!road(x + 1, y + 1) && !road(x - 1, y + 1)) branch(x, y + 1, DOWN);
      }
      moved = 0;
    }
  }
}

function placeService(game, plan, x, y, name, every, list) {
  const { map } = game;
  if (!map.withinType(x, y, 5, TYPE.ROAD, -1)) return false;
  if (every && (!plan[list] || plan[list].countWithin(x, y, every) <= 0)) {
    if (map.setByName(x, y, name, false)) {
      map.setOwner(plan.owner, null, x, y, true);
      addSpot(plan, list, x, y);
    }
    return true;
  }
  return false;
}

function townSpot(game, plan, x, y) {
  const { map, objects, rand } = game;
  if (!objects.isEmptyLand(map.typeAt(x, y))) return;
  if (plan.wells > 0 && map.setByName(x, y, 'Well', false)) {
    map.setOwner(plan.owner, null, x, y, true);
    plan.wells--;
  }
  const services = [
    ['PowerCoal', 40, 'power'], ['School', 25, 'schools'], ['Police', 25, 'police'],
    ['Hospital', 25, 'hospitals'], ['FireStation', 25, 'fire'],
  ];
  for (const [name, every, list] of services) {
    if (placeService(game, plan, x, y, name, every, list)) return;
  }
  const roll = rand() % 100;
  // Zones and their shares: industry 5, office 15, commerce 15, housing 60.
  const zones = [['ZoneIndustrial', 5, 4], ['ZoneOffice', 20, 3], ['ZoneCommercial', 35, 3], ['ZoneHouse', 95, 3]];
  for (const [name, upTo, road] of zones) {
    if (roll < upTo && map.withinType(x, y, road, TYPE.ROAD, -1)) {
      map.setByName(x, y, name, false);
      return;
    }
  }
}

function makeTown(game, owner, x, y, radius) {
  const { map, config } = game;
  const edgeFarms = config.getSwitch('initial_edgefarms', 0);
  const length = toInt(radius * 1.5);
  const area = toInt(radius * radius * PI);
  makeRoads(game, owner, x, y, x, y, UP, length);
  makeRoads(game, owner, x, y, x, y - 1, DOWN, length);
  makeRoads(game, owner, x, y, x + 1, y, RIGHT, length);
  makeRoads(game, owner, x, y, x - 1, y, LEFT, length);
  const plan = {
    owner, wells: idiv(area, 100), power: null, schools: null, police: null, hospitals: null, fire: null,
  };
  const spot = (i, j) => townSpot(game, plan, i, j);
  circle(map, x, y, idiv(radius, 4) + 2, spot);
  circle(map, x, y, radius, spot);
  if (edgeFarms) {
    circle(map, x, y, length, (i, j, away) => {
      if (away >= radius) map.setByName(i, j, 'ZoneFarm', false);
    });
  }
}

/** The square with the most level, empty land around it. */
function findFlattest(game, size) {
  const { map, objects } = game;
  let best = { x: -1, y: -1, count: -1 };
  map.radial(0, 0, (x, y) => {
    if (size > 0 && (x % size !== 0 || y % size !== 0)) return;
    let count = 0;
    circle(map, x, y, size, (i, j) => {
      if (map.isLevel(i, j) && objects.isEmptyLand(map.typeAt(i, j))) count++;
    });
    if (count > best.count) best = { x, y, count };
  });
  return [best.x, best.y];
}

function addTowns(game, player, towns) {
  const { map, config, objects } = game;
  const radius = config.getInt('initial_town_radius', 10);
  for (let i = 0; i < towns; i++) {
    const [x, y] = findFlattest(game, 10);
    // The original would look for ever.
    if (!objects.isEmptyLand(map.at(x, y))) throw new Error('no flat land for a town');
    makeTown(game, player.number, x, y, radius);
    game.startx = x;
    game.starty = y;
  }
}

function addRiver(game) {
  const { map, rand } = game;
  let startX;
  let startY;
  let endX;
  let endY;
  if (rand() % 2 === 0) {
    startX = rand() % map.sizex;
    startY = 0;
  } else {
    startY = rand() % map.sizey;
    startX = 0;
  }
  if (rand() % 2 === 0) {
    endX = rand() % map.sizex;
    endY = map.sizey - 1;
  } else {
    endY = rand() % map.sizey;
    endX = map.sizex - 1;
  }
  while (startX !== endX || startY < endY) {
    const toRight = endX > startX ? 1 : -1;
    if (rand() % 5 < 3) startX += toRight;
    else startX -= toRight;
    if (rand() % 5 < 4) startY += 1;
    else startY -= 1;
    const radius = 5 + ((rand() % 4) - 2);
    circle(map, startX, startY, radius, (x, y) => { map.setByName(x, y, 'Water', true); });
  }
}

/** One mountain on an edge, raising much of the map. */
function slopeMap(game) {
  const { map, config, rand } = game;
  if (config.getInt('slope_height', 0) === 0) return;
  let x;
  let y;
  if (rand() % 2 === 0) {
    x = rand() % map.sizex;
    y = rand() % 2 === 0 ? 0 : map.sizey - 1;
  } else {
    y = rand() % map.sizey;
    x = rand() % 2 === 0 ? 0 : map.sizex - 1;
  }
  // The two calls are arguments of one function: gcc evaluates the last one first.
  const height = rand() % 10;
  const radius = idiv(map.sizex * (rand() % 200), 100);
  makeMountain(map, x, y, radius, height);
}

function addLake(game) {
  const { map, config, rand } = game;
  let radius = config.getInt('lake_radius', 5);
  const spread = config.getInt('lake_variance', 3);
  const x = rand() % map.sizex;
  const y = rand() % map.sizey;
  if (spread) radius = radius - spread + (rand() % (spread * 2));
  let lowest = INT_MAX;
  circle(map, x, y, radius, (i, j) => { lowest = Math.min(lowest, map.height(i, j)); });
  circle(map, x, y, radius, (i, j) => {
    if (map.isLevel(i, j) && map.height(i, j) === lowest) map.setByName(i, j, 'Water', true);
  });
}

/** "initial_land_extra: fill-12-25-20-forest": patches of another kind of land. */
function addPatches(game) {
  const { map, config, objects, rand } = game;
  const extra = config.getString('initial_land_extra');
  if (!extra) return;
  const match = /^([^-]{1,64})-(-?\d+)-(-?\d+)-(-?\d+)-(\S+)/.exec(extra);
  if (!match) return;
  const [, kind, number, size, spread, type] = match;
  let radius = Number(size);
  for (let i = 0; i < Number(number); i++) {
    const obj = objects.byName(type);
    if (obj === INVALID) return;
    const x = rand() % map.sizex;
    const y = rand() % map.sizey;
    if (Number(spread)) {
      radius = radius - idiv(Number(spread), 2) + (rand() % Number(spread));
      if (radius < 0) radius = 0;
    }
    const place = (i2, j2) => map.typeAt(i2, j2) === obj || !map.setType(i2, j2, obj, false);
    if (kind.toLowerCase() === 'circle') circle(map, x, y, radius, place);
    else if (kind.toLowerCase() === 'fill') fill(game, x, y, radius, place);
  }
}

export function makeLandscape(game, player) {
  const { config } = game;
  const rivers = config.getInt('num_rivers', 1);
  const lakes = config.getInt('num_lakes', 1);
  const mountains = config.getInt('amount_mountains', 0);
  const bumps = config.getInt('land_bumpy_perc', 5);
  const farms = config.getInt('amount_farms', 2);
  const towns = config.getInt('initial_towns', 0);
  for (let i = 0; i < rivers; i++) addRiver(game);
  slopeMap(game);
  for (let i = 0; i < lakes; i++) addLake(game);
  makeMountains(game, mountains, 20, 10, 20, 10);
  makeMountains(game, bumps, 2, 1, 1, 0);
  addPatches(game);
  addTowns(game, player, towns);
  addFarms(game, farms);
}

export function givePlayerLand(game, player) {
  const { map, config } = game;
  const size = config.getInt('initial_land_radius', 0);
  let x = config.getInt('initial_land_posx', -1);
  let y = config.getInt('initial_land_posy', -1);
  const ownTown = config.getSwitch('initial_land_population_center', 0);
  if (!size) return;
  if (ownTown) [x, y] = [game.startx, game.starty];
  else if (x < 0 || y < 0) [x, y] = findFlattest(game, size);
  circle(map, x, y, size, (i, j) => { map.setOwner(player.number, null, i, j, true); });
  game.startx = x;
  game.starty = y;
}

