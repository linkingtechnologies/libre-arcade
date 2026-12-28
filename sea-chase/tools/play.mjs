// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Takes the pictures kept in evidence/m1, from the running cartridge.
//   node tools/play.mjs [output-folder]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boot, clearCharges, moveSub, protect, S, screenText, startGame, takeTreasure } from './lib/drive.mjs';

const out = process.argv[2] ?? fileURLToPath(new URL('../evidence/m1/', import.meta.url));
mkdirSync(out, { recursive: true });
const shot = (machine, name) => {
  machine.screenshot(join(out, `${name}.png`));
  console.log(`${name}.png at frame ${machine.frames}`);
};

const title = boot();
title.run(60);
shot(title, 'title');

const m = startGame();
m.run(40);
shot(m, 'level-start');
protect(m);
m.run(800, { stick: 15 });
shot(m, 'charges');
for (let i = 0; i < 12; i++) takeTreasure(m);
m.run(4);
shot(m, 'armed');
m.until(() => Math.abs(m.ram[S.SXLOC1] - 135) <= 1, 1500);
moveSub(m, 137, 0x50);
m.run(2);
clearCharges(m);
m.run(2, { fire: true });
m.until(() => m.ram[S.SHIPSUNK] !== 0, 40);
m.run(30);
shot(m, 'ship-sinking');
m.until(() => screenText(m, 0x2000, 160).includes('ADVANCE TO LEVEL 2'), 900);
m.run(20);
shot(m, 'mission-successful');
