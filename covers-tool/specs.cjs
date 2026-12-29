// One entry per game: who made it, under which licence, and which of its own
// pictures go on the label. crop is [left, top, right, bottom] as fractions.
const shot = (file, x0 = 0, y0 = 0, x1 = 1, y1 = 1, extra = {}) => ({ shot: file, crop: [x0, y0, x1, y1], ...extra });
const art = (src, extra = {}) => ({ src, ...extra });
const full = (src, extra = {}) => art(src, { fit: 'cover', box: [0, 0, 680, 684], ...extra });
const GPL3o = 'GPL-3.0-or-later', GPL3 = 'GPL-3.0-only', MIT = 'MIT';
const fan = (files) => files.map((src, i) => art(src, { box: [55 + i * 225, 340 + Math.abs(i - 1.5) * 45, 215, 520], rotate: (i - 1.5) * 10, shadow: true }));
const nt = { showTitle: false };

const base = {
  xpat2: { authors: 'Heiko Eißfeldt, Michael Bischoff', year: '1993–2000', licence: `${GPL3o}; mazzo CC0`, title: 'XPat2', bg: '#14543a',
    layers: fan(['S-K', 'H-Q', 'D-J', 'C-A'].map(c => `xpat2/public/assets/decks/letele/${c}.svg`)) },
  klondike: { authors: 'Libre Arcade', licence: `${GPL3o}; mazzo MIT / CC0`, title: "Grugnetto's Klondike", bg: '#1c4d35',
    layers: fan(['KS', 'KH', 'KC', 'KD'].map(c => `klondike/public/assets/decks/woodcut/${c}.svg`)) },
  briscola: { authors: 'BriscoLab', licence: `${GPL3}; mazzo CC BY-NC-SA 4.0 © The Trustees of the British Museum`, bg: '#1c4d35',
    layers: fan(['swords_king', 'coins_ace', 'coins_king', 'batons_king'].map(c => `briscola/public/assets/decks/viterbesi-murari-1900/${c}.png`)) },
  scopa: { authors: 'Aldo Cumani', licence: `${GPL3o}; carte di pubblico dominio`, bg: '#008200',
    layers: fan([1, 17, 29, 31].map(n => `scopa/tools/cards/cover/${n}.webp`)) },
  glparchis: { authors: 'Mariano Muñoz (Turulomio)', licence: GPL3, bg: '#f2eee4', layers: [shot('04-later.png', .12, .07, .7, 1)] },
  'game-of-the-goose': { authors: 'Robert Riesebos', licence: GPL3o, bg: '#d5f5e8', layers: [shot('02-board.png', .04, .26, .96, .93)] },
  'grugnettos-goose': { authors: 'Libre Arcade', licence: `${GPL3}; tabellone storico`, bg: '#e9d9b8',
    layers: [art('grugnettos-goose/public/assets/boards/original/Ganzenbordspel.jpg')] },
  'grugnettos-five-pairs': { authors: 'William Shubert', year: '1994–2001', licence: GPL3o, bg: '#d9b36c',
    layers: [shot('01-in-play.png', .196, .339, .539, .797)] },
  netris: { authors: 'Mark H. Weaver', year: '1994–1999', licence: GPL3o, bg: '#0b100f', layers: [shot('03-autopilot.png', .36, .1, .64, 1)] },
  'same-game-gravity': { authors: 'Gaëtan Renaudeau (@greweb)', licence: GPL3, bg: '#000', layers: [shot('01-game-it.jpg', .09, .08, .91, 1)] },
  hextris: { authors: 'Logan Engstrom, Garrett Finucane e altri', licence: GPL3, bg: '#ecf0f1', layers: [shot('04-stacking.png', .27, .03, .73, .83)] },
  '54321': { authors: 'Patrick Stein', licence: 'nklein Universal Non-Exclusive License', bg: '#0c0f14',
    layers: [art('54321/public/src/assets/original/blogo.png', { box: [40, 160, 600, 252] }),
      art('54321/public/src/assets/original/flogo.png', { box: [40, 422, 600, 252] })] },
  'donkey-bolonkey': { authors: 'David A. Capello', licence: 'GPL-2.0-or-later', bg: '#0e1316', layers: [shot('03-game.png', .24, .17, .76, .86)] },
  'bubble-train': { authors: 'Adam Child, Craig Marshall', licence: GPL3o, bg: '#0f141a', layers: [shot('03-play.png', .26, .2, .74, .84)] },
  'disk-field': { authors: 'Jeremy Appleyard (Tigga)', licence: GPL3o, bg: '#0a0a0a', layers: [shot('04-level-13-black-holes.png', .22, .15, .78, .92)] },
  '100-square-challenge': { authors: 'Jasen Borisov', licence: 'AGPL-3.0-or-later', bg: '#121a20', layers: [shot('02-midgame.png', .35, .24, .65, .81)] },
  'libre-jigsaw': { authors: 'Jonathan Hulka', licence: GPL3o, bg: '#33373d', layers: [shot('01-in-play.png', .02, .1, .98, .98)] },
  'sliding-tile-puzzle': { authors: 'Jonathan Hulka', licence: GPL3o, bg: '#3a0099', layers: [shot('01-in-play.png', .15, .08, .85, .97)] },
  'spinning-tile-puzzle': { authors: 'Jonathan Hulka', licence: GPL3o, bg: '#3a0099', layers: [shot('01-in-play.png', .15, .08, .85, .97)] },
  hexgl: { ...nt, authors: 'Thibaut Despoulain (BKcore)', licence: MIT,
    layers: [full('hexgl/public/css/bg.jpg'), art('hexgl/public/css/title.png', { box: [40, 80, 600, 520] })] },
  'asteroids-infinity': { authors: 'Ben Whittaker', licence: GPL3o, bg: '#060d18', layers: [shot('02-in-flight.png', .14, .14, .62, .92)] },
  oglbricks: { authors: 'Alexey Markarov', licence: `${GPL3o} (originale MIT)`, bg: '#121822', layers: [shot('01-in-play.png', .08, .07, .73, 1)] },
  'memonix-mosaic': { authors: 'Michael Kurinnoy, Viewizard Games', licence: GPL3, bg: '#2a1a55', layers: [shot('02-title.png', .02, 0, .98, 1)] },
  'memonix-builder': { authors: 'Michael Kurinnoy, Viewizard Games', licence: GPL3, bg: '#2a1a55', layers: [shot('02-title.png', .02, 0, .98, 1)] },
  'memonix-pair': { authors: 'Michael Kurinnoy, Viewizard Games', licence: GPL3, bg: '#2a1a55', layers: [shot('02-title.png', .02, 0, .98, 1)] },
  '5ud0ku': { authors: 'Ivonne Engemann, Marcus Wagner', licence: GPL3o, bg: '#f4f2ea', layers: [shot('01-in-play.png', .15, .15, .649, .95)] },
  'concentration-room': { ...nt, authors: 'Damian Yerrick, grafica con Sara Crickard', licence: GPL3o, bg: '#fff',
    layers: [art('concentration-room/public/assets/derived/title/title-screen-historical.png', { crop: [.13, .09, .87, .5], box: [0, 0, 680, 360], px: true }),
      art('concentration-room/public/assets/derived/story/opponent-0.png', { crop: [.17, .16, .83, .5], box: [0, 360, 680, 324], fit: 'cover', px: true })] },
  'lan-master': { ...nt, authors: 'Shiru', licence: 'pubblico dominio', bg: '#05131c', layers: [shot('02-title.png', .27, .13, .73, .76, { px: true })] },
  'the-lost-path': { authors: 'Ghazi', licence: MIT, bg: '#0c0c0c', layers: [shot('01-debug-view.jpg', .28, .2, 1, .88)] },
  psypong3d: { authors: 'Quetzy Garcia', licence: GPL3o, bg: '#02030c', layers: [art('psypong3d/public/assets/menu-background.png', { fit: 'cover' })] },
  'nova-pinball': { authors: 'Wesley Werner', licence: GPL3o, bg: '#000', layers: [shot('02-table.png', .34, .03, .66, .78)] },
  'mechanical-night-pinball': { authors: 'Libre Arcade', licence: `${GPL3o}; disegni CC0`, bg: '#08131a',
    layers: [art('mechanical-night-pinball/public/assets/graphics/playfield.svg')] },
  'comet-pinball': { authors: 'Patrick Haring, Christian Bürgi', licence: 'Apache-2.0', bg: '#0b1430', layers: [shot('02-ball-in-play.png', .25, .03, .53, .98)] },
  wok: { authors: 'Kenta Cho', licence: `${GPL3o}; grafica BSD`, bg: '#000', layers: [shot('04-later.png', 0, 0, 1, 1)] },
  'don-ceferino': { ...nt, authors: 'Hugo Ruscitti, Walter Velazquez', year: '2004–2006', licence: 'GPL-2.0-or-later', bg: '#06102a',
    layers: [full('don-ceferino/public/assets/graphics/pres_vs.jpg'),
      art('don-ceferino/public/assets/graphics/tit_1.png', { box: [120, 10, 190, 90] }),
      art('don-ceferino/public/assets/graphics/tit_2.png', { box: [120, 92, 440, 110] }),
      art('don-ceferino/public/assets/graphics/tit_3.png', { box: [320, 196, 310, 90] })] },
  yanoid: { ...nt, authors: 'J. C. Drewsen, M. B. Dydensborg, B. Sørensen', licence: GPL3o, bg: '#0a0a0c',
    layers: [art('yanoid/public/assets/yanoid.png', { box: [40, 30, 600, 170] }), shot('02-play.png', .2, .18, .8, .92, { box: [0, 220, 680, 464] })] },
  njam: { ...nt, authors: 'Milan Babuškov', licence: GPL3o, bg: '#000', layers: [art('njam/public/assets/mainmenu.jpg', { box: [0, 0, 680, 684] })] },
  shariks: { authors: 'Mikhail Kryshen', licence: GPL3o, bg: '#000', layers: [shot('03-four-players.png', .08, 0, .92, .84)] },
  'html5-breakout': { title: 'Brick Breaker', authors: 'toivjon', licence: MIT, bg: '#000', layers: [shot('02-launch.png', .3, .03, .7, .92)] },
  'html5-space-invaders': { title: 'Alien Invaders', authors: 'toivjon', licence: MIT, bg: '#000', layers: [shot('03-firing.png', .28, .03, .72, .91)] },
  'html5-snake': { title: 'Snake', authors: 'Jason D. Straughan', licence: MIT, bg: '#ccc', layers: [shot('03-turning.png', .2, .03, .8, .82)] },
  'react-simple-snake': { title: 'Snake (No Walls)', authors: 'Maël Drapier', licence: MIT, bg: '#fafafa', layers: [shot('01-start.png', .2, .03, .8, .85)] },
  trapped: { authors: 'Andy Wang, Roberto Ortiz', licence: `${GPL3}; storia MIT`, bg: '#0c0e12', layers: [shot('01-in-play.jpg', .02, .1, .5, .5)] },
  'heal-em-all': { ...nt, authors: 'Krzysztof Urbas, Paweł Madeja', licence: `${GPL3}; grafica CC BY 4.0`, bg: '#3d4759', layers: [shot('02-title.png', 0, 0, 1, 1)] },
  netrok: { ...nt, authors: 'Ioan-Tudor Parvulescu', licence: GPL3o, bg: '#7db5ff',
    layers: [art('netrok/public/assets/presentation-cleanhd4x/logo.png', { box: [40, 30, 600, 170] }), shot('04-level-birds.png', .02, .2, .98, 1, { box: [0, 220, 680, 464] })] },
  'grugnetto-go': { authors: 'Libre Arcade', licence: `${GPL3o}; Grugnetto: diritti riservati`, bg: '#f6d9a0', layers: [shot('04-gameplay.png', 0, 0, 1, 1)] },
  'elemental-one': { ...nt, authors: 'Zaven Muradyan', licence: `${MIT}; grafica con licenze proprie`, bg: '#d0f4f7', layers: [shot('02-original-menu.png', .14, .08, .86, .98)] },
  strider: { ...nt, authors: 'Petar Petrov (KENAMICK)', licence: MIT, bg: '#1a2440', layers: [full('strider/public/assets/images/splash_screen.jpg')] },
  reversed: { authors: 'Mark Vasilkov', licence: MIT, bg: '#3a4658', layers: [shot('01-in-play.png', 0, .09, 1, .98)] },
  onoff: { ...nt, authors: 'Daniel Marino, Brad Dunbar', licence: MIT, bg: '#fff',
    layers: [art('onoff/reference/onoff/documentation/js13k-website-cover.jpg')] },
  'naval-battle': { authors: 'Libre Arcade', licence: GPL3, bg: '#06182b', layers: [shot('04-battle.png', .2, .22, .8, .9)] },
  'grugnettos-four': { authors: 'Libre Arcade', licence: `${GPL3}; un modulo AGPL`, bg: '#eef2f8', layers: [shot('01-in-play.png', .16, .2, .63, .97)] },
  'xo-world': { authors: 'Milan Babuškov', licence: GPL3o, bg: '#17130f', layers: [shot('01-in-play.png', .25, .13, .75, .98)] },
  bomber: { ...nt, authors: 'Juan José Luna Espinosa, da Joseph Duffy', licence: GPL3, bg: '#008080', layers: [shot('02-title.png', .31, .05, .69, .97)] },
  'lawn-mower': { ...nt, authors: 'Shiru', licence: 'pubblico dominio', bg: '#000', layers: [shot('02-title.png', .18, 0, .82, 1, { px: true })] },
  'ant-eater': { authors: 'Ed Fries', year: '1983', licence: MIT, bg: '#000', layers: [shot('01-in-play.png', .3125, .1675, .6875, .7675, { px: true })] },
  'zooming-secretary': { ...nt, authors: 'Shiru, Alexei "PinWizz" Bespalko', licence: 'CC BY (versione non indicata)', bg: '#000',
    layers: [shot('02-title.png', .37, .27, .63, .74, { px: true })] },
  'ri-li': { ...nt, authors: 'Dominique Roux-Serret', year: '2006–2007', licence: 'GPL versione 2 o 3', bg: '#1c1c1c',
    layers: [full('ri-li/public/assets/034_fond_menu/000.png'), art('ri-li/public/assets/017_titre/000.png', { box: [40, 24, 600, 190] })] },
  milcity: { ...nt, authors: 'Jérémy Walther', licence: GPL3, bg: '#fff', layers: [shot('02-title.png', .37, .15, .63, .85)] },
  'for-science': { ...nt, authors: 'Juan J. Martínez', licence: GPL3o, bg: '#000', layers: [art('for-science/public/assets/original/title.png', { box: [0, 0, 680, 684] })] },
  terramancers: { authors: 'Shai Shapira', licence: `${GPL3o}; grafica LPC`, bg: '#5a3f28', layers: [shot('04-later.png', 0, 0, 1, 1)] },
  highmoon: { authors: 'Patrick Gerdsmeier', licence: GPL3o, bg: '#04081a', layers: [shot('02-shot-in-flight.png', .2, .08, .8, .96)] },
  'grugnettos-kludgopolb': { authors: 'Libre Arcade, da KludgopolB', licence: GPL3, bg: '#2a9bd6',
    layers: [art('grugnettos-kludgopolb/public/boards/layouts/grugnetto-islands/board_blank_tiles.webp')] },
  'turkey-cooking-simulator': { authors: 'R. Chen, B. Kwok, S. Mobley, S. Kao', licence: GPL3, bg: '#3a2410', layers: [shot('01-in-play.png', 0, 0, 1, 1)] },
  irisa: { authors: 'Matthew Miner', licence: `${MIT}; aggiunte GPL-3.0`, bg: '#fff', layers: [shot('01-in-play.png', .27, .13, .73, .86)] },
  caph: { ...nt, authors: 'Roman Belov', licence: GPL3o, bg: '#d9d7d2', layers: [shot('01-in-play.png', 0, 0, 1, 1)] },
  'raging-gardens': { authors: 'Petar Petrov', licence: `${GPL3o}; logica MIT`, bg: '#4c8c34', layers: [shot('01-in-play.jpg', .1, .06, .9, 1)] },
  asylum: { authors: 'Andy Southgate', licence: `pubblico dominio; port ${GPL3o}`, bg: '#000', layers: [shot('01-in-play.png', .13, 0, .87, 1)] },
  // The title is the game's own lettering, cut out of the panel it opened with (3x, so its stripes stay even).
  'graph-game': { ...nt, authors: 'Mikhail Kryshen', licence: GPL3o, bg: '#0e1526', layers: [
    shot('01-in-play.png', .14, .2, .86, .9, { box: [0, 260, 1000, 670] }),
    art('graph-game/reference/graphg-1.1a/res/skins/default/0200about.gif', { rect: [55, 9, 322, 51], box: [17, 55, 966, 153], px: true })] },
  // The lettering is the game's own title page, teletext blocks and all.
  'bird-strike': { ...nt, authors: 'Andrew Frigaard', licence: GPL3, bg: '#000', layers: [
    shot('02-title.png', .05, 0, .93, .165, { box: [40, 45, 920, 170], px: true }),
    shot('01-in-play.png', 0, .095, 1, 1, { box: [0, 225, 1000, 695], px: true })] },
  // The lettering is the game's own title screen; below it the sea, without score line or gauge.
  'sea-chase': { ...nt, authors: 'Ed Fries', year: '1983', licence: `${MIT}; port ${GPL3o}`, bg: '#000', layers: [
    shot('02-title.png', .275, .205, .725, .295, { box: [60, 45, 880, 140], px: true }),
    shot('01-in-play.png', .155, .148, .86, .893, { box: [0, 225, 1000, 660], px: true })] },
  // The lettering is the game's own title logo, drawn with its balls; below it, a scene composed from the game's ball, marker and colours.
  'xonix-jahu': { ...nt, authors: 'Jan Hubicka', licence: `GPL-2.0-or-later; port ${GPL3o}`, bg: '#87ceeb', layers: [
    shot('02-title.png', .225, .315, .785, .675, { box: [40, 40, 920, 400], px: true }),
    shot('cover-field.png', 0, 0, 1, 1, { box: [0, 465, 1000, 535], px: true })] },
  katchit: { authors: 'Pascal Georges', year: '1999', licence: 'GPL-2.0-or-later', bg: '#000', layers: [shot('01-in-play.png', .183, .123, .817, .935)] },
  // A patch of the lost board; above it, the face of a won game.
  kwappen: { authors: 'Jens Schulz', year: '2004', licence: `GPL-2.0-or-later; nuova grafica ${GPL3o}`, title: 'KWappen', bg: '#10142e',
    layers: [shot('05-mobile.png', .04, .535, .945, .955)] },
  xdemineur: { authors: 'Marc Baudoin', year: '1993–1999', licence: `HPND; port ${GPL3o}`, bg: '#b3b3b3', layers: [
    shot('03-lost.png', 30 / 1322, 160 / 864, 704 / 1322, 834 / 864, { box: [160, 240, 680, 680], px: true }),
    shot('02-won.png', 620 / 1322, 40 / 864, 700 / 1322, 120 / 864, { box: [350, 430, 300, 300], px: true })] },
  // The original title, without its menu; below it, the level with the painted tree.
  'holotz-castle': { ...nt, authors: 'Juan Carlos Seijo Pérez', year: '2004–2009', licence: 'GPL-2.0-or-later', bg: '#000', layers: [
    shot('02-title.png', .07, .035, .93, .645, { box: [80, 15, 840, 448] }),
    shot('cover-field.png', .281, .292, .719, .708, { box: [196, 480, 608, 434], px: true })] },
  // The original title above the board of a game.
  'twin-distress': { ...nt, authors: 'Keith Frampton', year: '2003–2004', licence: 'GPL-2.0-or-later', bg: '#000', layers: [
    art('twin-distress/public/graphics/title_big.png', { box: [30, 30, 940, 183], px: true }),
    shot('01-in-play.png', 197 / 800, 97 / 600, 603 / 800, 503 / 600, { box: [160, 225, 680, 680], px: true })] },
};

module.exports = { ...base, ...require('./scenes.cjs')(base) };
