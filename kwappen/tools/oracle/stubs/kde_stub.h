// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Just enough of Qt 3 and KDE 3 to compile the original kwappen.cpp with no
// window. Nothing is drawn. repaint() calls paintEvent() at once, as in Qt 3.
#ifndef KDE_STUB_H
#define KDE_STUB_H

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <string>
#include <sys/stat.h>

#define TRUE true
#define FALSE false
#define Q_OBJECT
#define slots
#define SIGNAL(x) #x
#define SLOT(x) #x
#define I18N_NOOP(x) x
#define VERSION "1.1.5"

class QString {
 public:
  std::string s;
  QString() {}
  QString(const char* c) : s(c ? c : "") {}
  operator const char*() const { return s.c_str(); }
};
inline QString operator+(const QString& a, const char* b) { return QString((a.s + b).c_str()); }
inline QString operator+(const QString& a, const QString& b) { return QString((a.s + b.s).c_str()); }
inline QString i18n(const char* t) { return QString(t); }

namespace Qt {
enum Stub {
  black, green, red, darkBlue, white, lightGray, AlignLeft, CTRL = 1000, ALT = 2000,
  Key_1 = 49, Key_2, Key_3, Key_4, Key_Space = 32, Key_C = 67, Key_H = 72, Key_N = 78,
  Key_Q = 81, Key_A = 65, Key_S = 83, Key_F1 = 500, Key_F2
};
}
enum StubGlobal { NoBackground, waitCursor, arrowCursor, LeftButton, RightButton };
typedef unsigned int WFlags;

#define STUB(name) template <class... A> void name(A&&...) {}

struct QColor { QColor(int, int, int) {} };
struct QFont {
  enum { Normal, Bold };
  template <class... A> QFont(A&&...) {}
};
struct QSize {};
struct QImage { STUB(load) };
struct QPixmap {
  STUB(resize)
  QPixmap() {}
  QPixmap(const QString&) {}
};
struct QPoint {
  int px = 0, py = 0;
  int x() const { return px; }
  int y() const { return py; }
};
struct QPointArray { QPointArray(int) {} STUB(setPoint) };
struct QPaintEvent {};
struct QMouseEvent {
  QPoint p;
  int b = LeftButton;
  QPoint pos() const { return p; }
  int button() const { return b; }
};
struct QKeyEvent {
  int k = 0;
  int key() const { return k; }
};
struct QResizeEvent { QSize size() const { return QSize(); } };

struct QObject { STUB(connect) };

struct QWidget : QObject {
  bool visible = false;
  virtual ~QWidget() {}
  virtual void paintEvent(QPaintEvent*) {}
  template <class... A> void repaint(A&&...) {
    if (visible) paintEvent(0);
  }
  void show() {}
  void hide() {}
  STUB(setGeometry) STUB(setMinimumSize) STUB(setMaximumSize) STUB(setBackgroundMode)
  STUB(setCursor) STUB(setCaption) STUB(setFocus)
};

struct QPainter {
  STUB(begin) STUB(end) STUB(setPen) STUB(setBrush) STUB(setFont) STUB(drawText)
  STUB(drawImage) STUB(drawRect) STUB(drawLine) STUB(drawPolygon) STUB(setBackgroundColor)
};
template <class... A> void bitBlt(A&&...) {}

struct QPushButton : QWidget {
  bool enabled = true;
  template <class... A> QPushButton(A&&...) {}
  STUB(setText)
  void setEnabled(bool e) { enabled = e; }
};
struct QButtonGroup {
  template <class... A> QButtonGroup(A&&...) {}
  STUB(insert)
};
struct QTimer {
  bool active = false;
  template <class... A> QTimer(A&&...) {}
  STUB(connect)
  template <class... A> void start(A&&...) { active = true; }
  void stop() { active = false; }
};
struct QDialog : QWidget {
  QDialog(QWidget*, const char*, bool, WFlags) {}
};
struct QListBox : QWidget {
  QListBox(QWidget*) {}
  STUB(clear) STUB(insertItem)
};
struct QLineEdit : QWidget {
  QString value;
  QLineEdit(QWidget*) {}
  QString text() const { return value; }
  void setText(const char* t) { value = QString(t); }
  STUB(setFont)
};

extern int stub_messages;
struct QMessageBox {
  enum { Information, No, Yes, Cancel, Default };
  template <class... A> QMessageBox(A&&...) {}
  int exec() { return No; }
  template <class... A> static void information(A&&...) { stub_messages++; }
};

struct KMainWindow : QWidget {
  struct KPopupMenu* helpMenu(const QString&);
};
struct KMenuBar : QWidget {
  template <class... A> KMenuBar(A&&...) {}
  STUB(insertItem)
};
struct KPopupMenu : QWidget {
  template <class... A> int insertItem(A&&...) { return 0; }
  STUB(insertSeparator) STUB(setItemChecked)
};
inline KPopupMenu* KMainWindow::helpMenu(const QString&) { return new KPopupMenu(); }
struct KApplication : QObject {};

#endif
