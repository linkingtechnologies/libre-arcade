// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Language and sound, remembered between visits. Nothing of the game is stored: like the original, the
// high score lasts until the page is closed.
export const KEY = 'libre-arcade.sea-chase.ui.v1';
export const DEFAULTS = Object.freeze({ language: 'en', audio: true });

const normal = (value = {}) => ({ language: value.language === 'it' ? 'it' : 'en', audio: value.audio !== false });

// reading window.localStorage itself can throw where storage is blocked
export function loadUiPrefs(storage) {
  try {
    const raw = (storage ?? globalThis.localStorage)?.getItem(KEY);
    return raw ? normal(JSON.parse(raw)) : { ...DEFAULTS };
  } catch { return { ...DEFAULTS }; }
}
export function saveUiPrefs(prefs, storage) {
  const value = normal(prefs);
  try { (storage ?? globalThis.localStorage)?.setItem(KEY, JSON.stringify(value)); } catch { /* keep them for this visit */ }
  return value;
}
export function resetUiPrefs(storage) {
  try { (storage ?? globalThis.localStorage)?.removeItem(KEY); } catch { /* nothing was stored */ }
  return { ...DEFAULTS };
}
