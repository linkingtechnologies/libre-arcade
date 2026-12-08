// SPDX-FileCopyrightText: 2009 Roman Belov (original C program, src/caph.c of Caph 1.1)
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors (JavaScript translation)
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The game program of caph.c, without SDL: the main loop's body (events, timing, the physics call, winning and
// failing, the brush, the fades) and the stroke sampling, translated statement by statement. Window, clock and
// drawing are supplied by the caller: events in SDL's terms (key symbols, button numbers, window pixels), frame
// times in integer milliseconds, and a renderer with draw.c's functions. The page (app.mjs) and the comparison
// tools drive the same object. Mapping: docs/m2/C-TO-JS-MAPPING-M2.md.

import {
  CaphPhysics, concaveColor,
  CONCAVE_CONST, CONCAVE_SOFT, CONCAVE_BEND, CONCAVE_PHANTOM, CONCAVE_FLY, CONCAVE_TYPE_MASK,
  CONCAVE_PHANTOM_RED, CONCAVE_PHANTOM_GREEN, CONCAVE_PHANTOM_BLUE,
  CONCAVE_FLAG_BKGROUND, CONCAVE_FLAG_LOOP, CONCAVE_FLAG_NOCROSS, CONCAVE_FLAG_PLAYER, CONCAVE_FLAG_TARGET,
} from "./phys.mjs";
import { parseMap, loadMap } from "./maps.mjs";
import { GlibcRandom } from "./rand.mjs";

const f = Math.fround;

// SDL 1.2 key symbols used by caph.c (SDLK_a … are the ASCII codes)
export const SDLK = {
  ESCAPE: 27, n1: 49, n2: 50, n3: 51, n4: 52, n5: 53,
  a: 97, b: 98, c: 99, d: 100, e: 101, f: 102, g: 103, h: 104, k: 107, l: 108, m: 109, n: 110,
  p: 112, q: 113, r: 114, s: 115, t: 116, u: 117, x: 120,
};
export const BUTTON_LEFT = 1;
export const BUTTON_RIGHT = 3;

const STRIP_SIZE = 512;
const F_0_001 = f(0.001);
const F_0_05 = f(0.05);
const F_0_7 = f(0.7);
const F_0_3 = f(0.3);
const F_0_1 = f(0.1);
const F_32 = 32;

export class CaphGame {
  // mapTexts: { name: text } for every map file (maps/<name>), list: the names in maps.list order.
  // seed: the value srand() receives (the original passes SDL_GetTicks() at start-up).
  constructor({ list, mapTexts, screenW = 1024, screenH = 768, seed = 0, rng } = {}) {
    this.screenW = screenW;
    this.screenH = screenH;
    this.rng = rng ?? new GlibcRandom(1);
    this.rng.srand(seed >>> 0);
    this.phys = new CaphPhysics({ rng: this.rng });
    this.maps = list.slice();
    this.mapTexts = mapTexts;
    this.mapIndex = 0; // maps.c: this

    // p_strip … : the stroke being drawn
    this.pStrip = new Float32Array(STRIP_SIZE * 2);
    this.pIt = 0;
    this.pState = 0;
    this.pFlags = 0;
    this.pDistLim1 = f(8);
    this.pDistLim2 = f(36);

    this.time = 1;
    this.mode = 0;
    this.playCondTime = 0;
    this.playFailTime = 0;
    this.rpen = 1;
    this.run = 1;

    // mpos, mpos_l: uninitialised locals in the C until the first mouse motion. In the reference build they hold
    // zeros, so the brush is drawn at the top-left corner until the mouse moves (the oracle's frames show it); the
    // port starts from the same zeros.
    this.mposX = f(0);
    this.mposY = f(0);
    this.mposLX = f(0);
    this.mposLY = f(0);

    this.fadeG = 0; this.failG = 0; this.timeG = 0;
    this.fadeA = f(0); this.failA = f(0); this.timeA = f(0);

    this.frames = 0;
    this.log = []; // what the original prints on stdout ("Loaded from …", the editor's flag line)

    this.mapsLoadThis();
  }

  // ---- maps.c: maps_load_this/next/prev --------------------------------------------------------------------------

  mapName() {
    return this.maps[this.mapIndex];
  }

  mapsLoadThis() {
    const name = this.maps[this.mapIndex];
    const map = parseMap(this.mapTexts[name]);
    loadMap(this.phys, map);
    this.log.push(`Loaded from "maps/${name}"`);
  }

  mapsLoadNext() {
    if (this.mapIndex + 1 < this.maps.length) {
      ++this.mapIndex;
      this.mapsLoadThis();
    }
  }

  mapsLoadPrev() {
    if (this.mapIndex > 0) {
      --this.mapIndex;
      this.mapsLoadThis();
    }
  }

  // ---- caph.c: phys_paint_click / phys_paint_move / phys_paint_draw -----------------------------------------------

  paintClick(x, y, state) {
    x = f(x * f(f(this.phys.mapW) / f(this.screenW)));
    y = f(y * f(f(this.phys.mapH) / f(this.screenH)));

    if (this.pState && !state) {
      if (this.pIt > 2) {
        const cx = this.phys.alloc(this.pIt + 1);
        cx.flags = this.pFlags;
        cx.pts.set(this.pStrip.subarray(0, 2 * cx.pt));
        this.phys.insert(cx);
      }
      this.pIt = 0;
    }

    if (!this.pState && state) {
      this.pStrip[2 * this.pIt] = x;
      this.pStrip[2 * this.pIt + 1] = y;
    }

    this.pState = state;
  }

  paintMove(x, y) {
    x = f(x * f(f(this.phys.mapW) / f(this.screenW)));
    y = f(y * f(f(this.phys.mapH) / f(this.screenH)));

    if (!this.pState) return;

    const s = this.pStrip;
    const it = this.pIt;
    const dx = f(x - s[2 * it]);
    const dy = f(y - s[2 * it + 1]);

    // dist = sqrt(dx * dx + dy * dy): float sum, double square root, stored in a float
    let dist = f(Math.sqrt(f(f(dx * dx) + f(dy * dy))));

    if (dist < this.pDistLim1) return;

    if (it > 1 && dist < this.pDistLim2) {
      const pdx = f(s[2 * it] - s[2 * it - 2]);
      const pdy = f(s[2 * it + 1] - s[2 * it - 1]);
      dist = f(Math.sqrt(Math.abs(f(f(pdx * dy) - f(pdy * dx)))));
      if (dist < this.pDistLim1) return;
    }

    if (it < STRIP_SIZE - 1) {
      // cos()/sin() of a float, in double, times 0.1f, added to the float x (both terms go to x, as in the C)
      const a = f(f(it) * F_0_3);
      x = f(x + Math.cos(a) * F_0_1);
      x = f(x + Math.sin(a) * F_0_1);
      this.pIt = it + 1;
      s[2 * this.pIt] = x;
      s[2 * this.pIt + 1] = y;
    }
  }

  // The stroke in progress, as phys_paint_draw() hands it to phys_draw_concave() (after phys_draw(), so the paint
  // counter of a level still being revealed applies to it too).
  paintDrawList() {
    if (this.pIt > 1) {
      const cx = { flags: this.pFlags, pt: this.pIt + 1, pts: this.pStrip, lns: null };
      return this.phys.drawConcave(cx);
    }
    return null;
  }

  // phys_flags_draw(): the editor's status line (printed only in edit mode)
  flagsLine() {
    const p = this.pFlags;
    return `type: ${p & CONCAVE_CONST ? "const" : ""}${p & CONCAVE_SOFT ? "soft" : ""}${p & CONCAVE_BEND ? "bend" : ""}` +
      `${p & CONCAVE_PHANTOM ? "phantom" : ""}${p & CONCAVE_FLY ? "fly" : ""}  \t color: ` +
      `${p & CONCAVE_PHANTOM_RED ? "r" : "_"}${p & CONCAVE_PHANTOM_GREEN ? "g" : "_"}${p & CONCAVE_PHANTOM_BLUE ? "b" : "_"}` +
      ` \t flags: ${p & CONCAVE_FLAG_PLAYER ? "P" : "_"}${p & CONCAVE_FLAG_TARGET ? "T" : "_"}` +
      `${p & CONCAVE_FLAG_LOOP ? "L" : "_"}${p & CONCAVE_FLAG_BKGROUND ? "G" : "_"}${p & CONCAVE_FLAG_NOCROSS ? "H" : "_"}` +
      ` \t mode: ${this.time ? "T" : "_"}${this.mode ? "E" : "P"} `;
  }

  // ---- the event switch of main() ---------------------------------------------------------------------------------

  resetForLoad() {
    this.pFlags = 0;
    this.mode = 0;
    this.playCondTime = 0;
    this.playFailTime = 0;
  }

  // ev: { type: "key", sym } | { type: "down" | "up", x, y, button } | { type: "move", x, y } | { type: "quit" }
  event(ev) {
    const ph = this.phys;
    switch (ev.type) {
      case "quit":
        this.run = 0;
        break;

      case "key": {
        const m = this.mode;
        switch (ev.sym) {
          case SDLK.q: this.run = 0; break;
          case SDLK.a: this.pFlags &= ~CONCAVE_TYPE_MASK; break;
          case SDLK.c: if (!m) break; this.pFlags &= ~CONCAVE_TYPE_MASK; this.pFlags |= CONCAVE_CONST; break;
          case SDLK.s: this.pFlags &= ~CONCAVE_TYPE_MASK; this.pFlags |= CONCAVE_SOFT; break;
          case SDLK.b: this.pFlags &= ~CONCAVE_TYPE_MASK; this.pFlags |= CONCAVE_BEND; break;
          case SDLK.x: if (!m) break; this.pFlags &= ~CONCAVE_TYPE_MASK; this.pFlags |= CONCAVE_PHANTOM; break;
          case SDLK.f: if (!m) break; this.pFlags &= ~CONCAVE_TYPE_MASK; this.pFlags |= CONCAVE_FLY; break;
          case SDLK.n1: if (!m) break; this.pFlags ^= CONCAVE_PHANTOM_RED; break;
          case SDLK.n2: if (!m) break; this.pFlags ^= CONCAVE_PHANTOM_GREEN; break;
          case SDLK.n3: if (!m) break; this.pFlags ^= CONCAVE_PHANTOM_BLUE; break;
          case SDLK.n4: if (!m) break; this.pFlags ^= CONCAVE_FLAG_PLAYER; break;
          case SDLK.n5: if (!m) break; this.pFlags ^= CONCAVE_FLAG_TARGET; break;
          case SDLK.d:
          case SDLK.ESCAPE: ph.removeBack(); break;
          case SDLK.t: this.time ^= 1; break;
          case SDLK.l: if (!m) break; this.pFlags ^= CONCAVE_FLAG_LOOP; break;
          case SDLK.p:
            this.mode ^= 1;
            if (!this.mode) break;
            ph.removeUnhold();
            break;
          case SDLK.r: this.resetForLoad(); this.mapsLoadThis(); break;
          case SDLK.n: this.resetForLoad(); this.mapsLoadNext(); break;
          case SDLK.m: this.resetForLoad(); this.mapsLoadPrev(); break;
          case SDLK.k:
            // maps_save(): writes maps/save.map. A web page has no game folder to write to; the page offers the
            // saved text through onSave, when it supplies one.
            if (!m) break;
            this.onSave?.();
            break;
          case SDLK.e:
            if (!m) break;
            ph.freeAll();
            ph.mapW = this.screenW;
            ph.mapH = this.screenH;
            break;
          case SDLK.g:
            if (!m) break;
            this.pFlags &= ~(CONCAVE_PHANTOM | CONCAVE_FLY);
            this.pFlags ^= CONCAVE_FLAG_BKGROUND;
            break;
          case SDLK.h: if (!m) break; this.pFlags ^= CONCAVE_FLAG_NOCROSS; break;
          case SDLK.u: this.rpen ^= 1; break;
          default: break;
        }
        if (this.mode) this.log.push(this.flagsLine());
        break;
      }

      case "down":
      case "up": {
        const isDown = ev.type === "down";
        if (ev.button === BUTTON_LEFT) this.paintClick(f(ev.x), f(ev.y), isDown ? 1 : 0);
        if (ev.button === BUTTON_RIGHT) {
          if (this.mode) {
            if (isDown) ph.pick(f(ev.x), f(ev.y));
            else ph.pickDetach();
          } else {
            if (!isDown) break; // the C breaks out of the switch here: no paint flush
            if (this.pFlags & CONCAVE_SOFT) {
              this.pFlags &= ~CONCAVE_TYPE_MASK;
              this.pFlags |= CONCAVE_BEND;
            } else if (this.pFlags & CONCAVE_BEND) {
              this.pFlags &= ~CONCAVE_TYPE_MASK;
            } else {
              this.pFlags |= CONCAVE_SOFT;
            }
          }
        }
        ph.drawPaintFlush();
        break;
      }

      case "move":
        this.mposX = f(f(f(f(ev.x) * f(ph.mapW)) / f(this.screenW)) - 0);
        this.mposY = f(f(f(f(ev.y) * f(ph.mapH)) / f(this.screenH)) - F_32);
        this.paintMove(f(ev.x), f(ev.y));
        if (!this.mode) break;
        ph.pickMove(f(ev.x), f(ev.y));
        break;

      default:
        break;
    }
  }

  // ---- the rest of the loop body: dt is the integer number of milliseconds since the previous frame (>= 16) ---------

  frame(dt, renderer) {
    const ph = this.phys;
    this.frames++;
    const dtf = f(dt);

    if (this.time) {
      ph.update(f(dtf * F_0_001));

      if (ph.playCond) {
        this.playCondTime += dt;
        if (this.playCondTime > 2 * 1000) {
          this.resetForLoad();
          this.mapsLoadNext();
        }
      }

      if (ph.failCond) {
        this.playFailTime += dt;
        if (this.playFailTime > 2 * 1000) {
          this.resetForLoad();
          this.mapsLoadThis();
        }
      }
    }

    if (this.rpen) {
      this.mposLX = f(this.mposLX + f(f(this.mposX - this.mposLX) * F_0_05));
      this.mposLY = f(this.mposLY + f(f(this.mposY - this.mposLY) * F_0_05));
    } else {
      this.mposLX = this.mposX;
      this.mposLY = this.mposY;
    }

    // The drawing half of the loop. The fade, failure and time overlays keep their state even without a renderer,
    // exactly as the C computes them inside SDL_LockSurface's success branch.
    const r = renderer;
    r?.clear(ph.mapW, ph.mapH); // draw_clear() reads map_w, map_h (the modelview is still the previous frame's)
    r?.scale(f(f(this.screenW) / f(ph.mapW)), f(f(this.screenH) / f(ph.mapH)));
    if (r) {
      for (const o of ph.drawList()) for (const s of o.segments) r.line(s[0], s[1], s[2], s[3], o.color);
      const p = this.paintDrawList();
      if (p) for (const s of p.segments) r.line(s[0], s[1], s[2], s[3], p.color);
      r.brush(this.mposX, this.mposY, this.mposLX, this.mposLY, concaveColor(this.pFlags));
    }

    if (ph.playCond) {
      if (this.fadeG) {
        this.fadeA = f(this.fadeA + f(f(F_0_7 * dtf) * F_0_001)); // 0.7f * (float) dt * 0.001f
        this.fadeA = this.fadeA > 1 ? f(1) : this.fadeA;
        r?.overlay(0, 1, 0, this.fadeA);
      } else {
        this.fadeG = 1;
        this.fadeA = f(0);
      }
    } else if (this.fadeG) this.fadeG = 0;

    if (ph.failCond) {
      if (this.failG) {
        this.failA = f(this.failA + f(f(F_0_7 * dtf) * F_0_001));
        this.failA = this.failA > 1 ? f(1) : this.failA;
        r?.overlay(1, 0, 0, this.failA);
      } else {
        this.failG = 1;
        this.failA = f(0);
      }
    } else if (this.failG) this.failG = 0;

    if (!this.time) {
      if (this.timeG) {
        this.timeA = f(this.timeA + f(f(2 * dtf) * F_0_001));
        this.timeA = this.timeA > f(0.5) ? f(0.5) : this.timeA;
        r?.overlay(0.5, 0.5, 0.5, this.timeA);
      } else {
        this.timeG = 1;
        this.timeA = f(0);
      }
    } else if (this.timeG) {
      this.timeA = f(this.timeA - f(f(2 * dtf) * F_0_001));
      if (this.timeA < 0) this.timeG = 0;
      r?.overlay(0.5, 0.5, 0.5, this.timeA);
    }
  }
}
