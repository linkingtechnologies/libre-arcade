// SPDX-License-Identifier: GPL-3.0-or-later
import { defineConfig, globalIgnores } from "eslint/config";
import js from "@eslint/js";

const globals = Object.fromEntries(
  ["window", "document", "navigator", "self", "localStorage", "crypto", "console", "process", "performance", "URL",
    "Worker", "Option", "AudioContext", "ResizeObserver", "atob", "Buffer", "setTimeout"].map((name) => [name, "readonly"]),
);

export default defineConfig([
  js.configs.recommended,
  globalIgnores(["game/**", "node_modules/**", "reference/**", "public/src/perceptron/population.js"]),
  { languageOptions: { ecmaVersion: "latest", sourceType: "module", globals } },
]);
