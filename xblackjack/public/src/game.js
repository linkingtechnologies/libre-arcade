// SPDX-FileCopyrightText: 1992 Kirk Erickson and Silicon Graphics Inc.
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Main.c of xblackjack 2.2, translated function by function, without its
// widgets: what the original writes into a label or a dialog is a field here,
// and what it draws is a list of drawing steps per card area. It holds no DOM
// and no clock. specs/port-map.md lists every difference.
// The original's notice is in ../CREDITS.md.

import { ACE, COUNTS, Deck, FIVE, TEN, VALUES } from './cards.js';
import { Bettor, HintTables, shouldDouble, shouldInsure, shouldSplit, shouldStand } from './strategy.js';
import { glibcRand } from './rand.js';

export const TIMEOUT = 50; // autoplay: the scale's bottom, which stops it
export const AUTOPLAY_MAX = 2000;
const SHUFFLE_POINT1 = 6; // if this or fewer before the deal
const SHUFFLE_POINT2 = 0; // shuffle with cards on the table
const MAX_HANDS = 5; // dealer, original and 3 possible splits
const DEALER = 0;

const SPLIT = 1;
const DOUBLE = 2;
const HIT = 4;
const STAND = 8;
const BUTTON = { [SPLIT]: 'split', [DOUBLE]: 'double', [HIT]: 'hit', [STAND]: 'stand' };
const HAND_NAMES = ['Dealer', 'First', 'Second', 'Third', 'Fourth'];

/**
 * printf's %g, for the amounts of money: six significant digits, an exact half
 * going to the even digit (toPrecision() would round it up).
 */
export function formatG(x) {
  if (x === 0) return '0';
  const [mantissa, power] = Math.abs(x).toExponential(30).split('e');
  const digits = mantissa.replace('.', '');
  let kept = Number(digits.slice(0, 6));
  const rest = digits.slice(6);
  const half = '5'.padEnd(rest.length, '0');
  if (rest > half || (rest === half && kept % 2)) kept++;
  let exponent = Number(power);
  if (kept === 1000000) {
    kept = 100000;
    exponent++;
  }
  const sign = x < 0 ? '-' : '';
  if (exponent >= -4 && exponent < 6) return sign + String(Number(`${kept}e${exponent - 5}`));
  const tail = String(Math.abs(exponent)).padStart(2, '0');
  return `${sign}${Number(`${kept}e-5`)}e${exponent < 0 ? '-' : '+'}${tail}`;
}

export class Game {
  /**
   * The options are the original's X resources; the defaults are those of its
   * app-defaults file. `seed` stands for time(NULL).
   */
  constructor({ seed, bankroll = 200, decks = 1, betUnit = 1, adjustBetUnit = false } = {}) {
    this.options = { bankroll, decks, betUnit, adjustBetUnit };
    this.deck = new Deck(decks, glibcRand(seed));
    this.bettor = new Bettor(betUnit);
    this.hints = new HintTables();

    this.fives = 4 * decks;
    this.tens = 16 * decks;
    this.others = this.deck.total - this.tens;

    this.bankroll = bankroll;
    this.bet = new Array(MAX_HANDS).fill(0);
    this.hands = Array.from({ length: MAX_HANDS }, () => []); // slots
    this.count = [0, 0, 0, 0, 0]; // cards in each hand
    this.played = 0;
    this.won = 0;
    this.lost = 0;
    this.pushed = 0;
    this.percent = { won: 0, lost: 0, pushed: 0 };

    this.state = 'bet';
    this.currentHand = 0;
    this.nextHand = 2;
    this.holeSeen = false;
    this.insured = false;
    this.pickupCards = false;
    this.betPlaced = 0;
    this.defaultChoice = 0;
    this.choices = 0;
    this.autoplay = false;
    this.timeout = TIMEOUT;

    // What the original's widgets show.
    this.message = 'Click me for clues.  Scale on right controls autoplay.';
    this.hint = ' ';
    this.enabled = { split: false, double: false, hit: false, stand: false };
    this.focus = ''; // the control the original puts the keyboard on: its advice
    this.scale = { value: 1, max: bankroll };
    this.insurance = null; // the advised answer while the question is up
    this.payoff = null; // text of the split payoff dialog
    this.shuffleNotice = null; // text of the shuffle dialog
    this.noticeSeen = false;
    this.table = null; // which hint table is up
    this.areas = { dealer: [], player: [] };

    this.shuffleUp(null, false);
  }

  // ---------------------------------------------------------------- actions

  /** The player releases the bet scale. */
  placeBet(amount) {
    if (this.state !== 'bet' || this.betPlaced || this.shuffleNotice !== null || this.payoff !== null) return;
    this.betScale(Math.max(1, Math.min(Math.trunc(amount), this.scale.max)));
    this.settle();
  }

  split() {
    if (!this.canPlay('split')) return;
    this.doSplit();
    this.settle();
  }

  double() {
    if (!this.canPlay('double')) return;
    this.doDouble();
    this.settle();
  }

  hit() {
    if (!this.canPlay('hit')) return;
    this.doHit();
    this.settle();
  }

  stand() {
    if (!this.canPlay('stand')) return;
    this.doStand();
    this.settle();
  }

  answerInsurance(yes) {
    if (this.insurance === null || this.shuffleNotice !== null) return;
    this.insurance = null;
    if (yes) this.yesInsurance();
    else this.noInsurance();
    this.settle();
  }

  /** OK on the shuffle dialog. */
  closeShuffle() {
    this.shuffleNotice = null;
    this.noticeSeen = false;
    this.settle();
  }

  /** OK on the split payoff dialog. */
  closePayoff() {
    if (this.payoff === null || this.shuffleNotice !== null) return;
    this.payoff = null;
    this.okPayoff();
    this.settle();
  }

  /** The message button: the next clue. */
  askHint() {
    this.showHint();
    this.settle();
  }

  /** The autoplay scale: TIMEOUT stops, anything above is the delay in ms. */
  setAutoplay(ms) {
    this.timeout = ms;
    if (this.autoplay && ms === TIMEOUT) this.stopAutoplay();
    else if (!this.autoplay) this.autoplay = true;
    this.settle();
  }

  /** One autoplay step; the page calls it every `timeout` ms while `autoplay`. */
  tick() {
    if (!this.autoplay) return;
    if (this.shuffleNotice !== null) {
      this.shuffleNotice = null;
      this.noticeSeen = false;
    } else if (this.insurance !== null) {
      this.insurance = null;
      if (shouldInsure(this.index)) this.yesInsurance();
      else this.noInsurance();
    } else if (this.state === 'bet' && !this.betPlaced) {
      this.betScale(this.bettor.shouldBet(this.bankroll, this.index));
    } else if (this.enabled.stand) {
      const press = { split: () => this.doSplit(), double: () => this.doDouble(), hit: () => this.doHit(),
        stand: () => this.doStand() };
      press[BUTTON[this.defaultChoice]]();
    }
    this.settle();
  }

  canPlay(button) {
    return this.enabled[button] && this.insurance === null && this.payoff === null && this.shuffleNotice === null;
  }

  // The shuffle dialog gets the focus after the callback that raised it, and
  // only then picks the cards up and redraws.
  settle() {
    if (this.shuffleNotice === null || this.noticeSeen) return;
    this.noticeSeen = true;
    this.hint = ' ';
    if (this.pickupCards) this.pickUp();
    this.redraw();
  }

  // ----------------------------------------------------------------- Main.c

  adjustBankroll(delta) {
    this.bankroll += delta;
  }

  card(hand, i) {
    return this.deck.slots[this.hands[hand][i]];
  }

  minTotal(hand) {
    let total = 0;
    for (let i = 0; i < this.count[hand]; i++) total += VALUES[this.card(hand, i).name];
    return total;
  }

  maxTotal(hand) {
    let total = 0;
    let aces = 0;
    for (let i = 0; i < this.count[hand]; i++) {
      const { name } = this.card(hand, i);
      if (name === ACE) {
        total += 11;
        aces++;
      } else {
        total += VALUES[name];
      }
    }
    while (total > 21 && aces > 0) {
      total -= 10;
      aces--;
    }
    return total;
  }

  // Only the dealer and the first hand: a 21 on two cards in a later split hand
  // is an ordinary 21, as in the original.
  blackjack(hand) {
    return hand <= 1 && this.count[hand] === 2 && this.maxTotal(hand) === 21;
  }

  area(hand) {
    return hand === DEALER ? this.areas.dealer : this.areas.player;
  }

  displayCard(hand, n) {
    const { suit, name } = this.card(hand, n - 1);
    this.area(hand).push(`${n}:${suit}:${name}`);
  }

  displayCards(hand) {
    if (hand === DEALER && this.count[DEALER] && !this.holeSeen) {
      this.area(DEALER).push('2:back'); // the hole card goes underneath first
      this.displayCard(DEALER, 1);
    } else {
      for (let i = 1; i <= this.count[hand]; i++) this.displayCard(hand, i);
    }
  }

  redraw() {
    this.areas.dealer = [];
    this.displayCards(DEALER);
    this.areas.player = [];
    this.displayCards(this.currentHand);
  }

  faceUp(hand, n, display) {
    const { name } = this.card(hand, n - 1);
    if (display) this.displayCard(hand, n);
    this.unseen--;
    if (name === FIVE) this.unseenFives--;
    if (VALUES[name] < 10) this.unseenOthers--;
    else this.unseenTens--;
    this.simpleCount += COUNTS[name];
    this.index = Math.trunc((this.simpleCount * 100) / this.unseen);
    if (hand === DEALER && n === 2) this.holeSeen = true;
  }

  /** `firstInPlay` is the slot of the first card on the table, or null to shuffle everything. */
  shuffleUp(firstInPlay, dialog) {
    if (firstInPlay !== null) {
      this.shuffleDialog(this.deck.slots[firstInPlay].index - 1);
      this.pickupCards = false;
    } else if (dialog) {
      this.shuffleDialog(this.deck.total);
      this.pickupCards = true;
    }
    this.deck.shuffle(firstInPlay === null ? this.deck.total : firstInPlay);
    this.deck.next(); // bury the first card
    this.unplayed = this.deck.total - 1;
    this.unseen = this.deck.total;
    this.unseenFives = this.fives;
    this.unseenTens = this.tens;
    this.unseenOthers = this.others;
    this.simpleCount = 0;
    this.index = 0;

    // account for unshuffled cards on the table
    if (firstInPlay !== null) {
      for (let h = 0; h < MAX_HANDS; h++) {
        for (let i = 1; i <= this.count[h]; i++) {
          this.unplayed--;
          if (this.holeSeen || h !== DEALER || i !== 2) this.faceUp(h, i, false);
        }
      }
    }
  }

  shuffleDialog(total) {
    if (this.autoplay) return;
    this.shuffleNotice = `Shuffling ${total} cards, will bury the first.`;
  }

  dealCard(hand) {
    if (this.unplayed <= SHUFFLE_POINT2) this.shuffleUp(this.hands[1][0], true);
    this.hands[hand][this.count[hand]++] = this.deck.next();
    this.unplayed--;
    if (hand === DEALER && this.count[DEALER] === 2 && !this.holeSeen) this.displayCards(DEALER);
    else this.faceUp(hand, this.count[hand], true);
  }

  makeChoice() {
    this.state = 'choice';
    const hand = this.currentHand;
    if (this.nextHand !== 2) this.message = `${HAND_NAMES[hand]} split hand.`;
    else if (!this.autoplay) this.message = 'Make your choice.';

    let choices = STAND | HIT;
    if (this.count[hand] === 2) {
      const min = this.minTotal(hand);
      if ((min === 10 || min === 11 || this.maxTotal(hand) === 10) && this.bankroll - this.bet[hand] >= 0) {
        choices |= DOUBLE;
      }
      // The original has no limit of its own; with one deck four hands are the
      // most there can be, with more decks a fifth would overrun its arrays.
      if (this.card(hand, 0).name === this.card(hand, 1).name && this.bankroll - this.bet[hand] >= 0 &&
          this.nextHand < MAX_HANDS) {
        choices |= SPLIT;
      }
    }
    this.choices = choices;

    const up = this.card(DEALER, 0).name;
    let choice = 0;
    if (choices & SPLIT && shouldSplit(this.card(hand, 0).name, up, this.index)) choice = SPLIT;
    if (!choice && choices & DOUBLE && shouldDouble(this.minTotal(hand), this.maxTotal(hand), up, this.index)) {
      choice = DOUBLE;
    }
    if (!choice) choice = shouldStand(this.minTotal(hand), this.maxTotal(hand), up, this.index) ? STAND : HIT;
    this.defaultChoice = choice;

    this.enabled = { split: !!(choices & SPLIT), double: !!(choices & DOUBLE), hit: true, stand: true };
    this.focus = BUTTON[choice];
  }

  payOff(hand) {
    const bet = this.bet[hand];
    let delta;
    let text;
    if (this.blackjack(DEALER)) {
      if (this.blackjack(hand)) {
        delta = 0;
        text = 'BLACKJACKS push.';
      } else {
        delta = -bet;
        text = 'Dealer BLACKJACK!';
      }
    } else if (this.blackjack(hand)) {
      delta = 1.5 * bet;
      text = 'BLACKJACK!';
    } else if (this.minTotal(hand) > 21) {
      delta = -bet;
      text = 'You busted.';
    } else if (this.minTotal(DEALER) > 21) {
      delta = bet;
      text = 'Dealer busted.';
    } else if (this.maxTotal(hand) === this.maxTotal(DEALER)) {
      delta = 0;
      text = `Push ${this.maxTotal(hand)}'s.`;
    } else {
      delta = this.maxTotal(hand) > this.maxTotal(DEALER) ? bet : -bet;
      text = `Dealer has ${this.maxTotal(DEALER)}, you have ${this.maxTotal(hand)}.`;
    }
    if (delta > 0) text += `  You won $${formatG(delta)}`;
    else if (delta < 0) {
      text += this.blackjack(DEALER) && this.insured ? '  Push, you were insured.' : `  You lost $${formatG(-delta)}`;
    }
    this.message = text;

    this.played++;
    if (delta > 0) {
      this.adjustBankroll(bet + delta);
      this.won++;
    } else if (delta < 0) {
      this.lost++;
    } else {
      this.adjustBankroll(bet);
      this.pushed++;
    }
    for (const key of ['won', 'lost', 'pushed']) {
      this.percent[key] = Math.trunc(Math.trunc((this[key] * 100) / this.played) + 0.5);
    }
  }

  dealToDealer() {
    let min = this.minTotal(DEALER);
    let max = this.maxTotal(DEALER);
    this.faceUp(DEALER, 2, true);

    // If all player hands are blackjack or busted, quit
    let waiting = false;
    for (let hand = 1; hand < MAX_HANDS; hand++) {
      if (this.count[hand] > 0 && this.minTotal(hand) <= 21 &&
          (this.maxTotal(hand) !== 21 || this.count[hand] !== 2)) {
        waiting = true;
        break;
      }
    }
    if (!waiting) return;
    while (max < 17 || (min !== max && max === 17)) { // hit soft 17
      this.dealCard(DEALER);
      min = this.minTotal(DEALER);
      max = this.maxTotal(DEALER);
      if (min > 21) return;
    }
  }

  payoffDialog() {
    this.payOff(this.currentHand);
    if (this.autoplay) this.okPayoff();
    else this.payoff = `${HAND_NAMES[this.currentHand]} split hand`;
  }

  okPayoff() {
    if (this.currentHand + 1 < this.nextHand) {
      this.currentHand++;
      this.redraw();
      this.payoffDialog();
    } else {
      this.makeBet();
    }
  }

  desensitize() {
    this.enabled = { split: false, double: false, hit: false, stand: false };
  }

  makeBet() {
    this.betPlaced = 0;
    this.state = 'bet';

    if (this.bankroll < 1) { // bankroll spent
      this.message = 'Thank-you for coming';
      this.bankroll = this.options.bankroll;
      this.stopAutoplay();
    }
    if (this.unplayed <= SHUFFLE_POINT1) this.shuffleUp(null, true);

    this.desensitize();
    if (this.options.adjustBetUnit) this.bettor.adjustUnit(this.bankroll);
    if (this.bankroll >= 2) {
      this.scale = { value: this.bettor.shouldBet(this.bankroll, this.index), max: Math.trunc(this.bankroll) };
      this.focus = 'bet';
    } else {
      // Only a buck to bet, placed at once. The original then lets the shuffle
      // dialog sweep away the hand just dealt; see specs/port-map.md.
      this.pickupCards = false;
      this.betScale(1);
    }
  }

  pickUp() {
    this.count.fill(0);
  }

  betScale(value) {
    this.betPlaced = value;
    this.scale.value = value;

    this.pickUp();
    this.currentHand = 1;
    this.nextHand = 2;
    this.bet[1] = value;
    this.adjustBankroll(-value);
    this.areas.dealer = [];
    this.hint = ' ';
    this.areas.player = [];

    this.insured = false;
    this.holeSeen = false;

    this.dealCard(1);
    this.dealCard(DEALER);
    this.dealCard(1);
    this.dealCard(DEALER);

    if (this.card(DEALER, 0).name === ACE && this.bankroll - this.bet[1] / 2 >= 0) {
      if (this.autoplay) {
        if (shouldInsure(this.index)) this.yesInsurance();
        else this.noInsurance();
      } else {
        this.state = 'insurance';
        this.insurance = shouldInsure(this.index) ? 'yes' : 'no';
        this.message = `Insurance costs $${formatG(this.bet[1] / 2)}`;
      }
    } else if (this.blackjack(1) || this.blackjack(DEALER)) {
      this.finishHand();
    } else {
      this.makeChoice();
    }
  }

  yesInsurance() {
    this.hint = ' ';
    this.insured = true;
    const bet = this.bet[this.currentHand];
    if (this.blackjack(DEALER)) {
      this.adjustBankroll(bet); // 2 to 1 on half
      this.finishHand();
    } else {
      this.adjustBankroll(-bet / 2);
      this.message = 'You lost the insurance bet.';
      if (this.blackjack(this.currentHand)) this.finishHand();
      else this.makeChoice();
    }
  }

  noInsurance() {
    this.hint = ' ';
    this.insured = false;
    if (this.blackjack(DEALER) || this.blackjack(this.currentHand)) {
      this.finishHand();
    } else {
      if (!this.autoplay) this.message = 'Make your choice.';
      this.makeChoice();
    }
  }

  finishHand() {
    if (this.currentHand === this.nextHand - 1) {
      this.dealToDealer();
      if (this.nextHand > 2) { // pay splits with dialog
        this.currentHand = 1;
        this.redraw();
        this.payoffDialog();
      } else {
        this.payOff(this.currentHand);
        this.makeBet();
      }
    } else { // move on to the next split hand
      this.currentHand++;
      this.redraw();
      this.makeChoice();
    }
  }

  beginChoice() {
    this.hint = ' ';
    this.desensitize();
    this.table = null;
  }

  doSplit() {
    this.beginChoice();
    const hand = this.currentHand;
    const other = this.nextHand++;
    this.hands[other][0] = this.hands[hand][1];
    this.count[hand] = 1;
    this.count[other] = 1;
    this.bet[other] = this.bet[hand];
    this.adjustBankroll(-this.bet[hand]);
    this.dealCard(hand);
    this.dealCard(other);
    if (this.card(hand, 0).name === ACE) { // Aces are split down and dirty
      this.currentHand++;
      this.finishHand();
    } else {
      this.redraw();
      this.makeChoice();
    }
  }

  doDouble() {
    this.beginChoice();
    const hand = this.currentHand;
    this.adjustBankroll(-this.bet[hand]);
    this.bet[hand] += this.bet[hand];
    this.dealCard(hand);
    this.finishHand();
  }

  doHit() {
    this.beginChoice();
    this.dealCard(this.currentHand);
    if (this.minTotal(this.currentHand) >= 21) this.finishHand();
    else this.makeChoice();
  }

  doStand() {
    this.beginChoice();
    this.finishHand();
  }

  stopAutoplay() {
    this.autoplay = false;
  }

  showHint() {
    this.stopAutoplay();
    this.hint = `(${this.simpleCount}*100)/${this.unseen} = ${this.index}`;
    if (this.state === 'bet') {
      this.message = this.index <= 2 ? 'Only bet 1 when the index is less than 4'
        : `Bet index/2 = ${this.index}/2 = ${Math.trunc(this.index / 2)} units.`;
    } else if (this.state === 'choice') {
      this.cycleTables();
    } else {
      this.message = shouldInsure(this.index) ? `Yes, since ${this.index} is greater than 8.`
        : `No, since ${this.index} is not greater than 8.`;
    }
  }

  // Cycle through the tables, starting with the one for the advised choice.
  cycleTables() {
    const hand = this.currentHand;
    const min = this.minTotal(hand);
    const max = this.maxTotal(hand);
    const up = this.card(DEALER, 0).name;
    let choice = this.defaultChoice;
    if (this.table === 'Split') choice = this.choices & DOUBLE ? DOUBLE : STAND;
    else if (this.table === 'Double') choice = STAND;
    else if (this.table !== null) {
      if (this.choices & SPLIT) choice = SPLIT;
      else if (this.choices & DOUBLE) choice = DOUBLE;
    }

    if (choice & SPLIT) {
      this.table = 'Split';
      this.message = this.hints.split(Math.min(Math.trunc(min / 2) - 1, TEN), Math.min(up, TEN), this.index);
    } else if (choice & DOUBLE) {
      this.table = 'Double';
      this.message = this.hints.double(min, max, up, this.index);
    } else if (min !== max) {
      this.table = 'Soft';
      this.message = this.hints.soft(max, up, this.index);
    } else {
      this.table = 'Hard';
      this.message = this.hints.hard(max, up, this.index);
    }
  }

  /** Everything a player can see, in the form tools/oracle/harness.c prints. */
  snapshot() {
    return {
      msg: this.message,
      hint: this.hint,
      have: `$${formatG(this.bankroll)}`,
      won: String(this.won),
      wonp: `${this.percent.won}%`,
      lost: String(this.lost),
      lostp: `${this.percent.lost}%`,
      push: String(this.pushed),
      pushp: `${this.percent.pushed}%`,
      sens: ['split', 'double', 'hit', 'stand'].map((k) => (this.enabled[k] ? 1 : 0)),
      focus: this.focus,
      bet: [this.scale.value, this.scale.max],
      ins: this.insurance,
      pay: this.payoff,
      shuffle: this.shuffleNotice,
      timer: this.autoplay ? 1 : 0,
      dealer: [...this.areas.dealer],
      player: [...this.areas.player],
      table: this.table === null ? null : { name: this.table, cells: this.hints.cells(this.table) },
    };
  }
}
