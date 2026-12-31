// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Writes public/src/rules.js with the two rules windows of the script, English and French, as Tcl would read them.
//   node tools/rules.mjs

import { readFileSync, writeFileSync } from 'node:fs';

const script = readFileSync(new URL('../reference/awele-1.0/xawele', import.meta.url), 'latin1').replaceAll('\r', '');

/** The -text "..." of a window procedure: a backslash at a line's end joins it to the next, "\n" is a new line. */
export function rulesOf(procedure) {
  const body = script.slice(script.indexOf(`proc ${procedure} {w}`));
  const raw = body.slice(body.indexOf('-text "') + 7, body.indexOf('"\n\tpack $w.msg'));
  return raw.replace(/\\\n[ \t]*/g, ' ').replaceAll('\\n', '\n').replace(/\n[ \t]+/g, '\n').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim();
}

const text = `// SPDX-FileCopyrightText: 1995 Jean-Paul Berroir
// SPDX-License-Identifier: GPL-3.0-or-later
// The rules windows of xawele. Written by tools/rules.mjs: do not edit by hand.

export const ENGLISH = ${JSON.stringify(rulesOf('rules'))};

export const FRENCH = ${JSON.stringify(rulesOf('regles'))};
`;
writeFileSync(new URL('../public/src/rules.js', import.meta.url), text);
