// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
// Follows HCTheme (Copyright 2004 Juan Carlos Seijo Pérez, GPL-2.0-or-later).

import { parseSprite, parseTga } from './formats.mjs';
import { spriteData } from './sprite.mjs';
import { surface } from './surface.mjs';

export const CONT_PARTS = ['c', 'c1', 'cdl', 'c3', 'cdr', 'c7', 'cul', 'c9', 'cur', 'cu', 'cd', 'cl', 'cr', 's2', 's4', 's6', 's8', 'sh', 'sv', 'i'];
export const CHAR_STATES = ['stop', 'right', 'left', 'up', 'down', 'slide', 'jump', 'jumpleft', 'jumpright', 'fall', 'dead', 'hang'];

/** A picture from a TGA file: black is transparent, as JImage::Load sets it. */
export function picture(bytes) {
  const tga = parseTga(bytes);
  return surface(tga.width, tga.height, tga.pixels, 0);
}

/** The files of a theme that the ported levels use. `names` is every data file. */
export function themeFiles(names, theme) {
  const root = `theme/${theme}/`;
  const wanted = /^(floor|contfloor|bar|ladder|break|object|rope|dialog|narrative|char\/(main|ball|random|static|chaser))\//;
  return names.filter((name) => name.startsWith(root) && wanted.test(name.slice(root.length)));
}

/** `read(name)` returns the bytes of a data file. */
export function loadTheme(read, names, theme) {
  const root = `theme/${theme}/`;
  const have = new Set(names);
  const numbered = (dir, probe, load) => {
    const list = [];
    for (let i = 1; have.has(`${root}${dir}/${i}/${probe}`); i++) list.push(load(`${root}${dir}/${i}/`));
    return list;
  };
  const image = (path) => picture(read(path));
  const sprite = (path) => spriteData(parseSprite(read(path)));
  const states = (dir) => numbered(dir, 'stop.spr', (at) => CHAR_STATES.map((state) => sprite(`${at}${state}.spr`)));
  return {
    floor: numbered('floor', 'floor.tga', (at) => image(`${at}floor.tga`)),
    contFloor: numbered('contfloor', 'c.tga', (at) => Object.fromEntries(CONT_PARTS.map((part) => [part, image(`${at}${part}.tga`)]))),
    bar: numbered('bar', 'bar.tga', (at) => image(`${at}bar.tga`)),
    ladder: numbered('ladder', 'ladder.tga', (at) => image(`${at}ladder.tga`)),
    breaks: numbered('break', 'normal.spr', (at) => ({ normal: sprite(`${at}normal.spr`), breaking: sprite(`${at}breaking.spr`), broken: sprite(`${at}broken.spr`) })),
    objects: numbered('object', 'normal.spr', (at) => ({ normal: sprite(`${at}normal.spr`), acquired: sprite(`${at}acquired.spr`) })),
    ropes: numbered('rope', 'top.tga', (at) => ({ top: image(`${at}top.tga`), middle: image(`${at}middle.tga`), edge: image(`${at}edge.tga`) })),
    dialog: numbered('dialog', '1.tga', (at) => [1, 2, 3, 4, 5, 6, 7, 8, 9, 'left', 'right'].map((part) => image(`${at}${part}.tga`))),
    narrative: numbered('narrative', '1.tga', (at) => [1, 2, 3, 4, 5, 6, 7, 8, 9].map((part) => image(`${at}${part}.tga`))),
    main: states('char/main'),
    ball: states('char/ball'),
    random: states('char/random'),
    static: states('char/static'),
    chaser: states('char/chaser'),
  };
}
