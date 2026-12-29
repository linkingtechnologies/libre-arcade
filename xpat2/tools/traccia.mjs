// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Rifà in JavaScript le azioni di una traccia dell'oracolo C e confronta.
// Uso: node tools/traccia.mjs traccia.txt[.gz]

import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { argv, exit } from 'node:process';
import { pathToFileURL } from 'node:url';
import { Partita } from '../public/src/engine/partita.js';

const OPZIONI = ['decks', 'slots', 'faceup', 'facedown', 'jokers', 'tmps', 'param0', 'param1', 'param2', 'param3'];

function impronta(numeri) {
  let h = 2166136261;
  for (const n of numeri) h = Math.imul(h ^ n, 16777619) >>> 0;
  return h.toString(16).padStart(8, '0');
}

function statoDi(p) {
  const n = [...p.ind];
  for (let i = 0; i < p.carte.length; i++) n.push(p.carte[i], p.visibili[i] ? 1 : 0);
  n.push(...p.contatori, p.penalita, p.numeroMosse, p.puntatore, p.memorizzate, p.finita ? 1 : 0, p.segnalibro);
  return impronta(n);
}

function mosseLecite(p) {
  const n = [];
  for (let m = 0; m < p.numMazzetti; m++) {
    let c = p.sequenzaMassima(m, p.primaCarta(m));
    if (c < 0) continue;
    for (; c <= p.ultimaCarta(m); c++) {
      for (let d = 0; d < p.numMazzetti; d++) if (d !== m && p.mossaValida(c, d)) n.push(c, d);
    }
  }
  return n;
}

function rigaDiStato(p, azione, a, b, esito) {
  const lecite = mosseLecite(p);
  const consigli = p.suggerimenti().map((s) => `${s.src}:${s.dst},`).join('');
  return `${azione} ${a} ${b} ${Number(esito)} ${statoDi(p)} ${lecite.length / 2} ${impronta(lecite)} `
    + `${p.punteggio() ?? 0} ${consigli}`;
}

function esegui(p, azione, a, b) {
  switch (azione) {
    case 'M': return p.muovi(a, b);
    case 'D': return p.distribuisciCarte();
    case 'U': return p.annulla();
    case 'R': return p.ripeti();
    case 'C': return p.clicca(a, b);
    case 'B': return p.portaInBase(a);
    case 'T': return p.portaTuttoInBase();
    case 'O': return p.ruotaColonna(a, b === 1);
    case 'K': p.mettiSegnalibro(); return 1;
    case 'G': p.tornaAlSegnalibro(); return 1;
    case 'I': p.ricomincia(); return 1;
    case 'W': return p.muoviDaSolo(30);
    default: throw new Error(`Azione sconosciuta: ${azione}`);
  }
}

// Restituisce { partite, passi, differenze: [primi errori] }.
export function confronta(testo) {
  let partita = null;
  let intestazione = '';
  let partite = 0;
  let passi = 0;
  const differenze = [];
  let saltata = false;

  for (const riga of testo.split('\n')) {
    if (!riga) continue;
    if (riga.startsWith('#')) {
      intestazione = riga;
      const campi = riga.slice(2).split(' ');
      const opzioni = { seed: Number(campi[2]) };
      OPZIONI.forEach((nome, i) => {
        const v = Number(campi[3 + i]);
        if (v >= 0) opzioni[nome] = v;
      });
      partite++;
      saltata = false;
      partita = new Partita(campi.slice(13).join(' '), opzioni);
      continue;
    }
    if (saltata) continue;
    const [azione, a, b] = riga.split(' ');
    let mia;
    try {
      const esito = azione === 'N' ? 1 : esegui(partita, azione, Number(a), Number(b));
      mia = rigaDiStato(partita, azione, a, b, esito);
    } catch (errore) {
      mia = `errore: ${errore.message}`;
    }
    passi++;
    if (mia !== riga) {
      saltata = true;
      differenze.push({ intestazione, passo: passi, c: riga, js: mia });
    }
  }
  return { partite, passi, differenze };
}

if (import.meta.url === pathToFileURL(argv[1] ?? '').href) {
  const file = argv[2];
  const dati = readFileSync(file);
  const { partite, passi, differenze } = confronta((file.endsWith('.gz') ? gunzipSync(dati) : dati).toString());
  console.log(`${partite} partite, ${passi} passi, ${differenze.length} partite diverse`);
  for (const d of differenze.slice(0, 6)) {
    console.log(`\n${d.intestazione}\n  passo ${d.passo}\n  C : ${d.c.slice(0, 200)}\n  JS: ${d.js.slice(0, 200)}`);
  }
  exit(differenze.length ? 1 : 0);
}
