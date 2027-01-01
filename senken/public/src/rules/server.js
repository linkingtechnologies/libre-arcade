// SPDX-License-Identifier: GPL-2.0-only
// Transcribed from server/protocol.c, server/connections.c and server/main.c
// (Tim Martin, 2003). The original is a server that speaks lines of text; so is
// this, without the sockets. command() takes a line, passDay() moves the clock,
// and the replies collect in `out`.

import { createRand, f32, toInt, idiv, atoi, formatFixed } from './c.js';
import { Config } from './config.js';
import { Objects, TYPE, DEMOLISH } from './objects.js';
import { Tiles, LABOR, SKILLS } from './tiles.js';
import { GameMap, NOPOWER, NOWATER, NO_OWNER } from './map.js';
import { SpotList } from './spots.js';
import { Companies } from './companies.js';
import { Population, MAXAGE } from './population.js';
import { Player, MAX_PLAYERS, ACCOUNTS } from './player.js';
import { landValue } from './landvalue.js';
import { makeLandscape, givePlayerLand } from './government.js';
import { setUpInvestment, invest } from './investment.js';
import { calculateUtilities, powerProduction } from './utilities.js';
import { REASONS } from './happy.js';

const DAY = 86400;
const SPEED_NORMAL = 3;
const TAX_NAMES = ['income', 'property', 'business_income', 'sales'];
const SEASONS = [['winter', 40, 20], ['spring', 60, 20], ['summer', 80, 20], ['fall', 60, 20]];
const WEATHER = [['rain', 15], ['cloudy', 15], ['partcloudy', 15], ['sunny', 55]];

const code = (ch) => (ch === undefined ? 0 : ch.charCodeAt(0));
const byteAt = (text, i) => (text[i] === '-' ? 255 : (code(text[i]) - 48) & 255);
const char = (value) => String.fromCharCode((value + 48) & 255);

export function spotToString({ mapobj = 255, height = 255, owner = 7, extra = 255 }) {
  return (mapobj === 255 ? '-' : char(mapobj)) + (height === 255 ? '-' : char(height))
    + (owner === 7 ? '-' : char(owner)) + (extra === 255 ? '-' : char(extra));
}

function stringToSpot(text) {
  return {
    mapobj: byteAt(text, 0), height: byteAt(text, 1), owner: byteAt(text, 2) & 7, extra: byteAt(text, 3),
  };
}

export function money(amount) {
  const sign = amount < 0 ? '-' : '';
  const n = Math.abs(amount);
  if (n >= 1e9) return `${sign}$${formatFixed(f32(f32(n) / 1e9), 2)}B`;
  if (n >= 1e6) return `${sign}$${formatFixed(f32(f32(n) / 1e6), 2)}M`;
  if (n >= 1000) return `${sign}$${idiv(n, 1000)},${String(n % 1000).padStart(3, '0')}`;
  return `${sign}$${n}`;
}

/** "%m/%d/%Y", in seconds since 1970. */
function parseDate(text) {
  const match = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{1,4})/.exec(text);
  if (!match) throw new Error(`not a date: ${text}`);
  return Date.UTC(Number(match[3]), Number(match[1]) - 1, Number(match[2])) / 1000;
}

export class Server {
  /**
   * @param tilesData the text of tiles.data
   * @param games file name of a scenario => its text
   * @param seed for the random numbers; the original uses the clock
   */
  constructor({ tilesData, games, seed }) {
    this.tilesData = tilesData;
    this.games = games;
    this.rand = createRand(seed);
    this.out = [];
    this.time = 0;
    this.players = new Array(MAX_PLAYERS).fill(null);
    this.player = null;
    this.transaction = [];
    this.inTransaction = false;
    this.map = null;
    this.population = null;
  }

  send(text) {
    this.out.push(text);
  }

  /** What has been said since the last call. */
  read() {
    const text = this.out.join('');
    this.out = [];
    return text;
  }

  ok() {
    this.send('OK\r\n');
  }

  no(why) {
    this.send(`NO ${why}\r\n`);
  }

  sendCash(player = this.player) {
    this.send(`* PLAYERINFO CASH ${player.cash()}\r\n`);
  }

  sendSpot(x, y, spot) {
    this.send(`* BOARDSPOT ${x} ${y} ${spotToString(spot)}\r\n`);
  }

  addMoney(number, account, amount) {
    if (number > 0 && number < MAX_PLAYERS) this.players[number]?.addMoney(account, amount);
  }

  reduceMoney(number, account, amount) {
    if (number > 0 && number < MAX_PLAYERS) this.players[number]?.reduceMoney(account, amount);
  }

  activePlayers() {
    return this.players.filter(Boolean);
  }

  playerName(number) {
    if (number === 0) return 'General population';
    return this.players[number]?.name ?? 'Unknown player';
  }

  // Starting a game

  selectGame(name) {
    const text = this.games[name];
    if (text === undefined) return this.no(`No game by name '${name}' doesn't exist`);
    // The original loads a second game on top of the first one.
    if (this.map) return this.no('A game is already running');
    if (!this.player) return this.no('Log in first');
    this.config = new Config(text, this.rand);
    const { config } = this;
    Object.assign(this, {
      active: false, taxRates: [0, 0, 0, 0], reasons: new Array(REASONS.length).fill(0),
      reasonsLast: new Array(REASONS.length).fill(0), governmentPlayer: 0, vacancies: 0, homeless: 0,
      jobsAvail: [0, 0, 0, 0, 0], needJobs: [0, 0, 0, 0, 0], schools: null, availHouses: null, availJobs: null,
      startx: 0, starty: 0, totalPop: 0, avgHappy: 0, leftLastMonth: 0, popChangeLastMonth: 0, totalKids: 0,
      schoolless: 0, minWorkingAge: 0, monthGdp: 0, totalToInvest: 0, powerYes: 0, powerNo: 0, powerExcess: 0,
      waterYes: 0, waterNo: 0, waterExcess: 0, waterCapacity: 0, garbageExcess: 0,
    });
    const sizex = config.getInt('mapsizex', 100);
    const sizey = config.getInt('mapsizey', 100);
    this.objects = new Objects();
    this.tiles = new Tiles(this.tilesData, this.objects, this.rand);
    this.companies = new Companies(this);

    let land = this.objects.byName(config.getString('initial_land_type', 'grassland'));
    if (land < 0) land = this.objects.emptyObj;
    this.map = new GameMap(this.tiles, this.objects, sizex, sizey, land);
    this.map.onObjectChanged = (x, y, old, obj) => this.objectChanged(x, y, obj);
    makeLandscape(this, this.player);
    givePlayerLand(this, this.player);

    this.taxRates = [
      config.getInt('nominal_income_taxrate', 10), config.getInt('nominal_property_taxrate', 1),
      config.getInt('nominal_bus_income_taxrate', 10), config.getInt('nominal_sales_taxrate', 5),
    ];
    this.minWorkingAge = config.getInt('min_work_age', 18);
    this.population = new Population(this);
    this.population.settle();
    setUpInvestment(this);
    this.time = parseDate(config.getString('start_date', '1/1/2000'));
    this.active = true;
    this.runDays(config.getInt('initial_run_days', 0));
    this.governmentPlayer = this.player.number;
    this.monthGdp = 0;
    this.send(`* SPEED ${SPEED_NORMAL}\r\n`);
    this.player.money = config.getInt('initial_player_money', 1000000);
    this.sendCash();
    return this.ok();
  }

  objectChanged(x, y, obj) {
    const type = this.objects.type(obj);
    if ([TYPE.HOUSE, TYPE.EMPTY, TYPE.WATER, TYPE.ZONING, TYPE.ENTERTAINMENT].includes(type)) return;
    if (type === TYPE.POWER) this.powerExcess = (this.powerExcess - this.tiles.get(obj).powerUse) | 0;
    if (type === TYPE.WATERUTIL) {
      const made = -this.tiles.get(obj).waterUse;
      if (made > 0) this.waterExcess = (this.waterExcess + made) | 0;
    }
    if (this.tiles.numEmploy(obj) > 0) this.companies.add(x, y, obj);
  }

  /** map_set_spot(): false when some part of it could not be done. */
  setSpot(player, x, y, spot) {
    const { map, config } = this;
    if (spot.height !== 255) {
      const change = spot.height - map.height(x, y);
      if (change !== 0) {
        if (!map.canChangeHeight(player, x, y)) return false;
        const cost = config.getInt('land_changeheight_cost', 1000);
        if (player && !player.canAfford(cost)) return false;
        if (!map.heights.change(x, y, change, true)) return false;
        player?.reduceMoney('COST_BUILD', cost);
      }
    }
    if (spot.mapobj !== 255) {
      const cost = map.canPlace(player, x, y, spot.mapobj);
      if (cost === null) return false;
      if (player) {
        if (!player.canAfford(cost)) return false;
        player.reduceMoney('COST_BUILD', cost);
      }
      map.setType(x, y, spot.mapobj, true);
    }
    if (spot.owner !== 7 && !map.setOwner(spot.owner, player, x, y, false, (i, j) => landValue(map, i, j))) return false;
    if (spot.extra !== 255) map.setOccupancy(x, y, spot.extra);
    return true;
  }

  spotCost(x, y, spot) {
    let cost = 0;
    if (spot.height !== 255) cost = this.config.getInt('land_changeheight_cost', 1000);
    if (spot.mapobj !== 255) {
      const tile = spot.mapobj === DEMOLISH ? this.tiles.get(this.map.at(x, y)).demolishCost : this.tiles.get(spot.mapobj).cost;
      cost = (cost + tile) | 0;
    }
    if (spot.owner !== 7) {
      const value = landValue(this.map, x, y);
      cost = (spot.owner === NO_OWNER ? cost - value : cost + value) | 0;
    }
    return cost;
  }

  /** A player's own change, once the transaction is committed. */
  playerSpot(x, y, spot) {
    if (!this.setSpot(this.player, x, y, spot)) return;
    this.sendSpot(x, y, spot);
    this.sendCash();
    if (spot.mapobj === DEMOLISH) {
      this.companies.remove(x, y);
      this.population.fireEverybody(x, y);
      this.population.evictEverybody(x, y);
    }
  }

  // The passing of time

  passDay() {
    this.time += DAY;
    this.passTime(this.time, false);
    this.send(`* CURTIME ${this.time | 0}\r\n`);
  }

  passTime(time, initial) {
    const date = new Date(time * 1000);
    const month = date.getUTCMonth();
    this.weather(month);
    if (date.getUTCDay() === 1) this.weekElapsed(initial);
    if (date.getUTCDate() === 1) this.monthElapsed(time, initial);
    if (month === 0 && date.getUTCDate() === 2) this.yearElapsed(initial);
    this.dayElapsed(initial);
  }

  runDays(days) {
    let time = this.time - days * DAY;
    calculateUtilities(this);
    for (let i = 0; i < days; i++) {
      this.passTime(time, true);
      time += DAY;
    }
  }

  weather(month) {
    const { config, rand } = this;
    // The season is the month modulo three, so it changes every month.
    const [season, mean, spread] = SEASONS[month % 3];
    const average = config.getInt(`${season}_avgtemp`, mean);
    const variance = config.getInt(`${season}_tempvar`, spread);
    const temperature = average - variance + (rand() % (variance * 2));
    let weather = WEATHER[WEATHER.length - 1][0];
    for (const [name, chance] of WEATHER.slice(0, -1)) {
      if (rand() % 100 < config.getInt(`${name}_chance`, chance)) {
        weather = name;
        break;
      }
    }
    this.send(`* WEATHER ${temperature} ${weather}\r\n`);
  }

  weekElapsed(initial) {
    this.population.moveHousing();
    this.population.changeJobs();
    if (!initial) this.population.happiness();
  }

  monthElapsed(time, initial) {
    if (initial) return;
    const { population } = this;
    for (const player of this.activePlayers()) player.closeMonth();
    for (const player of this.activePlayers()) player.serviceDebt();
    population.paySalaries();
    population.payRent();
    population.payUpkeep();
    population.propertyTax();
    population.revenue();
    calculateUtilities(this);
    this.sendCash();
    population.patronize();
    this.companies.closeBankrupt();
    for (const player of this.activePlayers()) this.checkGoals(time, player);
    population.newMonth();
  }

  yearElapsed(initial) {
    if (!initial) for (const player of this.activePlayers()) player.closeYear();
    this.population.ageOneYear();
  }

  dayElapsed(initial) {
    const { population } = this;
    if (!initial) {
      for (const player of this.activePlayers()) {
        player.addMoney('INCOME_INTEREST', f32((f32(player.cash()) * 0.05) / 365));
      }
    }
    population.changeThisMonth += population.immigrate(1);
    population.changeThisMonth -= population.emigrate();
    population.changeThisMonth += population.born(1);
    invest(this, 1, initial);
  }

  goalsMet(player) {
    const { config } = this;
    if (config.getSwitch('goal_justplay', 0)) return false;
    const goals = [
      ['goal_population', () => this.totalPop],
      ['goal_production', () => this.population.production()],
      ['goal_profit', () => player.lastMonthProfit()],
      ['goal_gdp', () => this.monthGdp],
    ];
    return goals.every(([key, value]) => {
      const goal = config.getInt(key, -1);
      return goal <= -1 || value() >= goal;
    });
  }

  checkGoals(time, player) {
    const over = (words) => {
      this.send(`* GAMEOVER "${words}"\r\n`);
      this.active = false;
    };
    if (this.goalsMet(player)) return over('Goal met!');
    const deadline = this.config.getString('goal_deadline');
    if (deadline && parseDate(deadline) > 0 && time >= parseDate(deadline)) return over('You failed!');
    return undefined;
  }

  // Commands

  command(line) {
    let text = line.endsWith('\n') ? line.slice(0, -1) : line;
    if (text.endsWith('\r')) text = text.slice(0, -1);
    const args = text.split(' ');
    const name = args.shift();
    const handler = this.handlers()[name.toLowerCase()];
    if (!handler) return this.send(`Command '${name}' not understood\r\n`);
    const before = ['quit', 'login', 'listgames', 'selectgame', 'noop', 'setspeed', 'exit'];
    // The original crashes when asked about a game that does not exist yet.
    if (!this.map && !before.includes(name.toLowerCase()) && name.toLowerCase() !== 'populationstats') {
      return this.no("Game hasn't started yet");
    }
    return handler(args);
  }

  handlers() {
    return {
      quit: () => this.send('* BYE\r\n'),
      exit: () => {},
      noop: () => this.ok(),
      login: (args) => this.login(args[0]),
      listgames: () => {
        for (const file of Object.keys(this.games).sort()) this.send(`* GAME ${file}\r\n`);
        this.ok();
      },
      selectgame: (args) => (args.length === 1 ? this.selectGame(args[0]) : this.no('Wrong number of arguments')),
      refreshboard: (args) => this.showBoard(args),
      set: (args) => this.set(args),
      stats: () => this.stats(),
      finances: () => this.finances(),
      populationstats: () => this.populationStats(),
      gethappiness: () => this.happinessReport(),
      spotinfo: (args) => this.spotInfo(args),
      setspeed: () => this.ok(),
      borrow: (args) => this.borrow(args),
      listdebts: () => {
        this.listLoans();
        this.ok();
      },
      payback: (args) => {
        if (args.length !== 1) return this.no('Wrong number of arguments');
        return this.player.payOff(atoi(args[0])) ? this.ok() : this.no('Error paying off loan');
      },
      getgoal: () => {
        const goal = this.config.getString('goal_description');
        if (!goal) return this.no('No goal description found');
        this.send(`* VALUE "${goal}"\r\n`);
        return this.ok();
      },
      settax: (args) => {
        if (args.length !== 2) return this.no('Wrong number of arguments');
        const tax = TAX_NAMES.indexOf(args[0].toLowerCase());
        if (tax >= 0) this.taxRates[tax] = atoi(args[1]);
        return this.ok();
      },
      gettax: (args) => {
        if (args.length !== 1) return this.no('Wrong number of arguments');
        const tax = TAX_NAMES.indexOf(args[0].toLowerCase());
        if (tax >= 0) this.send(`* TAXRATE ${this.taxRates[tax]}\r\n`);
        return this.ok();
      },
      txn_start: () => {
        if (this.inTransaction) return this.no('Failed starting transaction');
        this.inTransaction = true;
        return this.ok();
      },
      txn_commit: () => this.commit(),
      txn_abort: () => {
        this.clearTransaction();
        this.ok();
      },
    };
  }

  login(name) {
    const number = this.players.findIndex((player, i) => i > 0 && !player);
    if (number < 0) return this.no('Error creating player');
    this.player = new Player(String(name ?? '').slice(0, 99), number);
    this.players[number] = this.player;
    this.send(`* PLAYERINFO NUMBER ${number}\r\n`);
    this.sendCash();
    return this.ok();
  }

  /**
   * The original means to queue only inside a transaction, but it tests the
   * function and not its answer: a change always waits for txn_commit.
   */
  set(args) {
    if (args.length !== 3) return;
    this.transaction.push({ x: atoi(args[0]), y: atoi(args[1]), spot: stringToSpot(args[2]), connected: false });
    this.ok();
  }

  clearTransaction() {
    this.transaction = [];
    this.inTransaction = false;
  }

  /** Whether every bought square touches land its new owner has. */
  allConnected() {
    const list = new SpotList();
    const beside = (x, y) => [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]];
    let added;
    let failed;
    do {
      added = 0;
      failed = 0;
      for (const op of this.transaction) {
        if (op.connected) continue;
        const { x, y, spot: { owner } } = op;
        const connects = owner === 7 || owner === 0
          || beside(x, y).some(([i, j]) => this.map.owner(i, j) === owner)
          || beside(x, y).some(([i, j]) => list.has(i, j));
        if (connects) {
          added++;
          list.push(x, y, null);
          op.connected = true;
        } else failed++;
      }
    } while (added > 0);
    return failed === 0;
  }

  commit() {
    let refused = false;
    if (!this.config.getSwitch('land_mustconnect', 0) || this.allConnected()) {
      const cost = this.transaction.reduce((total, op) => (total + this.spotCost(op.x, op.y, op.spot)) | 0, 0);
      if (!this.player.canAfford(cost)) refused = true;
      else for (const op of this.transaction) this.playerSpot(op.x, op.y, op.spot);
    }
    this.clearTransaction();
    if (refused) this.no('Failed starting transaction');
    else this.ok();
  }

  showBoard(args) {
    if (args.length !== 0) return;
    const { map } = this;
    this.send(`* BOARDSIZE ${map.sizex} ${map.sizey}\r\n`);
    for (let y = 0; y < map.sizey; y++) {
      let row = '';
      for (let x = 0; x < map.sizex; x++) {
        row += spotToString({
          mapobj: map.at(x, y), height: map.height(x, y) & 255, owner: map.ownerBits(x, y), extra: map.occupancy(x, y),
        });
      }
      // A zero byte ends the line, as it does a C string.
      this.send(`* BOARDLINE ${y} ${row.split('\0')[0]}\r\n`);
    }
    this.send(`* REPOSITION ${this.startx} ${this.starty}\r\n`);
    this.ok();
  }

  stats() {
    const { population } = this;
    const stat = (name, value) => this.send(`* STAT ${name} ${value}\r\n`);
    const percent = (yes, no) => (yes + no === 0 ? 100 : f32(f32(yes * 100) / f32(yes + no)));
    stat('POPULATION', this.totalPop);
    stat('POP_CHANGE', population.changeThisMonth);
    stat('AVG_HAPPY', formatFixed(this.avgHappy, 2));
    stat('HOMELESS', `${formatFixed(population.homelessRate() * 100, 2)}%`);
    stat('HOMES_AVAIL', this.vacancies);
    stat('UNEMPLOYED', `${formatFixed(population.unemploymentRate() * 100, 2)}%`);
    stat('JOBS_AVAIL', this.jobsAvail.reduce((sum, n) => sum + n, 0));
    stat('FOOD_PRODUCTION', population.production());
    stat('GDP', money(this.monthGdp));
    let worst = -1;
    let score = 0;
    this.reasonsLast.forEach((reason, i) => {
      if (reason < score) {
        worst = i;
        score = reason;
      }
    });
    stat('BIGGEST_COMPLAINT', `"${worst < 0 ? 'No complaints' : REASONS[worst]}"`);
    stat('POWERED', `${formatFixed(percent(this.powerYes, this.powerNo), 1)}%`);
    stat('EXCESS_POWER', this.powerExcess);
    stat('WATER', `${formatFixed(percent(this.waterYes, this.waterNo), 1)}%`);
    stat('STORED_WATER', this.waterExcess);
    if (this.garbageExcess > 500) stat('EXCESS_GARBAGE', this.garbageExcess);
    this.ok();
  }

  listLoans() {
    this.player.loans.forEach((loan, i) => {
      this.send(`* LOAN ${i} ${loan.total} ${loan.term} ${loan.made} ${formatFixed(loan.rate, 6)}\r\n`);
    });
  }

  finances() {
    let text = '* FINANCES';
    ACCOUNTS.forEach((account, i) => { text += ` ${account.name}=${this.player.figures(i).join(',')}`; });
    this.send(`${text}\r\n`);
    this.listLoans();
    this.ok();
  }

  populationStats() {
    if (!this.population) return this.no("Game hasn't started yet");
    for (let age = 0; age < MAXAGE; age++) {
      const s = this.population.statistics(age);
      this.send(`* POPULATION ${age} 0 SIZE=${s.size} INCOME=${s.income} HOUSED=${s.housed} WORKING=${s.working} HAPPINESS=${s.happiness}\r\n`);
    }
    return this.ok();
  }

  happinessReport() {
    let report = '';
    this.reasonsLast.forEach((reason, i) => {
      let share = f32(f32(Math.abs(reason) * 100) / f32(this.totalPop));
      if (share > 100) share = 100;
      report += `${REASONS[i]} - ${formatFixed(share, 2)}% ${reason >= 0 ? 'cool with that' : 'totally pissed'}\n`;
    });
    this.send(`* VALUE {${report.length}+}\r\n${report}\r\n`);
    this.ok();
  }

  spotInfo(args) {
    if (args.length !== 2) return undefined;
    const x = atoi(args[0]);
    const y = atoi(args[1]);
    const { map, tiles, objects, companies } = this;
    if (!map.inside(x, y)) return this.no('No such square');
    const obj = map.typeAt(x, y);
    const tile = tiles.get(obj);
    const kind = objects.type(obj);
    let text = `* SPOTINFO NAME=${objects.name(obj)} WHERE=${x},${y}`;
    text += ` OWNER="${this.playerName(map.owner(x, y))}"`;
    text += ` LANDVALUE=${money(landValue(map, x, y))} UPKEEP=${money(idiv(map.upkeep(x, y), 12))}`;
    const company = companies.find(x, y);
    if (company) {
      const need = tiles.employ(company.obj);
      for (let i = 0; i < SKILLS; i++) {
        if (need[i] > 0) text += ` WORK="${company.labor[i]} of ${need[i]} ${LABOR[i].name}"`;
      }
      text += ` LABORCOST=${money(idiv(companies.totalSalary(x, y), 12))}`;
    }
    if (map.flag(x, y, NOPOWER)) text += ' NOPOWER=yes';
    else if (tile.powerUse > 0) text += ` POWERUSE=${tile.powerUse}`;
    else if (tile.powerUse < 0) text += ` POWER_PRODUCTION=${powerProduction(this, x, y, obj)}`;
    if (map.flag(x, y, NOWATER)) text += ' NOWATER=yes';
    else if (tile.waterUse > 0) text += ` WATERUSE=${tile.waterUse}`;
    else if (tile.waterUse < 0) text += ` WATER_PRODUCTION=${-tile.waterUse}`;
    if (tile.capacity > 0) text += ` CAPACITY=${tile.capacity}`;
    if (kind === TYPE.SCHOOL) text += ` ATTENDANCE="${map.occupancy(x, y)} (max ${tile.maxStudents})"`;
    else if (kind === TYPE.HOUSE) {
      text += ` LIVE="${map.occupancy(x, y)} (max ${tiles.house(obj)})" RENT=${money(idiv(map.rentOf(x, y), 12))}`;
    } else if ([TYPE.ENTERTAINMENT, TYPE.FARM, TYPE.COMMERCIAL, TYPE.OFFICE, TYPE.INDUSTRIAL].includes(kind)) {
      text += ` REVENUE=${money(idiv(companies.revenueAt(x, y), 12))} PATRONS=${map.patrons(x, y)}`;
      text += ` LAST_PROFIT=${money(companies.lastProfitAt(x, y))} CASH_RESERVES=${money(companies.cashAt(x, y))}`;
    }
    this.send(`${text}\r\n`);
    return this.ok();
  }

  /** Cash, plus everything owned, minus what is owed. */
  netWorth(player) {
    let assets = 0;
    this.map.columns((x, y, owner, obj) => {
      if (owner === player.number) assets = (assets + landValue(this.map, x, y) + this.tiles.get(obj).cost) | 0;
    });
    return (player.cash() + assets - player.borrowed()) | 0;
  }

  borrow(args) {
    if (args.length !== 1) return;
    const amount = atoi(args[0]);
    const variable = (name) => (name === 'networth' ? this.netWorth(this.player) : 0);
    const ceiling = this.config.evaluate('debt_ceiling', variable, 0);
    if (toInt(this.player.borrowed() + amount) > ceiling) {
      this.no('Borrowing limit exceeded');
      return;
    }
    this.player.addLoan(amount, 12 * 30, 0.07);
    this.sendCash();
    this.ok();
  }
}
