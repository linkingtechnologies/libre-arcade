// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The program speaks English. In Italian its words are changed where they are drawn: the program itself is untouched.

const PROGRAM = {
  File: 'File',
  Edit: 'Modifica',
  'Select puzzle': 'Scegli uno schema',
  'Enter new puzzle': 'Inserisci un nuovo schema',
  'Enter puzzle': 'Inserisci lo schema',
  'Read puzzle': 'Leggi uno schema da file',
  'Save puzzle': 'Salva lo schema',
  'Check puzzle': 'Controlla lo schema',
  'Show difficulty/Set scores': 'Difficoltà e punteggi',
  'Show solution': 'Mostra la soluzione',
  'Set hint level': 'Come mostrare i suggerimenti',
  'Set help level': 'Livello di aiuto',
  'Colour/uncolour candidates': 'Colora i candidati',
  'Colour/uncolour cell': 'Colora/scolora la casella',
  'Set candidate colour': 'Colore dei candidati',
  'Set cell colour': 'Colore delle caselle',
  'Set search strategy': 'Strategia di ricerca',
  Help: 'Guida del programma',
  'About SourGumdropK': 'Informazioni su SourGumdropK',
  Undo: 'Annulla',
  'Undo until consistent': 'Annulla finché è coerente',
  'Give hint': 'Dammi un suggerimento',
  'Highlight candidates': 'Evidenzia i candidati',
  'Highlight cells': 'Evidenzia le caselle',
  'Highlight inconsistencies': 'Evidenzia le incoerenze',
  'Highlight wrong answers': 'Evidenzia le risposte sbagliate',
  'No help': 'Nessun aiuto',
  'Most effective hint': 'Il suggerimento più efficace',
  'Simplest hint': 'Il suggerimento più semplice',
  'Search for a hint': 'Cerco un suggerimento',
  red: 'rosso',
  orange: 'arancione',
  yellow: 'giallo',
  green: 'verde',
  blue: 'blu',
  Puzzle: 'Schema',
  Clicks: 'Clic',
  History: 'Storico',
  Info: 'Info',
  Time: 'Tempo',
  Scores: 'Punteggi',
  Algs: 'Metodi',
  Usage: 'Usi',
  Total: 'Totale',
  Num: 'Num',
  Sum: 'Tot',
  OK: 'OK',
  'Re-calculate': 'Ricalcola',
  LOAD: 'CARICA',
  QUIT: 'ESCI',
  'Puzzle Error': 'Errore nello schema',
  'Please edit data in the white box': 'Modifica i dati nel riquadro bianco',
  'Inconsistent: please fix now': 'Incoerente: correggi adesso',
  'Unique: please continue': 'La soluzione è unica: continua pure',
  'Non-unique: please load new puzzle': 'La soluzione non è unica: carica un altro schema',
  'Error in input: cannot parse data': 'Errore: i dati non si possono leggere',
  'Error: puzzle to large for screen': 'Errore: schema troppo grande per lo schermo',

  'Enter the digits 1-9 to make the sums shown at the ends of the horizontal and vertical strips. Each digit can only appear once in each strip. Initially all candidates are shown in each cell. Left click on a candidate to delete it. Right click on a candidate to set it as the answer. Click on \'R\' to reset the cell. Note that \'R\' is still active even when not shown. Left click on the strip sum to see the possible solving combinations. Right click on the centre of a cell to see its solution. \'<\' undoes the last change. \'<<\' undoes until the puzzle is consistent. \'?\' gives a hint, the rest of the Toolbar buttons give algorithm specific hints. Left or right click on \'?\' to \'BG\' to get a hint. The buttons will turn red if a hint is found; left click to apply it,  right click to dismiss it. Middle click on \'S\' to \'BG\' to get an explanation of the hint algorithm. It is useful to set the Help option in the File menu to \'Highlight wrong answers\'. Verbose descriptions of all the program options: http://sourgumdrop.org.uk/k_index.html':
    "Scrivi le cifre da 1 a 9 in modo da ottenere le somme indicate all'inizio delle strisce orizzontali e verticali. In ogni striscia una cifra compare una volta sola. All'inizio ogni casella mostra tutti i candidati. Clic sinistro su un candidato per toglierlo. Clic destro su un candidato per sceglierlo come risposta. Clic su 'R' per ripristinare la casella ('R' funziona anche quando non si vede). Clic sinistro sulla somma di una striscia per vedere le combinazioni possibili. Clic destro al centro di una casella per vederne la soluzione. '<' annulla l'ultima modifica. '<<' annulla finché lo schema torna coerente. '?' dà un suggerimento, gli altri pulsanti della barra danno suggerimenti di un metodo preciso. Clic sinistro o destro su un pulsante da '?' a 'BG' per cercare un suggerimento. Il pulsante diventa rosso se ne trova uno: clic sinistro per applicarlo, destro per scartarlo. Clic centrale su un pulsante da 'S' a 'BG' per la spiegazione del metodo. È utile impostare, nel menu File, il livello di aiuto su 'Evidenzia le risposte sbagliate'. La descrizione completa delle opzioni era su http://sourgumdrop.org.uk/k_index.html (sito non più attivo).",

  'S: If none of the possible combinations for a strip contain a particular candidate, that candidate can be removed from all cells in the strip,and if a candidate is set as the solution for a cell, it can be removed from all other cells in the strip.':
    'S: se nessuna combinazione possibile di una striscia contiene un certo candidato, lo si può togliere da tutte le caselle della striscia; e se una cifra è la soluzione di una casella, la si può togliere dalle altre caselle della striscia.',
  'SF: If none of the possible combinations for a strip contain a particular candidate, that candidate can be removed from all cells in the strip,and if a candidate is set as the solution for a cell, it can be removed from all other cells in the strip.':
    'SF: se nessuna combinazione possibile di una striscia contiene un certo candidato, lo si può togliere da tutte le caselle della striscia; e se una cifra è la soluzione di una casella, la si può togliere dalle altre caselle della striscia.',
  'S: If none of the possible combinations for a strip contain a particular candidate, that candidate can be removed from all cells in the strip,and if a candidate is set as the solution for a cell, it can be removed from all other cells in the strip. Do these exhaustively.':
    'S: se nessuna combinazione possibile di una striscia contiene un certo candidato, lo si può togliere da tutte le caselle della striscia; e se una cifra è la soluzione di una casella, la si può togliere dalle altre caselle della striscia. Ripete tutto fino in fondo.',
  "IC: If none of a cell's candidates match with one of the strip's combinations and those digits do not occur in any of the strip's other combinations, those candidates can be removed from all cells in the strip.":
    'IC: se i candidati di una casella non si accordano con una delle combinazioni della striscia e quelle cifre non compaiono nelle altre, le si può togliere da tutte le caselle della striscia.',
  "UI: If the combinations for intersecting strips have in common exactly one unique digit, that digit must occur in the intersecting cell, and so all other candidates can be removed from that cell.":
    "UI: se le combinazioni di due strisce che si incrociano hanno in comune una sola cifra, quella va nella casella dell'incrocio: tutti gli altri candidati si possono togliere.",
  "UC: A strip has a combination with a unique digit. If this unique digit remains as a candidate in one cell while another cell in the strip does not contain any of the other digits for its combination, the unique digit can be removed from the first cell.":
    "UC: una striscia ha una combinazione con una cifra che le altre non hanno. Se quella cifra resta candidata in una casella, mentre un'altra casella non ha nessuna delle altre cifre della sua combinazione, la si può togliere dalla prima.",
  "PP: If all of a strip's permitted permutations place the same digit in the same cell, it must be the solution for the cell, and all other candidates in the cell can be removed.":
    'PP: se tutte le disposizioni permesse di una striscia mettono la stessa cifra nella stessa casella, quella è la soluzione e gli altri candidati si possono togliere.',
  "H1: When a strip has a unique combination and one of the combination's digits remains in only one cell, it must be the solution for that cell and all the other candidates in the cell can be removed.":
    "H1: quando una striscia ha una sola combinazione possibile e una sua cifra resta in una sola casella, è la soluzione di quella casella e gli altri candidati si possono togliere.",
  "H2: When a strip has a unique combination and 2 of the combination's digits remains in only 2 cells, they must be the solution for those cells and all the other candidates in the cells can be removed.":
    'H2: quando una striscia ha una sola combinazione possibile e due sue cifre restano in sole due caselle, sono le soluzioni di quelle caselle e gli altri candidati si possono togliere.',
  "H3: When a strip has a unique combination and 3 of the combination's digits remains in only 3 cells, they must be the solution for those cells and all the other candidates in the cells can be removed.":
    'H3: quando una striscia ha una sola combinazione possibile e tre sue cifre restano in sole tre caselle, sono le soluzioni di quelle caselle e gli altri candidati si possono togliere.',
  'N2: When a strip has 2 cells which share the same 2 candidates and no others, these 2 candidates must be the solution for those cells and all other occurrences of these candidates in the strip can be removed.':
    'N2: quando due caselle di una striscia hanno gli stessi due candidati e nessun altro, quelle cifre sono le loro e si possono togliere dal resto della striscia.',
  'N3: When a strip has 3 cells which share the same 3 candidates and no others, these 3 candidates must be the solution for those cells and all other occurrences of these candidates in the strip can be removed.':
    'N3: quando tre caselle di una striscia hanno gli stessi tre candidati e nessun altro, quelle cifre sono le loro e si possono togliere dal resto della striscia.',
  'N4: When a strip has 4 cells which share the same 4 candidates and no others, these 4 candidates must be the solution for those cells and all other occurrences of these candidates in the strip can be removed.':
    'N4: quando quattro caselle di una striscia hanno gli stessi quattro candidati e nessun altro, quelle cifre sono le loro e si possono togliere dal resto della striscia.',
  'XW: If a unique candidate occurs at the intersections of 2 rows and 2 columns and for either the rows or the columns this is the only place it occurs, that candidate can be removed from the rest of the other columns or rows.':
    'XW: se un candidato sta agli incroci di due righe e due colonne, e nelle righe (o nelle colonne) non compare altrove, lo si può togliere dal resto delle colonne (o delle righe).',
  "CB: The candidates in a cell have upper and lower values ('bounds') determined by the row sum and the possible candidates in the other cells. Candidates outside these bounds can be removed.":
    "CB: la somma della striscia e i candidati delle altre caselle fissano un valore minimo e uno massimo per ogni casella. I candidati fuori da questi limiti si possono togliere.",
  "IN: When a region of the grid is isolated and is connected to the rest by a single cell ('neck') the solution for that cell can be found by subtracting the row and column sums for the isolated region.":
    "IN: quando una zona dello schema è collegata al resto da una sola casella (il 'collo'), la soluzione di quella casella si ottiene sottraendo le somme di righe e colonne della zona.",
  'BG: When none of the algorithms can find a hint make the best guess.': 'BG: quando nessun metodo trova un suggerimento, fa il tentativo più promettente.',
};

const ABOUT_START = 'SourGumdropK: http://sourgumdrop.org.uk\n';
const ABOUT_NOTE =
  "SourGumdropK è software libero: puoi ridistribuirlo e modificarlo secondo la GNU General Public License versione 2 o successive, senza alcuna garanzia. Il testo originale, in inglese, è qui sotto.\n\n";

const PATTERNS = [
  [/^Apply (\w+) algorithm$/, (m) => `Applica il metodo ${m[1]}`],
  [/^Error in input at line (\d+) : correct it or Quit$/, (m) => `Errore alla riga ${m[1]}: correggi o esci`],
  [/^Error near cell (\d+)$/, (m) => `Errore vicino alla casella ${m[1]}`],
];

const PAGE = {
  en: {
    arcade: 'Libre Arcade',
    help: 'Help & credits',
    close: 'Close',
    ok: 'OK',
    remove: 'Remove candidate',
    answer: 'Set answer',
    reset: 'Reset cell (R)',
    solution: 'Show solution',
    colour: 'Colour cell',
    digits: 'Digits of this cell',
    stopped: 'The original program closes itself at this point, with an error. Press OK to start again.',
    loading: 'Loading…',
  },
  it: {
    arcade: 'Libre Arcade',
    help: 'Aiuto e crediti',
    close: 'Chiudi',
    ok: 'OK',
    remove: 'Togli il candidato',
    answer: 'Scegli la risposta',
    reset: 'Ripristina la casella (R)',
    solution: 'Mostra la soluzione',
    colour: 'Colora la casella',
    digits: 'Cifre di questa casella',
    stopped: 'A questo punto il programma originale si chiude da solo, con un errore. Premi OK per ricominciare.',
    loading: 'Carico…',
  },
};

export const LANGUAGES = ['en', 'it'];
export const page = (language, key) => PAGE[language][key];

export function translate(language, text) {
  if (language !== 'it') return text;
  if (Object.hasOwn(PROGRAM, text)) return PROGRAM[text];
  const trimmed = text.trimEnd();
  if (Object.hasOwn(PROGRAM, trimmed)) return PROGRAM[trimmed];
  for (const [pattern, make] of PATTERNS) {
    const match = pattern.exec(trimmed);
    if (match) return make(match);
  }
  if (text.startsWith(ABOUT_START)) return ABOUT_NOTE + text;
  return text;
}
