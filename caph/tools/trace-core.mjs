// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The JavaScript side of the trace format of tools/oracle/harness.c, with no Node.js dependency so that the
// diagnostic page (diagnostic/) records exactly what the parity tests compare. One JSON object per line:
//
//   {i, c, t, play, fail, rand, map:[w,h], h, ev, [cd], o:[{id, f, n, ln, [p, l], [k]}]}
//
//   i     index of the scenario command that produced the line     c   its name
//   t     tick (one phys_update_all() of 1/128 s, or one game frame for "frame")
//   rand  rand() calls so far (only phys_fly() calls it)            h   FNV-1a hash of the whole engine state
//   ev    events since the previous line: ["ins", id], ["del", id], ["tear", id, link]
//   cd    contacts resolved in each collision pass of the last step (instrumented builds)
//   o     objects in list order: id (creation order), flags (hex), point count, link count, and the coordinates as
//         hexadecimal float32 bit patterns: p current, l previous (always for moving objects, for all objects on
//         creation lines and "dump"), k links [object, point, object, point, rest length, weight] on those lines

import { CONCAVE_CONST, CONCAVE_PHANTOM, CaphPhysics, PHYS_DELTA } from "../public/src/phys.mjs";
import { GlibcRandom } from "../public/src/rand.mjs";
import { loadMap, parseMap } from "../public/src/maps.mjs";

const u32 = new Uint32Array(1);
const f32 = new Float32Array(u32.buffer);

export function fbits(x) {
  f32[0] = x;
  return u32[0];
}

export function bitsf(u) {
  u32[0] = u;
  return f32[0];
}

const hex8 = (u) => (u >>> 0).toString(16).padStart(8, "0");

function fnv(h, w) {
  for (let k = 0; k < 4; k++) {
    h ^= (w >>> (8 * k)) & 0xff;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function hexFloats(arr) {
  let s = "";
  for (let i = 0; i < arr.length; i++) s += hex8(fbits(arr[i]));
  return s;
}

// An engine with the harness's set-up (glibc rand() seeded with 1, a 1024 x 768 world, the accumulator primed with
// one PHYS_DELTA) and a recorder of trace lines. Every method is one harness command.
export class Tracer {
  constructor({ instrumented = true } = {}) {
    this.instrumented = instrumented;
    this.rng = new GlibcRandom(1);
    this.phys = new CaphPhysics({ rng: this.rng });
    this.phys.mapW = 1024;
    this.phys.mapH = 768;
    this.phys.update(PHYS_DELTA); // prime the accumulator, as the harness does
    this.tab = []; // {cx, id, lnPrev, tornPrev}
    this.nextId = 0;
    this.cmdIndex = 0;
    this.tick = 0;
    this.mapText = null;
    this.ev = [];
    this.lines = [];
  }

  trackLinks(e, emit) {
    const cx = e.cx;
    if (cx.ln !== e.lnPrev) {
      e.tornPrev = new Uint8Array(Math.max(cx.ln, 1));
      for (let i = 0; i < cx.ln; i++) e.tornPrev[i] = cx.lns[i].torn() ? 1 : 0;
      e.lnPrev = cx.ln;
      return;
    }
    for (let i = 0; i < cx.ln; i++) {
      const t = cx.lns[i].torn() ? 1 : 0;
      if (t && !e.tornPrev[i] && emit) this.ev.push(["tear", e.id, i]);
      e.tornPrev[i] = t;
    }
  }

  tabAdd(cx) {
    const e = { cx, id: this.nextId++, lnPrev: -1, tornPrev: null };
    this.tab.push(e);
    this.trackLinks(e, false);
    return e;
  }

  tabReset() {
    this.tab.length = 0;
    this.nextId = 0;
  }

  inList(cx) {
    const all = this.phys.getAll();
    if (!all) return false;
    let c = all;
    do {
      if (c === cx) return true;
      c = c.next;
    } while (c !== all);
    return false;
  }

  tabSync(emit) {
    for (let i = 0; i < this.tab.length; ) {
      if (!this.inList(this.tab[i].cx)) {
        if (emit) this.ev.push(["del", this.tab[i].id]);
        this.tab.splice(i, 1);
      } else i++;
    }
    for (const e of this.tab) this.trackLinks(e, emit);
  }

  idOf(cx) {
    const e = this.tab.find((t) => t.cx === cx);
    return e ? e.id : -1;
  }

  stateHash() {
    const phys = this.phys;
    let h = 2166136261;
    h = fnv(h, phys.playCond);
    h = fnv(h, phys.failCond);
    const all = phys.getAll();
    if (!all) return h;
    let c = all;
    do {
      h = fnv(h, this.idOf(c) >>> 0);
      h = fnv(h, c.flags >>> 0);
      h = fnv(h, c.pt);
      h = fnv(h, c.ln >>> 0);
      for (let i = 0; i < c.pt; i++) {
        h = fnv(h, fbits(c.pts[2 * i]));
        h = fnv(h, fbits(c.pts[2 * i + 1]));
        h = fnv(h, fbits(c.last[2 * i]));
        h = fnv(h, fbits(c.last[2 * i + 1]));
      }
      for (let i = 0; i < c.ln; i++) {
        h = fnv(h, fbits(c.lns[i].dist));
        h = fnv(h, fbits(c.lns[i].wght));
        h = fnv(h, c.lns[i].torn() ? 1 : 0);
      }
      c = c.next;
    } while (c !== all);
    return h;
  }

  record(cmd, full) {
    const phys = this.phys;
    this.tabSync(true);
    const line = {
      i: this.cmdIndex,
      c: cmd,
      t: this.tick,
      play: phys.playCond,
      fail: phys.failCond,
      rand: phys.randCalls,
      map: [phys.mapW, phys.mapH],
      h: hex8(this.stateHash()),
      ev: this.ev,
    };
    if (this.instrumented) line.cd = Array.from(phys.traceCd.slice(0, phys.tracePasses));
    const o = [];
    const all = phys.getAll();
    if (all) {
      let c = all;
      do {
        const obj = { id: this.idOf(c), f: hex8(c.flags), n: c.pt, ln: c.ln };
        const dyn = !(c.flags & (CONCAVE_CONST | CONCAVE_PHANTOM));
        if (dyn || full) {
          obj.p = hexFloats(c.pts);
          obj.l = hexFloats(c.last);
        }
        if (full) {
          obj.k = [];
          for (let i = 0; i < c.ln; i++) {
            const l = c.lns[i];
            obj.k.push([this.idOf(l.bo), l.bi, this.idOf(l.eo), l.ei, hex8(fbits(l.dist)), hex8(fbits(l.wght))]);
          }
        }
        o.push(obj);
        c = c.next;
      } while (c !== all);
    }
    line.o = o;
    this.lines.push(line);
    this.ev = [];
    return line;
  }

  // Object identities after a load: the harness numbers the objects in file order, which is the list read backwards.
  rebuildAfterLoad() {
    this.tabReset();
    const all = this.phys.getAll();
    if (!all) return;
    let c = all;
    do {
      this.tabAdd(c);
      c = c.prev;
    } while (c !== all);
  }

  loadText(text) {
    loadMap(this.phys, parseMap(text));
    this.rebuildAfterLoad();
  }

  // --- harness commands ---

  seed(n) {
    ++this.cmdIndex;
    this.rng.srand(n >>> 0);
  }

  empty(w, h) {
    ++this.cmdIndex;
    this.phys.freeAll();
    this.tabReset();
    this.phys.mapW = w;
    this.phys.mapH = h;
    return this.record("empty", true);
  }

  load(text) {
    ++this.cmdIndex;
    this.mapText = text;
    this.loadText(text);
    return this.record("load", true);
  }

  reload() {
    ++this.cmdIndex;
    this.loadText(this.mapText);
    return this.record("reload", true);
  }

  // <xy>: float32 coordinates, x0 y0 x1 y1 ...
  insert(flags, xy) {
    ++this.cmdIndex;
    this.tabSync(true);
    const cx = this.phys.alloc(xy.length / 2);
    cx.flags = flags | 0;
    cx.pts.set(xy);
    this.phys.insert(cx);
    const e = this.tabAdd(cx);
    this.ev.push(["ins", e.id]);
    return this.record("insert", true);
  }

  removeBack() {
    ++this.cmdIndex;
    this.phys.removeBack();
    return this.record("remove_back", true);
  }

  freeAll() {
    ++this.cmdIndex;
    this.phys.freeAll();
    return this.record("free_all", true);
  }

  pick(x, y, move = false) {
    ++this.cmdIndex;
    if (move) this.phys.pickMove(x, y);
    else this.phys.pick(x, y);
    return this.record(move ? "pick_move" : "pick", false);
  }

  pickDetach() {
    ++this.cmdIndex;
    this.phys.pickDetach();
    return this.record("pick_detach", false);
  }

  // <continued>: these ticks belong to the previous "step" command (same i), so that a run started from a load and
  // never paused records the same lines as the harness's single "step 1024".
  step(n = 1, { continued = false } = {}) {
    if (!continued) ++this.cmdIndex;
    for (let j = 0; j < n; j++) {
      this.phys.update(PHYS_DELTA);
      ++this.tick;
      this.record("step", false);
    }
    return this.lines.at(-1);
  }

  frame(dt) {
    ++this.cmdIndex;
    this.phys.update(dt);
    ++this.tick;
    return this.record("frame", false);
  }

  dump() {
    ++this.cmdIndex;
    return this.record("dump", true);
  }

  randProbe(n) {
    ++this.cmdIndex;
    const v = [];
    for (let j = 0; j < n; j++) v.push(this.phys.rand());
    const line = { i: this.cmdIndex, c: "rand_probe", v };
    this.lines.push(line);
    return line;
  }
}

// Runs a scenario in the harness's text format. <readMap(name)> returns the text of a map file.
export function runScenarioText(text, { readMap, instrumented = true } = {}) {
  const tr = new Tracer({ instrumented });
  const toks = text.split("\n").filter((l) => !l.startsWith("#")).join(" ").split(/\s+/).filter(Boolean);
  let k = 0;
  const next = () => toks[k++];
  const nextFloat = () => bitsf(parseInt(next(), 16));
  while (k < toks.length) {
    const op = next();
    switch (op) {
      case "seed":
        tr.seed(Number(next()));
        break;
      case "empty": {
        const w = Number(next());
        tr.empty(w, Number(next()));
        break;
      }
      case "load":
        tr.load(readMap(next()));
        break;
      case "reload":
        tr.reload();
        break;
      case "insert": {
        const flags = parseInt(next(), 16) | 0;
        const n = Number(next());
        const xy = new Float32Array(2 * n);
        for (let i = 0; i < 2 * n; i++) xy[i] = nextFloat();
        tr.insert(flags, xy);
        break;
      }
      case "remove_back":
        tr.removeBack();
        break;
      case "free_all":
        tr.freeAll();
        break;
      case "pick":
      case "pick_move": {
        const x = nextFloat();
        tr.pick(x, nextFloat(), op === "pick_move");
        break;
      }
      case "pick_detach":
        tr.pickDetach();
        break;
      case "step":
        tr.step(Number(next()));
        break;
      case "frame":
        tr.frame(nextFloat());
        break;
      case "dump":
        tr.dump();
        break;
      case "rand_probe":
        tr.randProbe(Number(next()));
        break;
      default:
        throw new Error(`unknown command ${op}`);
    }
  }
  return { lines: tr.lines, phys: tr.phys, tracer: tr };
}
