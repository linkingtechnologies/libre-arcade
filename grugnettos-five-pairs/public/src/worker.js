// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

import { Game, createRnd } from "./shubert/board.js";
import { engineById } from "./engines.js";
import { playMatch } from "./match.js";

self.onmessage = ({ data }) => {
  try {
    if (data.type === "move") {
      const game = new Game(data.moves);
      self.postMessage({ id: data.id, loc: engineById(data.engine).choose(game, createRnd(data.seed)) });
    } else {
      self.postMessage({ id: data.id, result: playMatch(data.first, data.second, data.seed) });
    }
  } catch (error) {
    self.postMessage({ id: data.id, error: String(error?.message ?? error) });
  }
};
