// SPDX-FileCopyrightText: 1991-1995 Jan Hubicka (the original xonix.c)
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors (this translation)
// SPDX-License-Identifier: GPL-2.0-or-later

// XONIX 1.1 by JAHUSOFT: a function by function translation of xonix.c.
// Names (also the Czech ones), order of operations, integer arithmetic and
// odd behaviour are those of the C; specs/port-map.md lists every difference.
//
// Two things could not stay as they were:
//  - pokus() blocks in XNextEvent. Every function that can reach it is a
//    generator here, and "yield" is XNextEvent: it returns the next event.
//  - Xlib, the timer and the clock are given by the "host" object.

import { LOGO } from "./logo.js";
import { createRandom } from "./glibc-random.js";

export const VELX = 80;
export const VELY = 50;
export const Xkrok = 10;
export const Ykrok = 10;
const SIRKAS = 2;

const PANACEK = 255;
const PRISERA = 254;
const ZABRANO = 253;
const MAXNECARA = 252;

export const HRAJEME = 0;
export const DALSI = 1;
export const KONCIME = 2;
export const DEMO = 3;
export const UKAZUJEM = 4;

const NORMAL = 0;
const PREKRESLI = 1;
const DODRAW = 2;
const FREE = 2; // the same number as DODRAW, as in the C

const ROZMERX = 40;
const ROZMERY = 14;
const MEZERA = 2;
const maxprisery = 100;

// The colours of the author's Xonix.ad, as 0xRRGGBB.
const COLORS = {
  background: 0x87ceeb, // Sky Blue
  foreground: 0xbfbfbf, // gray75
  man: 0x000000,
  topleftshade: 0xffffff,
  bottomrightshade: 0x404040, // gray25
  text: 0x0000ff,
  ball: { red: 65535, green: 0, blue: 0 },
};

const XK_Left = 0xff51;
const XK_Up = 0xff52;
const XK_Right = 0xff53;
const XK_Down = 0xff54;
export const KEYSYM = { XK_Left, XK_Up, XK_Right, XK_Down };

const idiv = (a, b) => Math.trunc(a / b);
const pad = (n, width) => String(n).padStart(width);

export function createXonix(host, { usegif = false } = {}) {
  const rng = createRandom();

  let live = 5;
  let SIRKA = 20;
  // klavesa and pocstisknutych are counted but never read, as in the C.
  let klavesa = 0; // eslint-disable-line no-unused-vars
  let smer = 0;
  let smer1 = 0;
  let x = 0;
  let y = 0;
  let score = 0;
  let stav = HRAJEME;
  let back = 0;
  let CASTO = 30000; // microseconds
  let CASTO1 = 0; // seconds
  let pocprisery = 2;
  let pocvybarv = 0;
  const ps = Array.from({ length: maxprisery }, () => [0, 0]);
  const pp = Array.from({ length: maxprisery }, () => [0, 0]);
  let level = 1;
  let xs = 0;
  let ys = 0;
  let minule = 0;
  let vyhral = 0;
  let zabrano = 0;
  let limit = idiv(75 * VELX * VELY, 100);
  let pocetgifu = 0;
  let bezi = 0;
  let prekresli = 0;
  // unsigned char pole[VELX][VELY]: cell (x, y) is at x * VELY + y.
  const pole = new Uint8Array(VELX * VELY);
  let pole2 = 0;
  const lpole = new Uint8Array(VELX * VELY);
  const lpol = Array.from({ length: VELX * VELY }, () => ({
    u: 0, l: 0, d: 0, r: 0, c1: 0, c2: 0, c3: 0, c4: 0,
  }));
  const pole1 = new Int32Array(VELX * VELY);
  let Panacek = 0;
  let Vyplneno = 0;
  let Textc = 0;
  let stin = 0;
  let stin1 = 0;
  let obrazek = null; // the background picture, scaled to the field
  let theImage = null; // the picture as loaded
  let koule1 = null; // the ball sprite
  let vybarvovat = 0;
  let pocetvyb = 0;
  let pocstisknutych = 0; // eslint-disable-line no-unused-vars
  let klavreag = 0;

  const P = (i, j) => i * VELY + j;
  const JePole = (i, j) =>
    i >= 0 && j >= 0 && i < VELX && j < VELY ? (pole[P(i, j)] === PANACEK ? pole2 : pole[P(i, j)]) : 0;

  function zjistipocet() {
    pocetgifu = host.pictureCount();
  }

  // The C picks a file of GifDir with rand(); here the host holds the list.
  function nactidalsi() {
    return host.picture(rng.random() % pocetgifu);
  }

  function nahraj(picture) {
    theImage = picture;
    resizni();
  }

  function resizni() {
    if (!usegif) return;
    const xv = VELX * Xkrok;
    const yv = VELY * Ykrok;
    const data2 = new Uint32Array(xv * yv);
    let data3 = 0;
    let sp;
    let spy;
    const ddx1 = xv + xv;
    let ddx = theImage.width + theImage.width;
    if (ddx1 < ddx) {
      sp = idiv(ddx, ddx1);
      ddx %= ddx1;
    } else sp = 0;
    let e = idiv(ddx1, 2);

    const ddy1 = yv + yv;
    let ddy = theImage.height + theImage.height - 2;
    if (ddy1 < ddy) {
      spy = idiv(ddy, ddy1);
      ddy %= ddy1;
    } else spy = 0;
    let ey = idiv(ddy1, 2);
    spy *= theImage.width;

    let data = 0;
    let data1 = 0;
    for (let j = 0; j < yv; j++) {
      for (let i = 0; i < xv; i++) {
        data2[data3++] = theImage.data[data];
        data += sp;
        if (e > 0) {
          data++;
          e -= ddx1;
        }
        e += ddx;
      }
      data1 += spy;
      if (ey > 0) {
        data1 += theImage.width;
        ey -= ddy1;
      }
      ey += ddy;
      data = data1;
    }
    obrazek = { width: xv, height: yv, data: data2 };
  }

  // A shaded sphere, computed pixel by pixel.
  function koule() {
    const r1 = COLORS.ball.red;
    const g1 = COLORS.ball.green;
    const b1 = COLORS.ball.blue;
    const data = new Uint32Array(Xkrok * Ykrok);
    const m = Ykrok > Xkrok ? Xkrok : Ykrok;
    const clamp = (v) => (v < 0 ? 0 : v > 65535 ? 65535 : v);
    for (let i = 0; i < Xkrok; i++)
      for (let j = 0; j < Ykrok; j++) {
        const dx = i - idiv(Xkrok, 2);
        const dy = j - idiv(Ykrok, 2);
        if (dx * dx + dy * dy < idiv(m, 2) * idiv(m, 2)) {
          const hx = i - (1.3 * Xkrok) / 4;
          const hy = j - (1.3 * Ykrok) / 4;
          const d2 = hx * hx + hy * hy;
          const radius2 = (((1.3 * m) / 4) * 1.3 * m) / 4;
          const divisor = Math.fround(radius2 === 0 ? 1 : radius2);
          const shade = Math.trunc(65535 - Math.pow(d2 / divisor, 0.4) * 65535.0);
          let r = clamp(shade);
          let g = clamp(shade);
          let b = clamp(shade);
          const light = Math.pow(1.0 - Math.sqrt(d2) / m, 1.0);
          r = clamp(Math.trunc(r + Math.abs(light * r1)));
          g = clamp(Math.trunc(g + Math.abs(light * g1)));
          b = clamp(Math.trunc(b + Math.abs(light * b1)));
          data[j * Xkrok + i] = ColorRGBToPixel(r, g, b, 256 * 16);
        } else data[j * Xkrok + i] = back;
      }
    koule1 = { width: Xkrok, height: Ykrok, data };
  }

  // XAllocColor cannot fail on a true colour screen, so only the quantisation
  // is left; the server then keeps 8 bits of each component.
  function ColorRGBToPixel(r, g, b, strip) {
    const q = (v) => (idiv(v, strip) * strip) >> 8;
    return (q(r) << 16) | (q(g) << 8) | q(b);
  }

  function nastavprisery() {
    for (let i = 0; i < maxprisery; i++) {
      ps[i][0] = rng.random() % VELX;
      ps[i][1] = rng.random() % VELY;
      pp[i][0] = (rng.random() % 2) * 2 - 1;
      pp[i][1] = (rng.random() % 2) * 2 - 1;
    }
  }

  function napis(text) {
    host.fillRectangle(back, 0, VELY * Ykrok, VELX * Xkrok, SIRKA);
    host.drawString(Textc, 0, VELY * Ykrok + SIRKA, text);
  }

  function displaytext() {
    napis(
      `Lives${pad(live, 3)}   Percent${pad(idiv(zabrano, idiv(VELX * VELY, 100)), 3)}` +
        `   Limit${pad(idiv(limit, idiv(VELX * VELY, 100)), 3)}   Level${pad(level, 3)}` +
        `   Score${pad(score, 6)}`,
    );
  }

  function draw(x, y, mode) {
    // The C leaves st uninitialised when nothing but the face of a cell is
    // repainted; 0 is what Debian's fix gives it.
    let x1, y1, c1, c2, x2, y2;
    let st = 0;
    const at = P(x, y);
    const l = lpol[at];
    let kresli = { u: 0, l: 0, d: 0, r: 0, c1: 0, c2: 0, c3: 0, c4: 0 };
    let ddd = 0;
    if ((mode === NORMAL && lpole[at] !== pole[at]) || mode === PREKRESLI || pole[at] === ZABRANO)
      body: switch (pole[at]) {
        case 0:
          host.fillRectangle(back, x * Xkrok, y * Ykrok, Xkrok, Ykrok);
          break;
        case ZABRANO: {
          x1 = x * Xkrok;
          y1 = y * Ykrok;
          x2 = x * Xkrok + Xkrok;
          y2 = y * Ykrok + Ykrok;
          if (JePole(x + 1, y) !== ZABRANO) {
            x2 -= SIRKAS;
            kresli.u = l.u ? 0 : 1;
            l.u = 1;
          } else {
            kresli.u = l.u ? 1 : 0;
            l.u = 0;
          }

          if (JePole(x - 1, y) !== ZABRANO) {
            x1 += SIRKAS;
            kresli.d = l.d ? 0 : 1;
            l.d = 1;
          } else {
            kresli.d = l.d ? 1 : 0;
            l.d = 0;
          }

          if (JePole(x, y + 1) !== ZABRANO) {
            y2 -= SIRKAS;
            kresli.r = l.r ? 0 : 1;
            l.r = 1;
          } else {
            kresli.r = l.r ? 1 : 0;
            l.r = 0;
          }

          if (JePole(x, y - 1) !== ZABRANO) {
            y1 += SIRKAS;
            kresli.l = l.l ? 0 : 1;
            l.l = 1;
          } else {
            kresli.l = l.l ? 1 : 0;
            l.l = 0;
          }

          let skip = false; // "goto preskoc"
          if (mode === PREKRESLI || lpole[at] !== ZABRANO) {
            kresli.u = 1;
            kresli.d = 1;
            kresli.l = 1;
            kresli.r = 1;
          } else {
            // "goto neprezkoc": a corner piece has to be redrawn.
            const corner =
              (l.c1 && (x2 !== x * Xkrok + Xkrok || y2 !== y * Ykrok + Ykrok || JePole(x + 1, y + 1) === ZABRANO)) ||
              (l.c2 && (x2 !== x * Xkrok + Xkrok || y1 !== y * Ykrok || JePole(x + 1, y - 1) === ZABRANO)) ||
              (l.c3 && (x1 !== x * Xkrok || y1 !== y * Ykrok || JePole(x - 1, y - 1) === ZABRANO)) ||
              (l.c4 && (x1 !== x * Xkrok || y2 !== y * Ykrok + Ykrok || JePole(x - 1, y + 1) === ZABRANO));
            if (!corner && !kresli.u && !kresli.l && !kresli.r && !kresli.d) skip = true;
          }
          if (!skip) {
            if (usegif) host.putImage(obrazek, x1, y1, x1, y1, x2 - x1, y2 - y1);
            else host.fillRectangle(Vyplneno, x1, y1, x2 - x1, y2 - y1);
            ddd = 1;
            if (!kresli.u && !kresli.l && !kresli.r && !kresli.d) skip = true;
          }
          if (!skip) {
            st = 0;
            if (JePole(x - 1, y) !== ZABRANO) {
              host.setForeground(stin);
              st = 1;
              host.fillPolygon([
                [x * Xkrok, y * Ykrok],
                [x1, y1],
                [x1, y2],
                [x * Xkrok, y * Ykrok + Ykrok],
              ]);
            }
            if (JePole(x, y - 1) !== ZABRANO) {
              if (!st) host.setForeground(stin);
              host.fillPolygon([
                [x * Xkrok, y * Ykrok],
                [x1, y1],
                [x2, y1],
                [x * Xkrok + Xkrok, y * Ykrok],
              ]);
            }
            st = 0;
            if (JePole(x + 1, y) !== ZABRANO) {
              host.setForeground(stin1);
              st = 1;
              host.fillPolygon([
                [x * Xkrok + Xkrok, y * Ykrok],
                [x2, y1],
                [x2, y2],
                [x * Xkrok + Xkrok, y * Ykrok + Ykrok],
              ]);
            }
            if (JePole(x, y + 1) !== ZABRANO) {
              if (!st) host.setForeground(stin1);
              st = 1;
              host.fillPolygon([
                [x * Xkrok, y * Ykrok + Ykrok],
                [x1, y2],
                [x2, y2],
                [x * Xkrok + Xkrok, y * Ykrok + Ykrok],
              ]);
            }
          }
          // preskoc:
          kresli = { ...l };
          l.c1 = 0;
          l.c2 = 0;
          l.c3 = 0;
          l.c4 = 0;
          if (x2 === x * Xkrok + Xkrok && y2 === y * Ykrok + Ykrok)
            if (JePole(x + 1, y + 1) !== ZABRANO) {
              l.c1 = 1;
              if (!kresli.c1 || mode === PREKRESLI || ddd) {
                if (!st) host.setForeground(stin1);
                st = 1;
                host.fillRectangleGC(x2 - SIRKAS, y2 - SIRKAS, SIRKAS, SIRKAS);
              }
            }
          // In the C the "else st = 0" belongs to the inner "if".
          if (x2 === x * Xkrok + Xkrok && y1 === y * Ykrok) {
            if (JePole(x + 1, y - 1) !== ZABRANO) {
              l.c2 = 1;
              if (!kresli.c2 || mode === PREKRESLI || ddd) {
                if (!st) host.setForeground(stin1);
                const points = [
                  [x2, y1],
                  [x2 - SIRKAS, y1 + SIRKAS],
                  [x2 - SIRKAS, y1],
                ];
                host.fillPolygon(points);
                host.setForeground(stin);
                st = 1;
                points[2] = [x2, y1 + SIRKAS];
                host.fillPolygon(points);
              }
            } else st = 0;
          }
          if (x1 === x * Xkrok && y1 === y * Ykrok)
            if (JePole(x - 1, y - 1) !== ZABRANO) {
              l.c3 = 1;
              if (!kresli.c3 || mode === PREKRESLI || ddd) {
                host.setForeground(stin);
                st = 1;
                host.fillRectangleGC(x1, y1, SIRKAS, SIRKAS);
              }
            }
          if (x1 === x * Xkrok && y2 === y * Ykrok + Ykrok)
            if (JePole(x - 1, y + 1) !== ZABRANO) {
              l.c4 = 1;
              if (!kresli.c4 || mode === PREKRESLI || ddd) {
                if (!st) {
                  host.setForeground(stin);
                  st = 1;
                }
                const points = [
                  [x1, y2],
                  [x1 + SIRKAS, y2 - SIRKAS],
                  [x1 + SIRKAS, y2],
                ];
                host.fillPolygon(points);
                host.setForeground(stin1);
                points[2] = [x1, y2 - SIRKAS];
                host.fillPolygon(points);
              }
            }
          if (lpole[at] !== ZABRANO) {
            lpole[at] = ZABRANO;
            for (let i = x - 1; i <= x + 1; i++)
              for (let j = y - 1; j <= y + 1; j++)
                if (j >= 0 && j < VELY && i >= 0 && i < VELX)
                  if (i !== x || j !== y) if (pole[P(i, j)] === ZABRANO) draw(i, j, DODRAW);
          }
          break;
        }
        case PANACEK:
          host.fillArc(Panacek, x * Xkrok, y * Ykrok, Xkrok - 2, Ykrok - 2);
          host.drawArc(stin, x * Xkrok, y * Ykrok, Xkrok - 2, Ykrok - 2);
          break;
        case PRISERA:
          host.putImage(koule1, 0, 0, x * Xkrok, y * Ykrok, Xkrok, Ykrok);
          break;
        default:
          // A trail cell: previous direction + 8 * current direction.
          host.setForeground(Textc);
          c1 = pole[at] % 8;
          c2 = idiv(pole[at], 8);
          switch (c1) {
            case 0:
              x1 = x * Xkrok + Xkrok / 2;
              y1 = y * Ykrok + Ykrok / 2;
              break;
            case 1:
              x1 = x * Xkrok + Xkrok / 2;
              y1 = y * Ykrok + Ykrok;
              break;
            case 2:
              x1 = x * Xkrok;
              y1 = y * Ykrok + Ykrok / 2;
              break;
            case 3:
              x1 = x * Xkrok + Xkrok / 2;
              y1 = y * Ykrok;
              break;
            case 4:
              x1 = x * Xkrok + Xkrok;
              y1 = y * Ykrok + Ykrok / 2;
              break;
            default:
              break body; // goto ko
          }
          host.drawLine(x1, y1, x * Xkrok + Xkrok / 2, y * Ykrok + Ykrok / 2);
          switch (c2) {
            case 0:
              x1 = x * Xkrok + Xkrok / 2;
              y1 = y * Ykrok + Ykrok / 2;
              break;
            case 3:
              x1 = x * Xkrok + Xkrok / 2;
              y1 = y * Ykrok + Ykrok;
              break;
            case 4:
              x1 = x * Xkrok;
              y1 = y * Ykrok + Ykrok / 2;
              break;
            case 1:
              x1 = x * Xkrok + Xkrok / 2;
              y1 = y * Ykrok;
              break;
            case 2:
              x1 = x * Xkrok + Xkrok;
              y1 = y * Ykrok + Ykrok / 2;
              break;
            default:
              break body; // goto ko
          }
          host.drawLine(x1, y1, x * Xkrok + Xkrok / 2, y * Ykrok + Ykrok / 2);
      }
    // ko:
    lpole[at] = pole[at];
  }

  function vypln(x, y) {
    if (x >= 0 && x < VELX && y >= 0 && y < VELY) {
      const at = P(x, y);
      if (pole[at] === PRISERA) vybarvovat = 0;
      if (pole[at] === 0 && !pole1[at]) {
        pole1[at] = pocetvyb;
        vypln(x + 1, y);
        vypln(x - 1, y);
        vypln(x, y + 1);
        vypln(x, y - 1);
      }
    }
  }

  // Claims every free region that holds no ball, and the trail.
  function kresli() {
    let vy = 0;
    pole1.fill(0);
    vybarvovat = 1;
    pocetvyb = 1;
    for (let i = 0; i < VELX; i++)
      for (let j = 0; j < VELY; j++) {
        if (!pole[P(i, j)] && !pole1[P(i, j)]) {
          vybarvovat = 1;
          vypln(i, j);
          if (vybarvovat) {
            for (let k = 0; k < VELX * VELY; k++)
              if (pole1[k] === pocetvyb) {
                pole[k] = ZABRANO;
                vy = 1;
              }
          }
          pocetvyb++;
        }
      }
    zabrano = 0;
    for (let k = 0; k < VELX * VELY; k++) {
      if (pole[k] < MAXNECARA && pole[k]) {
        pole[k] = ZABRANO;
        vy = 1;
      }
      if (pole[k] === ZABRANO) zabrano++;
    }
    if (vy)
      for (let i = 0; i < VELX; i++)
        for (let j = 0; j < VELY; j++) if (pole[P(i, j)] !== lpole[P(i, j)]) draw(i, j, NORMAL);
    if (vy) {
      displaytext();
      pocvybarv++;
    }
    if (zabrano > limit) vyhral = 1;
  }

  // A life is lost.
  function* konec1() {
    for (let i = 0; i < VELX; i++)
      for (let j = 0; j < VELY; j++)
        if (pole[P(i, j)] < MAXNECARA || pole[P(i, j)] === PANACEK) {
          pole[P(i, j)] = 0;
          draw(i, j, NORMAL);
        }
    live--;
    pole2 = pole[P(xs, ys)];
    x = xs;
    y = ys;
    pole[P(xs, ys)] = PANACEK;
    draw(xs, ys, NORMAL);
    pole[P(xs, ys)] = pole2;
    displaytext();
    if (live < 0) yield* GameOver();
  }

  function centred(text, dy) {
    host.drawString(
      Textc,
      idiv(VELX * Xkrok, 2) - idiv(host.textWidth(text), 2),
      idiv(VELY * Ykrok, 2) + dy,
      text,
    );
  }

  function drawgame() {
    host.setForeground(Textc);
    centred(`Total score:${pad(score, 3)}`, SIRKA * 2);
  }

  function drawdalsi() {
    host.setForeground(Textc);
    // "score" here is twice what dalsi() adds: so it is in the C.
    centred(
      `Up to limit:${pad(idiv(idiv((zabrano - limit) * 100, VELX), VELY), 3)} score:${pad((zabrano - limit) * 2, 3)}`,
      -SIRKA * 2,
    );
    centred(
      `      limit:${pad(idiv(idiv(limit * 100, VELX), VELY), 3)} score:${pad(idiv(limit, pocvybarv), 3)}`,
      0,
    );
    centred(
      `Total score:${pad(score, 3)}   now:${pad(score + idiv(limit, pocvybarv) + zabrano - limit, 3)}`,
      SIRKA * 2,
    );
  }

  function clearField(mode) {
    for (let i = 0; i < VELX; i++)
      for (let j = 0; j < VELY; j++) {
        pole[P(i, j)] = 0;
        draw(i, j, mode);
      }
  }

  // The next level.
  function* dalsi() {
    napis("Next Level");
    stav = DALSI;
    drawdalsi();
    pocprisery++;
    klavesa = 0;
    if (usegif) {
      stav = UKAZUJEM;
      host.putImage(obrazek, 0, 0, 0, 0, Xkrok * VELX, Ykrok * VELY);
      napis("Press Any Key");
      yield* pokus(FREE);
      yield* pokus(NORMAL);
    }
    clearField(PREKRESLI);
    napis("Loading next level");
    stav = DALSI;
    drawdalsi();
    if (usegif) nahraj(nactidalsi());
    napis("Press any key");
    yield* pokus(FREE);
    napis("Press any key");
    yield* pokus(NORMAL);
    score += idiv(limit, pocvybarv) + zabrano - limit;
    live++;
    limit += idiv(VELX, 3);
    if (limit > VELX * VELY - 3 * VELX) {
      limit = idiv(75 * VELX * VELY, 100);
      CASTO = idiv(CASTO, 2);
      CASTO1 = idiv(CASTO1, 2);
    }
    stav = HRAJEME;
    clearField(PREKRESLI);
    x = 0;
    y = 0;
    pole2 = 0;
    xs = 0;
    ys = 0;
    minule = 0;
    pocvybarv = 0;
    smer = 0;
    smer1 = 1;
    stav = HRAJEME;
    level++;
    nastavprisery();
    displaytext();
    // zabrano is not reset here: the next capture counts it again.
  }

  function* GameOver() {
    napis("Game Over");
    drawgame();
    score = 0;
    live = 5;
    limit = idiv(75 * VELX * VELY, 100);
    level = 1;
    klavesa = 0;
    pocprisery = 2;
    klavesa = 0;
    stav = KONCIME;
    yield* pokus(FREE);
    yield* pokus(NORMAL);
    yield* nakresli_demo();
    nastavprisery();
    clearField(PREKRESLI);
    x = 0;
    y = 0;
    pole2 = 0;
    xs = 0;
    ys = 0;
    minule = 0;
    pocvybarv = 0;
    smer = 0;
    smer1 = 1;
    stav = HRAJEME;
    displaytext();
    pole2 = 0;
  }

  // One tick of the timer: the SIGALRM handler.
  function* pohyb() {
    let x1;
    let y1;
    let vykresli = 0;
    if (bezi === 0) {
      bezi = 1;
      restart: for (;;) {
        if (prekresli) {
          for (let i = 0; i < VELX; i++) for (let j = 0; j < VELY; j++) draw(i, j, NORMAL);
          prekresli = 0;
        }
        for (let i = 0; i < pocprisery; i++) {
          x1 = ps[i][0] + pp[i][0];
          y1 = ps[i][1] + pp[i][1];
          pole[P(ps[i][0], ps[i][1])] = 0;
          if (x1 >= 0 && y1 >= 0 && x1 < VELX && y1 < VELY && pole2 !== ZABRANO) {
            const poc1 = pocprisery;
            if (pole[P(x1, y1)] === PANACEK) {
              yield* konec1();
              if (poc1 !== pocprisery) continue restart;
            }
            if (pole[P(ps[i][0], y1)] === PANACEK) {
              yield* konec1();
              if (poc1 !== pocprisery) continue restart;
            }
            if (pole[P(x1, ps[i][1])] === PANACEK) {
              yield* konec1();
              if (poc1 !== pocprisery) continue restart;
            }
            if (pole[P(x1, y1)] < MAXNECARA && pole[P(x1, y1)]) {
              yield* konec1();
              if (poc1 !== pocprisery) continue restart;
            }
            if (pole[P(ps[i][0], y1)] < MAXNECARA && pole[P(ps[i][0], y1)]) {
              yield* konec1();
              if (poc1 !== pocprisery) continue restart;
            }
            if (pole[P(x1, ps[i][1])] < MAXNECARA && pole[P(x1, ps[i][1])]) {
              yield* konec1();
              if (poc1 !== pocprisery) continue restart;
            }
          }
          if (y1 < 0 || y1 >= VELY || pole[P(ps[i][0], y1)]) {
            pp[i][1] *= -1;
            y1 = ps[i][1];
            x1 = ps[i][0];
          }
          if (x1 < 0 || x1 >= VELX || pole[P(x1, ps[i][1])]) {
            pp[i][0] *= -1;
            y1 = ps[i][1];
            x1 = ps[i][0];
          }
          if (pole[P(x1, y1)]) {
            pp[i][0] *= -1;
            y1 = ps[i][1];
            pp[i][1] *= -1;
            x1 = ps[i][0];
          }
          pole[P(ps[i][0], ps[i][1])] = 0;
          pole[P(x1, y1)] = PRISERA;
          draw(ps[i][0], ps[i][1], NORMAL);
          ps[i][0] = x1;
          ps[i][1] = y1;
          draw(x1, y1, NORMAL);
        }
        break;
      }
      if (smer) {
        x1 = x;
        y1 = y;
        pole[P(x1, y1)] = pole2;
        draw(x1, y1, NORMAL);
        if (!pole[P(x1, y)]) pole[P(x1, y1)] = smer1 + smer * 8;
        smer1 = smer;
        if (pole[P(x, y)] === ZABRANO) {
          xs = x;
          ys = y;
        }
        switch (smer) {
          case 1:
            y--;
            if (y < 0) {
              y = 0;
              vykresli = 1;
            }
            break;
          case 2:
            x++;
            if (x >= VELX) {
              x = VELX - 1;
              vykresli = 1;
            }
            break;
          case 3:
            y++;
            if (y >= VELY) {
              y = VELY - 1;
              vykresli = 1;
            }
            break;
          case 4:
            x--;
            if (x < 0) {
              x = 0;
              vykresli = 1;
            }
            break;
        }
        if (pole[P(x, y)] === ZABRANO) {
          vykresli = 1;
          xs = x;
          ys = y;
        }
        if (pole[P(x, y)] === PRISERA) yield* konec1();
        if (pole[P(x, y)] < MAXNECARA && pole[P(x, y)] && (x1 !== x || y1 !== y)) yield* konec1();
        if (x1 !== x || y1 !== y) pole2 = pole[P(x, y)];
        pole[P(x, y)] = PANACEK;
        draw(x1, y1, NORMAL);
        draw(x, y, NORMAL);
        if (x !== x1 || y !== y1) minule = 0;
        if (vykresli && pole[P(x1, y1)] !== ZABRANO && !minule) {
          pole[P(x, y)] = pole2 === ZABRANO ? ZABRANO : 1;
          kresli();
          pole2 = pole[P(x, y)];
          pole[P(x, y)] = PANACEK;
          draw(x, y, NORMAL);
          minule = 1;
        }
      }
      if (vyhral) {
        yield* dalsi();
        vyhral = 0;
      }
      bezi = 0;
    }
    host.setitimer(CASTO1, CASTO);
  }

  // The event loop.
  function* pokus(mode) {
    for (;;) {
      if (mode === FREE) if (!host.eventsQueued()) return true;
      const event = yield;
      switch (event.type) {
        case "KeyRelease":
          if (klavreag === event.keycode) smer = 0;
          pocstisknutych--;
          klavesa++;
          break;
        case "KeyPress":
          pocstisknutych++;
          if (stav !== HRAJEME && mode === NORMAL) return true;
          switch (event.keysym) {
            case XK_Up:
              smer = 1;
              klavreag = event.keycode;
              break;
            case XK_Right:
              smer = 2;
              klavreag = event.keycode;
              break;
            case XK_Down:
              smer = 3;
              klavreag = event.keycode;
              break;
            case XK_Left:
              smer = 4;
              klavreag = event.keycode;
              break;
          }
          break;
        default: {
          // Expose. The C also rebuilds the sprites if the window was
          // resized; here the field keeps its size and the page scales it.
          if (usegif && stav === UKAZUJEM) {
            host.putImage(obrazek, event.x, event.y, event.x, event.y, event.width, event.height);
            napis("Press any key");
          } else {
            bezi = 1;
            const xs = idiv(event.x, Xkrok);
            const ys = idiv(event.y, Ykrok);
            const xk = Math.min(idiv(event.x + event.width, Xkrok) + 1, VELX);
            const yk = Math.min(idiv(event.y + event.height, Ykrok) + 1, VELY);
            for (let i = Math.min(xs, VELX); i < xk; i++)
              for (let j = Math.min(ys, VELY); j < yk; j++) {
                if (pole[P(i, j)] !== 0) draw(i, j, PREKRESLI);
                if (pole[P(i, j)] === PANACEK) {
                  pole[P(i, j)] = pole2;
                  draw(i, j, PREKRESLI);
                  pole[P(i, j)] = PANACEK;
                  draw(i, j, NORMAL);
                }
              }
            displaytext();
          }
          // ko:
          if (stav === DALSI) drawdalsi();
          if (stav === KONCIME) drawgame();
          bezi = 0;
        }
      }
    }
  }

  const dopole = (i, j, z) => {
    if (i > 0 && i < VELX && j > 0 && j < VELY) pole[P(i, j)] = z;
  };

  // The title screen.
  function* nakresli_demo() {
    const x0 = idiv(VELX - ROZMERX, 2);
    const y0 = idiv(VELY - ROZMERY, 2);
    pole.fill(0);
    for (let i = x0 - MEZERA; i < x0 + ROZMERX + MEZERA; i++) {
      dopole(i, y0 - MEZERA, ZABRANO);
      dopole(i, y0 + ROZMERY + MEZERA, ZABRANO);
    }
    for (let j = y0 - MEZERA; j < y0 + ROZMERY + MEZERA + 1; j++) {
      dopole(x0 - MEZERA, j, ZABRANO);
      dopole(x0 + ROZMERX + MEZERA, j, ZABRANO);
    }
    for (let i = 0; i < ROZMERX; i++)
      for (let j = 0; j < ROZMERY; j++)
        switch (LOGO[j][i]) {
          case "1":
            dopole(i + x0, j + y0, PRISERA);
            break;
          case "2":
            dopole(i + x0, j + y0, 0);
            if (i + x0 >= 0 && i + x0 < VELX && j + y0 >= 0 && j + y0 < VELY) draw(i + x0, j + y0, PREKRESLI);
            dopole(i + x0, j + y0, PANACEK);
            break;
        }
    for (let i = 0; i < VELX; i++) for (let j = 0; j < VELY; j++) draw(i, j, PREKRESLI);
    stav = DEMO;
    napis("Copyright (C) Jan Hubicka 1993");
    klavesa = 0;
    yield* pokus(FREE);
    yield* pokus(NORMAL);
    klavesa = 0;
    clearField(NORMAL);
    stav = HRAJEME;
  }

  function* main() {
    SIRKA = host.fontHeight();
    back = COLORS.background;
    Panacek = COLORS.man;
    Vyplneno = COLORS.foreground;
    stin = COLORS.topleftshade;
    stin1 = COLORS.bottomrightshade;
    Textc = COLORS.text;
    // The first balls are placed before srand(): always from seed 1.
    nastavprisery();
    koule();
    rng.srandom(host.time());
    if (usegif) {
      zjistipocet();
      nahraj(nactidalsi());
    }
    yield* nakresli_demo();
    host.setitimer(CASTO1, CASTO);
    for (;;) yield* pokus(NORMAL);
  }

  // For the tests and the page; nothing in the game reads it.
  function inspect() {
    return {
      pole, pole2, x, y, xs, ys, smer, smer1, live, score, level, zabrano, limit,
      pocprisery, pocvybarv, stav, ps, pp, koule1,
    };
  }

  return {
    main,
    pohyb,
    inspect,
    // Test hook, the same the oracle has: reach the next level quickly.
    setLimit: (n) => {
      limit = n;
    },
  };
}
