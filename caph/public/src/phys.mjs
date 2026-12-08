// SPDX-FileCopyrightText: 2009 Roman Belov (original C engine, src/phys.c of Caph 1.1)
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors (JavaScript translation)
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Caph 1.1 physics engine, translated function by function from reference/caph-1.1/src/phys.c.
//
// Rules of this translation (see docs/m1/C-TO-JS-MAPPING.md for the function map):
//   - Same algorithms, same data layout, same loop order, same constants, same thresholds and strict comparisons.
//   - The object list is the same circular doubly linked list (next/prev, with the same "all" head), because the order
//     of integration, constraint passes and collision pairs follows it and changes results.
//   - Every C float operation is one IEEE-754 single-precision operation: the result of each +, -, *, / and sqrt is
//     rounded with Math.fround (f below), and points live in Float32Arrays. Computing an operation on two floats in
//     double precision and rounding once gives the correctly rounded single-precision result for these five
//     operations, so this reproduces a strict IEEE C build bit for bit (verified against the native harness).
//   - C pointers to points become (object, index) pairs; "beg == end" for a torn link becomes the same pair.
//   - No rendering, no input: drawList() returns what phys_draw() would draw, as data.

import { GlibcRandom } from "./rand.mjs";

const f = Math.fround;

export const PHYS_DELTA = 0.0078125; // 1/128 s, exact in binary
const PHYS_PUSH_BIAS = f(0.2);
const PHYS_LINK_PASSES = 8;
const PHYS_CCD_PASSES_MAX = 8;
const GLOB_LINKS_MAX = 64;
const GLOB_PICK_AREA = 16;
const GLOB_PAINT_DELTA = f(0.01);
const PHYS_EPS = f(0.00001);

const F_0_1 = f(0.1);
const F_0_2 = f(0.2);
const F_0_05 = f(0.05);
const F_M0_4 = f(-0.4);
const F_M0_2 = f(-0.2);
const F_4_DELTA = f(4 * PHYS_DELTA);

// Object flags (include/phys.h).
export const CONCAVE_CONST = 0x00000010;
export const CONCAVE_SOFT = 0x00000020;
export const CONCAVE_BEND = 0x00000040;
export const CONCAVE_PHANTOM = 0x00000080;
export const CONCAVE_FLY = 0x00010000;
export const CONCAVE_TYPE_MASK = 0x000f00f0;
export const CONCAVE_PHANTOM_RED = 0x00000100;
export const CONCAVE_PHANTOM_GREEN = 0x00000200;
export const CONCAVE_PHANTOM_BLUE = 0x00000400;
export const CONCAVE_FLAG_BKGROUND = 0x00000001;
export const CONCAVE_FLAG_LOOP = 0x00000002;
export const CONCAVE_FLAG_TEARABLE = 0x00000004;
export const CONCAVE_FLAG_NOCROSS = 0x00000008;
export const CONCAVE_FLAG_PLAYER = 0x00001000;
export const CONCAVE_FLAG_TARGET = 0x00002000;

const PLAY_MASK = CONCAVE_FLAG_PLAYER | CONCAVE_FLAG_TARGET;

// struct concave. Points are stored as [x0, y0, x1, y1, ...].
export class Concave {
  constructor(len) {
    this.pt = len;
    this.pts = new Float32Array(2 * len);
    this.last = new Float32Array(2 * len);
    this.trts = new Uint8Array(len);
    this.lns = null; // array of Link, or null like the C NULL pointer
    this.ln = 0;
    this.flags = 0;
    this.bminx = 0;
    this.bminy = 0;
    this.bmaxx = 0;
    this.bmaxy = 0;
    this.next = null;
    this.prev = null;
  }
}

// struct link: <beg> and <end> are (object, point index) pairs.
export class Link {
  constructor(bo, bi, eo, ei, dist, wght) {
    this.bo = bo;
    this.bi = bi;
    this.eo = eo;
    this.ei = ei;
    this.dist = dist;
    this.wght = wght;
  }

  torn() {
    return this.bo === this.eo && this.bi === this.ei;
  }
}

// phys_intersect_lines(): AABB rejection, then the two side tests.
function intersectLines(ax, ay, bx, by, cx, cy, dx, dy) {
  let l1minx, l1maxx, l1miny, l1maxy, l2minx, l2maxx, l2miny, l2maxy;

  if (ax < bx) { l1minx = ax; l1maxx = bx; } else { l1minx = bx; l1maxx = ax; }
  if (ay < by) { l1miny = ay; l1maxy = by; } else { l1miny = by; l1maxy = ay; }
  if (cx < dx) { l2minx = cx; l2maxx = dx; } else { l2minx = dx; l2maxx = cx; }
  if (cy < dy) { l2miny = cy; l2maxy = dy; } else { l2miny = dy; l2maxy = cy; }

  if (l1maxx < l2minx) return 0;
  if (l1maxy < l2miny) return 0;
  if (l1minx > l2maxx) return 0;
  if (l1miny > l2maxy) return 0;

  let ny = f(ax - bx);
  let nx = -f(ay - by);
  let d = f(f(ax * nx) + f(ay * ny));
  let sgn = f(f(f(cx * nx) + f(cy * ny)) - d);
  sgn = f(sgn * f(f(f(dx * nx) + f(dy * ny)) - d));
  if (sgn > 0) return 0;

  ny = f(cx - dx);
  nx = -f(cy - dy);
  d = f(f(cx * nx) + f(cy * ny));
  sgn = f(f(f(ax * nx) + f(ay * ny)) - d);
  sgn = f(sgn * f(f(f(bx * nx) + f(by * ny)) - d));
  if (sgn > 0) return 0;

  return 1;
}

// phys_collise_point_test()
function pointTest(minx, miny, maxx, maxy, x, y) {
  if (x > maxx) return 0;
  if (x < minx) return 0;
  if (y > maxy) return 0;
  if (y < miny) return 0;
  return 1;
}

// phys_collise_line_test()
function lineTest(minx, miny, maxx, maxy, ax, ay, bx, by) {
  let lminx, lmaxx, lminy, lmaxy;
  if (ax < bx) { lminx = ax; lmaxx = bx; } else { lminx = bx; lmaxx = ax; }
  if (ay < by) { lminy = ay; lmaxy = by; } else { lminy = by; lmaxy = ay; }
  if (lminx > maxx) return 0;
  if (lmaxx < minx) return 0;
  if (lminy > maxy) return 0;
  if (lmaxy < miny) return 0;
  return 2;
}

// phys_get_concave_color(): the colour phys_draw() uses for an object's flags ({r, g, b, a}; a is a style code).
export function concaveColor(flags) {
  let col;
  if (flags & CONCAVE_CONST) col = { r: 155, g: 25, b: 25, a: 0 };
  else if (flags & CONCAVE_SOFT) col = { r: 25, g: 25, b: 155, a: 0 };
  else if (flags & CONCAVE_BEND) col = { r: 25, g: 125, b: 25, a: 0 };
  else if (flags & (CONCAVE_PHANTOM | CONCAVE_FLY)) {
    col = {
      r: flags & CONCAVE_PHANTOM_RED ? 200 : 50,
      g: flags & CONCAVE_PHANTOM_GREEN ? 200 : 50,
      b: flags & CONCAVE_PHANTOM_BLUE ? 200 : 50,
      a: flags & CONCAVE_PHANTOM ? 1 : 4,
    };
  } else col = { r: 25, g: 25, b: 25, a: 0 };

  if (flags & (CONCAVE_FLAG_PLAYER | CONCAVE_FLAG_TARGET)) {
    col.r = 0;
    col.g = 0;
    col.b = 0;
    col.a = 2;
    if (flags & CONCAVE_FLAG_PLAYER) col.r += 200;
    if (flags & CONCAVE_FLAG_TARGET) col.g += 200;
  }
  if (flags & CONCAVE_FLAG_BKGROUND) col.a = 3;
  return col;
}

// The module-level state of phys.c, one instance per world.
export class CaphPhysics {
  constructor({ rng = new GlibcRandom(1), randMax = GlibcRandom.RAND_MAX } = {}) {
    this.rng = rng;
    this.randMaxF = f(randMax); // (float) RAND_MAX
    this.randCalls = 0;
    this.mapW = 1024; // map_w / map_h live in maps.c; the engine reads them
    this.mapH = 768;
    this.playCond = 0; // phys_play_cond
    this.failCond = 0; // phys_fail_cond
    this.physG = F_0_1; // phys_g
    this.physF = f(0.25); // phys_f
    this.all = null;
    this.adt = 0;
    this.time = 0;
    this.globCd = 0;
    this.globLns = [];
    this.globLn = 0;
    this.globPickObj = null;
    this.globPickPoint = -1; // index of the picked point in globPickObj
    this.globPickDstX = 0;
    this.globPickDstY = 0;
    this.globPick = 0;
    this.globRmHold = null;
    this.globPaintAdt = 0;
    this.globPaintLim = 0;
    this.globPaintIt = 0;
    // Diagnostics with no influence on the simulation: contacts per collision pass of the last phys_update_all()
    // (what tools/oracle/instrument.patch records on the C side).
    this.traceCd = new Int32Array(PHYS_CCD_PASSES_MAX);
    this.tracePasses = 0;
    this.open();
  }

  rand() {
    this.randCalls++;
    return this.rng.rand();
  }

  // all_list_insert(): a new object goes right after the head.
  listInsert(cx) {
    const all = this.all;
    if (all) {
      cx.next = all.next;
      all.next.prev = cx;
      cx.prev = all;
      all.next = cx;
    } else {
      this.all = cx;
      cx.prev = cx;
      cx.next = cx;
    }
  }

  // all_list_remove()
  listRemove(cx) {
    if (this.all === this.all.next) this.all = null;
    else {
      if (this.all === cx) this.all = this.all.prev;
      cx.prev.next = cx.next;
      cx.next.prev = cx.prev;
    }
  }

  // phys_alloc()
  alloc(len) {
    return new Concave(len);
  }

  // phys_free_all()
  freeAll() {
    this.all = null;
  }

  // phys_glob_link_put()
  globLinkPut(o1, i1, o2, i2, flags) {
    if (this.globLn > GLOB_LINKS_MAX - 1) return;
    const x = f(o1.pts[2 * i1] - o2.pts[2 * i2]);
    const y = f(o1.pts[2 * i1 + 1] - o2.pts[2 * i2 + 1]);
    const dist = f(Math.sqrt(f(f(x * x) + f(y * y))));
    let w;
    if (flags & 1) w = 0;
    else if (flags & 2) w = 1;
    else w = 0.5;
    this.globLns[this.globLn++] = new Link(o1, i1, o2, i2, dist, w);
  }

  // phys_intersection_links()
  intersectionLinks(cx, px) {
    const pts = cx.pts;
    const pt = cx.pt;
    const pPts = px.pts;
    const pPt = px.pt;
    const flags = (cx.flags & CONCAVE_CONST ? 1 : 0) | (px.flags & CONCAVE_CONST ? 2 : 0);

    for (let i = 1; i < pt; ++i) {
      for (let j = 1; j < pPt; ++j) {
        if (px.flags & CONCAVE_FLAG_TEARABLE) {
          if (px.lns[j - 1].torn()) continue;
        }
        const ret = intersectLines(
          pts[2 * (i - 1)], pts[2 * (i - 1) + 1], pts[2 * i], pts[2 * i + 1],
          pPts[2 * (j - 1)], pPts[2 * (j - 1) + 1], pPts[2 * j], pPts[2 * j + 1],
        );
        if (ret) {
          this.globLinkPut(cx, i - 1, px, j - 1, flags);
          this.globLinkPut(cx, i, px, j, flags);
          this.globLinkPut(cx, i - 1, px, j, flags);
          this.globLinkPut(cx, i, px, j - 1, flags);
        }
      }
    }
  }

  // phys_intersection_links_all()
  intersectionLinksAll(cx) {
    let curr = this.all;
    if (!curr) return;
    this.globLn = 0;
    do {
      if (
        curr !== cx &&
        !(curr.flags & CONCAVE_CONST && cx.flags & CONCAVE_CONST) &&
        !(curr.flags & CONCAVE_PHANTOM) &&
        !(curr.flags & CONCAVE_FLY)
      ) {
        this.intersectionLinks(cx, curr);
      }
      curr = curr.next;
    } while (curr !== this.all);
  }

  // phys_insert(): a newly drawn object. Builds its own links and the joints with the objects it crosses.
  insert(cx) {
    this.listInsert(cx);
    const pt = cx.pt;
    const p = cx.pts;
    let ln = 0;

    cx.last.set(p);

    if (cx.flags & CONCAVE_FLAG_NOCROSS) this.globLn = 0;
    else this.intersectionLinksAll(cx);

    if (cx.flags & CONCAVE_FLY) this.globLn = 0;

    if (cx.flags & CONCAVE_CONST) {
      this.globLn = 0;
    } else if (cx.flags & CONCAVE_PHANTOM) {
      this.globLn = 0;
    } else if (cx.flags & CONCAVE_SOFT) {
      cx.lns = [];
      for (let i = 1; i < pt; ++i) {
        const x = f(p[2 * (i - 1)] - p[2 * i]);
        const y = f(p[2 * (i - 1) + 1] - p[2 * i + 1]);
        const dist = f(Math.sqrt(f(f(x * x) + f(y * y))));
        cx.lns[ln++] = new Link(cx, i - 1, cx, i, dist, 0.5);
      }
      if (cx.flags & CONCAVE_FLAG_LOOP) {
        cx.lns[ln++] = new Link(cx, pt - 1, cx, 0, 16, 0.5);
      }
      cx.flags |= CONCAVE_FLAG_TEARABLE;
    } else {
      cx.lns = [];
      for (let i = 0; i < pt; ++i) {
        for (let j = i + 1; j < pt; ++j) {
          const x = f(p[2 * i] - p[2 * j]);
          const y = f(p[2 * i + 1] - p[2 * j + 1]);
          const dist = f(Math.sqrt(f(f(x * x) + f(y * y))));
          cx.lns[ln++] = new Link(cx, i, cx, j, dist, 0.5);
        }
      }
    }

    // Copy joints to the end (memcpy of the glob_lns structures).
    if (this.globLn) {
      for (let k = 0; k < this.globLn; k++) {
        const g = this.globLns[k];
        cx.lns[ln++] = new Link(g.bo, g.bi, g.eo, g.ei, g.dist, g.wght);
      }
    }
    cx.ln = ln;
  }

  // phys_attach(): an object read from a map file (its links come from the file).
  attach(cx) {
    this.listInsert(cx);
    if (cx.flags & CONCAVE_SOFT) cx.flags |= CONCAVE_FLAG_TEARABLE;
  }

  // phys_remove()
  remove(cx) {
    this.listRemove(cx);
  }

  // phys_remove_links_for(): joints of <px> that end on a point of <cx> are torn (end = beg).
  removeLinksFor(cx, px) {
    const lns = px.lns;
    let ln;
    if (px.flags & CONCAVE_SOFT) {
      ln = px.ln - (px.pt - 1);
      if (px.flags & CONCAVE_FLAG_LOOP) --ln;
    } else {
      ln = px.ln - ((px.pt * (px.pt - 1)) / 2);
    }
    for (let i = px.ln - ln; i < px.ln; ++i) {
      if (lns[i].eo === cx) {
        lns[i].eo = lns[i].bo;
        lns[i].ei = lns[i].bi;
      }
    }
  }

  // phys_remove_links()
  removeLinks(cx) {
    let curr = this.all;
    if (!curr) return;
    do {
      if (curr !== cx && !(curr.flags & CONCAVE_CONST) && !(curr.flags & CONCAVE_PHANTOM)) {
        this.removeLinksFor(cx, curr);
      }
      curr = curr.next;
    } while (curr !== this.all);
  }

  // phys_remove_hold(): objects loaded with the map cannot be deleted with remove_back().
  removeHold() {
    if (!this.all) return;
    this.globRmHold = this.all.next;
  }

  // phys_remove_unhold()
  removeUnhold() {
    this.globRmHold = null;
  }

  // phys_remove_back(): the D / Esc key, deletes the newest object.
  removeBack() {
    if (this.globPick) {
      this.remove(this.globPickObj);
      this.globPick = 0;
      return;
    }
    if (!this.all) return;
    const target = this.all.next;
    if (target !== this.globRmHold) this.remove(target);
  }

  // phys_get_all()
  getAll() {
    return this.all;
  }

  // phys_verlet()
  verlet(cx) {
    const lst = cx.last;
    const pts = cx.pts;
    const g = this.physG;
    for (let i = 0; i < 2 * cx.pt; i += 2) {
      const x = pts[i];
      const y = pts[i + 1];
      const dx = f(x - lst[i]);
      const dy = f(f(y - lst[i + 1]) + g);
      pts[i] = f(x + dx);
      pts[i + 1] = f(y + dy);
      lst[i] = x;
      lst[i + 1] = y;
    }
  }

  // phys_fly(): speed-limited motion with random gusts, for flying objects.
  fly(cx) {
    const lst = cx.last;
    const pts = cx.pts;
    const pf = this.physF;
    const kv = f(1 + f(F_0_05 * (cx.pt & 7)));
    const pfKv = f(pf * kv);
    for (let i = 0; i < 2 * cx.pt; i += 2) {
      const x = pts[i];
      const y = pts[i + 1];
      let dx = f(x - lst[i]);
      let dy = f(y - lst[i + 1]);
      if (dx > +pf) dx = +pf;
      if (dx < -pf) dx = -pf;
      if (dy > pfKv) dy = pfKv;
      if (dy < -pf) dy = -pf;
      if ((this.rand() & 255) < 16) {
        dx = f(dx + f(f(pf * f(f(f(this.rand()) / this.randMaxF) - 0.5)) * 0.25));
        dy = f(dy + f(f(pf * f(f(f(this.rand()) / this.randMaxF) - F_0_2)) * 0.25));
      }
      pts[i] = f(x + dx);
      pts[i + 1] = f(y + dy);
      lst[i] = x;
      lst[i + 1] = y;
    }
  }

  // phys_links(): one constraint pass over an object's links (bendable, wire/rope or solid rules).
  links(cx) {
    const lns = cx.lns;
    const ln = cx.ln;

    if (cx.flags & CONCAVE_BEND) {
      for (let i = 0; i < ln; ++i) {
        const l = lns[i];
        if (l.torn()) continue;
        const B = l.bo.pts, bi = 2 * l.bi, E = l.eo.pts, ei = 2 * l.ei;
        let dx = f(B[bi] - E[ei]);
        let dy = f(B[bi + 1] - E[ei + 1]);
        const dist = f(Math.sqrt(f(f(dx * dx) + f(dy * dy))));
        dx = f(dx / dist);
        dy = f(dy / dist);
        let diff = f(dist - l.dist);
        if (Math.abs(diff) > 1) l.dist = f(l.dist + f(diff * F_0_2));
        diff = f(f(l.dist - dist) * 0.5);
        const w = l.wght;
        const diffBeg = f(diff * w);
        const diffEnd = f(diff * f(1 - w));
        B[bi] = f(B[bi] + f(dx * diffBeg));
        B[bi + 1] = f(B[bi + 1] + f(dy * diffBeg));
        E[ei] = f(E[ei] + f(-dx * diffEnd));
        E[ei + 1] = f(E[ei + 1] + f(-dy * diffEnd));
      }
    } else if (cx.flags & CONCAVE_SOFT) {
      for (let i = 0; i < ln; ++i) {
        const l = lns[i];
        if (l.torn()) continue;
        // The C code keeps using its local <end> pointer after tearing the link below.
        const B = l.bo.pts, bi = 2 * l.bi, E = l.eo.pts, ei = 2 * l.ei;
        let dx = f(B[bi] - E[ei]);
        let dy = f(B[bi + 1] - E[ei + 1]);
        const dist = f(Math.sqrt(f(f(dx * dx) + f(dy * dy))));
        dx = f(dx / dist);
        dy = f(dy / dist);
        const diff = f(l.dist - dist);
        if (Math.abs(diff) > 20) {
          l.eo = l.bo;
          l.ei = l.bi;
          l.dist = 0;
        }
        const w = l.wght;
        const diffBeg = f(diff * w);
        const diffEnd = f(diff * f(1 - w));
        B[bi] = f(B[bi] + f(dx * diffBeg));
        B[bi + 1] = f(B[bi + 1] + f(dy * diffBeg));
        E[ei] = f(E[ei] + f(-dx * diffEnd));
        E[ei + 1] = f(E[ei + 1] + f(-dy * diffEnd));
      }
    } else {
      for (let i = 0; i < ln; ++i) {
        const l = lns[i];
        if (l.torn()) continue;
        const B = l.bo.pts, bi = 2 * l.bi, E = l.eo.pts, ei = 2 * l.ei;
        let dx = f(B[bi] - E[ei]);
        let dy = f(B[bi + 1] - E[ei + 1]);
        const dist = f(Math.sqrt(f(f(dx * dx) + f(dy * dy))));
        dx = f(dx / dist);
        dy = f(dy / dist);
        const diff = f(f(l.dist - dist) * 0.5);
        const w = l.wght;
        const diffBeg = f(diff * w);
        const diffEnd = f(diff * f(1 - w));
        B[bi] = f(B[bi] + f(dx * diffBeg));
        B[bi + 1] = f(B[bi + 1] + f(dy * diffBeg));
        E[ei] = f(E[ei] + f(-dx * diffEnd));
        E[ei + 1] = f(E[ei + 1] + f(-dy * diffEnd));
      }
    }
  }

  // phys_reverse(): a flying object that left the map comes back on the other side. The second test of each axis
  // uses the bounding box computed before the first shift, as in C.
  reverse(cx) {
    const lst = cx.last;
    const pts = cx.pts;
    const n = 2 * cx.pt;
    const mw = this.mapW;
    const mh = this.mapH;

    if (cx.bminx > mw) {
      for (let i = 0; i < n; i += 2) {
        pts[i] = f(pts[i] + -cx.bmaxx);
        lst[i] = f(lst[i] + -cx.bmaxx);
      }
    }
    if (cx.bmaxx < 0) {
      const s = f(mw - cx.bminx);
      for (let i = 0; i < n; i += 2) {
        pts[i] = f(pts[i] + s);
        lst[i] = f(lst[i] + s);
      }
    }
    if (cx.bminy > mh) {
      for (let i = 1; i < n; i += 2) {
        pts[i] = f(pts[i] + -cx.bmaxy);
        lst[i] = f(lst[i] + -cx.bmaxy);
      }
    }
    if (cx.bmaxy < 0) {
      const s = f(mh - cx.bminy);
      for (let i = 1; i < n; i += 2) {
        pts[i] = f(pts[i] + s);
        lst[i] = f(lst[i] + s);
      }
    }
  }

  // phys_bbox(): over current and previous points.
  bbox(cx) {
    const lst = cx.last;
    const pts = cx.pts;
    let minx = 4096, miny = 4096, maxx = -4096, maxy = -4096;
    for (let i = 0; i < 2 * cx.pt; i += 2) {
      if (pts[i] < minx) minx = pts[i];
      if (lst[i] < minx) minx = lst[i];
      if (pts[i + 1] < miny) miny = pts[i + 1];
      if (lst[i + 1] < miny) miny = lst[i + 1];
      if (pts[i] > maxx) maxx = pts[i];
      if (lst[i] > maxx) maxx = lst[i];
      if (pts[i + 1] > maxy) maxy = pts[i + 1];
      if (lst[i + 1] > maxy) maxy = lst[i + 1];
    }
    cx.bminx = minx;
    cx.bminy = miny;
    cx.bmaxx = maxx;
    cx.bmaxy = maxy;
  }

  // phys_bbox_intersect()
  static bboxIntersect(cx, px) {
    if (cx.bminx > px.bmaxx) return 0;
    if (cx.bmaxx < px.bminx) return 0;
    if (cx.bminy > px.bmaxy) return 0;
    if (cx.bmaxy < px.bminy) return 0;
    return 1;
  }

  // phys_bbox_away()
  bboxAway(cx) {
    if (cx.bminx > this.mapW) return 1;
    if (cx.bmaxx < 0) return 1;
    if (cx.bminy > this.mapH) return 1;
    if (cx.bmaxy < 0) return 1;
    return 0;
  }

  // phys_push_point_line(): collision response. The point is P[pi] (previous position L[pi]); the line goes from
  // Q[ia] to Q[ib] (previous positions R[ia], R[ib]); indices are of x coordinates.
  static pushPointLine(P, L, pi, Q, R, ia, ib, flags) {
    let ny = f(Q[ia] - Q[ib]);
    let nx = -f(Q[ia + 1] - Q[ib + 1]);
    let d = f(Math.sqrt(f(f(nx * nx) + f(ny * ny))));
    nx = f(nx / d);
    ny = f(ny / d);
    d = f(f(Q[ia] * nx) + f(Q[ia + 1] * ny));

    let dist = f(f(f(P[pi] * nx) + f(P[pi + 1] * ny)) - d);

    const sx = f(f(P[pi] - L[pi]) - f(f(f(Q[ia] - R[ia]) + f(Q[ib] - R[ib])) * 0.5));
    const sy = f(f(P[pi + 1] - L[pi + 1]) - f(f(f(Q[ia + 1] - R[ia + 1]) + f(Q[ib + 1] - R[ib + 1])) * 0.5));

    let frct = f(f(sx * ny) - f(sy * nx));

    if (flags & 4) frct = f(frct * F_0_1);

    if (flags & 2) {
      dist = f(dist * 1);
      frct = f(frct * F_M0_4);
      dist = f(dist + (dist < 0 ? -PHYS_PUSH_BIAS : +PHYS_PUSH_BIAS));
      P[pi] = f(P[pi] + f(f(-nx * dist) + f(ny * frct)));
      P[pi + 1] = f(P[pi + 1] + f(f(-ny * dist) - f(nx * frct)));
      return;
    }

    if (flags & 1) {
      dist = f(dist * 1);
      frct = f(frct * F_M0_4);
      dist = f(dist + (dist < 0 ? -PHYS_PUSH_BIAS : +PHYS_PUSH_BIAS));
      Q[ia] = f(Q[ia] + f(f(nx * dist) - f(ny * frct)));
      Q[ia + 1] = f(Q[ia + 1] + f(f(ny * dist) + f(nx * frct)));
      Q[ib] = f(Q[ib] + f(f(nx * dist) - f(ny * frct)));
      Q[ib + 1] = f(Q[ib + 1] + f(f(ny * dist) + f(nx * frct)));
      return;
    }

    dist = f(dist * 0.5);
    frct = f(frct * F_M0_2);
    dist = f(dist + (dist < 0 ? -PHYS_PUSH_BIAS : +PHYS_PUSH_BIAS));
    P[pi] = f(P[pi] + f(f(-nx * dist) + f(ny * frct)));
    P[pi + 1] = f(P[pi + 1] + f(f(-ny * dist) - f(nx * frct)));
    Q[ia] = f(Q[ia] + f(f(nx * dist) - f(ny * frct)));
    Q[ia + 1] = f(Q[ia + 1] + f(f(ny * dist) + f(nx * frct)));
    Q[ib] = f(Q[ib] + f(f(nx * dist) - f(ny * frct)));
    Q[ib + 1] = f(Q[ib + 1] + f(f(ny * dist) + f(nx * frct)));
  }

  // phys_ccd_point_line(): continuous point-versus-moving-segment test over the last step; pushes on contact.
  static ccdPointLine(P, L, pi, Q, R, ia, ib, flags) {
    let pax = f(L[pi] - R[ia]);
    let pay = f(L[pi + 1] - R[ia + 1]);
    const bay = f(R[ib] - R[ia]);
    const bax = -f(R[ib + 1] - R[ia + 1]);
    const ppaax = f(f(P[pi] - L[pi]) - f(Q[ia] - R[ia]));
    const ppaay = f(f(P[pi + 1] - L[pi + 1]) - f(Q[ia + 1] - R[ia + 1]));
    const bbaay = f(f(Q[ib] - R[ib]) - f(Q[ia] - R[ia]));
    const bbaax = -f(f(Q[ib + 1] - R[ib + 1]) - f(Q[ia + 1] - R[ia + 1]));

    const a = f(f(ppaax * bbaax) + f(ppaay * bbaay));
    const b = f(f(f(f(pax * bbaax) + f(pay * bbaay)) + f(bax * ppaax)) + f(bay * ppaay));
    const c = f(f(pax * bax) + f(pay * bay));
    let d, t;

    if (Math.abs(a) > PHYS_EPS) {
      d = f(f(b * b) - f(f(4 * a) * c));
      if (d < 0) return 0;
      d = f(Math.sqrt(d));
      const t1 = f(f(-b + d) / f(2 * a));
      const t2 = f(f(-b - d) / f(2 * a));
      if (t1 >= 0 && t1 <= 1) {
        if (t2 >= 0 && t2 <= 1) return 0;
        t = t1;
      } else if (t2 >= 0 && t2 <= 1) t = t2;
      else return 0;
    } else if (Math.abs(b) > PHYS_EPS) {
      t = f(-c / b);
      if (t < 0 || t > 1) return 0;
    } else return 0;

    if (Number.isNaN(t)) return 0;

    const nptx = f(L[pi] + f(f(P[pi] - L[pi]) * t));
    const npty = f(L[pi + 1] + f(f(P[pi + 1] - L[pi + 1]) * t));
    const nax = f(R[ia] + f(f(Q[ia] - R[ia]) * t));
    const nay = f(R[ia + 1] + f(f(Q[ia + 1] - R[ia + 1]) * t));
    const nbx = f(R[ib] + f(f(Q[ib] - R[ib]) * t));
    const nby = f(R[ib + 1] + f(f(Q[ib + 1] - R[ib + 1]) * t));

    const nx = f(nbx - nax);
    const ny = f(nby - nay);
    pax = f(nptx - nax);
    pay = f(npty - nay);
    d = f(f(pax * nx) + f(pay * ny));
    const pbx = f(nptx - nbx);
    const pby = f(npty - nby);
    d = f(d * f(f(pbx * nx) + f(pby * ny)));

    if (d > 0) return 0;

    CaphPhysics.pushPointLine(P, L, pi, Q, R, ia, ib, flags);
    return 1;
  }

  // phys_collise_fly(): an object pushes the flying object it overlaps with its own mean velocity.
  colliseFly(cx, fly) {
    const pts = fly.pts;
    const cPts = cx.pts;
    const cLst = cx.last;
    const minx = cx.bminx < fly.bminx ? fly.bminx : f(cx.bminx - 1);
    const miny = cx.bminy < fly.bminy ? fly.bminy : f(cx.bminy - 1);
    const maxx = cx.bmaxx > fly.bmaxx ? fly.bmaxx : f(cx.bmaxx + 1);
    const maxy = cx.bmaxy > fly.bmaxy ? fly.bmaxy : f(cx.bmaxy + 1);
    let fx = 0, fy = 0, n = 1;

    for (let i = 0; i < 2 * cx.pt; i += 2) {
      if (pointTest(minx, miny, maxx, maxy, cPts[i], cPts[i + 1])) {
        fx = f(fx + f(cPts[i] - cLst[i]));
        fy = f(fy + f(cPts[i + 1] - cLst[i + 1]));
        ++n;
      }
    }
    fx = f(fx * f(0.25 / n));
    fy = f(fy * f(0.25 / n));

    for (let i = 0; i < 2 * fly.pt; i += 2) {
      if (pointTest(minx, miny, maxx, maxy, pts[i], pts[i + 1])) {
        pts[i] = f(pts[i] + fx);
        pts[i + 1] = f(pts[i + 1] + fy);
      }
    }
  }

  // phys_collise(): all point-versus-segment tests between two objects, both ways.
  collise(cx, px) {
    const lst = cx.last, pts = cx.pts, lns = cx.lns, pt = cx.pt;
    const pLst = px.last, pPts = px.pts, pLns = px.lns, pPt = px.pt;
    const cT = cx.trts, pT = px.trts;

    const flags =
      (cx.flags & CONCAVE_CONST ? 1 : 0) |
      (px.flags & CONCAVE_CONST ? 2 : 0) |
      ((cx.flags | px.flags) & CONCAVE_SOFT ? 4 : 0);
    const flagsSwp = (flags & 4) | ((flags & 1) << 1) | ((flags & 2) >> 1);

    const minx = cx.bminx < px.bminx ? px.bminx : f(cx.bminx - 1);
    const miny = cx.bminy < px.bminy ? px.bminy : f(cx.bminy - 1);
    const maxx = cx.bmaxx > px.bmaxx ? px.bmaxx : f(cx.bmaxx + 1);
    const maxy = cx.bmaxy > px.bmaxy ? px.bmaxy : f(cx.bmaxy + 1);

    for (let i = 0; i < pt; ++i) {
      cT[i] =
        pointTest(minx, miny, maxx, maxy, pts[2 * i], pts[2 * i + 1]) |
        pointTest(minx, miny, maxx, maxy, lst[2 * i], lst[2 * i + 1]);
    }
    for (let i = 1; i < pt; ++i) {
      cT[i] |=
        lineTest(minx, miny, maxx, maxy, pts[2 * i - 2], pts[2 * i - 1], pts[2 * i], pts[2 * i + 1]) |
        lineTest(minx, miny, maxx, maxy, lst[2 * i - 2], lst[2 * i - 1], lst[2 * i], lst[2 * i + 1]);
    }
    for (let i = 0; i < pPt; ++i) {
      pT[i] =
        pointTest(minx, miny, maxx, maxy, pPts[2 * i], pPts[2 * i + 1]) |
        pointTest(minx, miny, maxx, maxy, pLst[2 * i], pLst[2 * i + 1]);
    }
    for (let i = 1; i < pPt; ++i) {
      pT[i] |=
        lineTest(minx, miny, maxx, maxy, pPts[2 * i - 2], pPts[2 * i - 1], pPts[2 * i], pPts[2 * i + 1]) |
        lineTest(minx, miny, maxx, maxy, pLst[2 * i - 2], pLst[2 * i - 1], pLst[2 * i], pLst[2 * i + 1]);
    }

    const ccd = CaphPhysics.ccdPointLine;

    // Points of cx against the segments of px.
    if (px.flags & CONCAVE_FLAG_TEARABLE) {
      for (let i = 0; i < pt; ++i) {
        if (!(cT[i] & 1)) continue;
        for (let j = 1; j < pPt; ++j) {
          if (pLns[j - 1].torn()) continue;
          if (!(pT[j] & 2)) continue;
          this.globCd += ccd(pts, lst, 2 * i, pPts, pLst, 2 * (j - 1), 2 * j, flags);
        }
      }
      // For loops
      if (px.flags & CONCAVE_FLAG_LOOP && !pLns[pPt - 1].torn()) {
        for (let i = 0; i < pt; ++i) {
          if (!(cT[i] & 1)) continue;
          this.globCd += ccd(pts, lst, 2 * i, pPts, pLst, 0, 2 * (pPt - 1), flags);
        }
      }
    } else {
      for (let i = 0; i < pt; ++i) {
        if (!(cT[i] & 1)) continue;
        for (let j = 1; j < pPt; ++j) {
          if (!(pT[j] & 2)) continue;
          this.globCd += ccd(pts, lst, 2 * i, pPts, pLst, 2 * (j - 1), 2 * j, flags);
        }
      }
    }

    // Points of px against the segments of cx.
    if (cx.flags & CONCAVE_FLAG_TEARABLE) {
      for (let i = 0; i < pPt; ++i) {
        if (!(pT[i] & 1)) continue;
        for (let j = 1; j < pt; ++j) {
          if (lns[j - 1].torn()) continue;
          if (!(cT[j] & 2)) continue;
          this.globCd += ccd(pPts, pLst, 2 * i, pts, lst, 2 * (j - 1), 2 * j, flagsSwp);
        }
      }
      // For loops
      if (cx.flags & CONCAVE_FLAG_LOOP && !lns[pt - 1].torn()) {
        for (let i = 0; i < pPt; ++i) {
          if (!(pT[i] & 1)) continue;
          this.globCd += ccd(pPts, pLst, 2 * i, pts, lst, 0, 2 * (pt - 1), flagsSwp);
        }
      }
    } else {
      for (let i = 0; i < pPt; ++i) {
        if (!(pT[i] & 1)) continue;
        for (let j = 1; j < pt; ++j) {
          if (!(cT[j] & 2)) continue;
          this.globCd += ccd(pPts, pLst, 2 * i, pts, lst, 2 * (j - 1), 2 * j, flagsSwp);
        }
      }
    }
  }

  // phys_collise_all(): <cx> against every object after it in the list, up to the head.
  colliseAll(cx) {
    let curr = cx.next;
    while (curr !== this.all) {
      do {
        if (curr.flags & CONCAVE_PHANTOM) break;
        if (curr.flags & CONCAVE_CONST && cx.flags & CONCAVE_CONST) break;
        if (curr.flags & CONCAVE_SOFT && cx.flags & CONCAVE_SOFT) break;
        if ((curr.flags & CONCAVE_FLAG_BKGROUND) ^ (cx.flags & CONCAVE_FLAG_BKGROUND)) break;
        if (!CaphPhysics.bboxIntersect(cx, curr)) break;
        if (!(cx.flags & CONCAVE_FLY) && curr.flags & CONCAVE_FLY) {
          this.colliseFly(cx, curr);
          break; // "continue" inside the C do { } while (0) leaves it too
        }
        const flags = cx.flags | curr.flags;
        if (flags & CONCAVE_FLY) {
          if ((flags & PLAY_MASK) !== PLAY_MASK) break;
        }
        const cdsv = this.globCd;
        this.collise(cx, curr);
        if (this.globCd > cdsv) {
          if (!(cx.flags & CONCAVE_CONST)) this.bbox(cx);
          if (!(curr.flags & CONCAVE_CONST)) this.bbox(curr);
          // Play-end condition: the red (player) and green (target) objects touched.
          if ((flags & PLAY_MASK) === PLAY_MASK) {
            this.playCond = 1;
            cx.flags &= ~CONCAVE_TYPE_MASK;
            cx.flags |= CONCAVE_FLY;
            cx.ln = 0;
            curr.flags &= ~CONCAVE_TYPE_MASK;
            curr.flags |= CONCAVE_FLY;
            curr.ln = 0;
          }
        }
        // eslint-disable-next-line no-constant-condition -- the C code's do { ... break; ... } while (0), kept as is
      } while (false);
      curr = curr.next;
    }
  }

  // phys_open()
  open() {
    this.all = null;
    this.adt = 0;
    this.globLns = new Array(GLOB_LINKS_MAX);
    this.globLn = 0;
    this.globPick = 0;
  }

  // phys_close()
  close() {
    this.freeAll();
  }

  // phys_fail_check(): the player or the target left the map and no object carries both flags any more.
  failCheck(flags) {
    if (!(flags & PLAY_MASK)) return;
    let curr = this.all;
    if (!curr) {
      this.failCond = 1;
      return;
    }
    let acc = 0;
    do {
      acc |= curr.flags;
      if ((acc & PLAY_MASK) === PLAY_MASK) return;
      curr = curr.next;
    } while (curr !== this.all);
    this.failCond = 1;
  }

  // phys_update_all(): one simulation step of 1/128 s.
  updateAll() {
    let curr = this.all;
    if (!curr) return;

    // Verlet integration
    do {
      if (!(curr.flags & CONCAVE_CONST) && !(curr.flags & CONCAVE_PHANTOM)) {
        if (curr.flags & CONCAVE_FLY) this.fly(curr);
        else this.verlet(curr);
      }
      curr = curr.next;
    } while (curr !== this.all);

    // Links and joints
    for (let it = 0; it < PHYS_LINK_PASSES; ++it) {
      curr = this.all;
      do {
        if (!(curr.flags & CONCAVE_CONST) && !(curr.flags & CONCAVE_PHANTOM)) this.links(curr);
        curr = curr.next;
      } while (curr !== this.all);
    }

    // Joint for pick object
    if (this.globPick) {
      this.globPickObj.pts[2 * this.globPickPoint] = this.globPickDstX;
      this.globPickObj.pts[2 * this.globPickPoint + 1] = this.globPickDstY;
    }

    // Calculate bounding boxes; objects that left the map are wrapped (flying) or removed.
    curr = this.all;
    do {
      const next = curr.next;
      if (!(curr.flags & CONCAVE_PHANTOM)) {
        this.bbox(curr);
        if (this.bboxAway(curr)) {
          if (curr.flags & CONCAVE_FLY) {
            this.reverse(curr);
            this.bbox(curr);
          } else {
            if (curr === this.globRmHold) this.globRmHold = curr.next;
            const flags = curr.flags;
            this.removeLinks(curr);
            this.remove(curr);
            this.failCheck(flags);
            if (!this.all) return;
          }
        }
      }
      curr = next;
    } while (curr !== this.all);

    // Collision detection
    let it = PHYS_CCD_PASSES_MAX;
    this.tracePasses = 0;
    do {
      curr = this.all;
      this.globCd = 0;
      do {
        if (!(curr.flags & CONCAVE_PHANTOM)) this.colliseAll(curr);
        curr = curr.next;
      } while (curr !== this.all);
      this.traceCd[this.tracePasses++] = this.globCd;
      --it;
    } while (this.globCd && it);
  }

  // phys_update(): fixed 1/128 s steps from an accumulator capped at four steps. <dt> is in seconds, a float.
  update(dt) {
    dt = f(dt); // the C parameter is a float: a JavaScript caller may pass a double
    this.adt = f(this.adt + dt);
    this.time = f(this.time + dt);
    this.globPaintAdt = f(this.globPaintAdt + dt);

    // Boundary for prevent stalls
    if (this.adt > F_4_DELTA) this.adt = F_4_DELTA;

    let steps = 0;
    while (this.adt > PHYS_DELTA) {
      this.updateAll();
      this.adt = f(this.adt - PHYS_DELTA);
      steps++;
    }

    // Paint counter
    while (this.globPaintAdt > GLOB_PAINT_DELTA) {
      ++this.globPaintLim;
      this.globPaintAdt = f(this.globPaintAdt - GLOB_PAINT_DELTA);
    }
    return steps;
  }

  // phys_draw_paint_all(): restart the stroke-by-stroke appearance of the level.
  drawPaintAll() {
    this.globPaintAdt = 0;
    this.globPaintLim = 0;
  }

  // phys_draw_paint_flush(): show everything at once.
  drawPaintFlush() {
    this.globPaintLim = 99999;
  }

  // phys_draw() + phys_draw_concave(), as data: [{flags, color, segments: [[x1, y1, x2, y2], ...]}], in drawing
  // order (from the head backwards through ->prev), with the paint counter applied.
  drawList() {
    const out = [];
    let curr = this.all;
    if (!curr) return out;
    this.globPaintIt = 0;
    do {
      out.push(this.drawConcave(curr));
      curr = curr.prev;
    } while (curr !== this.all);
    return out;
  }

  drawConcave(cx) {
    const color = concaveColor(cx.flags);
    const segments = [];
    let pt = cx.pt;
    this.globPaintIt += pt - 1;
    if (this.globPaintIt > this.globPaintLim) pt -= this.globPaintIt - this.globPaintLim;
    if (cx.flags & CONCAVE_FLAG_TEARABLE) {
      let n = pt - 1;
      if (cx.flags & CONCAVE_FLAG_LOOP) n += 1;
      for (let i = 0; i < n; ++i) {
        const l = cx.lns[i];
        segments.push([l.bo.pts[2 * l.bi], l.bo.pts[2 * l.bi + 1], l.eo.pts[2 * l.ei], l.eo.pts[2 * l.ei + 1]]);
      }
    } else {
      for (let i = 1; i < pt; ++i) {
        segments.push([cx.pts[2 * i - 2], cx.pts[2 * i - 1], cx.pts[2 * i], cx.pts[2 * i + 1]]);
      }
    }
    return { object: cx, flags: cx.flags, color, segments };
  }

  // phys_dist_point()
  static distPoint(cx, px, py) {
    for (let i = 0; i < cx.pt; ++i) {
      const x = f(cx.pts[2 * i] - px);
      const y = f(cx.pts[2 * i + 1] - py);
      const dist = f(Math.sqrt(f(f(x * x) + f(y * y))));
      if (dist < GLOB_PICK_AREA) return i;
    }
    return -1;
  }

  // phys_pick(): editor mode, grab the nearest point (the last object in list order wins).
  pick(px, py) {
    let curr = this.all;
    if (!curr) return;
    do {
      if (!(curr.flags & CONCAVE_CONST)) {
        const ret = CaphPhysics.distPoint(curr, px, py);
        if (ret >= 0) {
          this.globPickObj = curr;
          this.globPickPoint = ret;
          this.globPick = 1;
        }
      }
      curr = curr.next;
    } while (curr !== this.all);
  }

  // phys_pick_move()
  pickMove(px, py) {
    this.globPickDstX = f(px);
    this.globPickDstY = f(py);
  }

  // phys_pick_detach()
  pickDetach() {
    this.globPick = 0;
  }
}
