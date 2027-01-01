// SPDX-FileCopyrightText: 2005-2009 Ruben Henner Zilibowitz
// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later AND BSD-3-Clause
// The drawing of the original, in the order it draws: ground, dust, start line, cars, bomb, blast, then the dials and
// writing of each view, the clock and the small map.

import { drawString, stringWidth } from './font.js';
import { kNumLaps } from './game.js';
import { M } from './math.js';
import { kStartRoadTiles } from './track.js';

const START_WIDTH = 20.0;

export const HUD_TEXT = {
  laps: (done, all) => `Laps: ${done}/${all}`,
  finish: (seconds) => `Finish time: ${seconds} s`,
  best: (seconds) => `Best lap time: ${seconds} s`,
  wrong: 'Wrong way',
  lose: 'You lose',
  win: 'You win',
};

const overlap = (a, b) =>
  Math.min(a.right, b.right) > Math.min(a.left, b.left) && Math.min(a.top, b.top) > Math.min(a.bottom, b.bottom);

const seconds = (t) => (Number.isFinite(t) ? t.toFixed(2) : 'inf');

export class Renderer {
  constructor(painter, assets) {
    this.painter = painter;
    this.assets = assets;
    const checker = new Uint8Array(16 * 16 * 4);
    for (let i = 0; i < 16; i++) {
      for (let j = 0; j < 16; j++) {
        const value = i < 8 === j < 8 ? 0 : 255;
        checker.set([value, value, value, 255], (i * 16 + j) * 4);
      }
    }
    this.checker = painter.createTexture(16, 16, { smooth: true, repeat: true });
    painter.upload(this.checker, 0, 0, 16, 16, checker);
    this.map = null;
  }

  write(text, x, y, scale) {
    const { painter } = this;
    painter.push();
    painter.translate(x, y);
    painter.scale(scale);
    drawString(painter, this.assets.font, text);
    painter.pop();
  }

  /** A picture of the original at one pixel to one, its bottom left at (x, y). Odd sides lose a row or column. */
  upright(image, x, y) {
    const w = image.width - (image.width % 2);
    const h = image.height - (image.height % 2);
    this.painter.image(image.texture, x, y, x + w, y + h, 0, 1, w / image.width, (image.height - h) / image.height);
  }

  frame(sheet, index, x, y) {
    const [u1, v1, u2, v2] = sheet.uv(index);
    // Upright, like every ScImage: the bottom row of the picture goes to the bottom.
    this.painter.image(sheet.texture, x, y, x + sheet.size, y + sheet.size, u1, v2, u2, v1);
  }

  ground(game, rect, view) {
    const { painter } = this;
    const { track } = game;
    const size = track.tileWidth;
    // The part of the map that the turned and zoomed view can reach.
    const w = rect.right - rect.left;
    const h = rect.top - rect.bottom;
    const cx = 0.5 * (rect.left + rect.right);
    const cy = 0.5 * (rect.bottom + rect.top);
    const s = M.sin((view.rotation * Math.PI) / 180);
    const c = M.cos((view.rotation * Math.PI) / 180);
    const hw = (w * 0.5) / view.zoom;
    const hh = (h * 0.5) / view.zoom;
    const reachX = Math.abs(c * hw) + Math.abs(s * hh);
    const reachY = Math.abs(s * hw) + Math.abs(c * hh);
    const firstX = Math.trunc((cx - reachX) / size) - 1;
    const firstY = Math.trunc((cy - reachY) / size) - 1;
    const lastX = Math.trunc((cx + reachX) / size) + 1;
    const lastY = Math.trunc((cy + reachY) / size) + 1;
    const { texture, width, height } = this.assets.ground;
    painter.colour(1, 1, 1, 1);
    for (let row = Math.max(firstY, 0); row < Math.min(lastY, track.height); row++) {
      for (let col = Math.max(firstX, 0); col < Math.min(lastX, track.width); col++) {
        const tile = track.map[row * track.width + col];
        if (tile === 255) continue;
        const u = ((tile % 5) * size) / width;
        const v = (Math.trunc(tile / 5) * size) / height;
        const x = col * size;
        const y = row * size;
        painter.image(texture, x, y, x + size, y + size, u, v, u + size / width, v + size / height, false);
      }
    }
  }

  dust(particles) {
    const { painter } = this;
    const { x, y, life, colour } = particles;
    for (let i = 0; i <= particles.last; i++) {
      if (life[i] > 0.0) {
        painter.colour(colour[i * 3] / 255, colour[i * 3 + 1] / 255, colour[i * 3 + 2] / 255);
        painter.point(x[i], y[i]);
      }
    }
  }

  startLine(game, rect) {
    const { startA: p1, startB: p2 } = game.track;
    let nx = -(p2.y - p1.y);
    let ny = p2.x - p1.x;
    const length = Math.sqrt(nx * nx + ny * ny);
    nx *= (0.5 * START_WIDTH) / length;
    ny *= (0.5 * START_WIDTH) / length;
    const a = [p1.x + nx, p1.y + ny];
    const b = [p2.x + nx, p2.y + ny];
    const c = [p2.x - nx, p2.y - ny];
    const d = [p1.x - nx, p1.y - ny];
    const xs = [a[0], b[0], c[0], d[0]];
    const ys = [a[1], b[1], c[1], d[1]];
    const box = { left: Math.min(...xs), bottom: Math.min(...ys), right: Math.max(...xs), top: Math.max(...ys) };
    if (!overlap(rect, box)) return;
    const u = Math.hypot(b[0] - c[0], b[1] - c[1]) / 16.0;
    const v = Math.hypot(a[0] - b[0], a[1] - b[1]) / 16.0;
    this.painter.colour(1, 1, 1, 1);
    this.painter.quad(this.checker, [...a, 0, 0], [...b, 0, v], [...c, u, v], [...d, u, 0], false);
  }

  car(sprite) {
    const sheets = this.assets.cars[sprite.id];
    const wheels = () => {
      this.frame(sheets.wheel, sprite.leftWheel.frame, sprite.leftWheel.left, sprite.leftWheel.bottom);
      this.frame(sheets.wheel, sprite.rightWheel.frame, sprite.rightWheel.left, sprite.rightWheel.bottom);
    };
    this.painter.colour(1, 1, 1, 1);
    if (!sprite.wheelsAbove) wheels();
    this.frame(sheets.body, sprite.frame, sprite.left, sprite.bottom);
    if (sprite.wheelsAbove) wheels();
  }

  blast(ring) {
    const { painter } = this;
    const detail = Math.min(Math.trunc(ring.outer * 0.95), 100);
    const step = (Math.PI * 2.0) / detail;
    const white = 1.0 - 1.0 / (0.00006 * ring.inner * ring.inner + 1.0);
    painter.colour(1, white, white, Math.fround((1 - white) ** 2.1));
    const at = (angle, radius) => [radius * Math.cos(angle) + ring.x, radius * Math.sin(angle) + ring.y, 0, 0];
    for (let i = 0; i < detail; i++) {
      const a = i * step;
      const b = i === detail - 1 ? 0 : (i + 1) * step;
      painter.quad(null, at(a, ring.inner), at(a, ring.outer), at(b, ring.outer), at(b, ring.inner));
    }
  }

  /** ScView::draw. */
  world(game, view) {
    const { painter } = this;
    const { port } = view;
    const rect = view.shown ?? view;
    const w = rect.right - rect.left;
    const h = rect.top - rect.bottom;
    painter.viewport(port.left, port.bottom, port.width, port.height);
    painter.ortho(-w * 0.5, w * 0.5, -h * 0.5, h * 0.5);
    painter.rotate(view.rotation);
    painter.scale(view.zoom);
    painter.translate(-0.5 * (rect.left + rect.right), -0.5 * (rect.bottom + rect.top));
    this.ground(game, rect, view);
    this.dust(game.particles);
    this.startLine(game, rect);
    game.players.forEach((player, i) => {
      const { sprite } = player;
      const visible = view.visible ? view.visible[i] : sprite.visible;
      if (visible && overlap(rect, sprite)) this.car(sprite);
    });
    if (game.bomb && overlap(rect, game.bomb)) {
      painter.colour(1, 1, 1, 1);
      this.frame(this.assets.bomb, game.bomb.frame, game.bomb.left, game.bomb.bottom);
    }
    if (game.kaboom && overlap(rect, game.kaboom)) this.blast(game.kaboom);
  }

  dial(label, degrees, x) {
    const { painter, assets } = this;
    painter.push();
    painter.translate(x, 64);
    painter.push();
    painter.translate(0, -16);
    painter.scale(0.5);
    painter.colour(1, 1, 1, 1);
    this.upright(label, -label.width * 0.5, -label.height * 0.5);
    painter.pop();
    painter.rotate(-degrees);
    this.upright(assets.needle, -4, -4);
    painter.pop();
  }

  hud(game, view, text) {
    const { painter, assets } = this;
    const { hud, port } = view;
    const rect = view.shown ?? view;
    const vw = rect.right - rect.left;
    const vh = rect.top - rect.bottom;
    const height = game.screen.height;
    painter.ortho(0, vw, 0, vh);
    painter.viewport(port.left, port.bottom, port.width, port.height);
    if (hud.scores) {
      painter.colour(1, 1, 1, 0.5);
      hud.scores.forEach((score, i) => this.write(String(score), 24, height - 96 - 48 * i, 10));
    } else {
      this.dial(assets.kph, hud.speed, 100);
      this.dial(assets.rpm, hud.revs, 200);
      painter.colour(1, 1, 1, 0.5);
      if (hud.laps !== null) this.write(text.laps(hud.laps, kNumLaps), 24, height - 48, 10);
      // The original writes both lines at twelve times the size, from (2, height/24 + 1).
      if (hud.finish) {
        const y = (height / 24.0 + 1) * 12;
        this.write(text.finish(seconds(hud.finish.time)), 24, y, 12);
        this.write(text.best(seconds(hud.finish.best)), 24, y - 24, 12);
      }
      if (hud.result) {
        painter.colour(1, 1, 1, 0.5);
        this.write(text[hud.result], 24, (height / 24.0 + 1) * 12, 12);
      }
    }
    if (hud.light) {
      painter.colour(1, 1, 1, hud.light.alpha / 255);
      this.upright(assets.lights[hud.light.image], 100, 300);
    }
    if (hud.sign && hud.sign.alpha > 0) {
      painter.colour(1, 1, 1, hud.sign.alpha / 255);
      this.frame(assets.signs, hud.sign.type, vw * 0.5, vh * 0.7);
    }
    if (hud.wrongWay) {
      painter.colour(1, 0, 0, 1);
      this.write(text.wrong, vw * 0.5, vh * 0.6, 12);
    }
  }

  clock(game) {
    const { painter } = this;
    const { screen } = game;
    const time = game.clock.time;
    const minutes = Math.trunc(Math.trunc(time) / 60);
    painter.ortho(0, screen.width, 0, screen.height);
    painter.viewport(0, 0, screen.width, screen.height);
    painter.colour(1, 1, 1, 0.5);
    this.write(`${minutes}:${(time - 60 * minutes).toFixed(2)}`, 24, screen.height - 24, 12);
  }

  /** The small map: the road in pale white, and a box for every car still racing. */
  miniMap(game) {
    const { painter } = this;
    const { track, screen } = game;
    if (this.map?.track !== track) {
      if (this.map) painter.deleteTexture(this.map.texture);
      const pixels = new Uint8Array(track.width * track.height * 4);
      for (let i = 0; i < track.map.length; i++) {
        pixels.set([255, 255, 255, (track.map[i] & 63) >= kStartRoadTiles ? 102 : 0], i * 4);
      }
      const texture = painter.createTexture(track.width, track.height);
      painter.upload(texture, 0, 0, track.width, track.height, pixels);
      this.map = { track, texture };
    }
    const w = track.width - (track.width % 2);
    const h = track.height - (track.height % 2);
    painter.ortho(0, screen.width, 0, screen.height);
    painter.viewport(0, 0, screen.width, screen.height);
    painter.translate(150, screen.height - track.height - 20);
    painter.colour(1, 1, 1, 1);
    painter.image(this.map.texture, 0, 0, w, h, 0, 0, w / track.width, h / track.height);
    painter.scale(1 / track.tileWidth);
    const humans = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [127 / 255, 0, 127 / 255]];
    for (const player of game.inGame) {
      const colour = player.ai ? [1, 1, 1] : (humans[player.number - 1] ?? [127 / 255, 127 / 255, 0]);
      painter.colour(...colour);
      const box = player.sprite;
      painter.rect(box.left, box.bottom, box.right, box.top);
    }
  }

  scene(game, text = HUD_TEXT) {
    const { painter } = this;
    painter.viewport(0, 0, game.screen.width, game.screen.height);
    painter.clear();
    for (const view of game.views) {
      this.world(game, view);
      this.hud(game, view, text);
    }
    this.clock(game);
    this.miniMap(game);
    painter.flush();
  }

  // ---- menus ------------------------------------------------------------------------------------------------------

  /** The title picture in the middle, with the original's version number. */
  splash(width, height) {
    const { painter, assets } = this;
    painter.viewport(0, 0, width, height);
    painter.clear();
    painter.ortho(0, width, 0, height);
    painter.colour(1, 1, 1, 1);
    const { title } = assets;
    // The original shows it at its own size; a narrower canvas shows all of it, smaller.
    const k = Math.min(1, width / title.width, height / title.height);
    const x = width * 0.5 - title.width * 0.5 * k;
    const y = height * 0.5 - title.height * 0.5 * k;
    painter.image(title.texture, x, y, x + title.width * k, y + title.height * k, 0, 1, 1, 0, false);
    painter.colour(1, 0, 0, 1);
    this.write('v. 0.3.10', width - 96, 20, 12);
  }

  /** A line of the given width between two points that share x or y. */
  line(x1, y1, x2, y2, width) {
    const half = width / 2;
    if (y1 === y2) this.painter.rect(Math.min(x1, x2), y1 - half, Math.max(x1, x2), y1 + half);
    else this.painter.rect(x1 - half, Math.min(y1, y2), x1 + half, Math.max(y1, y2));
  }

  /** The largest writing, up to `most`, that keeps `text` within `room` pixels. */
  size(text, room, most) {
    return Math.min(most, room / (stringWidth(this.assets.font, text) || 1));
  }

  /** Menu::drawMenu: a pile of boxes, the chosen one edged in red. */
  menu(width, height, { title, items, current }) {
    const { painter } = this;
    this.splash(width, height);
    const n = items.length;
    const x = width * 0.5 - 150;
    const base = height * 0.5 - n * 32;
    painter.colour(0.5, 1, 1, 1);
    if (title) this.write(title, x, height * 0.5 + n * 32 + 32, 12);
    for (let i = n - 1; i >= 0; i--) {
      const y = base + (n - 1 - i) * 64;
      this.line(x, y, x, y + 64, 3);
      this.line(x, y + 64, x + 300, y + 64, 3);
      this.line(x + 300, y + 64, x + 300, y, 3);
      if (i === n - 1) this.line(x + 300, y, x, y, 3);
      this.write(items[i], x + 24, y + 32, this.size(items[i], 260, 12));
    }
    const y = base - (current - n + 1) * 64;
    painter.colour(1, 0, 0, 1);
    this.line(x - 3, y, x + 303, y, 6);
    this.line(x - 3, y + 64, x + 303, y + 64, 6);
    this.line(x, y, x, y + 64, 6);
    this.line(x + 300, y, x + 300, y + 64, 6);
    painter.flush();
  }

  /** Red lines of writing over the title picture, as the original's credits screen. */
  page(width, height, lines, footer) {
    const { painter } = this;
    this.splash(width, height);
    painter.colour(1, 0, 0, 1);
    lines.forEach((line, i) => this.write(line, 10, height * 0.5 - 20 * i, this.size(line, width - 20, 8)));
    this.write(footer, 10, 10, this.size(footer, width - 120, 10));
    painter.flush();
  }

  banner(game, text) {
    const { painter } = this;
    painter.ortho(0, game.screen.width, 0, game.screen.height);
    painter.viewport(0, 0, game.screen.width, game.screen.height);
    painter.colour(1, 0, 0, 1);
    this.write(text, 12, 12, 12);
    painter.flush();
  }
}
