// Ported from TaroTux 0.5.1 (tarot/ai/ComputerPlayer). Copyright 2003-2005 Marie Tonnelier;
// original version Benjamin Burckhart, Fanny Klipfel & Marie Tonnelier.
// JavaScript port 2026, Libre Arcade contributors.
// SPDX-License-Identifier: GPL-2.0-or-later
//
// A faithful port: the decisions, oversights and mistakes are the original's. Method names are
// kept so the two can be read side by side. `game` stands for the original's Game:
// { tricks, informations, taker (seat), lastSeat (who plays last in the trick in progress) }.
//
// An instance keeps its strategy from one deal to the next, as the original's players did.

import {
  ALL, CLUB, DIAMOND, ECARTED, HEART, IN_HAND, JACK, KING, KNIGHT, PLAYED, QUEEN, SPADE, TRUMP,
} from './model.js';

export const TRUMPS_AND_POINTS = 0;
export const TRUMPS = 1;
export const POINTS = 2;
export const WEAK = 3;

export class ComputerPlayer {
  constructor(orientation) {
    this.orientation = orientation;
    this.hand = null;
    this.strategy = WEAK;
    this.longSuits = [false, false, false, false];
    this.takePetitToTheEnd = false;
    this.huntingPetit = false;
    this.attacker = false;
  }

  /* --- before the play --- */

  chooseStrategy() {
    this.strategy = this.determinateStrategy();
    for (let color = CLUB; color < TRUMP; color++) if (this.hand.hasLongSuit(color)) this.longSuits[color] = true;
    if (this.hand.hasPetit()) this.takePetitToTheEnd = this.leadPetitToTheEnd();
    else this.huntingPetit = this.wantsToHuntPetit();
  }

  leadPetitToTheEnd() {
    const hand = this.hand;
    const trumps = hand.trumpsCount();
    if (trumps < 6) return false;
    if (trumps === 6) return hand.has21() && hand.hasCard(20, TRUMP) && hand.hasCard(19, TRUMP);
    if (trumps === 7 || trumps === 8) return hand.majorTrumpsCount() > 4;
    return [CLUB, DIAMOND, SPADE, HEART].some((color) => hand.hasLongSuit(color));
  }

  wantsToHuntPetit() {
    const hand = this.hand;
    return (hand.boutsCount() === 1 && hand.trumpsCount() > 6) || hand.trumpsCount() > 8;
  }

  determinateStrategy() {
    const manyTrumps = this.hand.trumpsCount() >= 8;
    if (this.hand.pointsCount() >= 20) return manyTrumps ? TRUMPS_AND_POINTS : POINTS;
    return manyTrumps ? TRUMPS : WEAK;
  }

  /** The bid this hand is worth, 0 (pass) to 4 (garde contre): Noël Chavey's count. */
  chooseContract() {
    const hand = this.hand;
    const trumps = hand.trumpsCount();
    let points = 0;
    if (hand.has21()) points += 10;
    if (hand.hasExcuse()) points += 8;
    if (hand.hasPetit() && trumps > 3) points += trumps === 5 ? 5 : trumps === 6 ? 7 : 9;
    if (trumps > 4) points += 2 * trumps;
    points += 2 * hand.majorTrumpsCount();
    points += hand.majorTrumpsInSuitCount();
    points += 10 * hand.weddingsCount();
    points += 6 * hand.kingsWithoutQueenCount();
    points += 3 * hand.queensWithoutKingCount();
    points += hand.facesCount(KNIGHT);
    points += hand.facesCount(JACK);
    for (let color = CLUB; color < TRUMP; color++) {
      points += { 5: 5, 6: 7, 7: 9 }[hand.sameColoredCardsCount(color)] ?? 0;
    }
    if (points > 70) {
      points += 6 * hand.cutsCount();
      points += 3 * hand.singletonsCount();
    }
    if (points < 40) return 0;
    if (points < 55) return 1;
    if (points < 70) return 2;
    if (points < 80) return 3;
    return 4;
  }

  /** The six cards to discard, out of the 24 in hand. */
  makeEcart() {
    const hand = this.hand;
    const ecart = [];
    const discard = (card) => {
      ecart[ecart.length] = card;
      card.state = ECARTED;
    };
    const counts = [CLUB, DIAMOND, SPADE, HEART].map((color) => hand.sameColoredCardsCount(color));
    const cut1 = hand.shortestCut(counts);
    if (cut1 !== -1) {
      for (let n = 0; n < 24 && ecart.length < 6; n++) if (hand.getCard(n).color === cut1) discard(hand.getCard(n));
    }
    if (this.strategy < POINTS) {
      const cut2 = hand.shortestCut(counts); // the same suit again: the second cut never happens
      if (cut2 !== -1 && ecart.length + counts[cut2] <= 6) {
        for (let n = 0; n < 24; n++) {
          const card = hand.getCard(n);
          if (card.color === cut2 && card.state !== ECARTED) discard(card);
        }
      }
    }
    while (ecart.length < 6) discard(hand.getCard(hand.lowestCard()));
    return ecart;
  }

  /* --- the play --- */

  playCard(n, order, game) {
    let color = TRUMP;
    let best = null;
    if (order !== 0) {
      color = game.tricks[n].colorRequested();
      best = game.tricks[n].highestCard();
    }
    const card = this.attacker
      ? this.playAttack(n, color, order, game, best)
      : this.playDefence(n, this.hand.colorToPlay(color), order, game, best);
    card.state = PLAYED;
    return card;
  }

  playAttack(n, color, order, game, best) {
    const hand = this.hand;
    if (n === 16 && hand.hasExcuse()) return hand.getCard(hand.getCardIndex(0));
    let card = null;
    if (order === 0) {
      if (this.takePetitToTheEnd && hand.hasPetit()) card = this.playTakePetitToTheEnd();
      else if (this.huntingPetit && !game.informations.playedPetit) card = this.huntPetit();
      const plan = {
        [TRUMPS_AND_POINTS]: [() => this.playHonnor(game), () => this.playCourt(n, game), () => this.playTrump()],
        [TRUMPS]: [() => this.playHonnor(game), () => this.playLongSuit(n, game), () => this.playCourt(n, game), () => this.playTrump()],
        [POINTS]: [() => this.playHonnor(game), () => this.playLongSuit(n, game), () => this.playHonnor(game)],
        [WEAK]: [() => this.playLongSuit(n, game), () => this.playHonnor(game), () => this.playTrump()],
      }[this.strategy];
      for (const step of plan) if (card === null) card = step();
    } else if (order === 3) card = this.playAtLast(color, n, game, best);
    else card = this.playAtBest(color, n, game, best);
    return card ?? hand.getRandom();
  }

  playDefence(n, color, order, game, best) {
    const hand = this.hand;
    if (n === 16 && hand.hasExcuse()) return hand.getCard(hand.getCardIndex(0));
    let card = null;
    if (order === 0) {
      if (hand.hasPetit()) {
        card = this.playLongSuit(n, game) ?? hand.getCourt();
        if (card === null && (this.strategy === TRUMPS_AND_POINTS || this.strategy === TRUMPS)) card = this.playTrump();
        if (card !== null && card.color === TRUMP && card.value === 1) card = null;
      } else card = this.playLongSuit(n, game) ?? hand.getCourt();
    } else if (order === 3) {
      const winner = game.tricks[n].getMaster();
      if (color === TRUMP) {
        if (hand.canGoUpper(best)) card = hand.getUpperTrump(best.value);
        else if (hand.hasPetit() && hand.sameColorCount(TRUMP) === 1 && !hand.hasExcuse()) card = hand.getPetit();
        else card = hand.lowestInColor(TRUMP);
        card ??= hand.getWorstCard();
      } else if (winner === game.taker) {
        card = hand.canGoUpper(best) ? hand.highestInColor(color) : hand.getWorstCard(color);
      } else card = hand.getBestCard(color);
    } else if (color === TRUMP) {
      card = hand.canGoUpper(best) ? hand.getUpperTrump(best.value) : hand.lowestInColor(TRUMP);
      if (card === null) card = game.tricks[n].getMaster() === game.taker ? hand.getWorstCard() : this.playHonnor(game);
    } else if (game.taker === game.lastSeat) {
      card = this.iKnowTakerCuts(color, game) ? hand.getWorstCard(color) : hand.getBestCard(color);
    } else if (this.takerBeforeMe(game, order)) {
      card = hand.canGoUpper(best) ? hand.getBestCard(color) : hand.getWorstCard(color);
    } else card = this.playAtBest(color, order, game, best); // `order` where a trick number is meant

    if (card === null) {
      if (order === 0 && color === TRUMP) {
        do card = hand.getRandom();
        while (card.color === TRUMP && card.value === 1 && hand.array.filter((c) => c.state === IN_HAND).length > 1);
      } else {
        card = hand.getRandom(color);
        if (color === TRUMP && hand.boutsCount() > 1 && card.color === TRUMP && card.value === 1) {
          // The original loops here for ever; it takes a hand of nothing but trumps to reach it.
          throw new Error('TaroTux would not return from this position');
        }
      }
    }
    // "Petit bug patch": with the 1 as last trump it is played even when the suit can be followed.
    if (order !== 0 && hand.hasPetit() && hand.sameColorCount(TRUMP) === 1 && !hand.hasExcuse()) card = hand.getPetit();
    return card;
  }

  takerBeforeMe(game, order) {
    // As the original's if/else chain works out: only the third to play, just after the taker.
    return order === 2 && this.orientation === (game.taker + 1) % 4;
  }

  iKnowTakerCuts(color, game) {
    const vision = game.informations.getVision(game.taker);
    if (!vision.has[TRUMP]) return false;
    return color === CLUB || color === DIAMOND || color === SPADE || color === HEART ? !vision.has[color] : true;
  }

  playLongSuit(n, game) {
    let card = null;
    for (let color = CLUB; color < TRUMP; color++) {
      if (this.longSuits[color] && this.hand.hasColor(color)) {
        card = this.hand.highestInColor(color);
        if (!(card.value > JACK && !this.noDefenderCuts(game.tricks[n].colorRequested(), game.informations))) return card;
      }
    }
    return card;
  }

  playTrump() {
    return this.hand.hasColor(TRUMP) ? this.hand.lowestInColor(TRUMP) : null;
  }

  playHonnor(game) {
    const hand = this.hand;
    for (const [face, wanted] of [
      [KING, (count) => count < 9],
      [QUEEN, (count) => count < 5],
      [KNIGHT, (count) => count === 3],
    ]) {
      if (hand.facesCount(face) === 0) continue; // only the highest face held is considered
      const card = hand.getCard(hand.getCardIndex(face));
      return wanted(hand.sameColoredCardsCount(card.color)) && this.noDefenderCuts(card.color, game.informations) ? card : null;
    }
    return null;
  }

  playTakePetitToTheEnd() {
    for (let color = CLUB; color < TRUMP; color++) {
      if (this.longSuits[color] && this.hand.sameColoredCardsCount(color) !== 0) return null;
    }
    return this.hand.majorTrumpsCount() < 2 ? null : this.playTrump();
  }

  huntPetit() {
    const hand = this.hand;
    const majors = hand.majorTrumpsCount();
    if (majors >= 5 && hand.cutsCount() + hand.singletonsCount() > 2) return hand.getUpperTrump(15);
    const trumps = hand.trumpsCount();
    const needed = { 5: 7, 4: 8, 3: 11, 2: 15 }[majors];
    if ((needed !== undefined && trumps >= needed) || (trumps > 17 && hand.has21())) return hand.highestInColor(TRUMP);
    return null;
  }

  playAtLast(requested, n, game, best) {
    const hand = this.hand;
    const color = hand.colorToPlay(requested);
    if (color === ALL) return hand.getRandom();
    if (color === TRUMP) {
      if (hand.canGoUpper(best)) return hand.getUpperTrump(best.value);
      if (!game.tricks[n].someoneHasCut() && hand.hasPetit() && !this.takePetitToTheEnd) {
        return hand.getCard(hand.getCardIndex(1, TRUMP));
      }
      return hand.lowestInColor(color);
    }
    return hand.canGoUpper(best) ? hand.highestInColor(color) : hand.lowestInColor(color);
  }

  playCourt(n, game) {
    const hand = this.hand;
    const risky = (card) => card.value > JACK && !this.noDefenderCuts(game.tricks[n].colorRequested(), game.informations);
    let card = null;
    for (let color = CLUB; color < TRUMP; color++) {
      const count = hand.sameColoredCardsCount(color);
      if (count === 1) {
        card = hand.highestInColor(color);
        if (risky(card)) card = hand.lowestInColor(color);
      } else if (count === 2) card = hand.highestInColor(color);
    }
    return card !== null && !risky(card) ? card : null;
  }

  playAtBest(requested, n, game, best) {
    const hand = this.hand;
    const infos = game.informations;
    const color = hand.colorToPlay(requested);
    if (color === ALL) return hand.hasExcuse() ? hand.getCard(hand.getCardIndex(0)) : hand.getRandom();
    if (color === TRUMP) {
      if (game.tricks[n].someoneHasCut() || requested === TRUMP) {
        return hand.canGoUpper(best) ? hand.getUpperTrump(best.value) : hand.lowestInColor(color);
      }
      if (hand.hasPetit() && this.noDefenderCuts(requested, infos) && infos.cardsPlayedCount(requested) < 9) {
        return hand.getCard(hand.getCardIndex(1, TRUMP));
      }
      return hand.lowestInColor(color);
    }
    if (hand.canGoUpper(best) && this.noDefenderCuts(requested, infos)) return this.playAtBestInColor(color, n, game);
    return hand.lowestInColor(color);
  }

  playAtBestInColor(color, n, game) {
    const best = this.hand.highestInColor(color);
    if (best.value === KING) return best;
    const seen = new Set();
    for (let i = 0; i <= n; i++) {
      const trick = game.tricks[i];
      if (trick.getCard(0) !== null && trick.colorRequested() === color) seen.add(trick.highestCard().value);
    }
    const king = seen.has(KING);
    const queen = seen.has(QUEEN);
    const knight = seen.has(KNIGHT);
    if ((best.value === QUEEN && king) || (best.value === KNIGHT && king && queen)
      || (best.value === JACK && king && queen && knight)) return best;
    return this.hand.lowestInColor(color);
  }

  noDefenderCuts(color, infos) {
    if (infos.getTrumpsCount() + this.hand.sameColoredCardsCount(TRUMP) === 21) return true;
    if (color > HEART) return true;
    for (let seat = 0; seat < 4; seat++) {
      if (seat === this.orientation) continue;
      const vision = infos.getVision(seat);
      if (!vision.has[color] && vision.has[TRUMP]) return false;
    }
    return true;
  }
}
