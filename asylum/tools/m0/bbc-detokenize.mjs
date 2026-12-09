#!/usr/bin/env node
// Archaeological tool (M0 only): lists a tokenised BBC BASIC V program (RISC OS
// filetype &FFB, e.g. Asylum's Sources/D2) as plain text, one line per program
// line, prefixed with its line number. Tokens inside string literals and after
// REM/DATA are left alone, as the BASIC lister does.
//
// Usage: node bbc-detokenize.mjs <file> [--no-numbers]
// Output is Latin-1 text on stdout. The original file is only read.

import { readFileSync } from 'node:fs';

const T = {};
'AND DIV EOR MOD OR ERROR LINE OFF STEP SPC TAB( ELSE THEN _LN OPENIN PTR PAGE TIME LOMEM HIMEM ABS ACS ADVAL ASC ASN ATN BGET COS COUNT DEG ERL ERR EVAL EXP EXT FALSE FN GET INKEY INSTR( INT LEN LN LOG NOT OPENUP OPENOUT PI POINT( POS RAD RND SGN SIN SQR TAN TO TRUE USR VAL VPOS CHR$ GET$ INKEY$ LEFT$( MID$( RIGHT$( STR$ STRING$( EOF _C6 _C7 _C8 WHEN OF ENDCASE ELSE ENDIF ENDWHILE PTR PAGE TIME LOMEM HIMEM SOUND BPUT CALL CHAIN CLEAR CLOSE CLG CLS DATA DEF DIM DRAW END ENDPROC ENVELOPE FOR GOSUB GOTO GCOL IF INPUT LET LOCAL MODE MOVE NEXT ON VDU PLOT PRINT PROC READ REM REPEAT REPORT RESTORE RETURN RUN STOP COLOUR TRACE UNTIL WIDTH OSCLI'
  .split(' ').forEach((w, i) => { T[0x80 + i] = w; });
T[0x7f] = 'OTHERWISE';
const C6 = { 0x8e: 'SUM', 0x8f: 'BEAT' };
const C7 = Object.fromEntries('APPEND AUTO CRUNCH DELETE EDIT HELP LIST LOAD LVAR NEW OLD RENUMBER SAVE TEXTLOAD TEXTSAVE TWIN TWINO INSTALL'
  .split(' ').map((w, i) => [0x8e + i, w]));
const C8 = Object.fromEntries('CASE CIRCLE FILL ORIGIN POINT RECTANGLE SWAP WHILE WAIT MOUSE QUIT SYS INSTALL LIBRARY TINT ELLIPSE BEATS TEMPO VOICES VOICE STEREO OVERLAY'
  .split(' ').map((w, i) => [0x8e + i, w]));

export function detokenize(buf, numbers = true) {
  const out = [];
  let p = 0;
  while (p < buf.length) {
    if (buf[p] !== 0x0d) throw new Error(`bad line start at offset ${p}`);
    if (buf[p + 1] === 0xff) break; // end of program
    const num = (buf[p + 1] << 8) | buf[p + 2];
    const len = buf[p + 3];
    const body = buf.subarray(p + 4, p + len);
    p += len;
    let s = '', quoted = false, literal = false;
    for (let i = 0; i < body.length; i++) {
      const c = body[i];
      if (literal) { s += String.fromCharCode(c); continue; }
      if (c === 0x22) { quoted = !quoted; s += '"'; continue; }
      if (quoted || (c < 0x7f)) { s += String.fromCharCode(c); continue; }
      if (c === 0x8d) { // encoded line number (GOTO/GOSUB/RESTORE targets)
        const b1 = body[i + 1], b2 = body[i + 2], b3 = body[i + 3];
        const lo = ((b1 << 2) & 0xc0) ^ b2, hi = ((b1 << 4) & 0xc0) ^ b3;
        s += String(lo + hi * 256); i += 3; continue;
      }
      if (c === 0xc6 || c === 0xc7 || c === 0xc8) {
        const tab = c === 0xc6 ? C6 : c === 0xc7 ? C7 : C8;
        s += tab[body[i + 1]] ?? `<&${c.toString(16)}${body[i + 1].toString(16)}>`; i++; continue;
      }
      const w = T[c];
      s += w;
      if (w === 'REM' || w === 'DATA') literal = true;
    }
    out.push(numbers ? `${String(num).padStart(5)} ${s}` : s);
  }
  return out.join('\n') + '\n';
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/').replace(/^\//, '')}` || process.argv[1].endsWith('bbc-detokenize.mjs')) {
  const file = process.argv[2];
  if (!file) { console.error('usage: bbc-detokenize.mjs <file> [--no-numbers]'); process.exit(2); }
  process.stdout.write(Buffer.from(detokenize(readFileSync(file), !process.argv.includes('--no-numbers')), 'latin1'));
}
