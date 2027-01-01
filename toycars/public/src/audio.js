// SPDX-FileCopyrightText: 2005-2009 Ruben Henner Zilibowitz
// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later AND BSD-3-Clause
// The original's sounds on Web Audio. listen() and started() say what the original tells FMOD in a step of the race
// (Player.cpp, CarGame.cpp, HotPotatoGame.cpp), in its own terms; they are compared call by call with the compiled original
// (tools/sound.mjs). Sound plays it: places in metres round the first player's car. What FMOD did with those numbers
// (loudness over distance, panning, Doppler) is rebuilt here and was not compared.

const SOUND_SPEED = 340;
const VOICES = 8; // cars that are heard
const ENGINE_HZ = 44.1e3;
const DUST_HZ = 22.05e3;
const EXPLOSION_HZ = 44.1e3;
const BANG_SPREAD = 4410; // Hz either way

/** rate: of the file, in Hz. near: metres up to which the sound is at full volume (FMOD's minimum distance). */
export const SOUNDS = {
  engine: { file: 'engine.wav', rate: 22050, near: 4 },
  mud: { file: 'mud.wav', rate: 22050, near: 4 },
  bang: { file: 'bang.wav', rate: 22050, near: 4 },
  // The original means to set four metres here too but names the crash sound again: FMOD's own distance stays.
  explosion: { file: 'explosion.ogg', rate: 44100, near: 1 },
  count: { file: 'organ-c6.wav' },
  go: { file: 'organ-c7.wav' },
};

const clamp = (x) => Math.min(Math.max(x, 0), 1);

function carSounds(player) {
  const { car } = player;
  const engine = {
    x: car.x,
    y: car.y,
    vx: car.vx,
    vy: car.vy,
    frequency: 0.5 + (Math.abs(car.rpm) / 2.5e3) * ENGINE_HZ,
    volume: Math.min(0.2 + Math.abs(car.rpm) / 3e3, 1),
  };
  const tyres = car.wheels.map((wheel) => {
    const volume = Math.min(Math.sqrt((2 * wheel.slipVelocity) ** 2 + (3 * wheel.vy) ** 2) * (1 / 60), 1);
    // the wheel's own speed: the car's, and its turning round the middle
    const u = car.localVx - car.angularVelocity * wheel.ly;
    const v = car.localVy + car.angularVelocity * wheel.lx;
    return {
      x: car.normY * wheel.lx + car.normX * wheel.ly + car.x,
      y: -car.normX * wheel.lx + car.normY * wheel.ly + car.y,
      vx: car.normY * u + car.normX * v,
      vy: -car.normX * u + car.normY * v,
      frequency: (1.0 - 0.4 * volume ** 0.4) * DUST_HZ,
      volume,
    };
  });
  return { player, engine, tyres };
}

/**
 * Where the moving sounds are, to be asked before the cars that touch are pushed apart (game.beforeCollisions).
 * ear: the listener, null while the first car is out. cars: the engine and tyres of each car still in the game.
 */
export function listen(game) {
  const first = game.players[0];
  const c = first.car;
  return {
    ear: game.inGame.includes(first)
      ? { x: c.x, y: c.y, vx: c.vx, vy: c.vy, forwardX: -c.normY, forwardY: c.normX }
      : null,
    cars: game.inGame.map(carSounds),
  };
}

/** The sounds that start with the last step. */
export function started(game) {
  return game.sounds.map((event) => {
    if (event.type === 'crash') return { name: 'bang', x: event.x, y: event.y, volume: event.volume };
    if (event.type === 'explosion') {
      return { name: 'explosion', x: event.x, y: event.y, volume: 1, frequency: EXPLOSION_HZ };
    }
    return { name: event.type };
  });
}

export class Sound {
  constructor(base = new URL('../data/', import.meta.url)) {
    this.base = base;
    this.enabled = true;
    this.context = null;
    this.buffers = {};
    this.voices = [];
    this.ears = null;
    this.now = null;
  }

  /** Called from a key or a touch: browsers let no page play before one. */
  async unlock() {
    if (this.context) {
      if (this.context.state === 'suspended' && !this.paused) await this.context.resume();
      return;
    }
    const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Context) return;
    this.context = new Context();
    this.master = this.context.createGain();
    this.master.gain.value = this.enabled ? 0.8 : 0;
    this.master.connect(this.context.destination);
    await Promise.all(
      Object.entries(SOUNDS).map(async ([key, { file }]) => {
        try {
          const bytes = await (await fetch(new URL(file, this.base))).arrayBuffer();
          this.buffers[key] = await this.context.decodeAudioData(bytes);
        } catch (error) {
          console.warn(`No sound from ${file}:`, error);
        }
      }),
    );
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master) this.master.gain.value = on ? 0.8 : 0;
  }

  setPaused(paused) {
    this.paused = paused;
    if (!this.context) return;
    if (paused) this.context.suspend();
    else this.context.resume();
  }

  panner(near) {
    const node = this.context.createPanner();
    node.panningModel = 'equalpower';
    node.distanceModel = 'inverse';
    node.refDistance = near;
    node.maxDistance = 10000;
    node.connect(this.master);
    return node;
  }

  loop(name) {
    const source = this.context.createBufferSource();
    source.buffer = this.buffers[name];
    source.loop = true;
    const gain = this.context.createGain();
    gain.gain.value = 0;
    const panner = this.panner(SOUNDS[name].near);
    source.connect(gain).connect(panner);
    source.start();
    return { source, gain, panner };
  }

  once(name, { x, y, volume = 1, rate = 1 } = {}) {
    const buffer = this.buffers[name];
    if (!buffer || !this.enabled) return;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const gain = this.context.createGain();
    gain.gain.value = clamp(volume);
    source.connect(gain);
    if (x === undefined) gain.connect(this.master);
    else {
      const panner = this.panner(SOUNDS[name].near);
      place(panner, x, y);
      gain.connect(panner);
    }
    source.start();
  }

  start(game) {
    this.stop();
    this.now = null;
    this.ears = null;
    game.beforeCollisions = (g) => {
      this.now = listen(g);
    };
    if (!this.context || !this.buffers.engine || !this.buffers.mud) return;
    this.voices = game.players.slice(0, VOICES).map((player) => ({
      player,
      engine: this.loop('engine'),
      dust: player.car.wheels.map(() => this.loop('mud')),
    }));
  }

  stop() {
    for (const voice of this.voices) {
      for (const channel of [voice.engine, ...voice.dust]) {
        channel.source.stop();
        channel.panner.disconnect();
      }
    }
    this.voices = [];
  }

  /** After each step of the game. */
  update(game) {
    if (!this.context) return;
    if (this.now) this.move(game, this.now);
    for (const { name, x, y, volume, frequency } of started(game)) {
      let rate = frequency === undefined ? 1 : frequency / SOUNDS[name].rate;
      if (name === 'bang') rate = 1 + ((Math.random() * 2 - 1) * BANG_SPREAD) / SOUNDS.bang.rate;
      this.once(name, { x, y, volume, rate });
    }
  }

  /** The listener, the engines and the tyres. */
  move(game, { ear, cars }) {
    if (ear) {
      this.ears = ear;
      this.place(ear);
    }
    const heard = new Map(cars.map((car) => [car.player, car]));
    for (const { player, engine, dust } of this.voices) {
      const car = game.inGame.includes(player) ? heard.get(player) : undefined;
      if (!car) {
        for (const channel of [engine, ...dust]) channel.gain.gain.value = 0;
        continue;
      }
      this.set(engine, car.engine, SOUNDS.engine.rate);
      car.tyres.forEach((tyre, i) => this.set(dust[i], tyre, SOUNDS.mud.rate));
    }
  }

  set(channel, sound, fileRate) {
    place(channel.panner, sound.x, sound.y);
    channel.gain.gain.value = clamp(sound.volume);
    channel.source.playbackRate.value = Math.max((sound.frequency / fileRate) * this.doppler(sound), 0.01);
  }

  doppler({ x, y, vx, vy }) {
    const ear = this.ears;
    if (!ear) return 1;
    const dx = ear.x - x;
    const dy = ear.y - y;
    const distance = Math.hypot(dx, dy);
    if (distance < 1e-6) return 1;
    const towards = (ax, ay) => (ax * dx + ay * dy) / distance;
    return (SOUND_SPEED - towards(ear.vx, ear.vy)) / (SOUND_SPEED - towards(vx, vy));
  }

  /** FMOD counts left-handed and Web Audio right-handed: forward turns round so that right stays right. */
  place({ x, y, forwardX, forwardY }) {
    const { listener } = this.context;
    const forward = [-forwardX, -forwardY, 0];
    if (listener.positionX) {
      listener.positionX.value = x;
      listener.positionY.value = y;
      listener.positionZ.value = 0;
      [listener.forwardX.value, listener.forwardY.value, listener.forwardZ.value] = forward;
      [listener.upX.value, listener.upY.value, listener.upZ.value] = [0, 0, 1];
    } else {
      listener.setPosition(x, y, 0);
      listener.setOrientation(...forward, 0, 0, 1);
    }
  }
}

function place(panner, x, y) {
  if (panner.positionX) {
    panner.positionX.value = x;
    panner.positionY.value = y;
  } else {
    panner.setPosition(x, y, 0);
  }
}
