// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

import { defineConfig, globalIgnores } from "eslint/config";
import js from "@eslint/js";

const eslintConfig = defineConfig([
  js.configs.recommended,
  globalIgnores([
    "game/**",
    "node_modules/**",
    // The untouched upstream snapshot is preserved verbatim, not linted.
    "reference/**",
  ]),
  {
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        window: "readonly",
        localStorage: "readonly",
        Image: "readonly",
        navigator: "readonly",
        addEventListener: "readonly",
        WebSocket: "readonly",
        fetch: "readonly",
        setTimeout: "readonly",
        Buffer: "readonly",
        document: "readonly",
        console: "readonly",
        URL: "readonly",
        process: "readonly",
        setInterval: "readonly",
        clearInterval: "readonly",
      },
    },
  },
]);

export default eslintConfig;
