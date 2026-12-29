// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Just enough of Qt 1, KDE 1 and QwSpriteField for the original rule sources to
// compile and run headless. Nothing here draws or plays anything.
#ifndef KSTUBS_H
#define KSTUBS_H

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <time.h>
#include <iostream>
#include <new>
#include <string>
#include <vector>
using std::cout;
using std::cerr;
using std::endl;

// The game's only random source is rand(). Replaced by a generator the
// JavaScript side can reproduce; values stay in [0, 2^31 - 128].
extern unsigned oracle_state;
inline int oracle_rand() {
  oracle_state ^= oracle_state << 13;
  oracle_state ^= oracle_state >> 17;
  oracle_state ^= oracle_state << 5;
  unsigned r = oracle_state >> 1;
  return (int)(r > 2147483520u ? 2147483520u : r);
}
#define rand oracle_rand
#define srand(x) ((void)(x))

#define Q_OBJECT
#define slots
#define SLOT(x) 0
#define SIGNAL(x) 0
#define CHECK_PTR(x)
#define TRUE true
#define FALSE false
#define CTRL 0

enum { Key_P = 'P', Key_Enter = 1000, Key_Return, Key_Space, Key_Plus, Key_0, Key_Insert,
       Key_1, Key_End, Key_2, Key_Down, Key_3, Key_PageDown, Key_4, Key_Left, Key_5,
       Key_6, Key_Right, Key_7, Key_Home, Key_8, Key_Up, Key_9, Key_PageUp, Key_N, Key_Q };

class QPoint {
  int px, py;
 public:
  QPoint() : px(0), py(0) {}
  QPoint(int x, int y) : px(x), py(y) {}
  int x() const { return px; }
  int y() const { return py; }
  void setX(int x) { px = x; }
  void setY(int y) { py = y; }
};

class QSize {
  int w, h;
 public:
  QSize() : w(0), h(0) {}
  int width() const { return w; }
  int height() const { return h; }
  void setWidth(int v) { w = v; }
  void setHeight(int v) { h = v; }
};

// Qt 1 QList: a list of pointers that may own them.
template <class T> class QList {
  std::vector<T *> v;
  bool own;
 public:
  QList() : own(false) {}
  void setAutoDelete(bool b) { own = b; }
  void append(T *p) { v.push_back(p); }
  T *at(unsigned i) const { return i < v.size() ? v[i] : 0; }
  unsigned count() const { return v.size(); }
  bool remove(unsigned i) {
    if (i >= v.size()) return false;
    T *p = v[i];
    v.erase(v.begin() + i);
    if (own) delete p;
    return true;
  }
  bool remove(const T *p) {
    for (unsigned i = 0; i < v.size(); i++)
      if (v[i] == p) return remove(i);
    return false;
  }
  void clear() { while (!v.empty()) remove((unsigned)v.size() - 1); }
};

class QString {
  std::string s;
 public:
  QString() {}
  QString(const char *c) : s(c) {}
  QString &operator=(const char *c) { s = c; return *this; }
  QString operator+(const char *c) const { return QString((s + c).c_str()); }
  friend std::ostream &operator<<(std::ostream &o, const QString &q) { return o << q.s; }
};

class KAudio {
 public:
  int serverStatus() { return 0; }
  void play(const QString &) {}
};

class QFont { public: QFont(const char *, int) {} };
class QwSpritePixmapSequence { public: QwSpritePixmapSequence(const char *, const char *, int) {} };
class QwSprite {
  bool shown;
 public:
  QwSprite(QwSpritePixmapSequence *) : shown(true) {}
  void show() { shown = true; }
  void hide() { shown = false; }
  bool visible() const { return shown; }
};
class QwTextSprite { public: QwTextSprite(const char *, const QFont &) {} };

class QImage { public: bool load(const char *) { return true; } };
extern std::string oracle_message;
class QMessageBox {
 public:
  static void information(void *, const char *, const char *text) { oracle_message = text; }
};
class QKeyEvent {
  int k;
 public:
  QKeyEvent(int key) : k(key) {}
  int key() const { return k; }
  void ignore() {}
};
class QTimer { public: void start(int, bool) {} void stop() {} };
class QApplication { public: void processEvents() {} void quit() {} };
extern QApplication *qApp;
class KApplication : public QApplication { public: const char *kde_datadir() { return ""; } };
extern KApplication *kapp;
class QMenuBar {};
class QPopupMenu {};
class QMainWindow {};

#endif
