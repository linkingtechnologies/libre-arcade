// SPDX-License-Identifier: GPL-2.0-only
// Transcribed from lib/senkenconfig.c (Tim Martin, 2003): the scenario files.

import { isSpace, atoi } from './c.js';
import { parseString, evaluate } from './function.js';

const isDigit = (ch) => ch !== undefined && ch >= '0' && ch <= '9';

export class Config {
  constructor(text, rand) {
    this.rand = rand;
    this.values = new Map();
    const lines = text.split('\n');
    // A last line without a newline is ignored, as the original ignores it.
    lines.pop();
    for (const line of lines) {
      let at = 0;
      while (isSpace(line[at])) at++;
      if (at >= line.length || line[at] === '#') continue;
      const key = /^[A-Za-z0-9_-]*/.exec(line.slice(at))[0];
      at += key.length;
      if (line[at] !== ':') throw new Error(`not a scenario line: ${line}`);
      at++;
      while (at < line.length && isSpace(line[at])) at++;
      if (at >= line.length) continue;
      const name = key.toLowerCase();
      // The first of two equal keys wins.
      if (!this.values.has(name)) this.values.set(name, line.slice(at));
    }
  }

  getString(key, def = null) {
    return this.values.get(key.toLowerCase()) ?? def;
  }

  getInt(key, def) {
    const value = this.getString(key);
    if (value === null) return def;
    if (!isDigit(value[0]) && (value[0] !== '-' || !isDigit(value[1]))) return def;
    return atoi(value);
  }

  getSwitch(key, def) {
    const value = this.getString(key);
    if (value === null) return def;
    if ('0nf'.includes(value[0]) || (value[0] === 'o' && value[1] === 'f')) return 0;
    if ('1yt'.includes(value[0]) || (value[0] === 'o' && value[1] === 'n')) return 1;
    return def;
  }

  /** The value as an expression; it is parsed again at every use. */
  evaluate(key, getVariable, def) {
    const value = this.getString(key);
    if (value === null) return def;
    const tree = parseString(value);
    if (!tree) return def;
    return evaluate(tree, getVariable, this.rand);
  }
}
