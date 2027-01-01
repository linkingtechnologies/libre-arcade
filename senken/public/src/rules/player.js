// SPDX-License-Identifier: GPL-2.0-only
// Transcribed from lib/player.c (Tim Martin, 2003): money, accounts and loans.

import { f32, toInt } from './c.js';

export const MAX_PLAYERS = 5;

/** The lines of the balance sheet, in the original's order; `once` is not profit. */
export const ACCOUNTS = Object.freeze([
  { key: 'INCOME_INTEREST', name: 'INTEREST', once: false },
  { key: 'INCOME_RENT', name: 'RENT', once: false },
  { key: 'INCOME_REVENUE', name: 'REVENUE', once: false },
  { key: 'INCOME_LAND', name: 'LAND_SALES', once: true },
  { key: 'INCOME_TAX', name: 'TAX', once: false },
  { key: 'BORROW', name: 'BORROW', once: true },
  { key: 'COST_LAND', name: 'LAND_PURCHASE', once: true },
  { key: 'COST_BUILD', name: 'BUILD', once: true },
  { key: 'COST_UPKEEP', name: 'UPKEEP', once: false },
  { key: 'COST_SALARY', name: 'SALARY', once: false },
  { key: 'COST_DEBT', name: 'DEBT_PAYMENTS', once: false },
]);

const CURRENT_MONTH = 0;
const LAST_MONTH = 1;
const CURRENT_YEAR = 2;
const LAST_YEAR = 3;
const ALL_TIME = 4;

const INDEX = new Map(ACCOUNTS.map((account, i) => [account.key, i]));

function monthlyPayment(total, rate, term) {
  const top = f32(f32(total * rate) / 12);
  const bottom = f32(1 - 1 / Math.pow(1 + rate / 12, term));
  return toInt(f32(top / bottom));
}

export class Player {
  constructor(name, number) {
    this.name = name;
    this.number = number;
    this.money = 0;
    /** income[range][account], ranges as above. */
    this.income = Array.from({ length: 5 }, () => new Array(ACCOUNTS.length).fill(0));
    this.loans = [];
  }

  cash() {
    return toInt(this.money);
  }

  canAfford(amount) {
    return !(this.money < amount);
  }

  addMoney(account, amount) {
    this.book(INDEX.get(account), f32(amount));
  }

  reduceMoney(account, amount) {
    this.book(INDEX.get(account), -f32(amount));
  }

  book(account, amount) {
    this.income[CURRENT_MONTH][account] += amount;
    this.income[CURRENT_YEAR][account] += amount;
    this.income[ALL_TIME][account] += amount;
    this.money += amount;
  }

  /** The five figures of one line of the balance sheet. */
  figures(account) {
    return [CURRENT_MONTH, LAST_MONTH, CURRENT_YEAR, LAST_YEAR, ALL_TIME].map((range) => toInt(this.income[range][account]));
  }

  closeMonth() {
    this.income[LAST_MONTH] = this.income[CURRENT_MONTH];
    this.income[CURRENT_MONTH] = new Array(ACCOUNTS.length).fill(0);
  }

  closeYear() {
    this.income[LAST_YEAR] = this.income[CURRENT_YEAR];
    this.income[CURRENT_YEAR] = new Array(ACCOUNTS.length).fill(0);
  }

  lastMonthProfit() {
    let profit = 0;
    ACCOUNTS.forEach((account, i) => {
      if (!account.once) profit = toInt(profit + this.income[LAST_MONTH][i]);
    });
    return profit;
  }

  addLoan(amount, term, rate) {
    const single = f32(rate);
    this.loans.unshift({
      total: amount, principal: amount, term, rate: single, made: 0,
      payment: monthlyPayment(f32(amount), single, term),
    });
    this.addMoney('BORROW', amount);
  }

  borrowed() {
    return this.loans.reduce((sum, loan) => (sum + loan.principal) | 0, 0);
  }

  payOff(number) {
    // The original walks off the end of the list for a number it does not have.
    const at = Math.max(number, 0);
    const loan = this.loans[at];
    if (!loan || !this.canAfford(loan.principal)) return false;
    this.reduceMoney('COST_DEBT', loan.principal);
    this.loans.splice(at, 1);
    return true;
  }

  serviceDebt() {
    this.loans = this.loans.filter((loan) => {
      const interest = toInt(loan.principal * (loan.rate / 12));
      this.reduceMoney('COST_DEBT', loan.payment);
      loan.principal = (loan.principal - (loan.payment - interest)) | 0;
      loan.made++;
      return loan.principal > 0;
    });
  }
}
