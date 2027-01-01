// SPDX-License-Identifier: GPL-2.0-only
// Transcribed from server/utilities.c (Tim Martin, 2003): power, water, garbage.

import { TYPE } from './objects.js';
import { NOPOWER, NOWATER } from './map.js';

/** A plant counts only with a road close by. */
export function powerProduction(game, x, y, obj) {
  if (!game.map.withinType(x, y, 3, TYPE.ROAD, -1)) return 0;
  return -game.tiles.get(obj).powerUse | 0;
}

export function calculateUtilities(game) {
  const { map, tiles, objects } = game;

  map.clearFlag(NOPOWER);
  game.powerYes = 0;
  game.powerNo = 0;
  let produced = 0;
  map.findType(TYPE.POWER)?.forEach((x, y, obj) => { produced += powerProduction(game, x, y, obj); });
  game.powerExcess = produced | 0;

  // What is left of the water is carried over; the power is not.
  map.clearFlag(NOWATER);
  game.waterYes = 0;
  game.waterNo = 0;
  game.waterCapacity = 0;
  map.findType(TYPE.WATERUTIL)?.forEach((x, y, obj) => {
    const { waterUse, capacity } = tiles.get(obj);
    if (waterUse < 0) game.waterExcess = (game.waterExcess - waterUse) | 0;
    game.waterCapacity = (game.waterCapacity + capacity) | 0;
  });

  const [cx, cy] = game.population.center();
  map.radial(cx, cy, (x, y, owner, obj) => {
    const power = tiles.get(obj).powerUse;
    if (power > 0) {
      if (game.powerExcess < power) {
        map.setFlag(x, y, NOPOWER);
        game.powerNo++;
      } else {
        game.powerExcess -= power;
        game.powerYes++;
      }
    }
    const water = tiles.get(obj).waterUse;
    if (water > 0) {
      if (game.waterExcess < water) {
        map.setFlag(x, y, NOWATER);
        game.waterNo++;
      } else {
        game.waterExcess -= water;
        game.waterYes++;
      }
    }
    // One unit of garbage for every dwelling and every job; it piles up.
    game.garbageExcess = (game.garbageExcess + tiles.house(obj) + tiles.numEmploy(obj)) | 0;
  });
  if (game.waterExcess > game.waterCapacity) game.waterExcess = game.waterCapacity;

  const dumps = map.findType(TYPE.LANDFILL);
  dumps?.forEach((x, y, obj) => {
    const { capacity } = tiles.get(obj);
    if (capacity <= 0 || game.garbageExcess < capacity) return;
    game.garbageExcess -= capacity;
    const full = objects.byName('DumpFull');
    map.setType(x, y, full, true);
    game.sendSpot(x, y, { mapobj: full });
  });
}
