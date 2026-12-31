// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// As much of the Tk canvas as the script uses: a list of items, in drawing order, found by tag.

export function createCanvas() {
  let items = [];
  const tagged = (tag) => items.filter((item) => item.tags.includes(tag));
  const add = (type, coords, options) => items.push({ type, coords, ...options });
  return {
    get items() {
      return items;
    },
    oval: (coords, { fill = '', outline = 'black', width = 1, tags }) => add('oval', coords, { fill, outline, width, tags }),
    rectangle: (coords, { fill = '', outline = 'black', width = 1, tags }) => add('rectangle', coords, { fill, outline, width, tags }),
    text: (coords, { text, fill = 'black', tags }) => add('text', coords, { text: String(text), fill, tags }),
    delete(tag) {
      items = items.filter((item) => !item.tags.includes(tag));
    },
    itemconfigure(tag, options) {
      for (const item of tagged(tag)) Object.assign(item, options);
    },
  };
}
