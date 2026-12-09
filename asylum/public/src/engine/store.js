// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The files the game writes (the settings, the Id permit, the score tables) kept in the browser's localStorage, one key per
// file ("asylum:config", "asylum:scores-ego", ...), the bytes as base64. A browser that refuses localStorage (private mode,
// a full quota) gets a store in memory for the session: nothing is lost in the page, only across visits. The same shape as
// files.js's memoryStore: get(name) is the bytes or null, set(name, bytes).

import { memoryStore } from './files.js';

export function localStore(storage = globalThis.localStorage, prefix = 'asylum:') {
  const fallback = memoryStore();
  let usable = false;
  try {
    storage.setItem(`${prefix}probe`, '1');
    storage.removeItem(`${prefix}probe`);
    usable = true;
  } catch { /* no storage: memory */ }
  if (!usable) return Object.assign(fallback, { persistent: false });
  return {
    persistent: true,
    get(name) {
      const s = storage.getItem(prefix + name);
      if (s === null) return null;
      try { return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); } catch { return null; }
    },
    set(name, bytes) {
      let s = '';
      for (const b of bytes) s += String.fromCharCode(b);
      try { storage.setItem(prefix + name, btoa(s)); } catch { fallback.set(name, bytes); }
    },
  };
}
