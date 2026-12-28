// SPDX-License-Identifier: GPL-3.0-only
// The released game's memory, rebuilt from reference/ alone: the 2021 Build/ sources of commit 6fd80ee, assembled with the three
// constants they do not define, plus the differences from the released disc binary that M0 listed (docs/m0/M0-REPORT.md, section 3).
// The binary itself is not part of this folder. RELEASE_SHA256 is the hash of its bytes &1400-&2FFF, so test/release.test.mjs
// proves that what comes out of here is what Firebird's disc loads.
import { fileURLToPath } from 'node:url';
import { Assembler } from '../m0/asm.mjs';

export const RELEASE_SHA256 = 'c8c23064a5d99699a698ca09e21969512a20809d69594e3fe85ebfd3a14a847d';

const SOURCES = fileURLToPath(new URL('../../reference/build-6fd80ee/build_birdstrike.asm', import.meta.url));
const CONSTANTS = { mini_gun_sprite_addr: 0x1910, explosion_sprite_addr: 0x1928, plane_sprite_addr: 0x2f00 };

/** Where the release differs from the assembled Build/: address and bytes, taken from the released binary. */
export const DELTA = [
  [0x1669, '424952442028632920416e647265772046726967'], // title credit "BIRD (c) Andrew Frig..." after "FIRE"
  [0x167e, '6172640d1f0b088d83486967682053636f72651f0b098d83486967682053636f7265'],
  [0x18fe, '48a55dc901d00268604c0719'], // copy protection check at the end of write_string
  [0x2421, 'fc02'], // pigeon counter at &02FC
  [0x2464, 'fc02'],
  [0x286e, '60'], // move gun, new bullet, new plane, new bombs: saved switched off (RTS)
  [0x295e, '60'],
  [0x29f7, '60'],
  [0x2c45, '60'],
  [0x2d0a, '060231'], // contents of the bullet and plane lists at the time of the save
  [0x2d0e, '050239'],
  [0x2d12, '06'],
  [0x2d14, '9ef0359ec081a83a95d081f83a9fd081483ba9d081983bb3d081e83bbdd0'],
  [0x2fff, '3a'],
];

/** Zero page as the released start-up routine leaves it: it copies &1200-&129F there. Only what the game reads is kept. */
export const ZERO_PAGE = [
  [0x5d, '01'], // the protection check wants 1
  [0x70, '0037d03720390200002e006e00021baa0034001cef80987ea5648d2001a5658d'],
];

export const ENTRY = 0x1e00;
/** The OSWORD vector the game saves at start-up, as soun already holds it. */
export const OSWORD_VECTOR = 0xe7eb;

const put = (mem, list) => { for (const [at, hex] of list) mem.set(Buffer.from(hex, 'hex'), at); };

/** @returns {Uint8Array} 64 KiB: the release at &1400-&2FFF, its zero page, the OSWORD vector at &20C. */
export function releaseImage() {
  const mem = new Uint8Array(65536);
  mem.set(new Assembler().build(SOURCES, { ...CONSTANTS }).mem.subarray(0x1400, 0x3000), 0x1400);
  put(mem, DELTA);
  put(mem, ZERO_PAGE);
  mem[0x20c] = OSWORD_VECTOR & 0xff;
  mem[0x20d] = OSWORD_VECTOR >> 8;
  return mem;
}
