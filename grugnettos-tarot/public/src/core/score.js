// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Four-player score after the FFT rules.

export const PASS = 0;
export const PRISE = 1;
export const GARDE = 2;
export const GARDE_SANS = 3;
export const GARDE_CONTRE = 4;

export const MULTIPLIER = [0, 1, 2, 4, 6];
export const NEEDED = [56, 51, 41, 36]; // by the number of oudlers the taker ends with

// A slam is every trick. Its bonuses, like those of the handfuls, do not grow with the contract.
export const SLAM_ANNOUNCED = 400;
export const SLAM_UNANNOUNCED = 200;
export const SLAM_MISSED = 200; // announced and not made
export const SLAM_DEFENCE = 200; // the defence took every trick

/**
 * `petitAuBout` is 'taker', 'defence' or null: the side that took the last trick when it held the 1.
 * `handfuls` is the sum of the bonuses of the handfuls shown, by either side: it goes to the winner.
 * `slam` is 'taker', 'defence' or null: the side that took every trick.
 * Returns what each defender loses (`value`, negative when the taker fails) and the four scores.
 */
export function scoreDeal({ taker, contract, takerPoints, oudlers, petitAuBout, handfuls = 0, slam = null, slamAnnounced = false }) {
  const needed = NEEDED[oudlers];
  const won = takerPoints >= needed;
  const margin = Math.ceil(Math.abs(takerPoints - needed)); // a half point goes to the winning side
  const multiplier = MULTIPLIER[contract];
  let value = (25 + margin) * multiplier * (won ? 1 : -1);
  if (petitAuBout) value += 10 * multiplier * (petitAuBout === 'taker' ? 1 : -1);
  const handfulBonus = handfuls ? handfuls * (won ? 1 : -1) : 0;
  let slamBonus = 0;
  if (slam === 'taker') slamBonus = slamAnnounced ? SLAM_ANNOUNCED : SLAM_UNANNOUNCED;
  else {
    if (slamAnnounced) slamBonus -= SLAM_MISSED;
    if (slam === 'defence') slamBonus -= SLAM_DEFENCE;
  }
  value += handfulBonus + slamBonus;
  const scores = [0, 1, 2, 3].map((seat) => (seat === taker ? 3 * value : -value));
  return { needed, won, margin, value, scores, handfulBonus, slamBonus };
}
