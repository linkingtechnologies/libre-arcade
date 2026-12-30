// SPDX-FileCopyrightText: 2002-2009 Marc Le Douarain
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// marryampic2.cpp, transcribed function by function (see specs/port-map.md). The C++ program blocks in
// SDL_Delay and SDL_WaitEvent; here those are awaited calls on `io`:
//
//   ticks()            milliseconds since the start          delay(ms)     SDL_Delay
//   poll()             next event or null                    wait()        SDL_WaitEvent
//   setTimer(ms, fn)   SDL_SetTimer (ms 0 stops it)          mouse()       { x, y }
//   screen(w, h)       SDL_SetVideoMode, returns a Surface   update()      SDL_UpdateRects
//   play(file)         stop the channel and play the file    cardsets      names of the cardset directories
//   load(path)         a Surface, or null                    text(path)    a text file, or null
//
// Events: { type: "down", button, x, y } | { type: "key", key, char } | { type: "quit" }.

import { Font } from "./sfont.mjs";
import { Rand } from "./rand.mjs";

const WIDTH = 640;
const HEIGHT = 480;
const BACKDROP = 9999;
const BLANK = 9998;
const SAMPLE_FOUND = 9999;
const SAMPLE_FINISHED = 9998;
export const NBR_PLAYERS = 4;
const LEFT = 1;
const RIGHT = 3;
const WHEELUP = 4;
const WHEELDOWN = 5;
const div = (a, b) => Math.trunc(a / b);

export const defaultSetup = () => ({
  players: 1,
  names: Array(NBR_PLAYERS).fill("?"),
  onlySound: false,
  keepSound: true,
  preview: 5,
  fullscreen: false,
  cardset: 0,
});

export class Marryampic {
  constructor(io, { setup = defaultSetup(), tr = (s) => s } = {}) {
    this.io = io;
    this.setup = setup;
    this.tr = tr;
    this.rand = new Rand(1);
    this.wheel = false;
    this.zone = 0;
    this.found = Array(NBR_PLAYERS).fill(0);
    this.played = Array(NBR_PLAYERS).fill(0);
    this.cleanList = [];
    this.cleanIndex = -1;
  }

  // main()
  async run() {
    const { io } = this;
    this.gameFont = new Font(await io.load("datas/SmallNeon.png"));
    this.menuFont = new Font(await io.load("datas/NeonFont.png"));
    this.font = this.menuFont;
    this.scr = io.screen(WIDTH, HEIGHT);
    while (!(await this.setupPage())) {
      await this.loadDatas();
      await this.theGame();
    }
  }

  // --- SFont's current font ------------------------------------------------------------------------------
  put(x, y, text) {
    this.font.draw(this.scr, x, y, text);
  }

  textWidth(text) {
    return this.font.width(text);
  }

  // --- ClSetup -------------------------------------------------------------------------------------------
  drawZone(num, x, y, text, draw) {
    const mouse = this.io.mouse();
    if (mouse.y >= y + 5 && mouse.y < y + 32) this.zone = num;
    if (!draw) return;
    this.put(x, y, text);
    if (this.zone === num) this.put(x - 1, y - 1, text);
  }

  centred(text) {
    return div(WIDTH - this.textWidth(text), 2);
  }

  drawScreen(all) {
    const { setup, tr } = this;
    if (all) {
      this.scr.fill(0, 0, WIDTH, HEIGHT, 50, 10, 80);
      this.zoneBak = -1;
      this.font = this.menuFont;
      const title = "MARRYAMPIC II";
      this.put(this.centred(title), 5, title);
      this.put(this.centred(title) + 1, 6, title);
    }
    let text = `${tr("Players Nbr.")} : ${setup.players}`;
    this.drawZone(1, this.centred(text), 72, text, all);
    const lines = this.centred("                             ");
    this.namesX = lines + this.textWidth(`${tr("Player Name")} #0 : `);
    for (let p = 0; p < setup.players; p++) {
      this.drawZone(10 + p, lines, 108 + p * 30, `${tr("Player Name")} #${p + 1} :`, all);
      if (all) {
        if (setup.names[p].startsWith("?")) setup.names[p] = `${tr("Player")}#${p + 1}`;
        this.put(this.namesX, 108 + p * 30, setup.names[p]);
      }
    }
    text = `${tr("Cardset")} : ${this.io.cardsets[setup.cardset] ?? ""}`;
    this.drawZone(2, this.centred(text), 240, text, all);
    text = setup.onlySound
      ? tr(setup.keepSound ? "Rule : Keep sound-pair listened" : "Rule : Current sound-pair listened")
      : tr("Rule : Classic memory");
    this.drawZone(3, this.centred(text), 290, text, all);
    text = setup.preview > 0
      ? tr("Preview cards during %d %s").replace("%d", setup.preview).replace("%s", tr(setup.preview === 1 ? "sec" : "secs"))
      : tr("Do not preview cards");
    this.drawZone(5, this.centred(text), 325, text, all);
    text = tr(setup.fullscreen ? "Full Screen display" : "Window display");
    this.drawZone(4, this.centred(text), 380, text, all);
    text = tr("Play !");
    this.drawZone(6, this.centred(text), 435, text, all);
    if (all) {
      this.drawOneText(false, true);
      this.io.update();
    }
  }

  drawOneText(next, noUpdate) {
    const { tr } = this;
    const messages = ["v0.8", "1st january 2009", "(C) 2002-2009 Marc Le Douarain",
      tr("The game engine is distributed under the terms of the GPL v2"),
      tr("See http://membres.lycos.fr/mavati/marryampic2 for cardsets"),
      tr("Do not forget to send me your new cardset,"),
      tr("if you make one !"),
      "marc.le-douarain @ laposte . net",
      "", "", ""];
    this.scr.fill(0, 43, WIDTH, 20, 50, 10, 80);
    this.font = this.gameFont;
    this.put(this.centred(messages[this.textIndex]), 43, messages[this.textIndex]);
    if (!noUpdate) this.io.update();
    if (next) this.textIndex = (this.textIndex + 1) % messages.length;
  }

  async click(button) {
    const { setup, tr } = this;
    const isWheel = button === WHEELDOWN || button === WHEELUP;
    // The original expects two events per wheel notch and drops every other one.
    if (isWheel) {
      if (this.wheel) {
        this.wheel = false;
        return false;
      }
      this.wheel = true;
    }
    let start = false;
    if (!isWheel) {
      switch (this.zone) {
        case 6:
          start = true;
          break;
        case 1:
          if (button === LEFT) setup.players++;
          if (button === RIGHT) setup.players--;
          if (setup.players > NBR_PLAYERS) setup.players = 1;
          if (setup.players < 1) setup.players = NBR_PLAYERS;
          break;
        case 3:
          if (!setup.keepSound) {
            setup.onlySound = false;
            setup.keepSound = true;
          } else if (!setup.onlySound) setup.onlySound = true;
          else setup.keepSound = false;
          break;
        case 4:
          setup.fullscreen = !setup.fullscreen;
          break;
        case 5:
          if (button === LEFT) setup.preview++;
          if (button === RIGHT) setup.preview--;
          setup.preview = Math.max(0, Math.min(30, setup.preview));
          break;
      }
      for (let p = 0; p < setup.players; p++) {
        if (this.zone !== 10 + p) continue;
        setup.names[p] = "";
        this.drawScreen(true);
        this.font = this.menuFont;
        await this.input(p, 108 + p * 30, this.textWidth("            "));
        if (setup.names[p] === "") setup.names[p] = `${tr("Player")}#${p + 1}`;
      }
    }
    if (this.zone === 2 || isWheel) {
      const count = this.io.cardsets.length;
      if (count > 0) {
        if (button === LEFT || button === WHEELDOWN) setup.cardset++;
        if (button === RIGHT || button === WHEELUP) setup.cardset--;
        if (setup.cardset < 0) setup.cardset = count - 1;
        if (setup.cardset >= count) setup.cardset = 0;
      }
    }
    this.drawScreen(true);
    return start;
  }

  // SFont_Input: type a name until Return.
  async input(player, y, maxWidth) {
    const { io, setup } = this;
    this.typing = true;
    const x = this.namesX;
    const back = this.scr.data.slice(y * WIDTH * 4, (y + this.font.h) * WIDTH * 4);
    const restore = () => this.scr.data.set(back, y * WIDTH * 4);
    this.put(x, y, setup.names[player]);
    io.update();
    let event = null;
    let code = -1;
    let blink = false;
    let blinkAt = io.ticks();
    while (code !== 13) {
      if (event?.type === "key") {
        code = event.char;
        if ((code > 31 || code === 8) && code < 128) {
          let text = setup.names[player];
          if (code === 8 && text.length > 0) text = text.slice(0, -1);
          else if (code !== 8) text += String.fromCharCode(code);
          if (this.textWidth(text) > maxWidth) text = text.slice(0, -1);
          setup.names[player] = text;
          restore();
          this.put(x, y, text);
          io.update();
          event = await io.wait();
        }
      }
      if (io.ticks() > blinkAt) {
        blink = !blink;
        blinkAt = io.ticks() + 500;
        if (blink) this.put(x + this.textWidth(setup.names[player]), y, "|");
        else {
          restore();
          this.put(x, y, setup.names[player]);
        }
        io.update();
      }
      await io.delay(1);
      event = io.poll() ?? event;
    }
    this.typing = false;
  }

  async setupPage() {
    const { io, setup } = this;
    let end = false;
    let play = false;
    this.scr = io.screen(WIDTH, HEIGHT);
    let previous = io.ticks();
    this.font = this.menuFont;
    if (setup.cardset >= io.cardsets.length) setup.cardset = 0;
    this.textIndex = 0;
    this.zone = 0;
    this.zoneBak = -1;
    this.testMode = false;
    this.drawScreen(true);
    this.inSetup = true;
    do {
      this.zone = 0;
      this.drawScreen(false);
      if (this.zone !== this.zoneBak) this.drawScreen(true);
      this.zoneBak = this.zone;
      const fullscreen = setup.fullscreen;
      for (let event = io.poll(); event; event = io.poll()) {
        if (event.type === "down") {
          if (await this.click(event.button)) play = true;
        } else if (event.type === "key") {
          if (event.key === "Escape") end = true;
          if (event.key === " ") {
            play = true;
            this.testMode = true;
          }
          if (event.key === "f") setup.fullscreen = !setup.fullscreen;
        } else if (event.type === "quit") end = true;
      }
      await io.delay(30);
      const now = io.ticks();
      if (now - previous > 2000) {
        this.drawOneText(true, false);
        previous = now;
      }
      if (setup.fullscreen !== fullscreen) {
        this.scr = io.screen(WIDTH, HEIGHT);
        this.drawScreen(true);
      }
    } while (!end && !play);
    this.inSetup = false;
    io.save?.(setup);
    return end;
  }

  // --- ClBoard -------------------------------------------------------------------------------------------
  async loadDatas() {
    const { io } = this;
    this.directory = `cards/${io.cardsets[this.setup.cardset]}`;
    const info = {};
    for (const line of (await io.text(`${this.directory}/cardinfo.txt`)).split("\n")) {
      const match = /^([A-Z_]+)=(.*)/.exec(line);
      if (match) info[match[1]] = parseInt(match[2], 10);
    }
    this.cardW = info.WIDTH;
    this.cardH = info.HEIGHT;
    this.cardsX = info.NUMBER_X;
    this.cardsY = info.NUMBER_Y;
    this.sheetSpacingX = info.SPACING_X;
    this.sheetSpacingY = info.SPACING_Y;
    this.displayW = info.DISPLAY_WIDTH ?? WIDTH;
    this.displayH = info.DISPLAY_HEIGHT ?? HEIGHT;
    this.messageH = 20;
    this.spacingX = div(this.displayW - this.cardW * this.cardsX, this.cardsX + 1);
    this.spacingY = div(this.displayH - this.messageH - this.cardH * this.cardsY * 2, this.cardsY * 2 + 1);
    this.pairs = this.cardsX * this.cardsY;
    this.background = await io.load(`${this.directory}/picbackground.png`);
    this.sheet = await io.load(`${this.directory}/cardpic.png`);
    this.endImage = await io.load(`${this.directory}/picfinished.png`);
  }

  message(text) {
    const y = this.displayH - this.messageH;
    this.scr.fill(0, y, this.displayW, this.messageH, 30, 30, 30);
    if (text !== null) this.put(div(this.displayW - this.textWidth(text), 2), y, text);
    this.io.update();
  }

  playerMessage(player, win) {
    const { setup, tr } = this;
    const name = setup.names[player];
    this.message(win ? `${tr("Well done")}, ${name} !` : `${name}, ${tr(setup.onlySound ? "find the pair" : "find a pair")}.`);
  }

  cleanCardPeriodic() {
    if (this.cleanIndex === -1) {
      this.cleanIndex = this.cleanList.findIndex((card) => card !== null);
      if (this.cleanIndex === -1) return;
      this.cleanEffect = 0;
    }
    const { x, y } = this.cleanList[this.cleanIndex];
    const left = Math.max(0, x * (this.cardW + this.spacingX) + this.spacingX);
    const top = Math.max(0, y * (this.cardH + this.spacingY) + this.spacingY);
    const bottom = this.displayH - this.messageH;
    const effect = this.cleanEffect;
    if (!this.background) {
      // a dotted pattern that closes over the card in ten steps
      for (let sy = top + (effect % 5); sy < top + this.cardH; sy += 5) {
        if (sy >= bottom) continue;
        for (let sx = left + (effect % 2) - 1; sx < left + this.cardW + 2; sx += 2) {
          if (sx < 0 || sx >= this.displayW - 1 || sy < 0) continue;
          this.scr.set(sx, sy, 30, 30, 30);
          this.scr.set(sx + 1, sy + 1, 30, 30, 30);
        }
      }
    } else {
      for (let sy = top + effect; sy < top + this.cardH; sy += 10) {
        if (sy < bottom) this.scr.blit(this.background, left, sy, this.cardW, 1, left, sy);
      }
    }
    this.io.update();
    if (++this.cleanEffect === 10) {
      this.cleanList[this.cleanIndex] = null;
      this.cleanIndex = -1;
    }
  }

  resetClean() {
    this.cleanList = [];
    this.cleanIndex = -1;
  }

  drawCard(card, x, y) {
    if (card === BLANK) {
      const free = this.cleanList.indexOf(null);
      this.cleanList[free === -1 ? this.cleanList.length : free] = { x, y };
      return;
    }
    const sx = card === BACKDROP ? 0 : card % this.cardsX;
    const sy = card === BACKDROP ? this.cardsY : div(card, this.cardsX);
    this.scr.blit(this.sheet, sx * (this.cardW + this.sheetSpacingX), sy * (this.cardH + this.sheetSpacingY), this.cardW, this.cardH,
      x * (this.cardW + this.spacingX) + this.spacingX, y * (this.cardH + this.spacingY) + this.spacingY);
    this.io.update();
  }

  async drawCards(hidden) {
    this.message(this.tr(hidden ? "Displaying the game..." : "Displaying the preview..."));
    for (let y = 0; y < this.cardsY * 2; y++) {
      for (let x = 0; x < this.cardsX; x++) {
        this.drawCard(hidden ? BACKDROP : this.cards[x][y], x, y);
        await this.io.delay(50);
      }
    }
  }

  playSound(card) {
    const name = card === SAMPLE_FOUND ? "samplefound" : card === SAMPLE_FINISHED ? "samplefinished" : `cardsample-${card + 1}`;
    this.io.play(`${this.directory}/${name}.wav`);
  }

  async listenASound() {
    this.rand.seed(this.io.ticks());
    if (this.listened !== -1 && this.setup.keepSound) return;
    do {
      this.listened = this.rand.next() % this.pairs;
    } while (this.pairFound[this.listened]);
    this.message(this.tr("Listen !"));
    this.playSound(this.listened);
    await this.io.delay(1000);
  }

  clearScreen(withBackground) {
    this.scr.fill(0, 0, this.displayW, this.displayH, 30, 30, 30);
    if (withBackground && this.background) this.scr.blit(this.background, 0, 0, this.displayW, this.displayH, 0, 0);
    this.io.update();
  }

  initGame() {
    const { io } = this;
    this.scr = io.screen(this.displayW, this.displayH);
    this.clearScreen(true);
    this.font = this.gameFont;
    this.pairFound = Array(this.pairs).fill(false);
    const raw = [];
    for (let copy = 0; copy < 2; copy++) for (let p = 0; p < this.pairs; p++) raw.push(p);
    this.rand.seed(io.ticks());
    this.cards = Array.from({ length: this.cardsX }, () => []);
    for (let y = 0; y < this.cardsY * 2; y++) {
      for (let x = 0; x < this.cardsX; x++) {
        let pick;
        do {
          pick = this.rand.next() % (2 * this.pairs);
        } while (raw[pick] === -1);
        this.cards[x][y] = raw[pick];
        raw[pick] = -1;
      }
    }
    this.previous = null;
    this.lastFound = null;
    this.finished = false;
    this.listened = -1;
    this.player = this.rand.next() % this.setup.players;
    this.resetClean();
  }

  async cardClicked(x, y) {
    const { setup, io, tr } = this;
    const card = this.cards[x][y];
    this.drawCard(card, x, y);
    if (!this.previous) {
      this.previous = { x, y };
      return;
    }
    const first = this.previous;
    this.played[this.player]++;
    const isPair = card === this.cards[first.x][first.y];
    const isHeard = setup.onlySound && isPair && card === this.listened;
    if ((!setup.onlySound && isPair) || isHeard) {
      this.cards[x][y] = -1;
      this.cards[first.x][first.y] = -1;
      this.pairFound[card] = true;
      this.playerMessage(this.player, true);
      this.playSound(setup.onlySound ? SAMPLE_FOUND : card);
      this.found[this.player]++;
      this.listened = -1;
      // the pair found before this one is erased only now, so that it can be looked at
      if (this.lastFound) for (const c of this.lastFound) this.drawCard(BLANK, c.x, c.y);
      await io.delay(1000);
      this.lastFound = [{ x, y }, first];
      if (this.pairFound.every(Boolean)) this.finished = true;
    } else {
      this.message(tr(setup.onlySound && isPair ? "This is not the good sound-pair !!!" : "This is not a pair..."));
      await io.delay(1000);
      this.drawCard(BACKDROP, x, y);
      this.drawCard(BACKDROP, first.x, first.y);
      this.player = (this.player + 1) % setup.players;
    }
    this.previous = null;
    if (!this.finished) {
      if (setup.onlySound) await this.listenASound();
      this.playerMessage(this.player, false);
    }
  }

  async clickedAt(cx, cy) {
    if (cx < this.spacingX || cy < this.spacingY) return;
    cx -= this.spacingX;
    cy -= this.spacingY;
    const x = div(cx, this.cardW + this.spacingX);
    const y = div(cy, this.cardH + this.spacingY);
    if (cx - x * (this.cardW + this.spacingX) >= this.cardW || cy - y * (this.cardH + this.spacingY) >= this.cardH) return;
    if (this.previous && x === this.previous.x && y === this.previous.y) return;
    if (x < this.cardsX && y < this.cardsY * 2 && this.cards[x][y] !== -1) await this.cardClicked(x, y);
  }

  flush() {
    while (this.io.poll());
  }

  async mouseWait() {
    this.flush();
    for (;;) {
      const event = await this.io.wait();
      if (event.type === "down") return false;
      if (event.type === "quit" || (event.type === "key" && event.key === "Escape")) return true;
    }
  }

  async theGame() {
    const { io, setup } = this;
    let abort = false;
    this.initGame();
    this.found.fill(0);
    this.played.fill(0);
    if (this.testMode) await this.runTestMode();
    if (setup.preview > 0) {
      await this.drawCards(false);
      const length = setup.preview * 1000;
      const start = io.ticks();
      let now;
      let skip = false;
      do {
        now = io.ticks();
        const left = length - (now - start);
        this.message(`< ${left > 0 ? div(left, 1000) + 1 : 0} >`);
        await io.delay(10);
        if (now < start + length) {
          const event = io.poll();
          skip = event?.type === "key" && event.key === "Escape";
        }
      } while (now < start + length && !skip);
    }
    await this.drawCards(true);
    io.setTimer(100, () => this.cleanCardPeriodic());
    if (setup.onlySound) await this.listenASound();
    this.playerMessage(this.player, false);
    do {
      this.flush();
      const event = await io.wait();
      if (event.type === "down") await this.clickedAt(event.x, event.y);
      else if (event.type === "key") {
        if (event.key === "Escape") abort = true;
        if (event.key === " " && setup.onlySound) this.playSound(this.listened);
      } else if (event.type === "quit") abort = true;
    } while (!this.finished && !abort);
    if (this.finished) {
      await io.delay(1000);
      this.message(this.tr("Click to see results..."));
      await this.mouseWait();
      io.setTimer(0);
      this.resetClean();
      this.playSound(SAMPLE_FINISHED);
      this.message(null);
      this.showScores();
      await io.delay(3000);
      await this.mouseWait();
    }
    io.setTimer(0);
    this.resetClean();
  }

  async runTestMode() {
    for (let pair = 0; pair < this.pairs; pair++) {
      this.message(`Test Mode : Picture & Sound Pair # ${pair + 1}`);
      this.drawCard(pair, div(this.cardsX, 2), this.cardsY);
      this.playSound(pair);
      if (await this.mouseWait()) break;
    }
    this.clearScreen(true);
  }

  // --- ClScores ------------------------------------------------------------------------------------------
  showScores() {
    const { setup, tr, scr } = this;
    let winner = -1;
    if (setup.players > 1) {
      let best = 0;
      for (let p = 0; p < setup.players; p++) {
        if (this.found[p] === best) winner = -1;
        if (this.found[p] > best) {
          best = this.found[p];
          winner = p;
        }
      }
    }
    this.clearScreen(false);
    if (this.endImage) {
      scr.blit(this.endImage, 0, 0, this.displayW, this.displayH, 0, 0);
      this.io.update();
    }
    this.font = this.menuFont;
    const top = div(this.displayH - HEIGHT, 2);
    const title = `${tr("RESULTS")} :`;
    let x = div(this.displayW - this.textWidth(title), 2);
    this.put(x, top + 100, title);
    x -= 180;
    this.put(x, top + 150, tr("Name"));
    this.put(x + 210, top + 150, tr("Found"));
    this.put(x + 360, top + 150, tr("Attempts"));
    for (let p = 0; p < setup.players; p++) {
      const y = top + 160 + (p + 1) * 30;
      this.put(x, y, setup.names[p]);
      if (winner === p) this.put(x + 1, y + 1, setup.names[p]);
      this.put(x + 240, y, String(this.found[p]));
      this.put(x + 410, y, String(this.played[p]));
    }
    this.io.update();
  }
}
