// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Runs the cartridge in the reference machine and writes down what happens, for replay.mjs.

import { createMachine } from './atari-machine.mjs';
import { CHECKPOINTS, snapshot } from './replay.mjs';

// scenario: { frames, seed, input(context) }, where input is asked at every checkpoint and returns
// the input to hold from there on, or nothing to leave it as it is. It may also return
// { poke: [[address, value], …] }, written to the memory of both machines, to reach rare situations.
export function record(rom, { frames, seed = 1, input }, { onCheckpoint, pictureEvery = 0 } = {}) {
  const tape = [], marks = new Map();
  for (const name of CHECKPOINTS) {
    for (const symbols of [rom.game, rom.title]) {
      const address = symbols.get(name);
      if (address !== undefined && !marks.has(address)) marks.set(address, name);
    }
  }
  const bonuser = rom.game.get('BONUSER');
  const count = {}, dlint = rom.game.get('DLINT');
  let index = 0;
  let machine, inVbi = false, held = '', done = false;

  // Every so many main loop passes, and at the other checkpoints, draw the screen as it is, running
  // the cartridge's own display list interrupts from the top of the frame.
  const picture = (name) => {
    if (!pictureEvery || (++index % pictureEvery && name === 'MAINLOOP')) return;
    if (name === 'BEGIN' || name === 'NEXTANT' || name === 'TITLE') return;   // the screen is being rebuilt
    const { ram } = machine;
    const keep = [ram[0xbf], ram[0x200], ram[0x201]];
    ram[0xbf] = 0; ram[0x200] = dlint & 255; ram[0x201] = dlint >> 8;
    const still = machine.stillPicture();
    [ram[0xbf], ram[0x200], ram[0x201]] = keep;
    tape.at(-1).push(still.picture, still.hits);
  };

  const hooks = {
    seed,
    onRead(address, value) { if (address >= 0xd004 && address <= 0xd00f || address === 0xd20a) tape.push(['r', address, value]); },
    onWrite(address, value) { if (!inVbi) tape.push(['a', address & 15, value]); },
    onVbi(entering) { inVbi = entering; },
    onPc(pc) {
      if (pc === bonuser) tape.push(['B']);
      const name = marks.get(pc);
      if (!name || done) return;
      const { ram, reg } = machine;
      tape.push(['c', name, snapshot(ram, reg.subarray(0xd000, 0xd008))]);
      count[name] = (count[name] ?? 0) + 1;
      picture(name);
      onCheckpoint?.(name, machine);
      const wanted = input?.({ name, count, ram, frame: machine.frames });
      if (!wanted) return;
      const { poke } = wanted;
      for (const [address, value] of poke ?? []) { ram[address] = value; tape.push(['p', address, value]); }
      if (poke && Object.keys(wanted).length === 1) return;
      const next = { stick: 15, stick2: 15, fire: false, fire2: false, console: 0, ...wanted };
      next.stick2 = wanted.stick2 ?? next.stick;
      next.fire2 = wanted.fire2 ?? next.fire;
      machine.setInput(next);
      const text = JSON.stringify(next);
      if (text !== held) { held = text; tape.push(['i', next]); }
    },
  };
  machine = createMachine(rom.cart, hooks);
  for (let i = 0; i < frames; i++) machine.runFrame();
  done = true;
  // the tape ends at its last checkpoint
  while (tape.length && tape.at(-1)[0] !== 'c') tape.pop();
  return { tape, count, machine };
}
