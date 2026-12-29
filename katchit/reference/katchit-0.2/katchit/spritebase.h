/***************************************************************************
                          spritebase.h  -  description                              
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

#ifndef SPRITEBASE_H
#define SPRITEBASE_H


/**
  *@author Pascal Georges
  */

#include "QwSpriteField.h"
#include <iostream.h>

#include "resources.h"
#include <qpoint.h>

class SpriteBase {
 public:
  SpriteBase(QwSpritePixmapSequence * seq, spriteType t, QPoint pos);
  ~SpriteBase();
  spriteType getSpriteType();
  QwSprite * sprite;
  QPoint position, newPosition;
  QPoint findMove(QPoint targetPosition);

 private:
  QwSpritePixmapSequence * sequence;
  spriteType type;
};

#endif
