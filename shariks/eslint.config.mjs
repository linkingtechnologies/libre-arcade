// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

import { defineConfig, globalIgnores } from "eslint/config";
import js from "@eslint/js";

const eslintConfig = defineConfig([
  js.configs.recommended,
  globalIgnores([
    "game/**",
    "node_modules/**",
    // The untouched upstream Java snapshot is preserved verbatim, not linted.
    "reference/**",
  ]),
  {
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        window: "readonly",
        document: "readonly",
        console: "readonly",
        URL: "readonly",
        process: "readonly",
        Buffer: "readonly",
        setInterval: "readonly",
        clearInterval: "readonly",
        addEventListener: "readonly",
        requestAnimationFrame: "readonly",
        createImageBitmap: "readonly",
        fetch: "readonly",
        Blob: "readonly",
        Response: "readonly",
        DecompressionStream: "readonly",
        ImageData: "readonly",
        HTMLAnchorElement: "readonly",
        HTMLButtonElement: "readonly",
        navigator: "readonly",
        setTimeout: "readonly",
        WebSocket: "readonly",
      },
    },
  },
]);

export default eslintConfig;
