// SPDX-License-Identifier: GPL-3.0-or-later
// Lints this folder's own code: dev tooling (scripts/, test/, tools/) and the
// Libre Arcade shell in public/src/. The original game in public/original/
// (and public/src/editor-fixed.js, derived from the authors' editor) and the
// recovered files in reference/ are preserved as their authors wrote
// them and are never reformatted or linted.

import { defineConfig, globalIgnores } from "eslint/config";
import js from "@eslint/js";
import globals from "globals";

export default defineConfig([
  js.configs.recommended,
  globalIgnores(["node_modules/**", "game/**", "public/original/**", "public/src/editor-fixed.js", "reference/**", "evidence/**"]),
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
