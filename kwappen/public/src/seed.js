// SPDX-FileCopyrightText: 2001-2004 Jens Schulz
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//
// set_random() of KWappen: the seed of rand() is made from the text ctime()
// gives for the time the program starts.

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (n) => String(n).padStart(2, '0');

/** ctime() of a Date, in local time: "Wed Jun 30 21:49:08 1993\n". */
export function ctime(date) {
  return `${DAYS[date.getDay()]} ${MONTHS[date.getMonth()]}${String(date.getDate()).padStart(3)} `
    + `${two(date.getHours())}:${two(date.getMinutes())}:${two(date.getSeconds())} ${date.getFullYear()}\n`;
}

export function seedFromText(text) {
  let seed = 0;
  for (let i = 0; i < text.length; i++) seed += text.charCodeAt(i) * i;
  return seed;
}
