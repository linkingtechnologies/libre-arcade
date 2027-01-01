// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Lints this folder's own code. reference/ (frozen originals) is never linted.

import { defineConfig, globalIgnores } from 'eslint/config';
import js from '@eslint/js';
import globals from 'globals';

const module = (of) => ({ ecmaVersion: 'latest', sourceType: 'module', globals: { ...of } });

export default defineConfig([
  js.configs.recommended,
  globalIgnores(['node_modules/**', 'game/**', 'reference/**', 'evidence/**']),
  { files: ['test/**', 'tools/**', 'scripts/**', 'eslint.config.mjs'], languageOptions: module(globals.node) },
  { files: ['public/**/*.js', 'tools/pixels.mjs', 'tools/replay.mjs'], languageOptions: module(globals.browser) },
]);
