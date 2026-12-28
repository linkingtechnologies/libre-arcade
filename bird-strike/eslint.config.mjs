// SPDX-License-Identifier: GPL-3.0-only
// Lints the page (public/js), the tools and the tests. Not reference/ (upstream, frozen) or game/ (build output).
import { defineConfig, globalIgnores } from "eslint/config";
import js from "@eslint/js";

const node = { console: "readonly", process: "readonly", URL: "readonly", Buffer: "readonly", atob: "readonly" };
const browser = {
  window: "readonly", document: "readonly", atob: "readonly", performance: "readonly",
  requestAnimationFrame: "readonly", AudioContext: "readonly",
};

export default defineConfig([
  js.configs.recommended,
  globalIgnores(["node_modules/**", "reference/**", "game/**"]),
  { languageOptions: { ecmaVersion: "latest", sourceType: "module", globals: node } },
  { files: ["public/**/*.js"], languageOptions: { globals: browser } },
]);
