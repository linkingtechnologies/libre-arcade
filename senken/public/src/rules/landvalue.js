// SPDX-License-Identifier: GPL-2.0-only
// Transcribed from lib/landvalue.c (Tim Martin, 2003). The original's cache is not
// kept: it is only switched on in one place, where no value is computed.

import { f32, toInt, idiv } from './c.js';
import { TYPE } from './objects.js';
import { distance } from './spots.js';

const RADIUS = 10;

export function landValue(map, x, y) {
  if (!map.inside(x, y)) return 0;
  const obj = map.typeAt(x, y);
  if (map.objects.type(obj) === TYPE.WATER) return 0;
  let value = 0;
  let dist = 0;
  const variable = (name) => (name === 'dist' ? dist : 0);
  for (let j = x - RADIUS; j <= x + RADIUS; j++) {
    for (let k = y - RADIUS; k <= y + RADIUS; k++) {
      let away = distance(x - j, y - k);
      if (away > RADIUS || !map.inside(j, k)) continue;
      if (away < 1) away = 1;
      if (map.isLevel(j, k)) value = toInt(f32(f32(value) + f32(30 / away)));
      dist = Math.trunc(away);
      value = (value + map.tiles.landValue(map.typeAt(j, k), variable)) | 0;
    }
  }
  if (value < 0) value = 0;
  const steepness = map.steepness(x, y);
  if (steepness === 0) value += 100;
  else value = idiv(value, steepness === 1 ? 4 : steepness === 2 ? 8 : 16);
  // The original quarters every value here: it never counts the roads it means to.
  value = idiv(value, 4);
  return (value + map.tiles.get(obj).cost) | 0;
}
