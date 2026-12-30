// Ported from TaroTux 0.5.1 (tarot/cards/Card, CardsArray, Hand, Trick; tarot/ai/Informations,
// Vision). Copyright 2003-2005 Marie Tonnelier; original version Benjamin Burckhart,
// Fanny Klipfel & Marie Tonnelier. JavaScript port 2026, Libre Arcade contributors.
// SPDX-License-Identifier: GPL-2.0-or-later
//
// This is the computer player's own picture of the game, kept as the original had it so the two
// can be compared. Only what the computer player uses is here. The quirks are intentional:
// see specs/port-map.md before "fixing" anything.

import { systemRandom } from '../../core/random.js';

export const CLUB = 0;
export const DIAMOND = 1;
export const SPADE = 2;
export const HEART = 3;
export const TRUMP = 4;
export const EXCUSE = 5;
export const ALL = 6;

export const ACE = 1;
export const JACK = 11;
export const KNIGHT = 12;
export const QUEEN = 13;
export const KING = 14;

export const IN_HAND = 1;
export const PLAYED = 2;
export const ECARTED = 3;

/** The card with TaroTux's index 0..77 (the same order as DECK in core/cards.js). */
export function makeCard(index, owner = null) {
  const color = index < 56 ? Math.floor(index / 14) : index === 56 ? EXCUSE : TRUMP;
  const value = index < 56 ? (index % 14) + 1 : index - 56;
  const bout = index === 56 || index === 57 || index === 77;
  let points = 0.5;
  if (bout || (index < 56 && value === KING)) points = 4.5;
  else if (index < 56 && value >= JACK) points = value - 9.5;
  return { index, color, value, points, bout, state: IN_HAND, owner };
}

/** TaroTux's hand order: clubs, diamonds, spades, hearts, trumps, each rising, then the Excuse. */
export const byHandOrder = (a, b) => (a.color === EXCUSE ? 100 : a.index) - (b.color === EXCUSE ? 100 : b.index);

export class Hand {
  constructor(cards = [], random = systemRandom) {
    this.array = cards;
    this.random = random;
  }

  getLength() {
    return this.array.length;
  }

  getCard(i) {
    if (i < 0 || i >= this.array.length) throw new RangeError(`card ${i} of ${this.array.length}`);
    return this.array[i];
  }

  some(test) {
    return this.array.some((card) => card.state === IN_HAND && test(card));
  }

  count(test) {
    return this.array.filter((card) => card.state === IN_HAND && test(card)).length;
  }

  getCardIndex(value, color) {
    return this.array.findIndex((card) => card.value === value && card.state === IN_HAND
      && (color === undefined ? card.color !== TRUMP : card.color === color));
  }

  hasColor(color) {
    return this.some((card) => card.color === color);
  }

  trumpsCount() {
    return this.count((card) => card.color === TRUMP);
  }

  boutsCount() {
    return this.count((card) => card.bout);
  }

  hasPetit() {
    return this.some((card) => card.value === 1 && card.color === TRUMP);
  }

  hasExcuse() {
    return this.some((card) => card.color === EXCUSE);
  }

  has21() {
    return this.some((card) => card.value === 21);
  }

  hasCard(value, color) {
    return this.some((card) => card.value === value && card.color === color);
  }

  hasKing(color) {
    return this.some((card) => card.value === KING && (color === undefined ? card.color !== TRUMP : card.color === color));
  }

  hasQueen() {
    return this.some((card) => card.value === QUEEN && card.color !== TRUMP);
  }

  hasKnight() {
    return this.some((card) => card.value === KNIGHT && card.color !== TRUMP);
  }

  hasLongSuit(color) {
    return this.sameColorCount(color) > 6;
  }

  sameColorCount(color) {
    return this.count((card) => card.color === color);
  }

  sameColoredCardsCount(color) {
    return this.sameColorCount(color);
  }

  pointsCount() {
    return this.array.reduce((sum, card) => sum + card.points, 0);
  }

  facesCount(face) {
    return this.count((card) => card.value === face && card.color !== TRUMP);
  }

  majorTrumpsCount() {
    return this.count((card) => card.color === TRUMP && card.value > 15);
  }

  weddingsCount() {
    let count = 0;
    for (let color = CLUB; color < TRUMP; color++) {
      if (this.hasCard(KING, color) && this.hasCard(QUEEN, color)) count++;
    }
    return count;
  }

  kingsWithoutQueenCount() {
    let count = 0;
    for (let color = CLUB; color < TRUMP; color++) {
      if (this.hasCard(KING, color) && !this.hasCard(QUEEN, color)) count++;
    }
    return count;
  }

  queensWithoutKingCount() {
    let count = 0;
    for (let color = CLUB; color < TRUMP; color++) {
      if (!this.hasCard(KING, color) && this.hasCard(QUEEN, color)) count++;
    }
    return count;
  }

  cutsCount() {
    let count = 0;
    for (let color = CLUB; color < TRUMP; color++) if (!this.hasColor(color)) count++;
    return count;
  }

  singletonsCount() {
    // As written: the count of cards is not reset from one suit to the next, and played cards count.
    let count = 0;
    let colorCount = 0;
    for (let color = CLUB; color < TRUMP; color++) {
      for (const card of this.array) if (card.color === color) colorCount++;
      if (colorCount === 1) count++;
    }
    return count;
  }

  majorTrumpsInSuitCount() {
    const majors = this.majorTrumpsCount();
    if (majors <= 1) return 0;
    if (majors === 6) return 6;
    const has = (value) => this.hasCard(value, TRUMP);
    const [h16, h17, h18, h19, h20, h21] = [16, 17, 18, 19, 20, 21].map(has);
    let count = 0;
    if (h16 && h17) {
      count = 2;
      if (h18) {
        count++;
        if (h19) {
          count++;
          if (h20) count++;
        }
      }
    } else if (!h16 && h17 && h18) {
      count = 2;
      if (h19) {
        count++;
        if (h20) {
          count++;
          if (h21) count++;
        }
      }
    } else if (!h16 && !h17 && h18 && h19) {
      count = 2;
      if (h20) {
        count++;
        if (h21) count++;
      }
    } else if (!h16 && !h17 && !h18 && h19 && h20) {
      count = 2;
      if (h21) count++;
    }
    return count;
  }

  shortestCut(counts) {
    let cut = -1;
    let shortest = 10;
    for (let color = CLUB; color < TRUMP; color++) {
      if (!this.hasKing(color) && counts[color] < shortest) {
        shortest = counts[color];
        cut = color;
      }
    }
    return cut;
  }

  /** Index of the card to discard next. It can land on a King or a trump: the original's fault. */
  lowestCard() {
    let j = 0;
    while (this.getCard(j).color > SPADE) j++;
    let minValue = this.getCard(j).value;
    let index = j;
    while (this.getCard(index).state !== IN_HAND) index++;
    for (let i = j + 1; i < this.getLength(); i++) {
      const card = this.getCard(i);
      if (card.value < minValue && card.state === IN_HAND && card.color < TRUMP && card.value !== KING) {
        index = i;
        minValue = card.value;
      }
    }
    return index;
  }

  colorToPlay(color) {
    if (this.hasColor(color)) return color;
    return this.hasColor(TRUMP) ? TRUMP : ALL;
  }

  /** The original returns null for every colour: its search only runs for "ALL", which no card has. */
  getBestCard() {
    return null;
  }

  getWorstCard(color) {
    if (color === undefined) return this.#worstOfAll();
    let i = 0;
    while (this.getCard(i).color !== color || this.getCard(i).state !== IN_HAND) {
      if (i === 17) return null;
      i++;
    }
    let worst = this.getCard(i);
    for (let j = i + 1; j < this.getLength(); j++) {
      const card = this.getCard(j);
      if (card.color === color && card.state === IN_HAND && card.value < worst.value) worst = card;
    }
    return worst;
  }

  #worstOfAll() {
    let i = 0;
    while (this.getCard(i).state !== IN_HAND) {
      if (i === 17) return null;
      i++;
    }
    let worst = this.getCard(i);
    if (worst.value === 1) return worst;
    for (let j = i + 1; j < this.getLength(); j++) {
      const card = this.getCard(j);
      if (card.state === IN_HAND && card.value < worst.value) worst = card;
      if (worst.value === 1) return worst;
    }
    return worst;
  }

  getUpperTrump(value) {
    if (!this.hasColor(TRUMP)) return this.hasExcuse() ? this.getCard(this.getCardIndex(0)) : null;
    let i = 0;
    while (i < this.getLength()) {
      const card = this.getCard(i);
      if (card.color === TRUMP && card.state === IN_HAND && card.value >= value) break;
      i++;
    }
    if (i === 0 || i === 18) return null;
    let best = this.getCard(i);
    for (let j = i + 1; j < this.getLength(); j++) {
      const card = this.getCard(j);
      if (card.color === TRUMP && card.state === IN_HAND && card.value > value && card.value < best.value) best = card;
    }
    return best;
  }

  getCourt() {
    for (let color = CLUB; color < TRUMP; color++) {
      const count = this.sameColorCount(color);
      if (count === 1 || count === 2) return this.highestInColor(color);
    }
    return null;
  }

  getRandom(color) {
    if (color !== undefined && color !== ALL) {
      for (let i = 0; i < 18; i++) {
        const card = this.getCard(i);
        if (card.color === color && card.state === IN_HAND) return card;
      }
    }
    if (!this.array.some((card) => card.state === IN_HAND)) throw new Error('no card left');
    let index = this.random.nextInt(18);
    while (this.getCard(index).state !== IN_HAND) index = this.random.nextInt(18);
    return this.getCard(index);
  }

  canGoUpper(card) {
    return card != null && this.some((own) => own.color === card.color && own.value > card.value);
  }

  getPetit() {
    return this.array.find((card) => card.color === TRUMP && card.value === 1) ?? null;
  }

  // Both return the first card still in hand, whatever its colour, when there is none of the colour.
  highestInColor(color) {
    return this.#extreme(color, 0, (value, best) => value > best);
  }

  lowestInColor(color) {
    return this.#extreme(color, 99, (value, best) => value < best);
  }

  #extreme(color, start, beats) {
    let j = 0;
    while (this.getCard(j).state !== IN_HAND) j++;
    let found = this.getCard(j);
    const fits = (card) => card.color === color && card.state === IN_HAND && !(color === TRUMP && card.value === 1);
    let best = fits(found) ? found.value : start;
    for (let i = j; i < this.getLength(); i++) {
      const card = this.getCard(i);
      if (beats(card.value, best) && fits(card)) {
        best = card.value;
        found = card;
      }
    }
    return found;
  }
}

export class Trick {
  constructor() {
    this.cards = [null, null, null, null];
  }

  getCard(i) {
    return this.cards[i];
  }

  setCard(i, card) {
    this.cards[i] = card;
  }

  getMaster() {
    const best = this.highestCard();
    const first = this.cards[0].owner;
    if (best === null) return first;
    const found = this.cards.find((card) => card !== null && card.value === best.value && card.color === best.color);
    return found ? found.owner : first;
  }

  colorRequested() {
    const [first, second] = this.cards;
    if (first === null) return 0;
    if (first.color !== EXCUSE) return first.color;
    return second === null ? 0 : second.color;
  }

  highestCard() {
    const first = this.cards[0] !== null && this.cards[0].color === EXCUSE ? 1 : 0;
    let best = this.cards[first];
    if (best === null) return null;
    for (let i = first + 1; i < 4; i++) {
      const card = this.cards[i];
      if (card === null) continue;
      if (best.color === TRUMP) {
        if (card.color === TRUMP && card.value > best.value) best = card;
      } else if ((card.color === best.color && card.value > best.value) || card.color === TRUMP) best = card;
    }
    return best;
  }

  someoneHasCut() {
    return this.colorRequested() !== TRUMP && this.cards.some((card) => card !== null && card.color === TRUMP);
  }
}

class Vision {
  constructor() {
    this.has = [true, true, true, true, true]; // one per colour, clubs to trumps
  }
}

export class Informations {
  constructor() {
    this.visions = [new Vision(), new Vision(), new Vision(), new Vision()];
    this.counts = [0, 0, 0, 0, 0]; // cards of each colour already played
    this.playedPetit = false;
  }

  /** Takes in a complete trick. */
  update(trick) {
    for (let i = 0; i < 4; i++) {
      const card = trick.getCard(i);
      if (card.bout && card.value === 1) this.playedPetit = true;
      if (card.color <= TRUMP) this.counts[card.color]++;
    }
    const requested = trick.colorRequested();
    for (let j = trick.getCard(0).color === EXCUSE ? 1 : 0; j < 4; j++) {
      const card = trick.getCard(j);
      // As written: an Excuse played on a suit also marks its owner as void in that suit.
      if (card.color !== requested && requested <= TRUMP) this.visions[card.owner].has[requested] = false;
    }
  }

  cardsPlayedCount(color) {
    return color <= TRUMP ? this.counts[color] : 0;
  }

  getTrumpsCount() {
    return this.counts[TRUMP];
  }

  getVision(seat) {
    return this.visions[seat];
  }
}
