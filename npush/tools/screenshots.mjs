#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Writes screenshots/ from the port itself, with Microsoft Edge without a window.
//   node tools/screenshots.mjs            (set EDGE if Edge is elsewhere)

import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const EDGE = process.env.EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const root = new URL('../', import.meta.url);
const SHOTS = [['01-in-play', 17], ['02-title', 0], ['03-dynamite', 3]];

const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname;
  try {
    const body = await readFile(new URL(`.${path}`, root));
    response.writeHead(200, { 'content-type': path.endsWith('.js') ? 'text/javascript' : 'text/html' });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end();
  }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));

for (const [name, level] of SHOTS) {
  await promisify(execFile)(EDGE, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=960,576',
    '--virtual-time-budget=3000', `--screenshot=${fileURLToPath(new URL(`screenshots/${name}.png`, root))}`,
    `http://127.0.0.1:${server.address().port}/tools/shot.html?level=${level}`,
  ]);
}
server.close();
