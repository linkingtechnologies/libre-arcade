/***************************************************************************
                          board.h  -  description                              
                             -------------------                                         
    begin                : Sun Mar 21 1999                                           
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


#ifndef BOARD_H
#define BOARD_H

#include <qmainwindow.h>

/**
  *@author Pascal Georges
  */

#include "spritefield.h"
#include <qmainwindow.h>
#include <qtimer.h>
#include "game.h"

const int SMOOTH_SCROLL_TIME = 30;

class Board : public QMainWindow {
  Q_OBJECT
 public:
  Board();
  ~Board();

 protected:
  void setViewWidth(int i);
  void setViewHeight(int i);
  void setGame(Game* g);
  int viewWidth, viewHeight;
  void allSpriteMove();
  void scrollView();
  void setAnimateSpeed(int i);
  void setBackgroundImage();
  SpriteField *spriteField;
  QwSpriteFieldView * view;
  QTimer * timerAnimateSprites, *timerSmoothScroll;
  char picDir[255];
  bool pendingAnimation;

 private:
  QPoint calculatePositionInSpriteField(SpriteBase * s);
  int animateSpeed;
  Game *game;
  void spriteInit();
  int imageBackgroundWidth, imageBackgroundHeight;
  QPixmap *pixmapBackgroundLand;
  QPixmap *pixmapBackgroundWater;
  QPixmap *pixmapBackgroundBomb;
  QPixmap *pixmapBackgroundScore;
  QPixmap *pixmapActionWater, *pixmapActionLand, *pixmapActionBomb ;
  int xOffset, yOffset, xOffsetFinal, yOffsetFinal, xSmoothScroll, ySmoothScroll ;

 private slots:
    void animateSprites();
    void smoothScroll();
};

#endif /* _BOARD_H */

