#!/usr/bin/env node
// SPDX-License-Identifier: GPL-2.0-only
// The views in which the port's drawing is compared with the original's.
//
//   node tools/views.mjs script GAME       commands for the drawing oracle (draw.c)
//   node tools/views.mjs compare DIR       against DIR/sha256.txt of the oracle's pictures
//                                          (and the pictures, to say which pixels differ)
//   node tools/views.mjs record DIR        keeps those fingerprints for the tests

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Server } from '../public/src/rules/server.js';
import { GameMap, SUB } from '../public/src/rules/map.js';
import { drawMap, squaresAt } from '../public/src/view/draw.js';
import { Pictures } from '../public/src/view/pictures.js';
import { Frame } from '../public/src/view/raster.js';
import { Screen } from '../public/src/view/screen.js';
import { loadData } from './transcript.mjs';

const data = fileURLToPath(new URL('../public/data/img/', import.meta.url));
const fixture = fileURLToPath(new URL('../test/fixtures/pictures.json', import.meta.url));

/** Where each scenario is looked at, and how much time has passed. */
const PLACES = {
  bigcity: [[50, 40], [21, 4], [35, 27], [0, 0], [199, 199], [100, 100]],
  easy: [[105, 15], [75, 75], [149, 0]],
  growcity: [[60, 20], [99, 99]],
  iowa: [[0, 0], [50, 50]],
  justplay: [[75, 125], [0, 149]],
  makemoney: [[0, 0], [75, 75]],
};
const LATER = { growcity: 420, justplay: 300 };

/**
 * The views of one scenario, in the order the oracle draws them. `loaded` is the
 * map as the client rebuilds it when it joins a game, where it no longer knows
 * which squares belong to a large building.
 */
export function viewsOf(game) {
  const views = [];
  const add = (kind, day, x, y, dirview, zoom, width = 640, height = 400) => views.push(
    { game, kind, day, x, y, dirview, zoom, width, height,
      name: `${game}-${kind}-d${day}-${x}.${y}-r${dirview}-z${zoom}-${width}x${height}` });
  const places = PLACES[game];
  for (const [i, [x, y]] of places.entries()) {
    for (let dirview = 0; dirview < 4; dirview++) add('draw', 0, x, y, dirview, 0);
    for (const zoom of [1, -1, -2, -3]) add('draw', 0, x, y, (i + zoom + 4) % 4, zoom);
  }
  const [x, y] = places[0];
  add('draw', 0, x, y, 0, 0, 1280, 800);
  add('draw', 0, x, y, 1, 1, 357, 641);
  for (let dirview = 0; dirview < 4; dirview++) add('loaded', 0, ...places[1 % places.length], dirview, 0);
  if (LATER[game]) {
    for (let dirview = 0; dirview < 4; dirview++) add('draw', LATER[game], x, y, dirview, 0);
    add('draw', LATER[game], x, y, 0, -1, 1024, 700);
  }
  return views;
}

const SIZE = 80;
/** Where the ground begins, south of the objects. */
const GROUND = 56;
const GROUNDS = ['Grassland', 'Forest', 'Tundra', 'Dessert', 'Water', 'Road', 'Field', 'ZoneHouse',
  'ZoneIndustrial', 'ZoneCommercial', 'ZoneOffice', 'ZoneFarm'];

/**
 * A map with every object of the game, roads that meet in every way and ground
 * of every kind bent in every way the rules allow (neighbouring corners one
 * step apart).
 */
export function galleryCommands(tiles, objects) {
  const commands = [];
  let seed = 7;
  const random = (n) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return Math.floor(seed / 65536) % n;
  };

  // Ground in bands of 4 rows, with bumps, ridges and saddles; roads that
  // meet at random on the right.
  for (let y = GROUND; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const band = Math.floor((y - GROUND) / 4) * 2 + Math.floor(x / 16);
      const ground = x >= 64 ? 'Road' : GROUNDS[band % GROUNDS.length];
      if (x < 64 || random(3)) commands.push(['put', objects.byName(ground), x, y]);
    }
  }
  for (let y = GROUND + 1; y < SIZE; y++) {
    for (let x = 1; x < SIZE; x++) {
      const pyramid = Math.max(0, 3 - Math.max(Math.abs((x % 8) - 4), Math.abs((y % 8) - 4)));
      const height = [random(2), x % 2, y % 2, pyramid][Math.floor(x / 8) % 4];
      if (height) commands.push(['corner', x, y, 5 + height]);
    }
  }

  // Every object once, on level ground, with room for the largest.
  for (let obj = 0; obj < tiles.count; obj++) commands.push(['put', obj, (obj % 10) * 7, Math.floor(obj / 10) * 7]);
  for (let x = 0; x < 6; x++) commands.push(['own', 70 + x, 20, x]);
  return commands;
}

/** Views of that map: every way round at every size. */
export function galleryViews() {
  const views = [];
  for (const [x, y] of [[14, 10], [42, 10], [62, 10], [14, 38], [42, 38], [62, 38], [20, 66], [56, 70]]) {
    for (let dirview = 0; dirview < 4; dirview++) {
      for (const zoom of [1, 0, -1, -2, -3]) {
        views.push({ game: 'gallery', kind: 'show', x, y, dirview, zoom, width: 960, height: 640,
          name: `gallery-${x}.${y}-r${dirview}-z${zoom}` });
      }
    }
  }
  return views;
}

export const GAMES = Object.keys(PLACES);
export const SCENES = [...GAMES, 'gallery'];

function startServer(game) {
  const server = new Server({ ...loadData(), seed: 1 });
  server.command('login tester x');
  server.command(`selectgame ${game}.game`);
  return server;
}

const show = (view) => `!${view.kind} ../${view.name}.ppm ${view.width} ${view.height} ${view.dirview} ${view.zoom} ${view.x} ${view.y}`;

export function script(game) {
  if (game === 'gallery') {
    const server = startServer('iowa');
    const lines = ['login tester x', 'selectgame iowa.game', `!new ${SIZE} ${SIZE}`];
    for (const [what, ...rest] of galleryCommands(server.tiles, server.objects)) lines.push(`!${what} ${rest.join(' ')}`);
    for (const view of galleryViews()) lines.push(show(view), `!pick ../${view.name}.pick`);
    return `${lines.join("\n")}\n`;
  }
  const lines = ['login tester x', `selectgame ${game}.game`];
  let day = 0;
  for (const view of viewsOf(game)) {
    if (view.day > day) {
      lines.push(`!days ${view.day - day}`);
      day = view.day;
    }
    lines.push(show(view));
  }
  return `${lines.join('\n')}\n`;
}

export const read = async (file) => new Uint8Array(readFileSync(data + file));

/** What the oracle's map looks like after parse_data() has rebuilt it. */
function asLoaded(map) {
  const copy = Object.create(map);
  copy.marks = map.marks.map((mark) => mark & ~SUB);
  return copy;
}

export function ppm(frame) {
  const head = Buffer.from(`P6\n${frame.width} ${frame.height}\n255\n`);
  const body = Buffer.alloc(frame.width * frame.height * 3);
  for (let i = 0; i < frame.width * frame.height; i++) body.set(frame.data.subarray(i * 4, i * 4 + 3), i * 3);
  return Buffer.concat([head, body]);
}

function galleryMap({ tiles, objects }) {
  const map = new GameMap(tiles, objects, SIZE, SIZE, objects.emptyObj);
  for (const [what, ...rest] of galleryCommands(tiles, objects)) {
    if (what === 'put') map.setType(rest[1], rest[2], rest[0], true);
    else if (what === 'own') map.setOwnerBits(...rest);
    else map.heights.change(rest[0], rest[1], rest[2] - map.height(rest[0], rest[1]), false);
  }
  return map;
}

/** The squares under the grid of points that !pick of draw.c asks about. */
function picks(screen, tiles) {
  const points = [];
  for (let sy = 3; sy < screen.height; sy += 29) {
    for (let sx = 5; sx < screen.width; sx += 37) points.push([sx, sy]);
  }
  return squaresAt(screen, tiles, points).map((square, i) => [...points[i], square]);
}

/** Draws every view of a scene with the port and hands each to `each`. */
export async function render(scene, each) {
  const server = startServer(scene === 'gallery' ? 'iowa' : scene);
  const pictures = await new Pictures(server.tiles.shapes).load(read);
  const made = scene === 'gallery' ? galleryMap(server) : null;
  let day = 0;
  for (const view of made ? galleryViews() : viewsOf(scene)) {
    for (; day < view.day; day++) server.passDay();
    const map = made ?? (view.kind === 'loaded' ? asLoaded(server.map) : server.map);
    const screen = new Screen(map, view.width, view.height);
    screen.rotate(view.dirview);
    for (let i = 0; i < Math.abs(view.zoom); i++) screen.zoom(Math.sign(view.zoom));
    screen.centreOn(view.x, view.y);
    const frame = new Frame(view.width, view.height);
    drawMap(frame, screen, server.tiles, pictures);
    each(view, ppm(frame), made ? () => picks(screen, server.tiles) : null);
  }
}

/** Points where the port names a square and the original names another. */
function wrongPicks(file, mine) {
  const theirs = readFileSync(file, 'utf8').trim().split('\n').map((line) => line.split(' ').map(Number));
  let asked = 0;
  let wrong = 0;
  for (const [i, [, , square]] of mine.entries()) {
    if (!square) continue;
    asked++;
    if (theirs[i][2] !== square[0] || theirs[i][3] !== square[1]) wrong++;
  }
  return [asked, wrong];
}

export const fingerprint = (bytes) => createHash('sha256').update(bytes).digest('hex');

async function main([what, where]) {
  if (what === 'script') {
    process.stdout.write(script(where));
    return;
  }
  // The sha256sum of the original's pictures; the pictures themselves are only
  // needed to say where one differs.
  const hashes = new Map(readFileSync(`${where}/sha256.txt`, 'utf8').trim().split('\n')
    .map((line) => line.split(/\s+/).reverse()));
  const recorded = {};
  let same = 0;
  let different = 0;
  let asked = 0;
  let wrong = 0;
  for (const game of SCENES) {
    await render(game, (view, mine, picking) => {
      if (picking) {
        const [a, w] = wrongPicks(`${where}/${view.name}.pick`, picking());
        asked += a;
        wrong += w;
        recorded[`${view.name}.pick`] = fingerprint(JSON.stringify(picking()));
      }
      const file = `${where}/${view.name}.ppm`;
      const expected = hashes.get(`${view.name}.ppm`);
      if (!expected) throw new Error(`the original did not draw ${view.name}`);
      recorded[view.name] = expected;
      if (fingerprint(mine) === expected) {
        same++;
        return;
      }
      different++;
      if (!existsSync(file)) {
        console.log(`DIFFERENT ${view.name}`);
        return;
      }
      const theirs = readFileSync(file);
      let pixels = 0;
      let first = null;
      const start = mine.length - view.width * view.height * 3;
      for (let i = start; i < mine.length; i += 3) {
        if (mine.compare(theirs, i, i + 3, i, i + 3) === 0) continue;
        pixels++;
        const at = (i - start) / 3;
        first ??= `(${at % view.width},${Math.floor(at / view.width)}) original ${[...theirs.subarray(i, i + 3)]} port ${[...mine.subarray(i, i + 3)]}`;
      }
      console.log(`DIFFERENT ${view.name}: ${pixels} pixels, first ${first}`);
      if (what === 'compare') writeFileSync(`${where}/${view.name}.port.ppm`, mine);
    });
  }
  console.log(`${same} identical, ${different} different; ${asked} points picked, ${wrong} wrong`);
  different += wrong;
  if (what === 'record') {
    if (different) throw new Error('not recording: the port differs');
    writeFileSync(fixture, `${JSON.stringify(recorded, null, 1)}\n`);
  }
  process.exitCode = different ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main(process.argv.slice(2));
