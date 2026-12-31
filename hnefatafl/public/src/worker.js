// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Runs the computer player away from the page, so the page stays alive while it thinks.

import { createComputer } from './computer.js';

self.onmessage = ({ data }) => {
  const { rules, pieces, turn, history, level } = data;
  const computer = createComputer(rules, turn, level);
  const answer = computer.choose({ pieces, turn }, history, (progress) => self.postMessage({ progress }));
  self.postMessage({ answer });
};
