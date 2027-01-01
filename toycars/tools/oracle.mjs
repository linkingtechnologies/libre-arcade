// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Plays the scenarios on the original (built by tools/oracle/build.sh in WSL or on Linux) into evidence/oracle/<name>/.
//
// usage: node tools/oracle.mjs [name ...]

import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { SCENARIOS, preferences, script } from './scenarios.mjs';

const windows = process.platform === 'win32';
const posix = (url) => {
  const path = fileURLToPath(url).replaceAll('\\', '/').replace(/\/$/, '');
  return windows ? path.replace(/^([A-Za-z]):/, (_, d) => `/mnt/${d.toLowerCase()}`) : path;
};

const wanted = process.argv.slice(2);
for (const s of SCENARIOS.filter((x) => !wanted.length || wanted.includes(x.name))) {
  const dir = new URL(`../evidence/oracle/${s.name}/`, import.meta.url);
  await mkdir(dir, { recursive: true });
  await writeFile(new URL('script.txt', dir), script(s));
  await writeFile(new URL('preferences.xml', dir), preferences(s));
  const args = [posix(new URL('oracle/run.sh', import.meta.url)), `${posix(dir)}/script.txt`, posix(dir),
    `${posix(dir)}/preferences.xml`];
  const out = execFileSync(windows ? 'wsl.exe' : 'sh', windows ? ['-e', 'sh', ...args] : args, {
    encoding: 'utf8', env: { ...process.env, MSYS_NO_PATHCONV: '1' } });
  console.log(s.name, out.trim());
}
