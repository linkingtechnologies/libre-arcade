/***************************************************************************
                          katchit.h  -  description                              
                             -------------------                                         
    begin                : dim mar 21 08:56:08 CET 1999
                                           
    copyright            : (C) 1999 by Pascal Georges                         
    email                : p_george@club-internet.fr                                     
 ***************************************************************************/

/***************************************************************************
 *                                                                         *
 *   This program is free software; you can redistribute it and/or modify  *
 *   it under the terms of the GNU General Public License as published by  *
 *   the Free Software Foundation; either version 2 of the License, or     *
 *   (at your option) any later version.                                   * 
 *                                                                         *
 ***************************************************************************/

#ifndef KATCHIT_H
#define KATCHIT_H

#include <kapp.h>
#include <qwidget.h>
#include "QwSpriteField.h"
#include <qpushbutton.h>
#include <qapplication.h>
#include <stdlib.h>
#include <stdio.h>
#include <iostream.h>
#include <qdatetm.h>
#include <qmainwindow.h>
#include <qstatusbar.h>
#include <qpopmenu.h>
#include <qmenubar.h>
#include <qmessagebox.h>
#include <qapp.h>
#include <qwidget.h>
#include <qkeycode.h>
#include <qpainter.h>
#include <qtimer.h>

#include "board.h"
#include "game.h"
#include <kaudio.h>

class Katchit : public Board {
  Q_OBJECT
public: 
  /** construtor */
  Katchit();
  /** destructor */
  ~Katchit();
  Game * game;
  void newGame();
 public slots :
  void startNewGame();
  void quit();
  void changeDifficulty1(); void changeDifficulty2(); void changeDifficulty3();
  void changeViewSize1(); void changeViewSize2(); void changeViewSize3();
  void changeBoardSize1(); void changeBoardSize2(); void changeBoardSize3(); void changeBoardSize4(); void changeBoardSize5();
  void changeAnimateSpeed1(); void changeAnimateSpeed2(); void changeAnimateSpeed3(); void changeAnimateSpeed4();
  void helpContent(); void aboutKatchit();

 private:
      void menuBuild();
      bool checkGameState();
      void keyPressEvent(QKeyEvent *e);
      int boardWidth, boardHeight;
      difficulty diff;
      QMenuBar* menu;
      QPopupMenu* options, * difficultyMenu, * viewSize, * boardSize, *speedMenu;
      int level, score, remaining_action_water, remaining_action_land, remaining_action_bomb;
      char picDir[255];
      KAudio *audio;
      const char * basicPresentation = "Welcome to katchit !\n\n
The goal of the game is to catch the penguin at the top of the board.\n
You move the player using keypad (keys 1 to 9).\n
Special actions are performed using:\n
\tSPACE or +\ttoggles target
\tkeypad \tdesignates a square
\tENTER \tchanges the action (water, land or bomb)
\t0 or INSERT \tdoes the action";
};
#endif




