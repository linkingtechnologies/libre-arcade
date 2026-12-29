// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Scrive l'elenco delle partite da far giocare all'oracolo.
// Uso: node tools/casi.mjs [partitePerGioco] [passi] > casi.txt

import { argv, stdout } from 'node:process';
import { VARIANTI } from '../public/src/engine/varianti.js';

const quante = Number(argv[2] ?? 3);
const passi = Number(argv[3] ?? 200);

// Ordine: decks slots faceup facedown jokers tmps p0 p1 p2 p3 (-1 = standard).
const STANDARD = [-1, -1, -1, -1, -1, -1, -1, -1, -1, -1];
const con = (modifiche) => STANDARD.map((v, i) => modifiche[i] ?? v);

export const PERSONALIZZATE = [
  ['Spider', con({ 6: 1 })],
  ['Spider', con({ 6: 2 })],
  ['Spider', con({ 0: 1 })],
  ['Spider', con({ 4: 2 })],
  ['Gypsy', con({ 1: 10, 3: 3 })],
  ['Klondike', con({ 6: 1, 7: 1, 8: 3 })],
  ['Seahaven', con({ 6: 1 })],
  ['Seahaven', con({ 4: 3, 5: 2 })],
  ['Free Cell', con({ 5: 6, 1: 7 })],
  ['Free Cell', con({ 0: 2, 1: 10 })],
  ['Free Cell', con({ 4: 4 })],
  ['Midnight Oil', con({ 7: 5, 9: 3 })],
  ['Calculation', con({ 2: 3 })],
  ["Michael's Fantasy", con({ 1: 8, 2: 3, 3: 2, 9: 9 })],
  ['Royal Cotillion', con({ 1: 4, 2: 2, 5: 8 })],
  ["Baker's Dozen", con({ 1: 8 })],
  ["Baker's Dozen", con({ 1: 2 })],
];

const casi = [...VARIANTI.map((v) => [v.nome, STANDARD]), ...PERSONALIZZATE];
let azioni = 1;
for (const [nome, opzioni] of casi) {
  for (let i = 0; i < quante; i++) {
    const seme = i === 0 ? 1 : (i * 7919 + 12345) % 1000000000;
    stdout.write(`${passi} ${azioni++} ${seme} ${opzioni.join(' ')} ${nome}\n`);
  }
}
