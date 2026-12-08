// SPDX-FileCopyrightText: 2009 Roman Belov (original C loader, src/maps.c of Caph 1.1)
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors (JavaScript translation)
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The historical Caph 1.1 map format (share/caph/maps/*.map) and level list (maps.list), read the way maps.c reads
// them with fscanf. The files are used as they are: there is no derived format.
//
//   # caph map                       first line, skipped up to the newline
//   display <w> <h>                  map size in map units (all 25 maps: 1024 768)
//   object <flags %x> <n %i> <x y>*n <last x, last y>*n      one per object, in list order (see loadMap)
//   ...
//   links <n %i> (<obj> <pt> <obj> <pt> <dist %f> <wght %f>)*n  one section per object, same order
//   ...
//   end
//
// Point references in links are "object number, point number"; object number k is the k-th object after the list
// head (get_object_by_number), which makes the number of the first object in the file equal to <objects - 1>.

import { Link } from "./phys.mjs";

const f = Math.fround;

// ---------------------------------------------------------------------------------------------------------------
// Exact decimal to float32 conversion (what glibc's strtof does for fscanf "%f"): correctly rounded, ties to even.
// Math.fround(parseFloat(s)) rounds twice (to double, then to float) and can differ in rare cases, so the candidate it
// gives is checked against the exact decimal value with BigInt arithmetic.

function decimalParts(s) {
  const m = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(s);
  if (!m || (m[2] === "" && (m[3] ?? "") === "")) return null;
  const digits = (m[2] + (m[3] ?? "")).replace(/^0+/, "") || "0";
  const exp10 = (m[4] ? parseInt(m[4], 10) : 0) - (m[3] ?? "").length;
  return { neg: m[1] === "-", n: BigInt(digits), exp10 };
}

// A finite double as an exact dyadic rational m * 2^e (m a BigInt).
function dyadic(x) {
  const buf = new DataView(new ArrayBuffer(8));
  buf.setFloat64(0, x);
  const hi = buf.getUint32(0), lo = buf.getUint32(4);
  const expBits = (hi >>> 20) & 0x7ff;
  let mant = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo);
  let e;
  if (expBits === 0) e = -1074;
  else {
    mant |= 1n << 52n;
    e = expBits - 1075;
  }
  return { m: mant, e };
}

// Compares |decimal| with a non-negative double: -1, 0, 1.
function compareDecimal(n, exp10, x) {
  const { m, e } = dyadic(x);
  // n * 10^exp10  vs  m * 2^e
  let left = n, right = m;
  if (exp10 >= 0) left *= 10n ** BigInt(exp10);
  else right *= 10n ** BigInt(-exp10);
  if (e >= 0) right <<= BigInt(e);
  else left <<= BigInt(-e);
  return left < right ? -1 : left > right ? 1 : 0;
}

function nextFloat32(x, dir) {
  const b = new DataView(new ArrayBuffer(4));
  b.setFloat32(0, x);
  let u = b.getUint32(0);
  if (x === 0) u = dir > 0 ? 1 : 0x80000001;
  else if ((x > 0) === (dir > 0)) u += 1;
  else u -= 1;
  b.setUint32(0, u >>> 0);
  return b.getFloat32(0);
}

function isEvenFloat32(x) {
  const b = new DataView(new ArrayBuffer(4));
  b.setFloat32(0, x);
  return (b.getUint32(0) & 1) === 0;
}

export function strtof(s) {
  const lower = s.toLowerCase();
  if (/^[+-]?(inf|infinity)$/.test(lower)) return lower[0] === "-" ? -Infinity : Infinity;
  if (/^[+-]?nan/.test(lower)) return NaN;
  const p = decimalParts(s);
  if (!p) throw new Error(`not a decimal number: ${s}`);
  if (p.n === 0n) return p.neg ? -0 : 0;
  // Work on the magnitude, choose among the candidate and its two neighbours.
  let g = Math.abs(f(parseFloat(s)));
  for (;;) {
    const up = nextFloat32(g, 1);
    const down = g === 0 ? 0 : nextFloat32(g, -1);
    const midUp = (g + up) / 2; // exact in double
    const midDown = (g + down) / 2;
    const cu = compareDecimal(p.n, p.exp10, midUp);
    if (cu > 0 || (cu === 0 && !isEvenFloat32(g))) { g = up; continue; }
    if (g !== 0) {
      const cd = compareDecimal(p.n, p.exp10, midDown);
      if (cd < 0 || (cd === 0 && !isEvenFloat32(g))) { g = down; continue; }
    }
    break;
  }
  return p.neg ? -g : g;
}

// fscanf "%i": optional sign, then 0x hexadecimal, 0 octal or decimal.
export function scanInt(s) {
  const m = /^([+-]?)(0[xX][0-9a-fA-F]+|0[0-7]*|[1-9][0-9]*)$/.exec(s);
  if (!m) throw new Error(`not an integer: ${s}`);
  const body = m[2];
  let v;
  if (/^0[xX]/.test(body)) v = parseInt(body.slice(2), 16);
  else if (body.length > 1 && body[0] === "0") v = parseInt(body, 8);
  else v = parseInt(body, 10);
  return m[1] === "-" ? -v : v;
}

// fscanf "%x" into an int.
export function scanHex(s) {
  const m = /^([+-]?)(?:0[xX])?([0-9a-fA-F]+)$/.exec(s);
  if (!m) throw new Error(`not a hexadecimal number: ${s}`);
  const v = parseInt(m[2], 16) | 0;
  return m[1] === "-" ? -v | 0 : v;
}

// ---------------------------------------------------------------------------------------------------------------

// maps_list_load(): one name per line, cut at the first space or newline.
export function parseMapList(text) {
  const names = [];
  for (const line of text.split("\n")) {
    if (line === "") continue;
    const cut = line.search(/[ \n]/);
    names.push(cut < 0 ? line : line.slice(0, cut));
  }
  return names;
}

// Parses a map file into plain data, without touching any engine. Floats are float32 values.
export function parseMap(text) {
  const nl = text.indexOf("\n");
  if (nl < 0) throw new Error("unexpected EOF in the header line");
  const header = text.slice(0, nl);
  const toks = text.slice(nl + 1).split(/[ \t\n\r\v\f]+/).filter((t) => t !== "");
  let k = 0;
  const next = () => {
    if (k >= toks.length) throw new Error("unexpected end of map file");
    return toks[k++];
  };

  if (next() !== "display") throw new Error("invalid map file: no display line");
  const width = scanInt(next());
  const height = scanInt(next());
  if (width < 320 || height < 240) throw new Error("invalid map file: display too small");

  const objects = [];
  let id = next();
  while (id === "object") {
    const flags = scanHex(next());
    const n = scanInt(next());
    const pts = new Float32Array(2 * n);
    const last = new Float32Array(2 * n);
    for (let i = 0; i < 2 * n; i++) pts[i] = strtof(next());
    for (let i = 0; i < 2 * n; i++) last[i] = strtof(next());
    objects.push({ flags, pts, last });
    id = next();
  }
  if (id !== "links") throw new Error("invalid map file: links section expected");

  const links = [];
  let weightDigits = null;
  for (let o = 0; o < objects.length; o++) {
    if (o > 0 && next() !== "links") throw new Error("invalid map file: links section expected");
    const n = scanInt(next());
    const list = [];
    for (let i = 0; i < n; i++) {
      const bo = scanInt(next());
      const bi = scanInt(next());
      const eo = scanInt(next());
      const ei = scanInt(next());
      const dist = strtof(next());
      const wtok = next();
      const wght = strtof(wtok);
      weightDigits ??= wtok.includes(".") ? wtok.length - wtok.indexOf(".") - 1 : 0;
      list.push({ bo, bi, eo, ei, dist, wght });
    }
    links.push(list);
  }
  const trailer = toks.slice(k);
  // Two layouts exist among the historical maps (docs/m1/LEVEL-INVENTORY.csv, "save_format"): A, maps of 2009 converted by
  // the sed script share/caph/conv ("display 1024 768" with no space before the newline, link weights with 8
  // decimals), and B, what maps_save() writes ("display W H " and weights with 2 decimals). Both are recorded so
  // that serializeMap() gives back the same bytes.
  const second = text.slice(nl + 1, text.indexOf("\n", nl + 1) + 1);
  const displayLine = /^display /.test(second) ? second : null;
  return { header, width, height, objects, links, trailer, displayLine, weightDigits };
}

// printf("%<width>.<digits>f") of a float, exact: the binary value is rounded to <digits> decimals with ties to even,
// as glibc does in the default rounding mode.
export function formatFixed(x, digits, width = 0) {
  let s;
  if (!Number.isFinite(x)) s = Number.isNaN(x) ? "nan" : x < 0 ? "-inf" : "inf";
  else {
    const neg = x < 0 || Object.is(x, -0);
    const { m, e } = dyadic(Math.abs(x));
    // value = m * 2^e; scaled = value * 10^digits, rounded half to even.
    let num = m * 10n ** BigInt(digits), den = 1n;
    if (e >= 0) num <<= BigInt(e);
    else den <<= BigInt(-e);
    let q = num / den;
    const r2 = (num % den) * 2n;
    if (r2 > den || (r2 === den && q % 2n === 1n)) q += 1n;
    const str = q.toString().padStart(digits + 1, "0");
    const int = str.slice(0, str.length - digits);
    const frac = str.slice(str.length - digits);
    s = (neg ? "-" : "") + int + (digits > 0 ? "." + frac : "");
  }
  return s.padStart(width, " ");
}

// maps_save(), from parsed data: writes a map in the exact layout of the editor's K key. For the 25 historical maps
// serializeMap(parseMap(text)) === text, which shows that parsing loses nothing (test/maps.test.mjs).
export function serializeMap(map) {
  const out = [`${map.header}\n`, map.displayLine ?? `display ${map.width} ${map.height} \n`];
  for (const o of map.objects) {
    let line = `object ${(o.flags >>> 0).toString(16).padStart(8, "0")} ${o.pts.length / 2} `;
    for (let i = 0; i < o.pts.length; i += 2) line += `${formatFixed(o.pts[i], 8, 4)} ${formatFixed(o.pts[i + 1], 8, 4)} `;
    for (let i = 0; i < o.last.length; i += 2) line += `${formatFixed(o.last[i], 8, 4)} ${formatFixed(o.last[i + 1], 8, 4)} `;
    out.push(line + "\n");
  }
  for (const list of map.links) {
    let line = `links ${list.length} `;
    const wd = map.weightDigits ?? 2;
    for (const l of list) line += `${l.bo} ${l.bi} ${l.eo} ${l.ei} ${formatFixed(l.dist, 8, 4)} ${formatFixed(l.wght, wd, 1)} `;
    out.push(line + "\n");
  }
  out.push(`${map.trailer.join(" ")} \n`);
  return out.join("");
}

// load_map(): builds the parsed map into a CaphPhysics engine. Returns the objects in file order.
export function loadMap(phys, map) {
  phys.freeAll();
  phys.mapW = map.width;
  phys.mapH = map.height;

  const created = [];
  for (const o of map.objects) {
    const cx = phys.alloc(o.pts.length / 2);
    cx.flags = o.flags;
    cx.pts.set(o.pts);
    cx.last.set(o.last);
    phys.attach(cx);
    created.push(cx);
  }

  // get_object_by_number(): the n-th object after the head.
  const byNumber = (n) => {
    let curr = phys.getAll();
    if (!curr) return null;
    curr = curr.next;
    for (let i = 0; i < n; ++i) curr = curr.next;
    return curr;
  };

  // Links sections are read for <all>, then following ->prev, i.e. in file order.
  let curr = phys.getAll();
  const end = curr;
  let section = 0;
  for (;;) {
    const list = map.links[section++];
    curr.ln = list.length;
    if (list.length > 0) {
      curr.lns = list.map((l) => new Link(byNumber(l.bo), l.bi, byNumber(l.eo), l.ei, l.dist, l.wght));
    }
    curr = curr.prev;
    if (curr === end) break;
  }

  phys.pickDetach();
  phys.removeHold();
  phys.playCond = 0;
  phys.failCond = 0;
  phys.drawPaintAll();
  return created;
}
