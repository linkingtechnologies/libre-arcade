// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Plays the sound registers the game sends once a frame.
import { Pokey } from './pokey.js';

class PokeyProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.pokey = new Pokey(sampleRate);
    this.port.onmessage = (event) => this.pokey.write(event.data);
  }

  process(_inputs, outputs) {
    const [first, ...others] = outputs[0];
    this.pokey.render(first);
    for (const channel of others) channel.set(first);
    return true;
  }
}

registerProcessor('pokey', PokeyProcessor);
