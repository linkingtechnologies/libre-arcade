// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Runs the original game.cpp, spritebase.cpp and katchit.cpp. Reads one game per
// input line: "seed difficulty width height level keys", prints one state line after
// setup and after every key.
#define private public
#define protected public
#include "katchit.h"
#undef private
#undef protected

unsigned oracle_state = 1;
std::string oracle_message;
QApplication app_instance;
KApplication kapp_instance;
QApplication *qApp = &app_instance;
KApplication *kapp = &kapp_instance;

// Board is drawing only: nothing here may draw a random number.
Board::Board() { pendingAnimation = false; timerAnimateSprites = new QTimer; timerSmoothScroll = new QTimer; }
Board::~Board() {}
void Board::setGame(Game *) {}
void Board::allSpriteMove() {}
void Board::scrollView() {}
void Board::setBackgroundImage() {}
void Board::setViewWidth(int i) { viewWidth = i; }
void Board::setViewHeight(int i) { viewHeight = i; }
void Board::setAnimateSpeed(int) {}
void Katchit::menuBuild() {}
// The defaults the constructor asks the menus for.
void Katchit::changeDifficulty2() { diff = normal; }
void Katchit::changeViewSize2() { viewWidth = 15; viewHeight = 12; }
void Katchit::changeBoardSize1() { boardWidth = 20; boardHeight = 20; }
void Katchit::changeAnimateSpeed2() {}

static int keyCode(char c) {
  switch (c) {
    case '1': return Key_1; case '2': return Key_2; case '3': return Key_3;
    case '4': return Key_4; case '5': return Key_5; case '6': return Key_6;
    case '7': return Key_7; case '8': return Key_8; case '9': return Key_9;
    case 't': return Key_Space; case 'a': return Key_Return; case 'x': return Key_0;
  }
  return 0;
}

static void print(Katchit &k) {
  Game *g = k.game;
  printf("L%d S%d %d,%d,%d A%d T%d:%d,%d P%d,%d G%d,%d E", g->level, g->score,
         g->nr_action_water, g->nr_action_land, g->nr_action_bomb, (int)g->getActionMode(),
         g->targetSprite->sprite->visible() ? 1 : 0, g->targetSprite->position.x(), g->targetSprite->position.y(),
         g->playerSprite->position.x(), g->playerSprite->position.y(),
         g->penguinSprite->position.x(), g->penguinSprite->position.y());
  for (unsigned i = 0; i < g->listEnemySprite.count(); i++) {
    SpriteBase *s = g->listEnemySprite.at(i);
    printf("%d:%d,%d;", (int)s->getSpriteType(), s->position.x(), s->position.y());
  }
  printf(" B");
  for (unsigned i = 0; i < g->listBonusSprite.count(); i++) {
    SpriteBase *s = g->listBonusSprite.at(i);
    printf("%d:%d,%d;", (int)s->getSpriteType(), s->position.x(), s->position.y());
  }
  printf(" M");
  for (int y = 0; y < g->gameSize.height(); y++)
    for (int x = 0; x < g->gameSize.width(); x++)
      putchar('0' + (int)g->array[y].square[x].background);
  printf(" [%s]\n", oracle_message == "Game over !\nstart a new game" ? "over" :
                    oracle_message == "Linux Penguin !" ? "won" : "");
}

int main() {
  // The game logs to cout; keep the protocol on stdout clean.
  cout.setstate(std::ios::badbit);
  unsigned seed; int diff, w, h, level; static char keys[1 << 20];
  while (scanf("%u %d %d %d %d %s", &seed, &diff, &w, &h, &level, keys) == 6) {
    oracle_state = seed ? seed : 1;
    Katchit *k = new Katchit;
    // The constructor already started a default game: start the requested one.
    oracle_state = seed ? seed : 1;
    k->diff = (difficulty)diff; k->boardWidth = w; k->boardHeight = h; k->level = level;
    k->score = k->remaining_action_water = k->remaining_action_land = k->remaining_action_bomb = 0;
    k->newGame();
    oracle_message.clear();
    print(*k);
    for (char *c = keys; *c && *c != '-'; c++) {
      oracle_message.clear();
      QKeyEvent e(keyCode(*c));
      k->keyPressEvent(&e);
      print(*k);
    }
    puts("END");
    delete k;
  }
  return 0;
}
