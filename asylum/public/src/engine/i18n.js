// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The game's own text in Italian: a layer over the original English, which stays the game's text and the one the comparisons
// with the shipped program use. NOT the author's words: these strings are written for this port, and are labelled so (README,
// the page's credits).
//
// How the game keeps its text: each message is a record in the code area, five words (frames to show, x and y times 256, the
// speed in x and y) and then the characters as glyph numbers (D2's FNmessage, D2:60175), ending in 0; `message` (text.js) copies
// the record into the text table and `texthandler` draws it, one glyph at a time, from the game's bitmap font. The font has the
// digits, the letters A to Z (capitals only), and  - ? % . , ! ' and a bullet (written ¤ here): no accented letters, so an
// accented vowel is written with an apostrophe (PIU', E'), as old Italian games did.
//
// applyLanguage(g, 'it') builds each translated label's records, in the same order and with the same headers, in the text area
// (ram.js TEXTAREA) and tells codeAt where to find them; 'en' (or anything else) puts the original back. Each record keeps its
// header but the x position: a title is re-centred on the centre of the English one, a list item (a line that starts with a
// number, a key name or a marker) keeps its left edge.

import { CODE_DATA } from './d2.js';
import { TEXTAREA, TEXTAREALEN, setTextAddresses } from './ram.js';

// the labels whose text is shown, with their number of records, in the order the game reads them
export const LABELS = Object.freeze({
  completemes: 3, completedgamemes: 1, nostickmes: 1, startmess: 1, deathmess: 2, reincarnatemes: 2, bonus1mes: 1, bonus2mes: 1,
  bonus3mes: 1, bonus5mes: 1, bonus10mes: 1, escapemes: 6, optionsmes: 6, getzonemes: 6, idnowaymes: 3, choosecontrolmes: 3,
  keyleftmes: 1, keyrightmes: 1, keyupmes: 1, keydownmes: 1, keyfiremes: 1, choosestickmes: 3, choosestickmes2: 6, tunegamemes: 4,
  tunesoundmes: 10, tunevolumemes: 7, tunespeedmes: 7, preludemes: 3, preludemes2: 11, highscorepress: 1, hstmes: 1,
});

// the glyph numbers (D2:60245-60395): what each character the messages use is in the font
const GLYPH = { ' ': 0xff, '¤': 11, '-': 12, '?': 13, '%': 15, '.': 44, ',': 45, '!': 46, "'": 47, '#': 48 };
for (let i = 0; i < 10; i++) GLYPH[String(i)] = i + 1;
for (let i = 0; i < 26; i++) GLYPH[String.fromCharCode(65 + i)] = 18 + i;
const CHAR = Object.fromEntries(Object.entries(GLYPH).map(([c, x]) => [x, c]));
export const encode = (s) => Uint8Array.from(s.toUpperCase(), (c) => { if (!(c in GLYPH) && !(c.toUpperCase() in GLYPH)) throw new Error(`no glyph for ${JSON.stringify(c)} in ${JSON.stringify(s)}`); return GLYPH[c.toUpperCase()]; });
export const decode = (bytes) => Array.from(bytes, (x) => CHAR[x] ?? `<${x}>`).join('');
// how far each glyph moves the next one on (D2:4535-4560, textproc)
export const advance = (x) => (x === 0xff ? 8 : x <= 10 ? 16 : x > 43 ? 8 : 14);
export const widthOf = (bytes) => bytes.reduce((w, x) => w + advance(x), 0);

// the records of a label as they are in the game: header words and text
export function recordsOf(bytes, count, start = 0) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const out = [];
  let off = start;
  for (let i = 0; i < count; i++) {
    let end = off + 20;
    while (bytes[end] !== 0) end++;
    out.push({ off, header: bytes.slice(off, off + 20), x: dv.getInt32(off + 4, true) / 256, text: bytes.slice(off + 20, end) });
    off = (Math.max(end, off + 24) + 1 + 3) & ~3; // the way `message` finds the next one: from +24, then to a word
  }
  return out;
}

// ----- the Italian text -----
// A string is centred on the English one's centre; one that starts with "<" keeps the English left edge. ¤ is the bullet glyph.
const L = '<';
export const IT = Object.freeze({
  completemes: ['BRAVO!', 'HAI COMPLETATO', 'QUESTA ZONA!'],
  completedgamemes: ['IL GIOCO!!!'],
  nostickmes: ['NESSUN JOYSTICK!'],
  startmess: ['ANDIAMO!'],
  deathmess: ['¤ SEI MORTO! ¤', '-  FINE PARTITA  -'],
  reincarnatemes: ['POZIONE E TESCHIO!', 'RISORGI DAI MORTI!'],
  escapemes: ['¤ GIOCO INTERROTTO ¤', `${L}SCEGLI UN'AZIONE`, `${L}ESC - ABBANDONA`, `${L}Q    - PERDI UNA VITA`, `${L}R    - TORNA AL GIOCO`, `${L}O    - CAMBIA OPZIONI`],
  optionsmes: ['OPZIONI', `${L}1. DEFINISCI COMANDI`, `${L}2. REGOLA IL GIOCO`, 'FUOCO - GIOCA', `${L}3. ZONA MENTALE`, `${L}4. SALVA SCELTE`],
  getzonemes: ['SCEGLI LA', 'ZONA MENTALE', `${L}1. EGO`, `${L}2. PSICHE`, `${L}3. ID`, `${L}4. LIVELLO EXTRA`],
  idnowaymes: ["PER GIOCARE L'ID", 'DEVI PRIMA', "COMPLETARE L'EGO."],
  choosecontrolmes: ['COMANDI', `${L}1. TASTIERA`, `${L}2. JOYSTICK`],
  keyleftmes: ['PREMI TASTO SINISTRA'], keyrightmes: ['PREMI TASTO DESTRA'], keyupmes: ['PREMI TASTO SU'],
  keydownmes: ["PREMI TASTO GIU'"], keyfiremes: ['PREMI TASTO FUOCO'],
  choosestickmes: ['JOYSTICK', 'NUMERO JOYSTICK', `${L}0-3`],
  choosestickmes2: ['RICORDA', 'PER SALTARE PUOI', `${L}1. JOYSTICK SU`, `${L}2. PULSANTE FUOCO 2`, 'SE CE L\'HAI.', `${L}3. TASTO SU`],
  tunegamemes: ['REGOLA GIOCO', `${L}1. SISTEMA AUDIO`, `${L}2. VOLUME AUDIO`, `${L}3. VELOCITA'`],
  tunesoundmes: ['REGOLA AUDIO', `${L}-1. NESSUN SUONO`, `${L}-2. 4 CANALI`, `${L}-3. 4 CANALI`, 'E MUSICA', `${L}-4. 8 CANALI`, `${L}-5. QUALITA' NORMALE`,
    `${L}-6. ALTA QUALITA'`, `${L}-7. OVERDRIVE`, 'ESC - ESCI'],
  tunevolumemes: ['CAMBIA VOLUME', `${L}1. ALZA EFFETTI`, `${L}2. ABBASSA EFFETTI`, `${L}3. ALZA MUSICA`, `${L}4. ABBASSA MUSICA`, `${L}-5. ALTOPARLANTE`, 'ESC - ESCI'],
  tunespeedmes: ["REGOLA VELOCITA'", `${L}-1. CAMBIO MARCIA`, 'AUTOMATICO.', `${L}-2. ESPLOSIONI PIENE`, "ATTIVA SE IL TUO", "COMPUTER E' VELOCE", 'ESC - ESCI'],
  preludemes: ['DIGITAL PSYCHOSIS', 'PRESENTA', '#'],
  preludemes2: ['SIGMUND HA QUALCHE', 'PROBLEMA. PUOI', 'AIUTARLO A TROVARE', 'LE CELLULE IMPAZZITE', 'NELLA SUA MENTE E', 'FERMARLE?', 'PREMI SPAZIO',
    'TRUCCHI ATTIVI!!!', 'F1, F2 PRENDI ARMI', 'F3 - RIPRISTINA FORZA', 'DIVERTITI !!!'],
  highscorepress: ['PREMI FUOCO'],
  hstmes: ['RECORD DELLA ZONA'],
});

// the sixteen weapon messages (weapmestab: a table of offsets, then the records); they scroll across, so none is centred
export const IT_WEAPONS = Object.freeze([
  'MITRAGLIATRICE STANDARD', 'MITRAGLIATRICE A SPRUZZO', 'CANNONE A CINQUE FLUSSI', 'RAPIDO A 5 VIE - SPAZZA VIA I MOSTRI!',
  'UNA STRANEZZA!', 'BLITZER A TRE VIE', 'BLITZER A CINQUE VIE - FACCIAMO FESTA', 'MEGABLAM 5000 MITRAGLIATRICE!!!!',
  'LANCIARAZZI STANDARD', 'LANCIARAZZI DOPPIO', 'LANCIARAZZI QUADRUPLO - FUOCO!', 'LANCIARAZZI A STELLA',
  "RAZZI DOPPI A STELLA - FUOCHI D'ARTIFICIO!", 'LANCIARAZZI QUADRUPLO A STELLA! ARRGGHHHH!!!!',
  'LANCIARAZZI MISTO - MESCOLA E ABBINA!', 'LANCIARAZZI MEGABLAM!!!!  SOLO SEI COLPI!',
]);

// the menus rewrite the first character of these records as options change (D2's sound1 to sound7, tunevol1, speed1, speed2)
const MARK_RECORDS = { sound1: ['tunesoundmes', 1], sound2: ['tunesoundmes', 2], sound3: ['tunesoundmes', 3], sound4: ['tunesoundmes', 5],
  sound5: ['tunesoundmes', 6], sound6: ['tunesoundmes', 7], sound7: ['tunesoundmes', 8], tunevol1: ['tunevolumemes', 5],
  speed1: ['tunespeedmes', 1], speed2: ['tunespeedmes', 3] };

// the bytes of one translated record: the header of the English one with x moved, the glyphs, the end, and the zeros that put
// the next record where `message` looks for it
function record(en, text) {
  const left = text.startsWith(L);
  const glyphs = encode(left ? text.slice(1) : text);
  const header = Uint8Array.from(en.header);
  if (!left) {
    const x = en.x + Math.round((widthOf(en.text) - widthOf(glyphs)) / 2 / 2) * 2;
    new DataView(header.buffer).setInt32(4, x * 256, true);
  }
  const b = [...header, ...glyphs, 0];
  if (b.length <= 24) { while (b.length < 24) b.push(0); b.push(0); } // a text of fewer than four glyphs: `message` scans for its end from +24
  while (b.length & 3) b.push(0);
  return { bytes: b, glyphs, x: new DataView(header.buffer).getInt32(4, true) / 256 };
}

// the translated areas: label -> { at: offset in the area, bytes, records: [{ off, glyphs, x }] }
export function build(table = IT, weapons = IT_WEAPONS) {
  const areas = {};
  let at = 0;
  for (const [label, texts] of Object.entries(table)) {
    const [, bytes] = CODE_DATA[label];
    const en = recordsOf(bytes, LABELS[label]);
    if (en.length !== texts.length) throw new Error(`${label}: ${texts.length} texts for ${en.length} records`);
    const out = [], recs = [];
    texts.forEach((t, i) => { const r = record(en[i], t); recs.push({ off: out.length, glyphs: r.glyphs, x: r.x, en: en[i] }); out.push(...r.bytes); });
    areas[label] = { at, bytes: Uint8Array.from(out), records: recs };
    at += out.length;
  }
  // weapmestab: sixteen offsets, then the records, a record for each (the table's entries are cleared as each is shown)
  const [, wb] = CODE_DATA.weapmestab;
  const wdv = new DataView(wb.buffer, wb.byteOffset);
  const offsets = Array.from({ length: 16 }, (_, i) => wdv.getInt32(i * 4, true));
  const first = recordsOf(wb, 1, offsets[0])[0];
  const recs = [], out = new Array(64).fill(0);
  weapons.forEach((t, i) => {
    const en = recordsOf(wb, 1, offsets[i])[0];
    const r = record(en, L + t);
    recs.push({ off: out.length, glyphs: r.glyphs, x: r.x, en });
    offsets[i] = out.length;
    out.push(...r.bytes);
  });
  if (first.off !== 64) throw new Error('weapmestab: records do not start at +64');
  const wbytes = Uint8Array.from(out);
  const dv = new DataView(wbytes.buffer);
  offsets.forEach((o, i) => dv.setInt32(i * 4, o, true));
  areas.weapmestab = { at, bytes: wbytes, records: recs };
  at += wbytes.length;
  if (at > TEXTAREALEN) throw new Error(`the Italian text needs ${at} bytes, the area has ${TEXTAREALEN}`);
  // the marks (the first glyph of the records the menus rewrite)
  const marks = {};
  for (const [name, [label, i]] of Object.entries(MARK_RECORDS)) marks[name] = areas[label].at + areas[label].records[i].off + 20;
  return { areas, marks, size: at };
}

let built = null;
// puts the language's text in g's memory and makes codeAt find it; 'en' (the game's own) puts the originals back
export function applyLanguage(g, lang) {
  if (lang !== 'it') { setTextAddresses(null); return; }
  built ??= build();
  const map = {};
  for (const [label, a] of Object.entries(built.areas)) { g.ram.u8.set(a.bytes, TEXTAREA + a.at); map[label] = TEXTAREA + a.at; }
  for (const [name, off] of Object.entries(built.marks)) map[`mark:${name}`] = TEXTAREA + off;
  setTextAddresses(map);
}
