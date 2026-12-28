// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The language and the sound setting. The game itself keeps nothing between visits, like the cartridge.
export const UI_PREFS_KEY = 'libre-arcade.ant-eater.ui.v1';
export const DEFAULT_UI_PREFS = Object.freeze({ language: 'en', audio: true });

export function normalizeUiPrefs(value = {}) {
  return { language: value.language === 'it' ? 'it' : 'en', audio: value.audio !== false };
}

// Even reading window.localStorage can throw in a locked-down browser, hence the try blocks.
export function loadUiPrefs(storage) {
  try {
    const raw = (storage ?? globalThis.localStorage)?.getItem(UI_PREFS_KEY);
    return normalizeUiPrefs(raw ? JSON.parse(raw) : DEFAULT_UI_PREFS);
  } catch { return { ...DEFAULT_UI_PREFS }; }
}
export function saveUiPrefs(prefs, storage) {
  const normalized = normalizeUiPrefs(prefs);
  try { (storage ?? globalThis.localStorage)?.setItem(UI_PREFS_KEY, JSON.stringify(normalized)); } catch {}
  return normalized;
}
export function resetUiPrefs(storage) {
  try { (storage ?? globalThis.localStorage)?.removeItem(UI_PREFS_KEY); } catch {}
  return { ...DEFAULT_UI_PREFS };
}
