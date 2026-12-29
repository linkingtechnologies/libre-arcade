/***************************************************************************
                          spritefield.cpp  -  description                              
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

#include "spritefield.h"
#include <qimage.h>
#include <qmessagebox.h>
#include <qapplication.h>

#include "resources.h"

/* ---------------------------
 */
SpriteField::SpriteField(int w, int h, int chunksize=16, int maxclusters=200) :
    QwSpriteField(w,h+ScoreZoneHeight,chunksize,maxclusters) {
  spriteFieldBackground = NULL;
}

SpriteField::~SpriteField() {
  if (spriteFieldBackground != NULL)
    delete spriteFieldBackground;
}

void SpriteField::drawForeground(QPainter& painter, const QRect& r) {
//  update();
}

void SpriteField::drawBackground(QPainter& painter, const QRect& r) {
  painter.drawPixmap( 0, 0, *spriteFieldBackground );
}
