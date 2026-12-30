// Square compositions that replace the weaker screenshot covers: the games' own
// sprites and pictures, or a part of the playfield with no text in it.
module.exports = base => {
  const img = (src, box, extra = {}) => ({ src, box, ...extra });
  const spr = (src, rect, box, extra = {}) => ({ src, rect, box, px: true, ...extra });
  const css = (style, box) => ({ css: style, box });
  const part = (file, crop, box, extra = {}) => ({ shot: file, crop, box, ...extra });
  const all = [0, 0, 1000, 1000];
  const cover = (file, crop, extra = {}) => part(file, crop, all, { fit: 'cover', ...extra });
  const row = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const with_ = (id, layers, extra = {}) => ({ [id]: { ...base[id], ...extra, layers } });

  const NJ = 'njam/public/assets/', HE = 'heal-em-all/public/images/', SR = 'strider/public/assets/images/';
  const NK = 'netrok/public/assets/png-cleanhd4x/', YA = 'yanoid/public/assets/', WK = 'wok/public/assets/original/images/';
  const BT = 'bubble-train/public/assets-clean/', GG = 'grugnetto-go/public/assets/', EL = 'elemental-one/public/assets/';
  const PIG = 'grugnettos-kludgopolb/public/assets/grugnetto/grugnetto_idle.png';
  const F54 = '54321/public/src/assets/original/';

  // Njam: a piece of maze from the skin's own tiles, the four players and the ghosts.
  const maze = ['1111111111', '1000000001', '1011011101', '1000000001', '1110110111', '1000000001', '1111111111'];
  const njam = [
    ...maze.flatMap((r, y) => [...r].map((c, x) => c === '1'
      ? spr(NJ + 'skins/Back000.png', [0, 0, 25, 25], [x * 100, 270 + y * 100, 100, 100])
      : (x + y) % 2 ? spr(NJ + 'skins/Back000.png', [125, 0, 25, 25], [x * 100 + 30, 270 + y * 100 + 30, 40, 40]) : null)).filter(Boolean),
    spr(NJ + 'sprites.png', [75, 50, 25, 25], [100, 370, 100, 100]),
    spr(NJ + 'sprites.png', [100, 50, 25, 25], [800, 570, 100, 100], { flip: true }),
    spr(NJ + 'sprites.png', [125, 50, 25, 25], [400, 770, 100, 100]),
    spr(NJ + 'sprites.png', [0, 0, 25, 25], [500, 370, 100, 100]),
    spr(NJ + 'sprites.png', [25, 0, 25, 25], [200, 570, 100, 100]),
    spr(NJ + 'sprites.png', [50, 0, 25, 25], [700, 770, 100, 100]),
  ];

  return {
    ...with_('njam', njam, { showTitle: true }),
    ...with_('netrok', [
      img('netrok/public/assets/presentation-cleanhd4x/logo.png', [60, 50, 880, 260], { px: true }),
      ...row(10, i => img(NK + '3.png', [i * 100, 880, 100, 120], { fit: 'cover', px: true })),
      img(NK + '63.png', [60, 730, 150, 150], { px: true }), img(NK + '69.png', [780, 730, 150, 150], { px: true }),
      img(NK + '39.png', [690, 450, 110, 110], { px: true }),
      img(NK + '102.png', [270, 380, 460, 500], { px: true }),
    ], { bg: '#7db5ff' }),
    ...with_('heal-em-all', [
      img(HE + 'bg.gif', all, { fit: 'cover' }),
      ...row(5, i => spr(HE + 'map_tiles.png', [0, 0, 210, 68], [i * 210 - 20, 850, 212, 70], { px: false })),
      spr(HE + 'characters.png', [0, 100, 50, 100], [130, 370, 260, 500], { px: false, shadow: true }),
      spr(HE + 'characters.png', [0, 400, 50, 100], [620, 370, 260, 500], { px: false, flip: true, shadow: true }),
    ], { showTitle: true, title: "Heal'em All" }),
    ...with_('strider', [
      img(SR + 'starsky.png', all, { fit: 'cover' }),
      spr(SR + 'spaceship.png', [0, 0, 88, 88], [700, 260, 240, 240]),
      spr(SR + 'enemy_drone.png', [0, 0, 50, 50], [90, 320, 190, 190]),
      spr(SR + 'gunner.png', [0, 0, 50, 57], [250, 400, 500, 510], { shadow: true }),
      ...row(5, i => img(SR + 'platform.png', [i * 200, 880, 200, 52], { px: true })),
    ], { showTitle: true, title: 'Strider', bg: '#101830' }),
    ...with_('yanoid', [
      img(YA + 'yanoid.png', [60, 40, 880, 230]),
      ...['red_75', 'yellow_stay_75', 'green_75', 'blue_75'].flatMap((c, y) => row(6, x => img(`${YA}bricks/${c}.png`, [50 + x * 150, 320 + y * 68, 148, 64]))),
      img(YA + 'balls/red.png', [580, 690, 76, 76], { shadow: true }),
      img(YA + 'paddles/square2_100.png', [300, 820, 400, 84], { shadow: true }),
    ], { bg: '#000' }),
    ...with_('wok', [
      ...[['ball_r15', 170, 330, 120], ['ball_g10', 650, 280, 130], ['ball_b10', 430, 450, 140], ['ball_r10', 790, 520, 110], ['ball_g15', 140, 560, 110]]
        .map(([f, x, y, s]) => img(`${WK}${f}.png`, [x, y, s, s], { shadow: true })),
      img(WK + 'panv.png', [260, 610, 110, 110], { px: true }), img(WK + 'panv.png', [260, 720, 110, 110], { px: true }),
      img(WK + 'panv.png', [630, 610, 110, 110], { px: true }), img(WK + 'panv.png', [630, 720, 110, 110], { px: true }),
      ...row(3, i => img(WK + 'panh.png', [368 + i * 88, 732, 90, 90], { px: true })),
      img(WK + 'ball_b15.png', [430, 626, 108, 108]), img(WK + 'ball_r15.png', [520, 640, 96, 96]),
    ], { bg: '#000' }),
    ...with_('bubble-train', [
      img(BT + 'themes/sea/background.svg', all, { fit: 'cover' }),
      ...['red', 'blue', 'green', 'orange', 'purple', 'red', 'green'].map((c, i) =>
        img(`${BT}svg/bubbles/bubble-${c}.svg`, [40 + i * 132, 400 - Math.round(Math.sin(i / 2) * 110), 140, 140], { shadow: true })),
      img(BT + 'svg/cannon/cannon-base.svg', [350, 660, 300, 300]),
      img(BT + 'svg/cannon/cannon-barrel.svg', [415, 560, 170, 300], { rotate: 14 }),
      img(BT + 'svg/bubbles/bubble-blue.svg', [590, 560, 110, 110], { shadow: true }),
    ]),
    ...with_('grugnetto-go', [
      img(GG + 'backgrounds/background_clouds.png', all, { fit: 'cover' }),
      css('background:#d9824a;border-top:26px solid #f0b377', [0, 850, 1000, 150]),
      img(GG + 'collectable_coin.png', [110, 430, 170, 170]), img(GG + 'collectable_acorn.png', [730, 370, 180, 180]),
      img(PIG, [230, 290, 540, 600], { shadow: true }),
    ], { bg: '#f6d9a0' }),
    ...with_('elemental-one', [
      img(EL + 'images/menubackground.png', all, { fit: 'cover' }),
      { src: EL + 'sprites/p1_spritesheet.png', rect: [0, 196, 66, 92], box: [330, 340, 340, 470], shadow: true },
    ], { showTitle: true, title: 'Elemental One', bg: '#d0f4f7' }),
    ...with_('54321', [img(F54 + 'blogo.png', [20, 380, 470, 430], { crop: [0, .23, 1, 1], shadow: true }),
      img(F54 + 'flogo.png', [510, 380, 470, 430], { crop: [0, .23, 1, 1], shadow: true })], { bg: '#10141c' }),
    ...with_('terramancers', [part('04-later.png', [0, 0, .95, 1], [0, 260, 1000, 660])]),
    ...with_('highmoon', [part('02-shot-in-flight.png', [.2, .11, .8, .84], [0, 270, 1000, 650])]),
    ...with_('comet-pinball', [img('covers-tool/comet-pinball.svg', all)]),
    ...with_('grugnettos-kludgopolb', (() => {
      const K = 'grugnettos-kludgopolb/public/', G = K + 'assets/grugnetto/';
      const die = (x, y, a, dots) => [css(`background:#fff;border-radius:30px;box-shadow:0 14px 24px #0008;transform:rotate(${a}deg)`, [x, y, 150, 150]),
        ...dots.map(([dx, dy]) => css(`background:#1d1d28;border-radius:50%;transform-origin:${75 - dx}px ${75 - dy}px;transform:rotate(${a}deg)`, [x + dx - 14, y + dy - 14, 28, 28]))];
      return [
        img(K + 'boards/layouts/grugnetto-islands/board_blank_tiles.webp', all, { fit: 'cover' }),
        css('background:linear-gradient(#0b2d55ee,#0b2d5500)', [0, 0, 1000, 400]),
        img(G + 'flags/flag_red_a.png', [70, 330, 170, 170], { shadow: true }),
        img(G + 'flags/flag_blue_a.png', [770, 300, 170, 170], { shadow: true }),
        img(G + 'collectable_coin.png', [180, 530, 130, 130], { shadow: true, rotate: -12 }),
        img(G + 'collectable_coin.png', [730, 500, 150, 150], { shadow: true, rotate: 14 }),
        img(G + 'collectable_coin.png', [820, 660, 100, 100], { shadow: true }),
        img(G + 'grugnetto_idle.png', [180, 355, 640, 560], { shadow: true, px: false }),
        ...die(60, 750, -14, [[40, 40], [75, 75], [110, 110]]),
        ...die(790, 760, 16, [[40, 40], [110, 40], [75, 75], [40, 110], [110, 110]]),
      ];
    })()),

    ...with_('bomber', [img('covers-tool/bomber.svg', all)], { showTitle: true, title: 'Bomber', bg: '#c5c5c5' }),
    ...with_('reversed', [part('01-in-play.png', [0, .1, 1, .83], [0, 280, 1000, 620])]),

    // Memonix: the tower from the original main menu, with the pieces of each mode.
    ...with_('memonix-mosaic', [img('memonix-mosaic/public/assets/ui/original/mainmenu.jpg', [0, 260, 1000, 670], { crop: [.27, .33, .73, .85] }),
      img('memonix-mosaic/public/assets/ui/original/mosaic-preview.png', [50, 640, 280, 280], { shadow: true })]),
    ...with_('memonix-builder', [img('memonix-builder/public/assets/ui/original/mainmenu.jpg', [0, 260, 1000, 670], { crop: [.27, .33, .73, .85] }),
      img('memonix-builder/public/assets/ui/original/builder-preview.png', [50, 620, 280, 300], { shadow: true })]),
    ...with_('memonix-pair', [img('memonix-pair/public/assets/ui/original/mainmenu.jpg', [0, 260, 1000, 670], { crop: [.27, .33, .73, .85] }),
      img('memonix-pair/public/assets/pair/back.png', [50, 660, 240, 240], { rotate: -8, shadow: true }),
      img('memonix-pair/public/assets/pair/toys-001.png', [710, 660, 240, 240], { rotate: 8, shadow: true })]),

    // Drawn by code in the game: the same shapes and colours, or a clean crop.
    ...with_('html5-snake', [css('background:#666', [80, 290, 840, 620]),
      ...[[200, 620], [260, 620], [320, 620], [380, 620], [440, 620], [440, 560], [440, 500], [500, 500], [560, 500]]
        .map(([x, y]) => css('background:#0f0', [x, y, 60, 60])),
      css('background:#0ff', [740, 500, 60, 60])], { bg: '#ccc' }),
    ...with_('react-simple-snake', [css('background:#fff;border:16px solid #000;box-sizing:border-box', [110, 290, 780, 620]),
      css('background:#9413c9', [260, 540, 360, 60]), css('background:#9413c9', [560, 540, 60, 220]), css('background:#0c0', [720, 700, 60, 60])], { bg: '#fafafa' }),
    ...with_('html5-space-invaders', [part('03-firing.png', [.32, .17, .68, .84], [0, 270, 1000, 660], { fit: 'cover', px: true })]),
    ...with_('html5-breakout', [part('02-launch.png', [.3, .03, .7, .92], [0, 270, 1000, 650], { px: true })]),
    // Trapped has no picture at all: the two keys the story asks for, drawn here.
    ...with_('trapped', [
      ...[[310, '#c9a24a'], [690, '#9aa4ad']].flatMap(([x, c]) => [
        css(`border:44px solid ${c};border-radius:50%;box-sizing:border-box`, [x - 120, 320, 240, 240]),
        css(`background:${c}`, [x - 24, 550, 48, 330]),
        css(`background:${c}`, [x + 24, 730, 80, 44]),
        css(`background:${c}`, [x + 24, 830, 110, 50]),
      ]),
    ], { bg: 'radial-gradient(circle at 50% 60%, #2b3040, #07080b)' }),

    ...with_('donkey-bolonkey', [cover('03-game.png', [.2, .18, .66, .66])]),
    ...with_('glparchis', [part('04-later.png', [.17, .19, .64, .97], [0, 260, 1000, 680])]),
    ...with_('asteroids-infinity', [cover('02-in-flight.png', [.17, .12, .6, .92])]),
    ...with_('100-square-challenge', [part('02-midgame.png', [.354, .251, .646, .769], [130, 265, 740, 650])]),
    ...with_('the-lost-path', [cover('01-debug-view.jpg', [.3, .1, .9, .88])]),
    ...with_('turkey-cooking-simulator', [part('01-in-play.png', [.09, .34, .41, .64], [60, 290, 880, 620])]),
    ...with_('hexgl', [img('hexgl/public/css/bg.jpg', all, { fit: 'cover' }), img('hexgl/public/css/title.png', [40, 280, 920, 640], { crop: [0, 0, 1, .66], fade: true })], { showTitle: true, title: 'HexGL' }),
    ...with_('concentration-room', [
      img('concentration-room/public/assets/derived/title/title-screen-historical.png', [0, 0, 1000, 470], { crop: [.14, .09, .86, .42], px: true }),
      img('concentration-room/public/assets/derived/story/opponent-0.png', [0, 470, 1000, 530], { crop: [.19, .15, .81, .5], fit: 'cover', px: true })]),
    ...with_('don-ceferino', [img('don-ceferino/public/assets/graphics/pres_vs.jpg', all, { fit: 'cover' }),
      img('don-ceferino/public/assets/graphics/tit_1.png', [170, 20, 280, 140]),
      img('don-ceferino/public/assets/graphics/tit_2.png', [180, 135, 650, 170]),
      img('don-ceferino/public/assets/graphics/tit_3.png', [480, 295, 460, 140])]),
    ...with_('ri-li', [img('ri-li/public/assets/034_fond_menu/000.png', all, { fit: 'cover' }),
      img('ri-li/public/assets/017_titre/000.png', [40, 30, 920, 300], { shadow: true })]),
    ...with_('for-science', [img('for-science/public/assets/original/background.png', all, { fit: 'cover' }),
      img('for-science/public/assets/original/title.png', [30, 120, 940, 420], { crop: [0, 0, 1, .62] })]),
    ...with_('onoff', [img('onoff/reference/onoff/documentation/js13k-website-cover.jpg', [20, 160, 960, 640])]),
    ...with_('lawn-mower', [part('02-title.png', [.18, 0, .82, .84], [0, 0, 1000, 930], { px: true })], { bg: '#005000' }),
    ...with_('zooming-secretary', [part('02-title.png', [.37, .27, .63, .56], [30, 100, 940, 800], { px: true })]),
    ...with_('lan-master', [part('02-title.png', [.33, .15, .67, .42], [0, 30, 1000, 420], { px: true }),
      part('01-in-play.png', [.34, .15, .66, .66], [170, 440, 660, 500], { px: true })], { bg: '#05131c' }),
    ...with_('milcity', [part('02-title.png', [.39, .2, .61, .8], [60, 40, 880, 870])]),
    ...with_('caph', [part('02-level-16.png', [.05, .02, .95, .98], [0, 260, 1000, 680])], { showTitle: true, title: 'Caph' }),
    ...with_('elemental-one', [img('covers-tool/art/elemental-one.svg', all)], { showTitle: true }),
    ...with_('glparchis', [img('covers-tool/art/glparchis.svg', all)], { showTitle: true }),
    ...with_('grugnetto-go', [img('covers-tool/art/grugnetto-go.svg', all)], { showTitle: true }),
    ...with_('grugnettos-four', [img('covers-tool/art/grugnettos-four.svg', all)], { showTitle: true }),
    ...with_('klondike', [img('covers-tool/art/klondike.svg', all)], { showTitle: true }),
    ...with_('grugnettos-tarot', [img('covers-tool/art/grugnettos-tarot.svg', all)], { showTitle: true }),
    ...with_('netrok', [img('covers-tool/art/netrok.svg', all)], { showTitle: false }),
    ...with_('oglbricks', [img('covers-tool/art/oglbricks.svg', all)], { showTitle: true }),
    ...with_('reversed', [img('covers-tool/art/reversed.svg', all)], { showTitle: true }),
    ...with_('shariks', [img('covers-tool/art/shariks.svg', all)], { showTitle: true }),
    ...with_('turkey-cooking-simulator', [img('covers-tool/art/turkey-cooking-simulator.svg', all)], { showTitle: true }),
    ...with_('wok', [img('covers-tool/art/wok.svg', all)], { showTitle: true }),
    ...with_('katchit', [img('covers-tool/art/katchit.svg', all)], { showTitle: true }),
    // Lawn Mower: the title screen without the date line, with the bottom grass moved to the edge.
    ...with_('lawn-mower', [part('02-title.png', [.18, 0, .82, .82], [0, 0, 1000, 801], { px: true }),
      part('02-title.png', [.18, .87, .82, 1], [0, 868, 1000, 132], { px: true })], { bg: '#005000' }),
    ...with_('raging-gardens', [part('01-in-play.jpg', [.1, .09, .9, 1], [0, 260, 1000, 740], { fit: 'cover' })], { showTitle: true }),
    ...with_('react-simple-snake', [css('background:#fff;border:16px solid #000;box-sizing:border-box', [110, 290, 780, 620]),
      css('background:#9413c9', [260, 540, 360, 60]), css('background:#9413c9', [560, 540, 60, 220]), css('background:#0c0', [720, 700, 60, 60])], { bg: '#fafafa', title: 'Snake\n(No Walls)' }),
  };
};
