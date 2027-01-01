// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Writes public/data from reference/: data.js from the XML and map files, pictures and sounds copied byte for byte
// (cars renamed), the two AIFF notes turned into WAV with the same samples.
//
// usage: node tools/data.mjs

import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const ref = new URL('../reference/toycars-0.3.10/data/', import.meta.url);
const out = new URL('../public/data/', import.meta.url);

const text = async (path) => (await readFile(new URL(path, ref), 'latin1')).replace(/\r/g, '');
const tag = (xml, name) => {
  const found = xml.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`));
  return found ? found[1].trim().replace(/\s+/g, ' ') : null;
};
// The tileset file leaves its attributes unquoted, which the original's TinyXML accepts.
const attributes = (xml, name) => {
  const found = xml.match(new RegExp(`<${name}\\b([^>]*?)/?>`));
  return Object.fromEntries([...found[1].matchAll(/(\w+)=(?:"([^"]*)"|([^\s/>]+))/g)].map((m) => [m[1], m[2] ?? m[3]]));
};

// Directory in the original -> name here. The originals of two cars carried the names of real makes.
const CARS = [
  { from: 'concept_sedan', id: 'sedan', name: 'Concept Sedan' },
  { from: 'ferrari-f1', id: 'formula', name: 'Formula' },
  { from: 'dodge-viper', id: 'roadster', name: 'Roadster' },
];

const copies = [
  ['fonts/cricket1.glf', 'cricket1.glf'],
  ['tilesets/default/tiles.png', 'tiles.png'],
  ...['title', 'signs', 'bombsprite', 'needle', 'KPH', 'RPM'].map((n) => [`images/${n}.png`, `${n.toLowerCase()}.png`]),
  ...['yellow1', 'yellow2', 'green'].map((n) => [`images/lights/${n}.png`, `${n}.png`]),
  ['sounds/engine.wav', 'engine.wav'],
  ['sounds/mud.wav', 'mud.wav'],
  ['sounds/bang_6.wav', 'bang.wav'],
  ['sounds/Explosion.ogg', 'explosion.ogg'],
];

/** AIFF (big-endian PCM) to WAV, samples unchanged. */
function aiffToWav(data) {
  let channels;
  let frames;
  let bits;
  let rate;
  let samples;
  for (let at = 12; at + 8 <= data.length; ) {
    const name = data.toString('latin1', at, at + 4);
    const size = data.readUInt32BE(at + 4);
    const body = data.subarray(at + 8, at + 8 + size);
    if (name === 'COMM') {
      channels = body.readUInt16BE(0);
      frames = body.readUInt32BE(2);
      bits = body.readUInt16BE(6);
      rate = Math.round(Number(body.readBigUInt64BE(10)) * 2 ** (body.readUInt16BE(8) - 16383 - 63));
    } else if (name === 'SSND') {
      samples = body.subarray(8, 8 + (frames * channels * bits) / 8);
    }
    at += 8 + size + (size & 1);
  }
  const width = bits / 8;
  const swapped = Buffer.alloc(samples.length);
  for (let i = 0; i < samples.length; i += width) {
    for (let j = 0; j < width; j++) swapped[i + j] = samples[i + width - 1 - j];
  }
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + swapped.length, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(channels, 22);
  head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * channels * width, 28);
  head.writeUInt16LE(channels * width, 32);
  head.writeUInt16LE(bits, 34);
  head.write('data', 36);
  head.writeUInt32LE(swapped.length, 40);
  return Buffer.concat([head, swapped]);
}

await mkdir(out, { recursive: true });

const cars = [];
for (const car of CARS) {
  const xml = await text(`cars/${car.from}/${car.from}.xml`);
  const sprite = attributes(xml, 'sprite');
  const wheel = attributes(xml, 'wheelsprite');
  copies.push([`cars/${car.from}/${tag(xml, 'sprite')}`, `${car.id}.png`]);
  copies.push([`cars/${car.from}/${tag(xml, 'wheelsprite')}`, `${car.id}-wheel.png`]);
  cars.push({
    id: car.id,
    name: car.name,
    frame: Number(sprite.framewidth),
    wheelFrame: Number(wheel.framewidth),
    wheelsAbove: wheel.layer === 'above',
    geometry: [...xml.matchAll(/<convex>([\s\S]*?)<\/convex>/g)].map((m) => m[1].trim().replace(/\s+/g, ' ')),
    properties: attributes(xml, 'properties'),
    pacejka: Object.fromEntries(
      ['front_SR', 'front_SA', 'rear_SR', 'rear_SA'].map((n) => [n, tag(xml, `${n}_Pacejka`)]),
    ),
  });
}

const tileXml = await text('tilesets/default/default.xml');
const tileset = {
  tileWidth: Number(tag(tileXml, 'tilewidth')),
  road: attributes(tileXml, 'road'),
  offroad: attributes(tileXml, 'offroad'),
  wall: attributes(tileXml, 'wall'),
};

const names = [...(await text('tracks/tracklist.xml')).matchAll(/<track name="([^"]+)"/g)].map((m) => m[1]);
const tracks = [];
for (const name of names) {
  const xml = await text(`tracks/${name}/${name}.xml`);
  // Corner.xml asks for Corner.map, the file is corner.map: it loads only where case does not count.
  const file = name === 'Corner' ? 'corner.map' : tag(xml, 'tilemap');
  const map = await readFile(new URL(`tracks/${name}/${file}`, ref));
  if (map.toString('latin1', 0, 4) !== 'MAP ') throw new Error(`${name}: not a map`);
  const width = map.readUInt16BE(4);
  const height = map.readUInt16BE(6);
  tracks.push({
    name,
    width,
    height,
    startline: attributes(xml, 'startline'),
    path: tag(xml, 'path'),
    roadsigns: tag(xml, 'roadsigns'),
    map: map.subarray(8, 8 + width * height).toString('base64'),
  });
}

const js = [
  '// Written by tools/data.mjs from reference/: do not edit.',
  "// Toy Cars 0.3.10, Copyright (c) 2005-2009 Ruben Henner Zilibowitz, BSD 3-clause. Hairpin track by Jeff Hanson.",
  `export const TILESET = ${JSON.stringify(tileset)};`,
  `export const CARS = ${JSON.stringify(cars, null, 1)};`,
  `export const TRACKS = ${JSON.stringify(tracks, null, 1)};`,
  '',
].join('\n');
await writeFile(new URL('data.js', out), js);

for (const [from, to] of copies) await copyFile(new URL(from, ref), new URL(to, out));
for (const note of ['organ-c6', 'organ-c7']) {
  await writeFile(new URL(`${note}.wav`, out), aiffToWav(await readFile(new URL(`sounds/${note}.aif`, ref))));
  copies.push([`sounds/${note}.aif`, `${note}.wav`]);
}

for (const [from, to] of copies) {
  const digest = async (url) => createHash('sha256').update(await readFile(url)).digest('hex');
  console.log(`| \`${to}\` | \`${from}\` | \`${(await digest(new URL(from, ref))).slice(0, 16)}\` |`);
}
console.log(`data.js: ${cars.length} cars, ${tracks.length} tracks (${tracks.map((t) => `${t.name} ${t.width}x${t.height}`).join(', ')})`);
