// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { defineConfig, globalIgnores } from "eslint/config";
import js from "@eslint/js";

const nodeGlobals = {
  process: "readonly",
  console: "readonly",
  Buffer: "readonly",
  URL: "readonly",
  performance: "readonly",
  setTimeout: "readonly",
  clearTimeout: "readonly",
  structuredClone: "readonly",
  globalThis: "readonly",
};

// The engine modules run in the browser (diagnostic page, game page) and in Node (tests, tools).
const sharedGlobals = { globalThis: "readonly", console: "readonly" };

const browserGlobals = {
  ...sharedGlobals,
  window: "readonly",
  document: "readonly",
  location: "readonly",
  performance: "readonly",
  requestAnimationFrame: "readonly",
  cancelAnimationFrame: "readonly",
  fetch: "readonly",
  Blob: "readonly",
  URL: "readonly",
  URLSearchParams: "readonly",
  FileReader: "readonly",
  DecompressionStream: "readonly",
  Response: "readonly",
  TextDecoder: "readonly",
  ImageData: "readonly",
  ResizeObserver: "readonly",
  getComputedStyle: "readonly",
  localStorage: "readonly",
  navigator: "readonly",
  HTMLElement: "readonly",
  Option: "readonly",
  setTimeout: "readonly",
};

export default defineConfig([
  js.configs.recommended,
  globalIgnores([
    "node_modules/**",
    "game/**",
    // The recovered original, kept unmodified.
    "reference/**",
    // Local evidence and traces (not committed).
    "traces/**",
    "evidence/game/local/**",
    "evidence/game-gl/local/**",
  ]),
  {
    files: ["public/**/*.mjs"],
    languageOptions: { ecmaVersion: "latest", sourceType: "module", globals: sharedGlobals },
  },
  {
    // The page (browser only) and the PNG decoder (DecompressionStream in the browser, node:zlib in Node)
    files: ["public/src/app.mjs", "public/src/png.mjs"],
    languageOptions: { ecmaVersion: "latest", sourceType: "module", globals: browserGlobals },
  },
  {
    files: ["diagnostic/**/*.mjs"],
    languageOptions: { ecmaVersion: "latest", sourceType: "module", globals: browserGlobals },
  },
  {
    files: ["test/**/*.mjs", "tools/**/*.mjs", "scripts/**/*.mjs", "eslint.config.mjs"],
    languageOptions: { ecmaVersion: "latest", sourceType: "module", globals: nodeGlobals },
  },
]);
