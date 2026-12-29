/***************************************************************************
                          spritefield.h  -  description                              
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


#ifndef SPRITEFIELD_H
#define SPRITEFIELD_H

#include "QwSpriteField.h"

/**
  *@author Pascal Georges
  */

class SpriteField : public QwSpriteField {
public:
  SpriteField(int w=320, int h=240, int chunksize=16, int maxclusters=200);
  ~SpriteField();
  void drawForeground(QPainter& painter, const QRect& r);
  void drawBackground(QPainter& painter, const QRect& r);
  QPixmap * spriteFieldBackground;

private:
//    QRect textarea;
};

#endif

