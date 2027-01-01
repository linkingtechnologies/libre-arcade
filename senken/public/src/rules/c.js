// SPDX-License-Identifier: GPL-2.0-only
// The pieces of C and glibc that the rules of Senken depend on. A game is only the
// same as the original if the random numbers, the single precision arithmetic and
// the integer conversions are the same.

/** glibc's srand()/rand(): the additive feedback generator of 31 words. */
export function createRand(seed) {
  const state = new Int32Array(31);
  let word = seed | 0 || 1;
  state[0] = word;
  for (let i = 1; i < 31; i++) {
    const hi = Math.trunc(word / 127773);
    const lo = word % 127773;
    word = 16807 * lo - 2836 * hi;
    if (word < 0) word += 2147483647;
    state[i] = word;
  }
  let front = 3;
  let rear = 0;
  function rand() {
    const value = (state[front] + state[rear]) | 0;
    state[front] = value;
    front = front === 30 ? 0 : front + 1;
    rear = rear === 30 ? 0 : rear + 1;
    return value >>> 1;
  }
  for (let i = 0; i < 310; i++) rand();
  return rand;
}

export const f32 = Math.fround;
export const INT_MIN = -2147483648;
export const INT_MAX = 2147483647;
export const MAXFLOAT = 3.4028234663852886e38;

/** (int) of a float or double, as cvttss2si does it: out of range gives INT_MIN. */
export function toInt(value) {
  return value > -2147483649 && value < 2147483648 ? Math.trunc(value) | 0 : INT_MIN;
}

/** Stored into a short. */
export function i16(value) {
  return (value << 16) >> 16;
}

/** Integer division. The original dies on a division by zero, so this throws. */
export function idiv(a, b) {
  if (b === 0) throw new RangeError('integer division by zero');
  return (a / b) | 0;
}

export function isSpace(ch) {
  return ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\v' || ch === '\f';
}

/** Splits on white space, as the make_args() of the configuration code does. */
export function words(text) {
  return text.split(/[ \t\n\r\v\f]+/).filter((word) => word !== '');
}

/** atoi(): leading white space, sign and digits; anything else gives 0. */
export function atoi(text) {
  const found = /^[ \t\n\r\v\f]*([+-]?\d+)/.exec(text ?? '');
  return found ? Number(BigInt.asIntN(32, BigInt(found[1]))) : 0;
}

/**
 * printf("%.*f"). Unlike toFixed(), an exact half goes to the even digit, and
 * infinities and NaN are written the way glibc writes them.
 */
export function formatFixed(value, digits) {
  if (Number.isNaN(value)) return '-nan';
  if (!Number.isFinite(value)) return value > 0 ? 'inf' : '-inf';
  const negative = value < 0 || Object.is(value, -0);
  // 100 digits are enough to hold the exact value of any number met here.
  const exact = Math.abs(value).toFixed(100);
  const point = exact.indexOf('.');
  const kept = exact.slice(0, point) + exact.slice(point + 1, point + 1 + digits);
  const rest = exact.slice(point + 1 + digits).replace(/0+$/, '');
  let number = BigInt(kept);
  if (rest > '5' || (rest === '5' && number % 2n === 1n)) number += 1n;
  let out = number.toString().padStart(digits + 1, '0');
  if (digits > 0) out = `${out.slice(0, -digits)}.${out.slice(-digits)}`;
  return negative ? `-${out}` : out;
}

/**
 * glibc's merge sort, which is what qsort() does in the version the game is
 * compared with. The original's comparison functions never answer "equal", so the
 * order of equal objects depends on the algorithm.
 */
export function msort(list, compare) {
  if (list.length <= 1) return list;
  const half = Math.floor(list.length / 2);
  const left = msort(list.slice(0, half), compare);
  const right = msort(list.slice(half), compare);
  const out = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    out.push(compare(left[i], right[j]) <= 0 ? left[i++] : right[j++]);
  }
  return out.concat(left.slice(i), right.slice(j));
}
