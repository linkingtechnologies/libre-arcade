// SPDX-License-Identifier: GPL-2.0-only
// The report windows on the page: what view/reports.js makes of the server's
// answers, as tables and sentences in the page's two languages, with the forms to
// borrow, pay back and set the taxes, and the window about one square. The
// original shows the server's own short names; the page words them.

import { money } from './rules/server.js';
import * as reports from './view/reports.js';

const WORDS = {
  en: {
    account: 'Account', thisMonth: 'This month', lastMonth: 'Last month', thisYear: 'This year', allTime: 'All time',
    total: 'Total', recurring: 'Total without one-off items',
    INTEREST: 'Interest', RENT: 'Rent', REVENUE: 'Revenue', LAND_SALES: 'Land sales', TAX: 'Taxes', BORROW: 'Loans',
    LAND_PURCHASE: 'Land bought', BUILD: 'Building', UPKEEP: 'Upkeep', SALARY: 'Salaries',
    DEBT_PAYMENTS: 'Loan payments',
    POPULATION: 'Population', POP_CHANGE: 'Change this month', AVG_HAPPY: 'Average happiness', HOMELESS: 'Homeless',
    HOMES_AVAIL: 'Homes free', UNEMPLOYED: 'Unemployed', JOBS_AVAIL: 'Jobs open', FOOD_PRODUCTION: 'Food produced',
    GDP: 'GDP this month', BIGGEST_COMPLAINT: 'Biggest complaint', POWERED: 'With power',
    EXCESS_POWER: 'Spare power', WATER: 'With water', STORED_WATER: 'Water in store',
    EXCESS_GARBAGE: 'Garbage not collected',
    age: 'Age', people: 'People', income: 'Income', housed: 'Housed', working: 'At work', happy: 'Happiness',
    about: 'About', share: 'Of the people', feel: 'They are', nobody: 'Nobody lives here yet.',
    goes: 'The town goes on.',
    loan: 'Loan', rate: 'Rate', paid: 'Paid off', payBack: 'Pay back', noLoans: 'No loans.',
    terms: 'A loan runs for 30 years at 7% a year and is paid every month. Paying it back costs what is still owed.',
    amount: 'Amount in dollars', borrow: 'Borrow', borrowed: 'Borrowed.', repaid: 'Paid back.',
    wholeAmount: 'Enter an amount in whole dollars.', overLimit: 'That is over the borrowing limit.',
    cannotRepay: 'There is not the money to pay it back.',
    Income: 'Income tax', Business_Income: 'Business income tax', Sales: 'Sales tax', Property: 'Property tax',
    apply: 'Set the rates', ratesSet: 'Rates set.', percent: 'Rates are percentages, from 0 to 100.',
  },
  it: {
    account: 'Voce', thisMonth: 'Questo mese', lastMonth: 'Mese scorso', thisYear: 'Quest’anno', allTime: 'Dall’inizio',
    total: 'Totale', recurring: 'Totale senza voci occasionali',
    INTEREST: 'Interessi', RENT: 'Affitti', REVENUE: 'Ricavi', LAND_SALES: 'Vendite di terreno', TAX: 'Tasse',
    BORROW: 'Prestiti', LAND_PURCHASE: 'Acquisti di terreno', BUILD: 'Costruzioni', UPKEEP: 'Manutenzione',
    SALARY: 'Stipendi', DEBT_PAYMENTS: 'Rate dei prestiti',
    POPULATION: 'Abitanti', POP_CHANGE: 'Variazione del mese', AVG_HAPPY: 'Felicità media', HOMELESS: 'Senza casa',
    HOMES_AVAIL: 'Case libere', UNEMPLOYED: 'Disoccupati', JOBS_AVAIL: 'Posti di lavoro liberi',
    FOOD_PRODUCTION: 'Cibo prodotto', GDP: 'PIL del mese', BIGGEST_COMPLAINT: 'Lamentela principale',
    POWERED: 'Con energia', EXCESS_POWER: 'Energia in eccesso', WATER: 'Con acqua',
    STORED_WATER: 'Acqua accumulata', EXCESS_GARBAGE: 'Rifiuti non raccolti',
    age: 'Età', people: 'Persone', income: 'Reddito', housed: 'Con casa', working: 'Al lavoro', happy: 'Felicità',
    about: 'Argomento', share: 'Degli abitanti', feel: 'Sono', nobody: 'Qui non abita ancora nessuno.',
    goes: 'La città continua a vivere.',
    loan: 'Prestito', rate: 'Tasso', paid: 'Rimborsato', payBack: 'Estingui', noLoans: 'Nessun prestito.',
    terms: 'Un prestito dura 30 anni al 7% l’anno e si paga ogni mese. Per estinguerlo serve quanto resta da pagare.',
    amount: 'Importo in dollari', borrow: 'Chiedi il prestito', borrowed: 'Prestito ottenuto.',
    repaid: 'Prestito estinto.', wholeAmount: 'Scrivi un importo in dollari interi.',
    overLimit: 'Supera il limite di indebitamento.', cannotRepay: 'Non ci sono i soldi per estinguerlo.',
    Income: 'Tassa sul reddito', Business_Income: 'Tassa sul reddito d’impresa', Sales: 'Tassa sulle vendite',
    Property: 'Tassa sulla proprietà', apply: 'Imposta le aliquote', ratesSet: 'Aliquote impostate.',
    percent: 'Le aliquote sono percentuali, da 0 a 100.',
  },
};

/** The objects of the map, by the server's names. */
const OBJECTS = {
  Road: ['Road', 'Strada'], Trees: ['Trees', 'Alberi'], SingleHouse: ['Single house', 'Casa unifamiliare'],
  SingleHouse2: ['Single house', 'Casa unifamiliare'], House: ['House', 'Casa'], House2: ['House', 'Casa'],
  Rowhouse: ['Row houses', 'Case a schiera'], Sfhouses: ['Family houses', 'Villette'],
  Apartment: ['Apartments', 'Condominio'], Apartment2: ['Apartments', 'Condominio'],
  Apartment3: ['Apartments', 'Condominio'], Water: ['Water', 'Acqua'], Dessert: ['Desert', 'Deserto'],
  Grassland: ['Grassland', 'Prateria'], Forest: ['Forest', 'Foresta'], Tundra: ['Tundra', 'Tundra'],
  Farm: ['Farm', 'Fattoria'], Field: ['Field', 'Campo'], Office: ['Offices', 'Uffici'],
  Office2: ['Offices', 'Uffici'], Warehouse: ['Warehouse', 'Magazzino'], Tanks: ['Tanks', 'Serbatoi'],
  Conserverie: ['Cannery', 'Conservificio'], MiniFactory: ['Small factory', 'Piccola fabbrica'],
  Factory: ['Factory', 'Fabbrica'], Factory2: ['Factory', 'Fabbrica'], Park: ['Park', 'Parco'],
  Pool: ['Swimming pool', 'Piscina'], Golf: ['Golf course', 'Campo da golf'],
  ZoneHouse: ['Housing zone', 'Zona residenziale'], ZoneIndustrial: ['Industrial zone', 'Zona industriale'],
  ZoneCommercial: ['Shopping zone', 'Zona commerciale'], ZoneOffice: ['Office zone', 'Zona uffici'],
  ZoneFarm: ['Farming zone', 'Zona agricola'], MiniSchool: ['Small school', 'Scuola piccola'],
  School: ['School', 'Scuola'], University: ['University', 'Università'], Sheriff: ['Sheriff', 'Sceriffo'],
  Police: ['Police station', 'Polizia'], Clinic: ['Clinic', 'Ambulatorio'], Hospital: ['Hospital', 'Ospedale'],
  FireStation: ['Fire station', 'Vigili del fuoco'], FoodStand: ['Food stand', 'Chiosco'],
  Restaurant: ['Restaurant', 'Ristorante'], MiniRestaurant: ['Small restaurant', 'Trattoria'],
  HardwareStore: ['Hardware store', 'Ferramenta'], Gas: ['Filling station', 'Distributore'],
  ConvenienceStore: ['Corner shop', 'Minimarket'], Supermarket: ['Supermarket', 'Supermercato'],
  Bar: ['Bar', 'Bar'], Brothel: ['Brothel', 'Bordello'], PowerCoal: ['Coal power plant', 'Centrale a carbone'],
  PowerGas: ['Gas power plant', 'Centrale a gas'], PowerNuclear: ['Nuclear power plant', 'Centrale nucleare'],
  Well: ['Well', 'Pozzo'], Tower: ['Water tower', 'Torre dell’acqua'], DumpEmpty: ['Landfill', 'Discarica'],
  DumpFull: ['Full landfill', 'Discarica piena'], Port: ['Port', 'Porto'], Sewage: ['Sewage', 'Fognatura'],
};

/** What a square's lines are called. */
const FIELDS = {
  WHERE: ['Position', 'Posizione'], OWNER: ['Owner', 'Proprietario'],
  LANDVALUE: ['Land value', 'Valore del terreno'], UPKEEP: ['Upkeep a month', 'Manutenzione al mese'],
  WORK: ['Workers', 'Lavoratori'], LABORCOST: ['Wages a month', 'Stipendi al mese'],
  NOPOWER: ['Power', 'Energia'], POWERUSE: ['Power used', 'Energia consumata'],
  POWER_PRODUCTION: ['Power made', 'Energia prodotta'], NOWATER: ['Water', 'Acqua'],
  WATERUSE: ['Water used', 'Acqua consumata'], WATER_PRODUCTION: ['Water made', 'Acqua prodotta'],
  CAPACITY: ['Capacity', 'Capienza'], ATTENDANCE: ['Pupils', 'Studenti'], LIVE: ['Residents', 'Residenti'],
  RENT: ['Rent a month', 'Affitto al mese'], REVENUE: ['Revenue a month', 'Ricavi al mese'],
  PATRONS: ['Customers', 'Clienti'], LAST_PROFIT: ['Last profit', 'Ultimo utile'],
  CASH_RESERVES: ['Cash reserves', 'Riserve di cassa'],
};

const WORKERS = {
  'No education': ['no schooling', 'senza istruzione'], Unskilled: ['unskilled', 'non qualificati'],
  'Blue collar': ['blue collar', 'operai'], Professional: ['professional', 'professionisti'],
  Expert: ['expert', 'esperti'],
};

/** One value of a square's line, in the page's language. */
function squareValue(name, value, server, language) {
  const i = language === 'it' ? 1 : 0;
  const plain = unquote(value);
  if (name === 'NOPOWER' || name === 'NOWATER') return ['none', 'manca'][i];
  if (name === 'WHERE') return plain.replace(',', ', ');
  if (name === 'OWNER') {
    if (plain === server.player.name) return ['You', 'Tu'][i];
    if (plain === 'General population') return ['The townspeople', 'I cittadini'][i];
    return plain === 'Unknown player' ? ['Unknown', 'Sconosciuto'][i] : plain;
  }
  const work = name === 'WORK' && /^(\d+) of (\d+) (.+)$/.exec(plain);
  if (work) return `${work[1]} ${['of', 'su'][i]} ${work[2]}, ${WORKERS[work[3]]?.[i] ?? work[3]}`;
  return plain.replace('(max ', ['(at most ', '(massimo '][i]);
}

/** The window about the square at x, y: its title and its lines. */
export function squarePage(server, language, x, y) {
  const i = language === 'it' ? 1 : 0;
  const pairs = reports.square(ask(server, reports.askSquare(x, y)));
  const object = pairs.find(([name]) => name === 'NAME')?.[1] ?? '';
  const lines = table([], pairs.filter(([name]) => name !== 'NAME')
    .map(([name, value]) => [FIELDS[name]?.[i] ?? name, squareValue(name, value, server, language)]));
  lines.tHead.remove();
  return { title: OBJECTS[object]?.[i] ?? object, lines };
}

/** What the server says in English, in Italian. */
const ITALIAN = {
  'Grow the GDP to $20 million by the year 1990.': 'Porta il PIL a 20 milioni di dollari entro il 1990.',
  'Get a population of 2,000 people by Jan 1st 2000': 'Raggiungi i 2.000 abitanti entro il 1º gennaio 2000.',
  'Grow the population to 5,000 by the year 1990.': 'Porta la popolazione a 5.000 abitanti entro il 1990.',
  'Produce 200 food in a single month. You have 10 years': 'Produci 200 unità di cibo in un solo mese. Hai 10 anni.',
  'Have fun!': 'Divertiti!',
  'Earn a profit with a population of at least 2000 by 1995':
    'Chiudi in utile con almeno 2.000 abitanti entro il 1995.',
  'Goal met!': 'Obiettivo raggiunto!',
  'You failed!': 'Obiettivo mancato!',
  'No complaints': 'Nessuna',
  'Found housing': 'La casa trovata', 'Found work': 'Il lavoro trovato', Employed: 'Avere un lavoro',
  Unemployed: 'La disoccupazione', Taxes: 'Le tasse', Economy: 'L’economia', Homeless: 'I senza casa',
  Nature: 'La natura', Police: 'La polizia', Fire: 'I vigili del fuoco', Hospital: 'L’ospedale', Housed: 'L’alloggio',
  Schools: 'Le scuole', 'Nowhere to shop': 'La mancanza di negozi', Social: 'La vita sociale',
  'Not enough schools': 'La scarsità di scuole', Underemployed: 'La sottoccupazione',
  'Not enough power': 'La scarsità di energia', 'Not enough water': 'La scarsità d’acqua',
  'Garbage not being collected': 'I rifiuti non raccolti',
  'cool with that': 'contenti', 'totally pissed': 'furiosi',
};

const unquote = (text) => text.replace(/^"([\s\S]*)"$/, '$1');

/** A sentence of the server's, in the page's language, without its quotes. */
export function inWords(text, language) {
  const plain = unquote(text);
  return (language === 'it' && ITALIAN[plain]) || plain;
}

export const closing = (language) => WORDS[language].goes;

/** The server's answer to one command, with nothing older in front of it. */
function ask(server, command) {
  server.read();
  server.command(command);
  return server.read();
}

export const goalOf = (server, language) => inWords(reports.words(ask(server, 'getgoal')), language);

function element(tag, text, parent) {
  const made = document.createElement(tag);
  if (text !== undefined) made.textContent = text;
  parent?.append(made);
  return made;
}

/** A table whose first column names its rows. */
function table(head, rows) {
  const made = element('table');
  const top = element('tr', undefined, element('thead', undefined, made));
  for (const text of head) element('th', text, top).scope = 'col';
  const body = element('tbody', undefined, made);
  for (const [first, ...rest] of rows) {
    const row = element('tr', undefined, body);
    element('th', first, row).scope = 'row';
    for (const text of rest) element('td', text, row);
  }
  return made;
}

/** The order of the taxes in the original's window. */
const TAX_ROWS = ['Income', 'Business_Income', 'Sales', 'Property'];

function button(text, parent, type = 'button') {
  const made = element('button', text, parent);
  made.type = type;
  return made;
}

/** Sends an order, and says whether the server took it. */
const order = (server, command) => reports.accepted(ask(server, command));

const PAGES = {
  // The original: the third tab of its finances window.
  loans(server, language, done) {
    const words = WORDS[language];
    const page = element('div');
    element('p', words.terms, page);
    const list = reports.loans(ask(server, 'finances'));
    if (list.length) {
      const made = table(
        [words.loan, words.rate, words.paid, ''],
        list.map((loan) => [money(loan.amount), `${Math.round(loan.rate * 100)}%`, `${loan.paid}%`, '']),
      );
      [...made.tBodies[0].rows].forEach((row, i) => {
        button(words.payBack, row.cells[3]).addEventListener('click', () => {
          done(order(server, reports.payback(list[i].num)) ? words.repaid : words.cannotRepay);
        });
      });
      page.append(made);
    } else {
      element('p', words.noLoans, page);
    }
    const form = element('form', undefined, page);
    form.noValidate = true;
    const label = element('label', words.amount, form);
    const input = element('input', undefined, label);
    input.inputMode = 'numeric';
    input.autocomplete = 'off';
    button(words.borrow, form, 'submit');
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const amount = reports.borrowAmount(input.value);
      if (!amount) done(words.wholeAmount);
      else done(order(server, reports.borrow(amount)) ? words.borrowed : words.overLimit);
    });
    return page;
  },

  // The original: its "Tax Rates" window, whose "Okay" sends all four.
  taxes(server, language, done) {
    const words = WORDS[language];
    const form = element('form');
    form.noValidate = true;
    element('p', words.percent, form);
    const inputs = new Map(TAX_ROWS.map((name) => {
      const label = element('label', words[name], form);
      const input = element('input', undefined, label);
      input.type = 'number';
      input.min = '0';
      input.max = '100';
      input.value = String(reports.taxRate(ask(server, reports.askTax(name))));
      return [name, input];
    }));
    button(words.apply, form, 'submit');
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      for (const name of reports.TAXES) {
        const { value } = inputs.get(name);
        // An empty field leaves the rate as it is.
        if (value !== '') order(server, reports.setTax(name, Math.min(100, Math.max(0, Math.trunc(Number(value))))));
      }
      done(words.ratesSet);
    });
    return form;
  },

  goal: (server, language) => element('p', goalOf(server, language)),

  finances(server, language) {
    const words = WORDS[language];
    const sheet = reports.finances(ask(server, 'finances'));
    return table(
      [words.account, words.thisMonth, words.lastMonth, words.thisYear, words.allTime],
      [
        ...sheet.rows.map((row) => [words[row.name] ?? row.name, ...row.amounts.map(money)]),
        [words.total, ...sheet.total.map(money)],
        [words.recurring, ...sheet.recurring.map(money)],
      ],
    );
  },

  statistics(server, language) {
    const words = WORDS[language];
    const rows = reports.statistics(ask(server, 'stats'))
      .map(([name, value]) => [words[name] ?? name, inWords(value, language)]);
    const made = table([], rows);
    made.tHead.remove();
    return made;
  },

  population(server, language) {
    const words = WORDS[language];
    const people = reports.population(ask(server, 'populationstats'));
    const row = (name, g) => [name, g.size, money(g.income), `${g.housed}%`, `${g.working}%`, g.happy];
    return table(
      [words.age, words.people, words.income, words.housed, words.working, words.happy],
      [...people.groups.map((g) => row(`${g.from}-${g.to}`, g)), row(words.total, people.total)],
    );
  },

  mood(server, language) {
    const words = WORDS[language];
    const rows = reports.words(ask(server, 'gethappiness')).split('\n')
      .map((line) => /^(.*) - ([\d.]+)% (cool with that|totally pissed)$/.exec(line))
      .filter(Boolean)
      .map(([, reason, share, feel]) => [inWords(reason, language), `${share}%`, inWords(feel, language)]);
    // With nobody in the town the shares are not numbers.
    return rows.length ? table([words.about, words.share, words.feel], rows) : element('p', words.nobody);
  },
};

/**
 * What one tab of the reports window holds. `done(text)` is called after an order,
 * with what came of it.
 */
export const reportPage = (tab, server, language, done) => PAGES[tab](server, language, done);
