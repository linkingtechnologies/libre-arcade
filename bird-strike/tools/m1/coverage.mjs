// SPDX-License-Identifier: GPL-3.0-only
// Which instructions of the original did a run execute? The list of instructions comes from assembling reference/.
import { fileURLToPath } from 'node:url';
import { Assembler, OPS } from '../m0/asm.mjs';

const MNEMONICS = new Set([...Object.keys(OPS.MODES), ...Object.keys(OPS.IMPLIED), ...Object.keys(OPS.BRANCH)]);

/** [{ addr, file, src }] for every instruction of the game. */
export function instructions() {
  const source = fileURLToPath(new URL('../../reference/build-6fd80ee/build_birdstrike.asm', import.meta.url));
  const built = new Assembler().build(source, { mini_gun_sprite_addr: 0x1910, explosion_sprite_addr: 0x1928, plane_sprite_addr: 0x2f00 });
  return built.listing.filter((l) => MNEMONICS.has(l.src.slice(0, 3).toUpperCase()) && !/^EQU/i.test(l.src));
}

export function neverRun(visited) {
  return instructions().filter((l) => !visited.reduce((seen, v) => seen || v[l.addr], 0));
}
