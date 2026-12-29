/***************************************************************************
                          game.cpp  -  description                              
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

#include "game.h"
#include <stdio.h>
#include <stdlib.h>
#include <iostream.h>
#include <math.h>
#include <qmessagebox.h>
#include <qstring.h>

Line::Line(int size) {
  square = new Square[size];
}

/* ===========================================
 */
Game :: Game(int w, int h, difficulty diff, int l, int remaining_action_water, int remaining_action_land, int remaining_action_bomb, int lscore, char *pic_dir, KAudio *_audio) {
  DEBUG(cout << "entering game cstr" << endl;)

  audio = _audio;
  strcpy(picDir, pic_dir);
  DEBUG(cout << picDir << endl;)
  level = l;
  score = lscore;
  action = action_water;

  nr_action_land = ADD_NEWGAME_LAND + remaining_action_land;
  nr_action_water = ADD_NEWGAME_WATER + remaining_action_water;
  nr_action_bomb = ADD_NEWGAME_BOMB + remaining_action_bomb;

  gameSize.setWidth(w);
  gameSize.setHeight(h);
  gameDifficulty = diff;

  array = new Line [ gameSize.height() ] ( gameSize.width() );

  listBonusSprite.setAutoDelete(true);
  listEnemySprite.setAutoDelete(true);

  char s1[255], s2[255];

  DEBUG(cout << "pic Dir for game : " << picDir << endl;)
  for (spriteType i = player; i <= penguin; i += 1 ) {
    strcpy( s1, picDir);
    strcat( s1, img_sprite_data[i]);
    strcpy( s2, picDir);
    strcat( s2, img_sprite_mask[i]);
    pixmapSequence[i] = new QwSpritePixmapSequence( s1, s2, nr_rots[i]);
  }
  generateGame();
}

Game::~Game() {
  DEBUG(cout << "entering Game destructor" << endl;)

  for (int i=0; i<gameSize.height(); i++)
    delete [](array[i].square);
  delete []array;
  delete penguinSprite;
  delete playerSprite;
  delete targetSprite;

  listBonusSprite.clear();
  listEnemySprite.clear();

  delete scoreQwTextSprite;
  delete actionQwTextSprite;
  delete levelQwTextSprite;

  for (spriteType i = player; i <= penguin; i += 1 )
    delete pixmapSequence[i];

  gameState = running;

  DEBUG(cout << "leaving Game destructor" << endl;)
}

/* =====================================
 */
void Game::generateGame() {
  int x, y;

  // the difficulty

  switch (gameDifficulty) {
  case easy :
    nr_enemy = NB_SPRITES_EASY; nr_bonus = NB_BONUS_EASY; break;
  case normal :
    nr_enemy = NB_SPRITES_NORMAL; nr_bonus = NB_BONUS_NORMAL; break;
  case hard :
    nr_enemy = NB_SPRITES_HARD; nr_bonus = NB_BONUS_HARD; break;
  }

  nr_enemy += level-1;
  nr_bonus += 1-level;
  if (nr_bonus < 2) nr_bonus = 2;

  // generate the sprites in the score zone
  scoreQwTextSprite = new QwTextSprite( "", QFont("times", 18) );
  actionQwTextSprite = new QwTextSprite("", QFont("times", 18));
  levelQwTextSprite = new QwTextSprite("", QFont("times", 18));

  // generate the whole game board
  for (int w=0; w<gameSize.width(); w++)
    for (int h=0; h<gameSize.height(); h++) {
      // generate a number between 1 and 100
      if ( RAND_A_B(1,100) > PERCENT_OF_LAND+level )
	array[h].square[w].background = water;
      else
	array[h].square[w].background = land; 	
      }

// generate player position on the bottom line
// we must ensure that there is a way to reach the target (!?)
  {
  x =  RAND_A_B( 0, gameSize.width() );
  y = gameSize.height()-1;
  QPoint pos(x, y);
  array[y].square[x].background = land; 	
  playerSprite = new SpriteBase(pixmapSequence[player], player, pos);

// generate the target
  targetSprite = new SpriteBase(pixmapSequence[target], target, pos);
  targetSprite->sprite->hide();
  }

// generate the penguin sprite
  {
    x =  RAND_A_B( 0, gameSize.width() );
    y = 0;
    QPoint pos(x, y);
    array[y].square[x].background = land;
    penguinSprite =  new SpriteBase(pixmapSequence[penguin], penguin, pos);
  }

// generate the bonus sprites
  for (int i=0; i<nr_bonus; i++) {
    do {
    x =  RAND_A_B( 0, gameSize.width() );
    y =  RAND_A_B( 0, gameSize.height() );
    } while ( isOccupied(x, y) || array[y].square[x].background != land);

    QPoint pos(x, y);
    spriteType t;

    switch ( RAND_A_B( 1, 3) ) {
    case 1 : t = bonus1; break;
    case 2 : t = bonus2; break;
    case 3 : t = bonus3; break;
    }

    listBonusSprite.append(new SpriteBase(pixmapSequence[t], t, pos));
  }

  // generate the enemy sprites
  // 10 % of orange
  // 40 % of yellow
  // 50 % of blue
  // all are at least 5 squares away from the player
  // at least one orange must be generated
  do {
      x =  (int) RAND_A_B( 0, gameSize.width() );
      y =  (int) RAND_A_B( 0, gameSize.height() - 5 );
  } while ( isOccupied(x, y) || array[y].square[x].background != land);

  QPoint pos(x, y);
  spriteType t = enemyOrange;

  listEnemySprite.append(new SpriteBase(pixmapSequence[t], t, pos));

  for (int i=0; i<nr_enemy; i++) {
    do {
      x =  (int) RAND_A_B( 0, gameSize.width() );
      y =  (int) RAND_A_B( 0, gameSize.height() - 5 );
    } while ( isOccupied(x, y) || array[y].square[x].background != land);

    QPoint pos(x, y);
    spriteType t;

    int r = RAND_A_B(1, 10);
    if ( r <= 5 ) t = enemyBlue;
    if ( r > 5 && r <= 9 ) t = enemyYellow;
    if ( r > 9 ) t = enemyOrange;

    listEnemySprite.append(new SpriteBase(pixmapSequence[t], t, pos));
  }
}

/* ==========================================
 * TRUE if there is already
 * something on it
 */
bool Game::isOccupied(int x, int y) {
  if ( playerSprite->position.x() == x && playerSprite->position.y() == y )
    return true;
  if ( penguinSprite->position.x() == x && penguinSprite->position.y() == y )
    return true;

  for (int i=0; i< (int)listBonusSprite.count(); i++)
    if (listBonusSprite.at(i)->position.x() == x &&  listBonusSprite.at(i)->position.y() == y )
      return true;

  for (int i=0; i< (int)listEnemySprite.count(); i++)
    if (listEnemySprite.at(i)->position.x() == x &&  listEnemySprite.at(i)->position.y() == y )
      return true;

  return false;
}

/* ===========================================
 */
bool Game::isNearPlayer(int x, int y) {
  if ( abs(playerSprite->position.x() - x) <=1 &&
       abs(playerSprite->position.y() - y) <=1 )
    return true;
  else
    return false;
}

/* ===========================================
 */
void Game::makeListOfPossibleMoves(QList<QPoint> *list, int x, int y) {
  for (int dx=-1; dx <=1 ; dx++)
    for (int dy=-1; dy <= 1; dy++) {
      if (x+dx >= 0 && x+dx < gameSize.width() &&
	  y+dy >= 0 && y+dy < gameSize.height() &&
	  ! isOccupied(x+dx, y+dy) && (array[y+dy].square[x+dx].background == land ||
				       array[y+dy].square[x+dx].background == bomb ) )
	list->append(new QPoint(x+dx, y+dy));
    }
}

/*
 */
void Game::cleanListOfPossibleMoves(QList<QPoint> *list) {
  for (int i=0; i<list->count(); i++)
    delete list->at(i);
}

/* -------------------------------------------------------
 */
bool Game::playerMove(int dx, int dy) {
  int x, y;

  x = playerSprite->position.x();
  y = playerSprite->position.y();

  if ( dx==0 && dy==0 )
    return false;

  if ( x + dx >= 0 && x + dx < gameSize.width() )
    x += dx;

  if ( y + dy >= 0 && y + dy < gameSize.height() )
    y += dy;

  if ( x ==  playerSprite->position.x() &&
       y == playerSprite->position.y() )
    return false;

  // Can't go into water
  if (array[y].square[x].background == water) {
    return false;
  }

  playerSprite->position.setX(x);
  playerSprite->position.setY(y);

  // walked on a bomb
  if (array[y].square[x].background == bomb) {
    gameOver();
    return true;
  }

  return true;
}

/* -------------------------------------
 */
void Game::targetMove(int dx, int dy) {
  int x, y;

  x = playerSprite->position.x();
  y = playerSprite->position.y();

  if ( dx==0 && dy==0 )
    return;

  if ( x + dx >= 0 && x + dx < gameSize.width() )
    x += dx;

  if ( y + dy >= 0 && y + dy < gameSize.height() )
    y += dy;

  targetSprite->position.setX(x);
  targetSprite->position.setY(y);
}

/* =====================================
 */
void Game::toggleTargetSprite() {
  if (targetSprite->sprite->visible())
    targetSprite->sprite->hide();
  else {
    targetSprite->position.setX( playerSprite->position.x() );
    targetSprite->position.setY( playerSprite->position.y() );
    targetSprite->sprite->show();
  }
}

/* ======================================
 */
void Game::setActionMode(typeAction act) {
  action = act;
}

typeAction Game::getActionMode() {
  return action;
}

bool Game::doAction() {
  switch (getActionMode()) {
  case action_water :
      if (!isOccupied(targetSprite->position.x(), targetSprite->position.y()) &&
	  array[targetSprite->position.y()].square[targetSprite->position.x()].background != water &&
	  nr_action_water > 0 ) {
      array[targetSprite->position.y()].square[targetSprite->position.x()].background = water;
      nr_action_water--;
      return true;
    }
    break;
  case action_land :
    if (!isOccupied(targetSprite->position.x(), targetSprite->position.y()) &&
      array[targetSprite->position.y()].square[targetSprite->position.x()].background != land &&
	nr_action_land > 0 ) {
      array[targetSprite->position.y()].square[targetSprite->position.x()].background = land;
      nr_action_land--;
      return true;
    }
    break;
  case action_bomb :
    if (!isOccupied(targetSprite->position.x(), targetSprite->position.y()) &&
      array[targetSprite->position.y()].square[targetSprite->position.x()].background == land &&
	nr_action_bomb > 0 ) {
      array[targetSprite->position.y()].square[targetSprite->position.x()].background = bomb;
      nr_action_bomb--;
      return true;
    }
    break;
  }

  return false;
}

/* ================================================
 * Where the enemy's IA is .... not so intelligent.
 *
 * collision detection is not processed here
 */
void Game::enemyTurn() {
DEBUG(cout << "+enemyTurn" << endl;)
  for (int i=0; i<listEnemySprite.count(); i++) {

    SpriteBase * s;
    s = listEnemySprite.at(i);
    switch ( s->getSpriteType() ) {
    case enemyBlue : { // move randomly, sometimes (1/3) don't move
      if (RAND_A_B(1,3) == 1) break; // decide not to move
      if ( isNearPlayer(s->position.x(), s->position.y() ) ) {
	s->position.setX( playerSprite->position.x() );
	s->position.setY( playerSprite->position.y() );
	break; // go over the player if possible
      }
      QList<QPoint> listOfPossibleMoves;
      makeListOfPossibleMoves(&listOfPossibleMoves, s->position.x(), s->position.y());
      if ( listOfPossibleMoves.count() > 0 ) {
	int j = RAND_A_B( 0, listOfPossibleMoves.count() );
	s->position.setX( listOfPossibleMoves.at(j)->x() );
	s->position.setY( listOfPossibleMoves.at(j)->y() );
      }
      cleanListOfPossibleMoves(&listOfPossibleMoves);
      jumpOnBomb(s);
      break;
    }
    case enemyYellow : { // move randomly except 15% of time toward the player
       if ( isNearPlayer(s->position.x(), s->position.y() ) ) {
	s->position.setX( playerSprite->position.x() );
	s->position.setY( playerSprite->position.y() );
	break; // go over the player if possible
      }

      QList<QPoint> listOfPossibleMoves;
      makeListOfPossibleMoves(&listOfPossibleMoves, s->position.x(), s->position.y());

      if ( listOfPossibleMoves.count() > 0 ) {
	if (RAND_A_B(1, 100) > 15) { // move in a random manner
	  int j = RAND_A_B( 0, listOfPossibleMoves.count() );
	  s->position.setX( listOfPossibleMoves.at(j)->x() );
	  s->position.setY( listOfPossibleMoves.at(j)->y() );
	} else {
	  int best = 0;
	  float dist = 1000000.0;
	  QPoint point;
	  for (int j = 0; j<listOfPossibleMoves.count(); j++) { // find a move that closes to player
	    point = *(listOfPossibleMoves.at(j));
	    if ( dist >= sqrt( pow( (point.x()- playerSprite->position.x()), 2.0 )
			       + pow( (point.y()- playerSprite->position.y()), 2.0 )) ) {
	      dist = sqrt( pow( (point.x()- playerSprite->position.x()), 2.0 )
			   + pow( (point.y()- playerSprite->position.y()), 2.0 ));
	      best = j;
	    }
	  }
	  s->position.setX( listOfPossibleMoves.at(best)->x() );
	  s->position.setY( listOfPossibleMoves.at(best)->y() );
	}
      }
      cleanListOfPossibleMoves(&listOfPossibleMoves);
      jumpOnBomb(s);
      break;
    }

    case enemyOrange : { // go toward the player except 10% random
      if ( isNearPlayer(s->position.x(), s->position.y() ) ) {
	s->position.setX( playerSprite->position.x() );
	s->position.setY( playerSprite->position.y() );
	break; // go over the player if possible
      }

      QList<QPoint> listOfPossibleMoves;
      makeListOfPossibleMoves(&listOfPossibleMoves, s->position.x(), s->position.y());

      if ( listOfPossibleMoves.count() > 0 ) {
	if (RAND_A_B(1, 100) > 90) { // move in a random manner
	  int j = RAND_A_B( 0, listOfPossibleMoves.count() );
	  s->position.setX( listOfPossibleMoves.at(j)->x() );
	  s->position.setY( listOfPossibleMoves.at(j)->y() );
	} else {
	  int best = 0;
	  float dist = 1000000.0;
	  QPoint point;
	  for (int j = 0; j<listOfPossibleMoves.count(); j++) { // find a move that closes to player
	    point = *(listOfPossibleMoves.at(j));
	    if ( dist >= sqrt( pow( (point.x()- playerSprite->position.x()), 2.0 )
			       + pow( (point.y()- playerSprite->position.y()), 2.0 )) ) {
	      dist = sqrt( pow( (point.x()- playerSprite->position.x()), 2.0 )
			   + pow( (point.y()- playerSprite->position.y()), 2.0 ));
	      best = j;
	    }
	  }
	  s->position.setX( listOfPossibleMoves.at(best)->x() );
	  s->position.setY( listOfPossibleMoves.at(best)->y() );
	}
      }
      cleanListOfPossibleMoves(&listOfPossibleMoves);
      jumpOnBomb(s);
      break;
    }
    }
  }
DEBUG(cout << "-enemyTurn" << endl;)
}

/* ============================================
 */
bool Game::jumpOnBomb(SpriteBase *s) {
  // walked on a bomb
  DEBUG(cout << "entering Game::jumpOnBomb" << endl;)
  if (array[s->position.y()].square[s->position.x()].background == bomb) {
    array[s->position.y()].square[s->position.x()].background = water;
    listEnemySprite.remove(s);
    return true;
  }
  DEBUG(cout << "no bomb jump" << endl;)
  return false;
}

/* ============================================
 */
void Game::detectCollisionPlayerMove() {
  // with a bonus ?
  for (int i=0; i<listBonusSprite.count(); i++)
    if ( playerSprite->position.x() == listBonusSprite.at(i)->position.x() &&
	 playerSprite->position.y() == listBonusSprite.at(i)->position.y()) {
      switch (listBonusSprite.at(i)->getSpriteType()) {
      case bonus1 :
	score += ADD_SCORE_BONUS1 ;
	nr_action_water += ADD_ACTION_BONUS1;
	nr_action_land += ADD_ACTION_BONUS1;
	nr_action_bomb += ADD_ACTION_BOMB1;
	break;
      case bonus2 :
	score += ADD_SCORE_BONUS2 ;
	nr_action_water += ADD_ACTION_BONUS2;
	nr_action_land += ADD_ACTION_BONUS2;
	nr_action_bomb += ADD_ACTION_BOMB2;
	break;
      case bonus3 :
	score += ADD_SCORE_BONUS3;
	nr_action_water += ADD_ACTION_BONUS3;
	nr_action_land += ADD_ACTION_BONUS3;
	nr_action_bomb += ADD_ACTION_BOMB3;
	break;
      }
      listBonusSprite.remove(i);
    }
  // with an enemy ?
  for (int i=0; i<listEnemySprite.count(); i++)
    if ( playerSprite->position.x() == listEnemySprite.at(i)->position.x() &&
	 playerSprite->position.y() == listEnemySprite.at(i)->position.y() ) {
      gameOver();
      return;
    }
  // with the penguin ?
  if ( playerSprite->position.x() == penguinSprite->position.x() &&
       playerSprite->position.y() == penguinSprite->position.y() ) {
    gameState = end;
  }
}

/* ============================================
 */
void Game::detectCollisionEnemyMove() {
  for (int i=0; i<listEnemySprite.count(); i++)
    if ( playerSprite->position.x() == listEnemySprite.at(i)->position.x() &&
	 playerSprite->position.y() == listEnemySprite.at(i)->position.y() ) {
      gameOver();
      break;
    }
}

/* ============================================
 */
void Game::gameOver() {
  cout << " ---------------- G A M E  O V E R ---------------" << endl;
  QString s;
  s = picDir;
  s = s + "./sounds/lost.wav";
  cout << "play " << s << endl;
//  audio.stop();
  if (audio->serverStatus() != 0)
     cerr << "Failed contacting audio server\n";
  audio->play(s);
//  audio.sync();
  gameState = over;
}





