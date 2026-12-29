// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Drives the original KWappen (reference/.../kwappen.cpp, unchanged) from
// commands on stdin and prints its whole state after each one.
// Built with -fno-access-control to reach the private members, and with
// --wrap=rand --wrap=time to record the draws and to fix the clock.
//
//   G time delay   start the program at this time(), autoshrink delay 0/1
//   C x y button   mouse press (1 left, 2 right)
//   K column       keys 1-4          R column   buttons 1-4
//   S swap stone   T timer tick      N New game   P paint
//   A toggle autoshrink delay        W name     enter the name of a record
//   F number       Background 1 or 2 (keys F1, F2)

#include <new>
#include <time.h>
#include <unistd.h>
#include <vector>
#include "kwappen.h"

Kwappen* topW;
Highscore* highS;
HighscoreEdit* highE;
Heraldry* herald;
QString home_path;
QString data_path;
int stub_messages = 0;

static std::vector<int> draws;
static time_t fixed_time = 0;

extern "C" int __real_rand();
extern "C" int __wrap_rand() {
  int v = __real_rand();
  draws.push_back(v);
  return v;
}
extern "C" time_t __wrap_time(time_t* t) {
  if (t) *t = fixed_time;
  return fixed_time;
}

static void print_state() {
  Kwappen& k = *topW;
  printf("%d %d %d %d %d %d %d %d %d %d %d", k.status, k.start, k.sekunden, k.swap, k.found,
         k.stein1, k.steinx, k.steiny, k.stein1old, k.stein2old, k.spalte1);
  printf(" %d %d %d %d %d %d %d %d", k.own_row, k.own_col, k.own_color, k.comp_row, k.comp_col,
         k.comp_color, k.reversecolumn, k.text_flag);
  printf(" %d %d %d|", k.auto_sh_delay, k.timer->active ? 1 : 0, k.swapbutton->enabled ? 1 : 0);
  // turm and turmcpy are one block of 96 bytes
  const char* cells = &k.turm[0][0];
  for (int i = 0; i < 96; i++) printf("%d,", cells[i]);
  printf("|");
  for (int r = 0; r < 12; r++) printf("%d", k.three_light(r) ? 1 : 0);
  printf("|");
  for (size_t i = 0; i < draws.size(); i++) printf("%d,", draws[i]);
  printf("|%d", stub_messages);
}

static void print_highscore() {
  QString path = home_path + "kwappen/kwappen_highscore.txt";
  FILE* f = fopen(path, "r");
  if (!f) return;
  char line[128];
  printf("|");
  while (fgets(line, sizeof line, f)) {
    if (strcmp(line, "XXX : ---\n") == 0) continue;
    line[strcspn(line, "\n")] = 0;
    printf("%s;", line);
  }
  fclose(f);
}

int main(int argc, char** argv) {
  if (argc < 2) return 2;
  char line[256];
  while (fgets(line, sizeof line, stdin)) {
    char op = line[0];
    int a = 0, b = 0, c = 0;
    char name[64] = "";
    if (op == 'W') sscanf(line + 2, "%19s", name);
    else sscanf(line + 1, "%d %d %d", &a, &b, &c);
    draws.clear();
    if (op == 'G') {
      // a new home directory for each game: no records, no options
      static int number = 0;
      char dir[512];
      snprintf(dir, sizeof dir, "%s/%d/", argv[1], number++);
      mkdir(dir, 0700);
      home_path = QString(dir);
      fixed_time = a;
      stub_messages = 0;
      // zeroed memory: the original leaves some members unset
      topW = new (calloc(1, sizeof(Kwappen))) Kwappen();
      topW->auto_sh_delay = b;
      topW->visible = true;
      topW->set_random();
      highS = new Highscore(topW);
      highE = new HighscoreEdit(topW);
      herald = 0;
      draws.clear();
      topW->repaint();
    } else if (op == 'C') {
      QMouseEvent e;
      e.p.px = a;
      e.p.py = b;
      e.b = c == 2 ? RightButton : LeftButton;
      topW->mousePressEvent(&e);
    } else if (op == 'K') {
      QKeyEvent e;
      e.k = Qt::Key_1 + a;
      topW->keyPressEvent(&e);
    } else if (op == 'R') {
      topW->rotateColumns(a);
    } else if (op == 'S') {
      topW->swapComp();
    } else if (op == 'T') {
      if (topW->timer->active) topW->countSeconds();
    } else if (op == 'N') {
      topW->newGame();
    } else if (op == 'P') {
      topW->repaint();
    } else if (op == 'A') {
      topW->autoShrink();
    } else if (op == 'F') {
      if (a == 2) topW->background_2();
      else topW->background_1();
    } else if (op == 'W') {
      highE->highscoreentry->setText(name);
      highE->getHighscore();
    }
    print_state();
    if (op == 'W') print_highscore();
    printf("\n");
  }
  return 0;
}
