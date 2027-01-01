// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The parts of Python that the translated program (original.js) relies on and JavaScript does not give as they are.

export class PyError extends Error {
  constructor(kind, message = '') {
    super(`${kind}: ${message}`);
    this.kind = kind;
  }
}
const fail = (kind, message) => {
  throw new PyError(kind, message);
};

/** A failed `assert`: the handler stops there, as in the original. */
export const assertion = (message) => fail('AssertionError', message);

/** A set of numbers. It is walked in ascending order (the original's order comes from Python's hash table). */
export class PySet {
  constructor(items = []) {
    this.values_ = new Set(items);
  }
  get size() {
    return this.values_.size;
  }
  sorted() {
    return [...this.values_].sort((a, b) => a - b);
  }
  [Symbol.iterator]() {
    return this.sorted()[Symbol.iterator]();
  }
  has(value) {
    return this.values_.has(value);
  }
  add(value) {
    this.values_.add(value);
  }
  update(items) {
    for (const value of items) this.values_.add(value);
  }
  remove(value) {
    if (!this.values_.delete(value)) fail('KeyError', value);
  }
  pop() {
    if (!this.values_.size) fail('KeyError', 'pop from an empty set');
    const value = this.sorted()[0];
    this.values_.delete(value);
    return value;
  }
  difference(other) {
    return new PySet([...this.values_].filter((v) => !other.has(v)));
  }
  intersection(other) {
    return new PySet([...this.values_].filter((v) => other.has(v)));
  }
}

class Keywords {}

const isTuple = (x) => Array.isArray(x) && x.tup === true;

export function t(value) {
  if (value === null || value === undefined || value === false || value === 0 || value === '') return false;
  if (Array.isArray(value)) return value.length > 0;
  if (value instanceof PySet || value instanceof Map) return value.size > 0;
  return true;
}

export function eq(a, b) {
  if (a === b) return true;
  if (a === null || a === undefined) return b === null || b === undefined;
  // As in Python, True and False are also 1 and 0.
  if (typeof a === 'boolean') return Number(a) === b;
  if (typeof b === 'boolean') return a === Number(b);
  if (typeof a !== 'object') return false;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => eq(x, b[i]));
  if (a instanceof PySet) return b instanceof PySet && a.size === b.size && [...a.values_].every((x) => b.has(x));
  return false;
}

export function has(container, value) {
  if (typeof container === 'string') return container.includes(value);
  if (Array.isArray(container)) return container.some((x) => eq(x, value));
  return container.has(value);
}

export const and = (a, b) => (t(a) ? b() : a);
export const or = (a, b) => (t(a) ? a : b());

export function tup(array) {
  array.tup = true;
  return array;
}

export function add(a, b) {
  if (Array.isArray(a)) {
    const result = a.concat(b);
    return isTuple(a) ? tup(result) : result;
  }
  if (a === null || a === undefined || b === null || b === undefined) fail('TypeError', 'cannot add None');
  return a + b;
}

export function iadd(a, b) {
  if (Array.isArray(a) && !a.tup) {
    for (const x of iter(b)) a.push(x);
    return a;
  }
  return add(a, b);
}

export function mul(a, b) {
  if (Array.isArray(a) || Array.isArray(b)) {
    const [list, times] = Array.isArray(a) ? [a, b] : [b, a];
    const result = [];
    for (let i = 0; i < times; i++) for (const x of list) result.push(x);
    return result;
  }
  if (typeof a === 'string') return a.repeat(Math.max(0, b));
  if (typeof b === 'string') return b.repeat(Math.max(0, a));
  return a * b;
}

/** Python 2's "/": whole numbers give a whole number, rounded down. */
export function div(a, b) {
  if (b === 0) fail('ZeroDivisionError');
  return Number.isInteger(a) && Number.isInteger(b) ? Math.floor(a / b) : a / b;
}

export function mod(a, b) {
  if (typeof a === 'string') {
    const values = isTuple(b) ? [...b] : [b];
    return a.replace(/%[ds]/g, (m) => (m === '%d' ? String(Math.trunc(values.shift())) : str(values.shift())));
  }
  if (b === 0) fail('ZeroDivisionError');
  return ((a % b) + b) % b;
}

export const bitor = (a, b) => (a instanceof PySet ? new PySet([...a.values_, ...b]) : a | b);
export const bitand = (a, b) => (a instanceof PySet ? a.intersection(b) : a & b);
export const bitxor = (a, b) =>
  a instanceof PySet ? new PySet([...a.difference(b).values_, ...b.difference(a).values_]) : a ^ b;

export function item(object, key) {
  if (Array.isArray(object) || typeof object === 'string') {
    const index = key < 0 ? key + object.length : key;
    if (!(index >= 0 && index < object.length)) fail('IndexError', key);
    return object[index];
  }
  if (object instanceof Map) {
    if (!object.has(key)) fail('KeyError', key);
    return object.get(key);
  }
  return object._getitem(key);
}

export function setitem(object, key, value) {
  if (Array.isArray(object)) {
    const index = key < 0 ? key + object.length : key;
    if (!(index >= 0 && index < object.length)) fail('IndexError', key);
    object[index] = value;
  } else if (object instanceof Map) object.set(key, value);
  else object._setitem(key, value);
}

export const slice = (object, low, high) => object.slice(low ?? 0, high ?? object.length);

export function iter(x) {
  if (Array.isArray(x)) return x;
  if (typeof x === 'string') return [...x];
  if (x instanceof PySet) return x.sorted();
  if (x instanceof Map) return [...x.keys()];
  return fail('TypeError', 'not iterable');
}

export function range(a, b = null, step = 1) {
  const [start, end] = b === null ? [0, a] : [a, b];
  if (!Number.isInteger(start) || !Number.isInteger(end)) fail('TypeError', 'range() needs whole numbers');
  const result = [];
  for (let i = start; step > 0 ? i < end : i > end; i += step) result.push(i);
  return result;
}

export function len(x) {
  if (Array.isArray(x) || typeof x === 'string') return x.length;
  if (x instanceof PySet || x instanceof Map) return x.size;
  return fail('TypeError', 'object has no len()');
}

export function repr(x) {
  if (typeof x === 'string') return `'${x.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;
  return str(x);
}

export function str(x) {
  if (x === null || x === undefined) return 'None';
  if (x === true) return 'True';
  if (x === false) return 'False';
  if (isTuple(x)) return x.length === 1 ? `(${repr(x[0])},)` : `(${x.map(repr).join(', ')})`;
  if (Array.isArray(x)) return `[${x.map(repr).join(', ')}]`;
  return String(x);
}

export function int(x) {
  if (typeof x === 'string') {
    if (!/^\s*[+-]?\d+\s*$/.test(x)) fail('ValueError', `invalid literal for int(): ${x}`);
    return parseInt(x, 10);
  }
  return Math.trunc(Number(x));
}
export const float = (x) => Number(x);
export const abs = Math.abs;
/** Only ever compared with `int`, in the asserts. */
export const type = (x) => (Number.isInteger(x) ? int : null);

function extreme(args, better) {
  const items = args.length === 1 ? iter(args[0]) : args;
  if (!items.length) fail('ValueError', 'empty sequence');
  return items.reduce((best, x) => (better(x, best) ? x : best));
}
export const max = (...args) => extreme(args, (x, y) => x > y);
export const min = (...args) => extreme(args, (x, y) => x < y);
export const sum = (items) => iter(items).reduce((a, b) => a + b, 0);
export const set = (items = []) => new PySet(iter(items));
export const list = (items = []) => [...iter(items)];
export const map = (fn, items) => iter(items).map((x) => fn(x));

const compare = (a, b) => {
  if (Array.isArray(a)) {
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      const c = compare(a[i], b[i]);
      if (c) return c;
    }
    return a.length - b.length;
  }
  return a < b ? -1 : a > b ? 1 : 0;
};
export function sorted(items, options) {
  const key = options?.key ?? ((x) => x);
  return [...iter(items)].sort((a, b) => compare(key(a), key(b)));
}

export const exit = (code) => fail('SystemExit', code);
export const evaluate = () => fail('NotImplemented', 'eval');
export { evaluate as eval };

export const kw = (object) => Object.assign(new Keywords(), object);
export const isKeywords = (x) => x instanceof Keywords;

/** `exec` of the menu's command strings, all of the form "self.name()". */
export function exec(self, command) {
  const match = /^self\.(\w+)\(\)$/.exec(command);
  if (!match) fail('NotImplemented', command);
  self[match[1]]();
}

/** A method is kept as a static function taking the object first, so that `Class.name(object)` works as in Python. */
export function method(cls, name) {
  Object.defineProperty(cls.prototype, name, {
    configurable: true,
    writable: true,
    value(...args) {
      return cls[name](this, ...args);
    },
  });
}

/** A variable of a Python class: read through any instance until that instance assigns its own. */
export function classAttribute(cls, name, value) {
  cls[name] = value;
  Object.defineProperty(cls.prototype, name, {
    configurable: true,
    get: () => cls[name],
    set(own) {
      Object.defineProperty(this, name, { value: own, writable: true, configurable: true, enumerable: true });
    },
  });
}

export const bound = (object, name) => (typeof object[name] === 'function' ? object[name].bind(object) : object[name]);

export const isError = (error, kind) => error instanceof PyError && error.kind === kind;

export function deepcopy(value, memo = new Map()) {
  if (value === null || typeof value !== 'object') return value;
  if (memo.has(value)) return memo.get(value);
  let copy;
  if (Array.isArray(value)) {
    copy = new Array(value.length);
    memo.set(value, copy);
    for (let i = 0; i < value.length; i++) copy[i] = deepcopy(value[i], memo);
    if (value.tup) copy.tup = true;
  } else if (value instanceof PySet) {
    copy = new PySet(value.values_);
    memo.set(value, copy);
  } else if (value instanceof Map) {
    copy = new Map();
    memo.set(value, copy);
    for (const [k, v] of value) copy.set(k, deepcopy(v, memo));
  } else {
    copy = Object.create(Object.getPrototypeOf(value));
    memo.set(value, copy);
    for (const key of Object.keys(value)) copy[key] = deepcopy(value[key], memo);
  }
  return copy;
}
export const copy = (value) =>
  Array.isArray(value)
    ? value.tup
      ? tup([...value])
      : [...value]
    : value instanceof PySet
      ? new PySet(value.values_)
      : value === null || typeof value !== 'object'
        ? value
        : Object.assign(Object.create(Object.getPrototypeOf(value)), value);

// ------------------------------------------------------------------ methods of lists and strings.
// Each also passes the call on when the object is neither: a class of the program may have a method of the same name.
export const m_append = (o, x) => (Array.isArray(o) ? void o.push(x) : o.append(x));
export const m_extend = (o, x) => (Array.isArray(o) ? void o.push(...iter(x)) : o.extend(x));
export const m_insert = (o, i, x) => (Array.isArray(o) ? void o.splice(i, 0, x) : o.insert(i, x));
export function m_remove(o, x) {
  if (!Array.isArray(o)) return o.remove(x);
  const i = o.findIndex((y) => eq(y, x));
  if (i < 0) fail('ValueError', 'not in list');
  o.splice(i, 1);
  return null;
}
export function m_index(o, x) {
  if (!Array.isArray(o) && typeof o !== 'string') return o.index(x);
  const i = typeof o === 'string' ? o.indexOf(x) : o.findIndex((y) => eq(y, x));
  if (i < 0) fail('ValueError', 'not in list');
  return i;
}
export function m_count(o, x) {
  if (Array.isArray(o)) return o.filter((y) => eq(y, x)).length;
  if (typeof o === 'string') return o.split(x).length - 1;
  return o.count(x);
}
export function m_pop(o, ...i) {
  if (!Array.isArray(o)) return o.pop(...i);
  if (!o.length) fail('IndexError', 'pop from empty list');
  return i.length ? o.splice(i[0], 1)[0] : o.pop();
}
export const m_sort = (o) => (Array.isArray(o) ? void o.sort(compare) : o.sort());
export const m_reverse = (o) => (Array.isArray(o) ? void o.reverse() : o.reverse());

export function m_find(o, sub, start = 0, end = null) {
  if (typeof o !== 'string') return o.find(sub, start, end);
  const from = start < 0 ? Math.max(0, o.length + start) : start;
  const to = end === null ? o.length : end < 0 ? o.length + end : end;
  const i = o.slice(0, to).indexOf(sub, from);
  return from > o.length ? -1 : i;
}
export const m_split = (o, sep = null) =>
  typeof o !== 'string' ? o.split(sep) : sep === null ? o.split(/\s+/).filter(Boolean) : o.split(sep);
export const m_strip = (o) => o.trim();
export const m_rstrip = (o) => o.trimEnd();
export const m_join = (o, items) => (typeof o === 'string' ? iter(items).join(o) : o.join(items));
export const m_rjust = (o, width) => o.padStart(width);
export const m_isdigit = (o) => /^\d+$/.test(o);
export const m_lower = (o) => o.toLowerCase();
export const m_replace = (o, a, b) => o.split(a).join(b);
export const m_startswith = (o, a) => o.startsWith(a);
