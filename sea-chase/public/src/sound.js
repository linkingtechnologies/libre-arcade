// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The page's side of the sound. A browser only lets it start after a key or a click.

const SILENT = new Uint8Array(8);

export function createSound() {
  let context = null, node = null, muted = false;
  return {
    async start() {
      if (context) { if (context.state === 'suspended') await context.resume(); return; }
      const Context = window.AudioContext ?? window.webkitAudioContext;
      if (!Context) return;
      context = new Context();
      if (!context.audioWorklet) return;          // no sound on a page that is not served securely
      await context.audioWorklet.addModule(new URL('./worklet.js', import.meta.url));
      node = new AudioWorkletNode(context, 'pokey', { outputChannelCount: [2] });
      node.connect(context.destination);
      await context.resume();
    },
    frame(registers) { node?.port.postMessage(muted ? SILENT : registers.slice(0, 8)); },
    silence() { node?.port.postMessage(SILENT); },
    get muted() { return muted; },
    set muted(value) { muted = value; if (value) this.silence(); },
  };
}
