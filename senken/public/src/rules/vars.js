// SPDX-License-Identifier: GPL-2.0-only
// Transcribed from server/vars.c (Tim Martin, 2003): what the expressions of the
// scenario files and of tiles.data can ask about. -1 means "not known", even when
// -1 is the true answer.

import { toInt } from './c.js';

const sum = (labor) => labor.reduce((total, n) => total + n, 0);

export function companyVariable(game, company) {
  return (name) => {
    if (name === 'workers') return sum(company.labor);
    if (name === 'maxworkers') return game.tiles.numEmploy(company.obj);
    if (name === 'hirecost') return 5000;
    return -1;
  };
}

export function populationVariable(game) {
  return (name) => {
    switch (name) {
      case 'numjobs': return game.companies.totalPositions();
      case 'avghappiness': return toInt(game.avgHappy);
      case 'population': return game.totalPop;
      case 'vacancies': return game.vacancies;
      case 'jobsavail': return sum(game.jobsAvail);
      case 'num_homeless': return game.homeless;
      case 'num_needhousing': return (game.homeless - game.vacancies) | 0;
      case 'num_needjobs': return sum(game.needJobs);
      case 'gdp': return game.monthGdp;
      case 'peopleleft': return game.leftLastMonth;
      case 'population_change': return game.popChangeLastMonth;
      default: return -1;
    }
  };
}

export function anyVariable(game, company) {
  const people = populationVariable(game);
  const ofCompany = companyVariable(game, company);
  return (name) => {
    const value = people(name);
    if (value !== -1) return value;
    const own = ofCompany(name);
    return own !== -1 ? own : 0;
  };
}
