/***************************************************************************
                          spritebase.cpp  -  description                              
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

#include "spritebase.h"

/* =========================================== */
SpriteBase::SpriteBase(QwSpritePixmapSequence * seq, spriteType t, QPoint pos) {
  sequence = seq;
  type = t;
  position = pos;
  sprite = new QwSprite(sequence);
}

SpriteBase::~SpriteBase() {
//  cout << "destructor Spritebase " << this->type << endl;
  delete sprite;
}

/* =========================================== */
QPoint SpriteBase::findMove(QPoint targetPosition) {
}

/* =========================================== */
spriteType SpriteBase::getSpriteType() {
  return type;
}
