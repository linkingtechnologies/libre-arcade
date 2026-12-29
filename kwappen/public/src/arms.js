// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Sixteen invented coats of arms, new for this port. None is the arms of a
// real place. They replace the arms of the German Länder of the original,
// stone by stone: stones 3 and 7, and 8 and 15, look alike on purpose, as the
// two pairs in the same places did. Stone n has suit n % 4, shown beside the
// shield as a card symbol.

const SHIELD = 'M2 2H42V28C42 40 33 47 22 50C11 47 2 40 2 28Z';
const star = (x, y, r, fill) => {
  const points = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI * i) / 5 - Math.PI / 2;
    const d = i % 2 ? r * 0.45 : r;
    return `${(x + d * Math.cos(a)).toFixed(1)},${(y + d * Math.sin(a)).toFixed(1)}`;
  });
  return `<polygon points="${points.join(' ')}" fill="${fill}"/>`;
};
const bars = (color, ys, h) => ys.map((y) => `<rect x="0" y="${y}" width="44" height="${h}" fill="${color}"/>`).join('');

const owl = (body) => `
  <path d="M12 16Q22 9 32 16V32Q32 42 22 42Q12 42 12 32Z" fill="${body}" stroke="#111" stroke-width="1"/>
  <circle cx="17.500" cy="22" r="4.500" fill="#fff" stroke="#111"/><circle cx="26.500" cy="22" r="4.500" fill="#fff" stroke="#111"/>
  <circle cx="17.500" cy="22" r="1.800" fill="#111"/><circle cx="26.500" cy="22" r="1.800" fill="#111"/>
  <path d="M22 25l-2.500 3 2.500 4 2.500-4z" fill="#f2a900"/>`;

const ribbon = `
  ${bars('#f4ead0', [8, 20, 32, 44], 6)}
  <path d="M0 4L8 0L44 36V46L40 48Z" fill="#c4302b" stroke="#111" stroke-width=".8"/>`;

// [field colour, charge, Italian name, English name]
export const ARMS = [
  ['#b3202c', `<path d="M13 22H31Q34 40 22 40Q10 40 13 22Z" fill="#fff"/><path d="M13 27Q5 24 4 16L8 15Q10 21 15 23Z" fill="#fff"/>
    <path d="M31 24Q40 22 39 29Q38 34 30 35" fill="none" stroke="#fff" stroke-width="3"/><rect x="15" y="18" width="14" height="4" rx="2" fill="#fff"/><circle cx="22" cy="15" r="2.500" fill="#fff"/>`,
  'Teiera', 'Teapot'],
  ['#1f7a3d', `<path d="M6 38Q20 42 34 37Q36 30 36 22L39 22Q41 42 32 43H8Z" fill="#ffd54a"/><circle cx="20" cy="27" r="11" fill="#ffd54a" stroke="#6b4a00" stroke-width="1.5"/>
    <path d="M20 27m-6 0a6 6 0 1 1 6 6a3.500 3.500 0 1 1 0-7" fill="none" stroke="#6b4a00" stroke-width="1.8"/><path d="M36 22l-3-9M39 22l2-9" stroke="#ffd54a" stroke-width="2"/>`,
  'Chiocciola', 'Snail'],
  ['#1d4f9c', `${bars('#fff', [7, 19, 31, 43], 6)}${owl('#b5651d')}<path d="M12 17L11 7L19 13ZM32 17L33 7L25 13Z" fill="#b5651d" stroke="#111"/>`,
    'Gufo della notte', 'Night owl'],
  ['#0f7f86', `<path d="M6 26Q8 9 22 9Q36 9 38 26Z" fill="#e8462f" stroke="#111"/><circle cx="15" cy="19" r="2.800" fill="#fff"/><circle cx="25" cy="14" r="2.500" fill="#fff"/><circle cx="30" cy="22" r="2.800" fill="#fff"/>
    <path d="M17 26H27L29 42H15Z" fill="#fff4dc" stroke="#111"/>`,
  'Fungo', 'Mushroom'],
  ['#6b2d8a', `<path d="M5 24Q8 7 22 7Q36 7 39 24Q33 19 30.500 24Q26 19 22 24Q18 19 13.500 24Q11 19 5 24Z" fill="#ffe680" stroke="#111"/>
    <path d="M22 22V39Q22 44 17 42" fill="none" stroke="#fff" stroke-width="3"/><path d="M22 3V8" stroke="#ffe680" stroke-width="2.500"/>`,
  'Ombrello', 'Umbrella'],
  ['#f08a24', `<path d="M18 44V12Q18 7 22 7Q26 7 26 12V23H29V17Q29 14 32 14Q35 14 35 17V26Q35 30 31 30H26V44Z" fill="#146b2e" stroke="#111"/>
    <path d="M18 34H13Q9 34 9 30V23Q9 20 12 20Q15 20 15 23V27H18Z" fill="#146b2e" stroke="#111"/>`,
  'Cactus', 'Cactus'],
  ['#1d4f9c', `${bars('#fff', [5, 15, 25, 35, 45], 5)}${owl('#8a8f99')}${star(22, 8, 6, '#ffcc00')}`,
    'Gufo dell’alba', 'Dawn owl'],
  ['#157a6e', ribbon, 'Nastro rosso', 'Red ribbon'],
  ['#14284b', `<path d="M7 25Q18 10 31 25Q18 40 7 25Z" fill="#ff8c1a" stroke="#fff"/><path d="M29 25L40 15V35Z" fill="#ff8c1a" stroke="#fff"/>
    <circle cx="13" cy="23" r="2.200" fill="#fff"/><circle cx="13" cy="23" r="1" fill="#000"/><circle cx="8" cy="12" r="2" fill="none" stroke="#9fd8ff"/><circle cx="13" cy="7" r="1.300" fill="none" stroke="#9fd8ff"/>`,
  'Pesce', 'Fish'],
  ['#8fd0f4', `<path d="M22 6C34 6 38 17 33 24L26 33H18L11 24C6 17 10 6 22 6Z" fill="#e0355b" stroke="#111"/><path d="M22 6C15 12 17 27 20 33H24C27 27 29 12 22 6Z" fill="#ffd54a"/>
    <path d="M19 33L20 39M25 33L24 39" stroke="#111"/><rect x="18" y="39" width="8" height="6" fill="#7a4a1f" stroke="#111"/>`,
  'Mongolfiera', 'Balloon'],
  ['#f5e663', `<ellipse cx="22" cy="31" rx="12" ry="10" fill="#3a9d3a" stroke="#111"/><circle cx="14" cy="19" r="6" fill="#3a9d3a" stroke="#111"/><circle cx="30" cy="19" r="6" fill="#3a9d3a" stroke="#111"/>
    <circle cx="14" cy="18" r="2.500" fill="#111"/><circle cx="30" cy="18" r="2.500" fill="#111"/><path d="M15 31Q22 37 29 31" fill="none" stroke="#111" stroke-width="1.5"/><path d="M11 36L6 44M33 36L38 44" stroke="#3a9d3a" stroke-width="4"/>`,
  'Rana', 'Frog'],
  ['#222a5c', `<path d="M31 6A11 11 0 1 0 39 22A9 9 0 1 1 31 6Z" fill="#fff2a8"/><path d="M9 45L17 14M21 47L29 16" stroke="#d99a4e" stroke-width="3"/>
    <path d="M11 38L23 41M13 30L25 33M15 22L27 25" stroke="#d99a4e" stroke-width="3"/>`,
  'Scala e luna', 'Ladder and moon'],
  ['#fff', `<path d="M22 12Q28 12 28 20Q36 27 34 35Q32 45 22 44Q12 45 10 35Q8 27 16 20Q16 12 22 12Z" fill="#a6c71e" stroke="#3c4a00" stroke-width="1.5"/>
    <path d="M22 13Q21 7 25 5" fill="none" stroke="#6b4a00" stroke-width="2.500"/><path d="M23 9Q30 3 35 8Q30 13 23 9Z" fill="#1f7a3d"/>`,
  'Pera', 'Pear'],
  ['#e9c7a0', `<path d="M5 37L9 29L5 28L11 23L8 19L15 18L14 12L21 15L24 9L27 15L33 12L33 19L39 20L35 25L40 30L35 31L37 37Z" fill="#5a3a22" stroke="#111"/>
    <path d="M5 37Q10 27 19 29Q23 33 22 38Z" fill="#f7dcbc" stroke="#111"/><circle cx="13" cy="33" r="1.500" fill="#111"/><circle cx="5.500" cy="37" r="2" fill="#111"/><path d="M15 38V42M30 37V42" stroke="#111" stroke-width="2.500"/>`,
  'Riccio', 'Hedgehog'],
  ['#157a6e', `${ribbon}${star(12, 34, 7, '#ffcc00')}${star(33, 12, 7, '#ffcc00')}`, 'Nastro e stelle', 'Ribbon and stars'],
  ['#59636e', `<path d="M17 18H27L31 45H13Z" fill="#fff" stroke="#111"/><path d="M16 26H28L29 33H15Z" fill="#d22f27"/><path d="M14.500 39H29.500L31 45H13Z" fill="#d22f27"/>
    <rect x="17" y="11" width="10" height="7" fill="#ffd54a" stroke="#111"/><path d="M15 11L22 5L29 11Z" fill="#d22f27" stroke="#111"/><path d="M16 13L4 9V19ZM28 13L40 9V19Z" fill="#ffe680"/>`,
  'Faro', 'Lighthouse'],
];

// Card symbols in a 20x20 box, by suit (stone % 4): clubs, diamonds, hearts,
// spades. Different shapes, so they can be told apart without colour.
const SUITS = [
  '<path fill="#111" d="M10 1a4.3 4.3 0 0 1 3.6 6.700A4.3 4.3 0 1 1 11.300 14L13 19H7L8.700 14A4.3 4.3 0 1 1 6.400 7.700A4.3 4.3 0 0 1 10 1Z"/>',
  '<path fill="#d40000" d="M10 1L17 10L10 19L3 10Z"/>',
  '<path fill="#d40000" d="M10 18C3 12 1 9 1 6A4.600 4.600 0 0 1 10 4A4.600 4.600 0 0 1 19 6C19 9 17 12 10 18Z"/>',
  '<path fill="#111" d="M10 1C17 7 19 9 19 12A4.400 4.400 0 0 1 11.300 14.500L13 19H7L8.700 14.500A4.400 4.400 0 0 1 1 12C1 9 3 7 10 1Z"/>',
];

export const SUIT_NAMES = {
  it: ['fiori', 'quadri', 'cuori', 'picche'],
  en: ['clubs', 'diamonds', 'hearts', 'spades'],
};

export const armName = (stone, language) => ARMS[stone - 1][language === 'it' ? 2 : 3];

/** The arms alone, 44x52. */
export function shieldSvg(stone) {
  const [field, charge] = ARMS[stone - 1];
  const clip = `shield-${stone}`;
  return `<clipPath id="${clip}"><path d="${SHIELD}"/></clipPath>`
    + `<g clip-path="url(#${clip})"><rect width="44" height="52" fill="${field}"/>${charge}</g>`
    + `<path d="${SHIELD}" fill="none" stroke="#222" stroke-width="2"/>`;
}

/** A definition per stone: shield on the left, suit on the right, 72x54. */
export function symbolDefs() {
  return ARMS.map((_, i) => `<symbol id="stone-${i + 1}" viewBox="0 0 72 54">`
    + `<g transform="translate(3 1)">${shieldSvg(i + 1)}</g>`
    + `<g transform="translate(49 17)">${SUITS[(i + 1) % 4]}</g></symbol>`).join('');
}
