// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Runs the cartridge rebuilt from the disk files in the small emulator of lib/atari.mjs and
// writes four pictures: title, a started game, and two moments of the recorded demonstration.
//   node tools/m0/screens.mjs <clone-directory> <output-directory>
import { readFileSync, mkdirSync } from 'node:fs';
import { readDisk } from './lib/xfd.mjs';
import { cartridge } from './lib/obj.mjs';
import { createMachine } from './lib/atari.mjs';

const [clone, out] = process.argv.slice(2);
if (!out) throw new Error('usage: node tools/m0/screens.mjs <clone-directory> <output-directory>');
mkdirSync(out, { recursive: true });
const { files } = readDisk(readFileSync(`${clone}/anteater.xfd`));
const { cart } = cartridge((name) => files.find((f) => f.name === name && !f.deleted).data);
const state = (m) => `ant ${m.ram[0xc4]},${m.ram[0xc5]} lives ${m.ram[0x9d]} eggs ${m.ram[0x92]} sugar home ${m.ram[0xbd]} demo ${m.ram[0xfa] ? 'yes' : 'no'}`;

let m = createMachine(cart);
m.run(650); m.shot(`${out}/01-title.png`);
m.run(30, { console: 1 }); m.run(60);
for (const stick of [11, 13, 11, 14, 7]) m.run(90, { stick });
m.shot(`${out}/02-started-game.png`); console.log('started game:', state(m));

m = createMachine(cart);
m.run(1500); m.shot(`${out}/03-demo-carrying.png`); console.log('demo 1500:', state(m));
m.run(500); m.shot(`${out}/04-demo-delivered.png`); console.log('demo 2000:', state(m));
