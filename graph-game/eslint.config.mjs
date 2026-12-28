// SPDX-License-Identifier: GPL-3.0-or-later
// The recovered files in reference/ are preserved as their author wrote them
// and are never reformatted or linted.

import { defineConfig, globalIgnores } from "eslint/config";
import js from "@eslint/js";
import globals from "globals";

export default defineConfig([
  js.configs.recommended,
  globalIgnores(["node_modules/**", "game/**", "dist/**", ".cache/**", "reference/**"]),
  {
    files: ["scripts/**", "test/**", "tools/**", "eslint.config.mjs"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.node, ...globals.browser },
    },
  },
  {
    files: ["public/src/**"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "script",
      globals: { ...globals.browser },
    },
  },
]);
