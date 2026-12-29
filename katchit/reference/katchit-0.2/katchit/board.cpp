/***************************************************************************
                          board.cpp  -  description                              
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

#include "katchit.h"
#include "board.h"
#include "qimage.h"

#include "resources.h"
#include <qrect.h>

/* -------------------------------------------------------
 */
Board::Board() : QMainWindow(0, "Katchit")
{
  spriteField = NULL;
  view = NULL;
  pendingAnimation = false;
  timerAnimateSprites = new QTimer();
  connect(timerAnimateSprites, SIGNAL(timeout()), this, SLOT(animateSprites()));
  timerSmoothScroll = new QTimer();
  connect(timerSmoothScroll, SIGNAL(timeout()), this, SLOT(smoothScroll()));
}

Board::~Board() {
  DEBUG(cout << "entering Board::~Board() " << endl;)
  delete timerAnimateSprites;
  delete timerSmoothScroll;
  delete pixmapBackgroundLand;
  delete pixmapBackgroundWater;
  delete pixmapBackgroundScore;
  delete spriteField;
  delete view;
  DEBUG(cout << "leaving Board::~Board() " << endl;)
}

/* -------------------------------------------------------
 */
void Board::setGame(Game* g) {
  DEBUG(cout << "Board::setGame ..." << endl;)

  // determine the size of a single background picture
  QImage image;
  char s[255];

  strcpy(s, picDir);
  strcat(s, BG_LAND);
  image.load(s);
  imageBackgroundWidth = image.width();
  imageBackgroundHeight = image.height();

  strcpy(s, picDir);
  strcat(s, BG_LAND);
  pixmapBackgroundLand = new QPixmap(s);
  strcpy(s, picDir);
  strcat(s, BG_WATER);
  pixmapBackgroundWater = new QPixmap(s);
  strcpy(s, picDir);
  strcat(s, BG_BOMB);
  pixmapBackgroundBomb = new QPixmap(s);
  strcpy(s, picDir);
  strcat(s, BG_SCORE);
  pixmapBackgroundScore = new QPixmap(s);

  strcpy(s, picDir);
  strcat(s, ACTION_WATER);
  pixmapActionWater = new QPixmap(s);
  strcpy(s, picDir);
  strcat(s, ACTION_LAND);
  pixmapActionLand = new QPixmap(s);
  strcpy(s, picDir);
  strcat(s, ACTION_BOMB );
  pixmapActionBomb = new QPixmap(s);


  xOffset = yOffset = 0;
  xSmoothScroll =   ySmoothScroll = 0;

  game = g;

  if (spriteField != NULL) {
    delete spriteField;
    spriteField = NULL;
    cout << "spritefield deleted" << endl;
  }

  // init the sprite field
  spriteField = new SpriteField(viewWidth*imageBackgroundWidth, viewHeight*imageBackgroundHeight+ScoreZoneHeight);

  // the player must see what he paid for
  setFixedSize(viewWidth*imageBackgroundWidth, viewHeight*imageBackgroundHeight+menuBar()->height()+ScoreZoneHeight);

  // The 'view'port where the sprites go
  if (view == NULL)
    view =  new QwSpriteFieldView( spriteField, this );
  else
    view->view(spriteField);

  setCentralWidget( view );

  // initialize the size of the viewable background
  QPixmap * old = spriteField->spriteFieldBackground;
  spriteField->spriteFieldBackground = new QPixmap(viewWidth*imageBackgroundWidth, viewHeight*imageBackgroundHeight+ScoreZoneHeight, 16);
  delete old;

 // the init for xOffset and yOffset
  int dx = game->playerSprite->position.x() - (int) (viewWidth/2);
  if (dx < 0)
    dx = 0;
  if (dx >= game->gameSize.width()-viewWidth)
    dx = game->gameSize.width()-viewWidth;
  xOffsetFinal = dx;

  int dy = game->playerSprite->position.y() - (int) (viewHeight/2);
  if (dy < 0)
    dy = 0;
  if (dy >= game->gameSize.height()-viewHeight)
    dy = game->gameSize.height()-viewHeight;
  yOffsetFinal = dy;

  // Launch the timer for sprites animation
  spriteInit();
  timerAnimateSprites->start(animateSpeed,false);

  DEBUG(cout << "... end of Board::setGame" << endl;)
}

/* -------------------------------------------------------
 */
void Board::spriteInit() {
  DEBUG(cout << "entering Board::spriteInit ..." << endl;)
  scrollView();

  game->playerSprite->sprite->frame(1);

  // we have to tell the sprite what is its spritefield
  game->playerSprite->sprite->setSpriteField(spriteField);
  game->penguinSprite->sprite->frame(1);

  game->targetSprite->sprite->setSpriteField(spriteField);
  game->targetSprite->sprite->frame(1);

  game->penguinSprite->sprite->setSpriteField(spriteField);

  for (int i=0; i< (int)game->listBonusSprite.count(); i++) {
    int j = (int) ( ((float) game->listBonusSprite.at(i)->sprite->frameCount()) * rand() / (RAND_MAX+1.0) );
    game->listBonusSprite.at(i)->sprite->frame(j);
    game->listBonusSprite.at(i)->sprite->setSpriteField(spriteField);
  }

  for (int i=0; i< (int)game->listEnemySprite.count(); i++) {
    int j = RAND_A_B ( 0, game->listEnemySprite.at(i)->sprite->frameCount()-1 );
    game->listEnemySprite.at(i)->sprite->frame(j);
    game->listEnemySprite.at(i)->sprite->setSpriteField(spriteField);
  }

  // the sprites used for the score zone
  game->scoreQwTextSprite->setSpriteField(spriteField);
  game->scoreQwTextSprite->moveTo((int)(viewWidth*imageBackgroundWidth/2)  , (int) (imageBackgroundHeight/3) );
  game->levelQwTextSprite->setSpriteField(spriteField);
  game->levelQwTextSprite->moveTo( (int) (viewWidth*imageBackgroundWidth*3/4) , (int) (imageBackgroundHeight/3) );

  game->actionQwTextSprite->setSpriteField(spriteField);
  game->actionQwTextSprite->moveTo( imageBackgroundWidth+10 , (int) (imageBackgroundHeight/3) );

  allSpriteMove();
  DEBUG(cout << "leaving Board::spriteInit" << endl;)
}

/* -------------------------------------------------------
 */
void Board::animateSprites() {
  DEBUG(cout << "entering Board::animateSprites" << endl;)
  game->playerSprite->sprite->frame((game->playerSprite->sprite->frame()+1)% game->playerSprite->sprite->frameCount());
  game->targetSprite->sprite->frame((game->targetSprite->sprite->frame()+1)% game->targetSprite->sprite->frameCount());
  game->penguinSprite->sprite->frame((game->playerSprite->sprite->frame()+1)% game->penguinSprite->sprite->frameCount());
  for (int i=0; i< (int)game->listBonusSprite.count(); i++)
    game->listBonusSprite.at(i)->sprite->frame((game->listBonusSprite.at(i)->sprite->frame()+1)% game->listBonusSprite.at(i)->sprite->frameCount());
  for (int i=0; i< (int)game->listEnemySprite.count(); i++)
    game->listEnemySprite.at(i)->sprite->frame((game->listEnemySprite.at(i)->sprite->frame()+1)% game->listEnemySprite.at(i)->sprite->frameCount());
  view->update();
  DEBUG(cout << "leaving Board::animateSprites" << endl;)
}

/* ===================================================
 */
void Board::setBackgroundImage() {
  DEBUG(cout << "entering Board::setBackgroundImage" << endl);

  // For the scrolling
  int Lx, Rx, Hy, Ly;
  Lx = Rx = Hy = Ly = 0;
  if (xSmoothScroll < 0)
    Lx = -1;
  if (xSmoothScroll > 0)
    Rx = 1;
  if (ySmoothScroll < 0)
    Hy = -1;
  if (ySmoothScroll > 0)
    Ly = 1;

  // drawing the board zone background
  for (int x=0+Lx; x<viewWidth+Rx; x++)
    for (int y=0+Hy; y<viewHeight+Ly; y++) {
      switch (game->array[y+yOffset].square[x+xOffset].background) {
      case land :
	bitBlt(spriteField->spriteFieldBackground, x*imageBackgroundWidth-xSmoothScroll, y*imageBackgroundHeight-ySmoothScroll+ScoreZoneHeight, pixmapBackgroundLand, 0, 0, imageBackgroundWidth, imageBackgroundHeight, CopyROP);
	break;
      case water :
	bitBlt(spriteField->spriteFieldBackground, x*imageBackgroundWidth-xSmoothScroll, y*imageBackgroundHeight-ySmoothScroll+ScoreZoneHeight, pixmapBackgroundWater, 0, 0, imageBackgroundWidth, imageBackgroundHeight, CopyROP);
	break;
      case bomb :
	bitBlt(spriteField->spriteFieldBackground, x*imageBackgroundWidth-xSmoothScroll, y*imageBackgroundHeight-ySmoothScroll+ScoreZoneHeight, pixmapBackgroundBomb, 0, 0, imageBackgroundWidth, imageBackgroundHeight, CopyROP);
	break;
      }
    }

  // drawing the score zone background
  for (int x=0; x<viewWidth; x++)
    bitBlt(spriteField->spriteFieldBackground, x*imageBackgroundWidth, 0, pixmapBackgroundScore, 0, 0, imageBackgroundWidth, imageBackgroundHeight, CopyROP);

  switch (game->getActionMode()) {
  case action_water :
    bitBlt(spriteField->spriteFieldBackground, (int) (imageBackgroundWidth-pixmapActionWater->width())/2 , (int) (imageBackgroundHeight-pixmapActionWater->height())/2 , pixmapActionWater, 0, 0, -1, -1, CopyROP);
    break;
  case action_land :
    bitBlt(spriteField->spriteFieldBackground, (int) (imageBackgroundWidth-pixmapActionWater->width())/2 , (int) (imageBackgroundHeight-pixmapActionWater->height())/2 , pixmapActionLand, 0, 0, -1, -1, CopyROP);
    break;
  case action_bomb :
    bitBlt(spriteField->spriteFieldBackground, (int) (imageBackgroundWidth-pixmapActionWater->width())/2 , (int) (imageBackgroundHeight-pixmapActionWater->height())/2 , pixmapActionBomb, 0, 0, -1, -1, CopyROP);
    break;
  }

  DEBUG(cout << "leaving Board::setBackgroundImage" << endl);
}

/* -------------------------------------------------------
 */
void Board::setViewWidth(int i) {
  viewWidth = i;
}

void Board::setViewHeight(int i) {
  viewHeight = i;
}

/* -------------------------------------------------------
 */
void Board::allSpriteMove() {
  QPoint pos;
  DEBUG(cout << "entering Board::allSpriteMove" << endl;)
  // score zone sprites
  {
    char s[40];
    switch (game->getActionMode()) {
    case action_water : sprintf( s, "x %d", game->nr_action_water ); break;
    case action_land : sprintf( s, "x %d", game->nr_action_land ); break;
    case action_bomb : sprintf( s, "x %d", game->nr_action_bomb ); break;
    }
    game->actionQwTextSprite->setText(s);

    sprintf(s, "%d", game->score);
    game->scoreQwTextSprite->setText(s);

    sprintf(s, "level %d", game->level);
    game->levelQwTextSprite->setText(s);
  }

  // player
  pos = calculatePositionInSpriteField(game->playerSprite);
  game->playerSprite->sprite->moveTo( pos.x(), pos.y() );
  // target
  pos = calculatePositionInSpriteField(game->targetSprite);
  game->targetSprite->sprite->moveTo( pos.x(), pos.y() );
  // penguin
  pos = calculatePositionInSpriteField(game->penguinSprite);
  if (pos.y() < ScoreZoneHeight && pos.y() >= 0) {
    game->penguinSprite->sprite->hide();
  } else {
    game->penguinSprite->sprite->show();
    game->penguinSprite->sprite->moveTo( pos.x(), pos.y() );
  }
  // bonus
  for (int i=0; i< (int)game->listBonusSprite.count(); i++) {
    pos = calculatePositionInSpriteField(game->listBonusSprite.at(i));
    if (pos.y() < ScoreZoneHeight && pos.y() >= 0) {
      game->listBonusSprite.at(i)->sprite->hide();
    } else {
      game->listBonusSprite.at(i)->sprite->show();
      game->listBonusSprite.at(i)->sprite->moveTo( pos.x(), pos.y() );
    }
  }
  // enemy
  for (int i=0; i< (int)game->listEnemySprite.count(); i++) {
    pos = calculatePositionInSpriteField(game->listEnemySprite.at(i));
    if (pos.y() < ScoreZoneHeight && pos.y() >= 0) {
      game->listEnemySprite.at(i)->sprite->hide();
    } else {
      game->listEnemySprite.at(i)->sprite->show();
      game->listEnemySprite.at(i)->sprite->moveTo( pos.x(), pos.y() );
    }
  }
  DEBUG(cout << "leaving Board::allSpriteMove" << endl;)
}

QPoint Board::calculatePositionInSpriteField(SpriteBase * s) {
  QPoint pos;
  pos.setX( (s->position.x()-xOffset) * imageBackgroundWidth+ (int) (imageBackgroundWidth / 2) -xSmoothScroll );
  pos.setY( ( s->position.y()-yOffset) * imageBackgroundHeight + (int) (imageBackgroundHeight / 2) +ScoreZoneHeight - ySmoothScroll );
return pos;
}

/* -------------------------------------------------------
 */
void Board::scrollView() {
  int dx, dy;
  DEBUG(cout << "entering Board::scrollView" << endl;)
  xOffset = xOffsetFinal;
  yOffset = yOffsetFinal;

  dx = game->playerSprite->position.x() - (int) (viewWidth/2);
  if (dx < 0)
    dx = 0;
  if (dx >= game->gameSize.width()-viewWidth)
    dx = game->gameSize.width()-viewWidth;
  xOffsetFinal = dx;

  dy = game->playerSprite->position.y() - (int) (viewHeight/2);
  if (dy < 0)
    dy = 0;
  if (dy >= game->gameSize.height()-viewHeight)
    dy = game->gameSize.height()-viewHeight;
  yOffsetFinal = dy;

  pendingAnimation = true;
  xSmoothScroll =   ySmoothScroll = 0;
  timerSmoothScroll->start(SMOOTH_SCROLL_TIME, false);
  setBackgroundImage();
  DEBUG(cout << "leaving Board::scrollView" << endl;)
}

/* -------------------------------------------------------
 */
void Board::smoothScroll() {
  DEBUG(cout << "+ entering Board::smoothScroll" << endl;)
  if (xOffset != xOffsetFinal)
    xSmoothScroll += 2*(xOffsetFinal - xOffset) / (abs(xOffsetFinal - xOffset));

  if (yOffset != yOffsetFinal)
    ySmoothScroll += 2*(yOffsetFinal - yOffset) / (abs(yOffsetFinal - yOffset));

  if ( xOffset*imageBackgroundWidth+xSmoothScroll == xOffsetFinal*imageBackgroundWidth &&
       yOffset*imageBackgroundHeight+ySmoothScroll == yOffsetFinal*imageBackgroundHeight ) {
    timerSmoothScroll->stop();
    xOffset = xOffsetFinal;
    yOffset = yOffsetFinal;
    xSmoothScroll = ySmoothScroll = 0;
    pendingAnimation = false;
  }

  setBackgroundImage();
  allSpriteMove();
  DEBUG(cout << "- leaving Board::smoothScroll" << endl;)
}

/* -------------------------------------------------------
 */
void Board::setAnimateSpeed(int speed) {
  animateSpeed = speed;
  timerAnimateSprites->changeInterval(animateSpeed);
}
