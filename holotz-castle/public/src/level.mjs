// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
// Transcribed from HCLevel, HCObject and HCTimer
// (Copyright 2004 Juan Carlos Seijo Pérez, GPL-2.0-or-later).

import { ENEMY } from './formats.mjs';
import { BallEnemy, Character, RandomEnemy, STATE, StaticEnemy } from './character.mjs';
import { ChaserEnemy } from './chaser.mjs';
import { EXIT, Exit } from './exit.mjs';
import { Rope } from './rope.mjs';
import { HCMap } from './map.mjs';
import { Sprite, Timer } from './sprite.mjs';
import { blend, blit, s16, surface } from './surface.mjs';
import { ALIGN, printBlended } from './text.mjs';

const f = Math.fround;

export const WIDTH = 640;
export const HEIGHT = 480;
export const FRAME_MS = 40;
export const DIFFICULTY = { TOY: 5, EASY: 4, NORMAL: 2, HARD: 1 };
export const OBJECT = { NONE: 0, NORMAL: 1, ACQUIRED: 2 };

/** The same generator the oracle puts in place of C's rand(). */
export function randomSource(seed = 1) {
  let state = seed >>> 0;
  const rand = () => {
    rand.calls++;
    state = (Math.imul(state, 1103515245) + 12345) >>> 0;
    return (state >>> 16) & 0x7fff;
  };
  rand.calls = 0;
  return rand;
}

const KINDS = { [ENEMY.BALL]: 'ball', [ENEMY.RANDOM]: 'random', [ENEMY.STATIC]: 'static', [ENEMY.CHASER]: 'chaser' };

/** Why a level cannot be played yet, or null. */
export function unsupported(level) {
  // No level has an enemy of the maker kind, so it could not be compared.
  if (level.enemies.some((e) => !KINDS[e.type])) return 'enemy kind not ported yet';
  return null;
}

class LevelObject {
  constructor(clock, theme, data) {
    this.normal = new Sprite(clock, theme.objects[data.subtype].normal);
    this.acquired = new Sprite(clock, theme.objects[data.subtype].acquired);
    this.state = OBJECT.NORMAL;
    this.pos(data.x, data.y);
  }
  pos(x, y) {
    this.x = x;
    this.y = y;
    this.normal.pos(x, y);
    this.acquired.pos(x, y);
  }
  update() {
    if (this.state === OBJECT.NORMAL) this.normal.update();
    else if (this.state === OBJECT.ACQUIRED && this.acquired.update() === -1) {
      this.state = OBJECT.NONE;
      this.acquired.cur = this.acquired.first;
    }
  }
  draw(screen) {
    if (this.state === OBJECT.NORMAL) this.normal.draw(screen);
    else if (this.state === OBJECT.ACQUIRED) this.acquired.draw(screen);
  }
}

/** The box used for touching: three quarters of the current frame. */
function box(character) {
  const sprite = character.sprite;
  const frame = sprite.frame();
  const w = f(frame.width * 0.75);
  const h = f(frame.height * 0.75);
  const x = f(f(f(sprite.x + frame.x) + Math.trunc(frame.width / 2)) - f(w / 2));
  const y = f(f(f(sprite.y + frame.y) + Math.trunc(frame.height / 2)) - f(h / 2));
  return [x, f(x + w), y, f(y + h)];
}

const overlap = (a1, a2, b1, b2) => (a1 > b1 && a1 < b2) || (a2 > b1 && a2 < b2) || (a1 < b1 && a2 > b2);

function collide(a, b) {
  const [ax1, ax2, ay1, ay2] = box(a);
  const [bx1, bx2, by1, by2] = box(b);
  return overlap(ax1, ax2, bx1, bx2) && overlap(ay1, ay2, by1, by2);
}

export class Level {
  /**
   * data: parseLevel(); theme: loadTheme(); background: a surface or null.
   * With a mixer the level has its sound effects, held in `audio`. A clock may be shared
   * (whoever owns it moves it on); with a font the time left is drawn.
   */
  constructor(data, theme, background, { difficulty = DIFFICULTY.NORMAL, rand = randomSource(), mixer = null, audio = null, clock = null, font = null } = {}) {
    const why = unsupported(data);
    if (why) throw new Error(why);
    this.clock = clock ?? { ticks: 0 };
    this.ownClock = !clock;
    this.font = font;
    this.theme = theme;
    this.scripted = false;
    this.narrative = null;
    this.rand = rand;
    // Loading a level frees two of its three sounds and loads all of them again.
    if (mixer && !clock) mixer.clock = this.clock;
    this.mixer = mixer;
    this.audio = mixer ? (audio ?? { acquired: mixer.chunk(), endLevel: mixer.chunk(), unlocked: mixer.chunk() }) : null;
    this.audio?.acquired.free();
    this.audio?.endLevel.free();
    if (mixer?.enabled) {
      this.audio.acquired.load('HCObjectAcquired');
      this.audio.endLevel.load('HCEndLevel');
      this.audio.unlocked.load('HCExitUnlocked');
    }
    this.difficulty = difficulty;
    this.screen = surface(WIDTH, HEIGHT);
    this.map = new HCMap(this.clock, theme, data);
    this.map.pos(0, 0);
    this.character = new Character(data.character);
    this.enemies = data.enemies.map((e) => {
      const enemy =
        e.type === ENEMY.BALL ? new BallEnemy(e)
          : e.type === ENEMY.RANDOM ? new RandomEnemy(e, rand)
            : e.type === ENEMY.CHASER ? new ChaserEnemy(e, rand)
              : new StaticEnemy(e);
      const sprites = theme[KINDS[e.type]][e.subtype];
      enemy.initEnemy(this.clock, sprites, this.map, data.character, difficulty);
      return enemy;
    });
    this.objects = data.objects.map((o) => new LevelObject(this.clock, theme, o));
    this.remaining = this.objects.length;
    this.ropes = data.ropes.map((r) => new Rope(this.clock, theme.ropes[r.subtype], r));
    this.character.init(this.clock, theme.main[data.character.subtype], this.map, this.ropes);
    for (const enemy of this.enemies) if (enemy instanceof ChaserEnemy) enemy.chased = this.character;
    this.character.setState(STATE.STOP);
    this.exit = new Exit(this.clock, rand, this.map);
    this.maxTime = data.maxTime * difficulty * 1000;
    this.timer = new Timer(this.clock, 1000);
    this.background = background ?? surface(1, 1);

    this.wide = this.map.width > WIDTH;
    this.high = this.map.height > HEIGHT;
    this.viewRadius = this.wide ? WIDTH / 8 : 0;
    if (this.high) this.viewRadius = this.viewRadius ? Math.min(HEIGHT / 6, this.viewRadius) : HEIGHT / 6;
    this.x = 0;
    this.y = 0;
    this.pos(this.wide ? 0 : Math.trunc((WIDTH - this.map.width) / 2), this.high ? 0 : Math.trunc((HEIGHT - this.map.height) / 2));
    this.pos(Math.trunc((WIDTH - this.map.width) / 2), Math.trunc((HEIGHT - this.map.height) / 2));
    this.timer.start(1000);
    this.clockImage = this.clockText(data.maxTime * difficulty, [255, 255, 255]);
  }

  clockText(value, colour) {
    return this.font && printBlended(this.font, ALIGN.LEFT, colour, String(value));
  }

  pos(x, y) {
    const map = this.map;
    const bg = this.background;
    const oldX = map.x;
    const oldY = map.y;
    this.x = x;
    this.y = y;
    const halfW = (a, b) => Math.trunc((a - b) / 2);
    const xMap = map.width > bg.width ? x : x + halfW(bg.width, map.width);
    const yMap = map.height > bg.height ? y : y + halfW(bg.height, map.height);
    this.bgX = map.width > bg.width ? x + halfW(map.width, bg.width) : x;
    this.bgY = map.height > bg.height ? y + halfW(map.height, bg.height) : y;
    map.pos(xMap, yMap);
    const dx = Math.trunc(xMap - oldX);
    const dy = Math.trunc(yMap - oldY);
    for (const object of this.objects) object.pos(f(object.x + dx), f(object.y + dy));
    for (const rope of this.ropes) rope.pos(f(rope.x + dx), f(rope.y + dy));
    for (const enemy of this.enemies) enemy.pos(f(enemy.x + dx), f(enemy.y + dy));
    this.exit.pos(f(this.exit.x + dx), Math.trunc(this.exit.y) + dy);
    this.character.pos(f(this.character.x + dx), f(this.character.y + dy));
  }

  timeLeft() {
    return this.maxTime - this.timer.total();
  }

  /**
   * One frame: `input` is a mask of INPUT bits.
   * Returns 0 while playing, 1 when the character died, 2 when the level is done.
   */
  /** A sound effect, unless sound is off. */
  sound(which) {
    if (this.mixer?.enabled) this.audio[which].play();
  }

  step(input) {
    if (this.ownClock) this.clock.ticks += FRAME_MS;
    if (this.scripted) return this.stage();
    const { character, exit, map } = this;
    if (input !== null && exit.state < EXIT.SWALLOWING) character.act(input);
    let result = 0;
    map.update();
    for (const rope of this.ropes) rope.update();
    if (exit.state === EXIT.LOCKED) {
      if (this.remaining === 0) {
        exit.unlock();
        this.sound('unlocked');
      }
      character.update();
    } else if (exit.state === EXIT.UNLOCKED) {
      character.update();
      if (character.x >= exit.x && character.x <= exit.x1 && character.y >= exit.y && character.y <= exit.y1) {
        this.timer.pause();
        exit.swallow(character);
        this.sound('endLevel');
        for (const enemy of this.enemies) enemy.setState(STATE.DIE);
      }
    } else if (exit.state === EXIT.SWALLOWED && !(this.mixer?.enabled && this.audio.endLevel.isPlaying())) {
      // The level is over when its closing tune is.
      result = 2;
    }
    for (const object of this.objects) object.update();
    this.checkObjects();
    const spot = { x: character.x, y: character.y };
    for (const enemy of this.enemies) {
      enemy.update();
      if (this.difficulty !== DIFFICULTY.TOY && collide(character, enemy)) {
        character.setState(STATE.DIE);
        result = 1;
        break;
      }
    }
    if (this.tickTimer() <= 0 && this.difficulty !== DIFFICULTY.TOY) {
      character.setState(STATE.DIE);
      result = 1;
    }
    this.narrative?.update();
    exit.update();
    this.scroll(spot);
    return result;
  }

  /** A story scene: everybody is a plain character, moved by the script. */
  stage() {
    const { character } = this;
    this.map.update();
    for (const rope of this.ropes) rope.update();
    character.update();
    for (const object of this.objects) object.update();
    this.checkObjects();
    const spot = { x: character.x, y: character.y };
    for (const enemy of this.enemies) Character.prototype.update.call(enemy);
    this.narrative?.update();
    this.scroll(spot);
    return 0;
  }

  /** HCTimer::Update: seconds on the tick of a second, milliseconds otherwise. */
  tickTimer() {
    let left = this.timeLeft();
    if (this.timer.changed() > 0) {
      const fade = Math.trunc((255 * left) / this.maxTime) & 0xff;
      if (left < 0) {
        left = 0;
        this.timer.pause();
      } else left = Math.trunc(left / 1000);
      this.clockImage = this.clockText(left, [255, fade, fade]);
    }
    return left;
  }

  scroll(spot) {
    let { x, y } = this;
    const radius = this.viewRadius;
    const towards = (at, size, divide, cell) => {
      const half = size / 2;
      if (at < half - radius) return Math.max(1, Math.trunc(Math.min(f((half - radius - at) / divide), cell)));
      if (at > half + radius) return -Math.max(1, Math.trunc(Math.min(f((at - (half + radius)) / divide), cell)));
      return 0;
    };
    if (this.wide) x = Math.trunc(x) + towards(spot.x, WIDTH, 4, this.map.cellWidth);
    if (this.high) y = Math.trunc(y) + towards(spot.y, HEIGHT, 5, this.map.cellHeight);
    if (this.wide || this.high) this.pos(Math.trunc(x), Math.trunc(y));
  }

  checkObjects() {
    const character = this.character;
    const frame = character.sprite.frame();
    const cy = f(character.y + (frame.y + Math.trunc(frame.width / 2)));
    for (const object of this.objects) {
      if (object.state !== OBJECT.NORMAL) continue;
      const own = object.normal.frame();
      const dx = f(object.x - character.x);
      const dy = f(f(object.y + (own.y + Math.trunc(own.width / 2))) - cy);
      const distance = f(Math.sqrt(f(f(dx * dx) + f(dy * dy))));
      if ((dx === 0 && dy === 0) || distance < f(f(0.9) * character.sprite.maxW)) {
        this.remaining--;
        object.state = OBJECT.ACQUIRED;
        this.sound('acquired');
      }
    }
  }

  draw(screen = this.screen) {
    screen.pixels.fill(0);
    blit(this.background, screen, s16(this.bgX), s16(this.bgY));
    this.map.draw(screen);
    for (const object of this.objects) object.draw(screen);
    for (const enemy of this.enemies) enemy.draw(screen);
    for (const rope of this.ropes) rope.draw(screen);
    this.character.draw(screen);
    this.narrative?.draw(screen);
    if (this.scripted) return screen;
    this.exit.draw(screen);
    if (this.clockImage && this.difficulty !== DIFFICULTY.TOY) blend(this.clockImage, screen, 0, 0);
    const quarter = WIDTH / 4;
    const gap = f(quarter / (this.objects.length + 1));
    this.objects.forEach((object, i) => {
      object.draw(screen);
      if (object.state === OBJECT.NORMAL) blit(object.normal.frames[0].image, screen, s16(Math.trunc(f(quarter * 3 + f(gap * i)))), 0);
    });
    return screen;
  }
}
