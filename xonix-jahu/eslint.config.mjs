// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { defineConfig, globalIgnores } from "eslint/config";
import js from "@eslint/js";

const names = (list) => Object.fromEntries(list.map((n) => [n, "readonly"]));

export default defineConfig([
  js.configs.recommended,
  globalIgnores(["game/**", "node_modules/**", "reference/**"]),
  {
    files: ["public/**/*.js"],
    languageOptions: {
      sourceType: "module",
      globals: names(["window", "document", "performance", "requestAnimationFrame", "ImageData"]),
    },
  },
  {
    files: ["test/**/*.mjs", "tools/**/*.mjs", "scripts/**/*.mjs", "eslint.config.mjs"],
    languageOptions: { sourceType: "module", globals: names(["process", "console", "Buffer", "URL"]) },
  },
]);
