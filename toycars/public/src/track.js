// SPDX-FileCopyrightText: 2005-2009 Ruben Henner Zilibowitz
// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later AND BSD-3-Clause
// Reading the tracks and cars of public/data/data.js the way main.cpp reads the XML files.

import { CARS, TILESET, TRACKS } from '../data/data.js';
import { Pacejka, kScale } from './physics.js';

export const kWallTile = 25;
export const kStartRoadTiles = 30;

/** "x,y; x,y" as readPointsFromString splits it. */
function points(text) {
  return text
    .split(';')
    .filter((token) => token.length)
    .map((token) => ({ x: parseFloat(token), y: parseFloat(token.slice(token.indexOf(',') + 1)) }));
}

const PALETTE_WIDTH = 5;

const group = (a) => ({
  minX: Number(a.xmin),
  maxX: Number(a.xmax),
  minY: Number(a.ymin),
  maxY: Number(a.ymax),
  grip: Number(a.grip),
  colour: [1, 3, 5].map((i) => parseInt(a.dust.slice(i, i + 2), 16)),
});
const GROUPS = [group(TILESET.road), group(TILESET.offroad), group(TILESET.wall)];

export function tileGroup(tile) {
  const x = tile % PALETTE_WIDTH;
  const y = Math.trunc(tile / PALETTE_WIDTH);
  return GROUPS.find((g) => g.minX <= x && x <= g.maxX && g.minY <= y && y <= g.maxY) ?? null;
}

export class Track {
  constructor(name) {
    const data = TRACKS.find((t) => t.name === name);
    this.name = name;
    this.tileWidth = TILESET.tileWidth;
    this.width = data.width;
    this.height = data.height;
    this.map = Uint8Array.from(atob(data.map), (c) => c.charCodeAt(0));
    this.invTile = 1.0 / this.tileWidth;
    const w = this.tileWidth;
    this.path = points(data.path).map((p) => ({ x: (p.x * w) / kScale, y: (p.y * w) / kScale }));
    this.signs = (data.roadsigns ?? '')
      .split(';')
      .filter((token) => token.length)
      .map((token) => {
        const [type, start, end] = token.split(',').map(parseFloat);
        return { type: Math.trunc(type), start, end };
      });
    const line = data.startline;
    this.startA = { x: Number(line.x1) * w, y: Number(line.y1) * w };
    this.startB = { x: Number(line.x2) * w, y: Number(line.y2) * w };
    this.clockwise = line.direction === 'clockwise';
  }

  tile(col, row) {
    // The original takes unsigned shorts: a negative number wraps round and lands on the far edge.
    const c = Math.min(col & 0xffff, this.width - 1);
    const r = Math.min(row & 0xffff, this.height - 1);
    return this.map[r * this.width + c];
  }

  tileAt(x, y) {
    return this.tile(Math.trunc(x * this.invTile), Math.trunc(y * this.invTile));
  }
}

const numbers = (text) => text.split(',').map(parseFloat);

const built = new Map();

/** The physical description of a car, with its grip curves (computed once per car). */
export function carSpec(id) {
  if (built.has(id)) return built.get(id);
  const data = CARS.find((c) => c.id === id);
  const p = Object.fromEntries(Object.entries(data.properties).map(([k, v]) => [k, parseFloat(v)]));
  const curve = (name) => new Pacejka(...numbers(data.pacejka[name]));
  const spec = {
    data,
    geometry: data.geometry.map((text) => points(text).map((q) => ({ x: q.x / kScale, y: q.y / kScale }))),
    physics: {
      mass: p.mass,
      inertia: p.inertia,
      frontAxle: p.frontaxel / kScale,
      rearAxle: p.rearaxel / kScale,
      axleWidth: p.axelwidth / kScale,
      pinInset: p.frontwheelinset / kScale,
      frontRadius: p.frontwheelradius / kScale,
      rearRadius: p.rearwheelradius / kScale,
      frontInertia: p.frontwheelinertia,
      rearInertia: p.rearwheelinertia,
      drag: p.drag,
      rolling: p.rollingresistance,
    },
    curves: {
      frontSR: curve('front_SR'),
      frontSA: curve('front_SA'),
      rearSR: curve('rear_SR'),
      rearSA: curve('rear_SA'),
    },
  };
  built.set(id, spec);
  return spec;
}

/** For the comparison tool, whose mathematical functions differ from one run to the next. */
export function forgetCars() {
  built.clear();
}
