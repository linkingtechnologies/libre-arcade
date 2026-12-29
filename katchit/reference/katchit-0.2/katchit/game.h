/***************************************************************************
                          game.h  -  description                              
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


#ifndef GAME_H
#define GAME_H


/**
  *@author Pascal Georges
  */

#include "spritebase.h"
#include "spritefield.h"
#include "resources.h"
#include <qsize.h>
#include <qpoint.h>
#include <qarray.h>
#include <qlist.h>
#include <kaudio.h>

#define NB_SPRITES_EASY 5
#define NB_BONUS_EASY 5
#define NB_SPRITES_NORMAL 10
#define NB_BONUS_NORMAL 3
#define NB_SPRITES_HARD 15
#define NB_BONUS_HARD 1

#define ADD_SCORE_BONUS1 100
#define ADD_SCORE_BONUS2 200
#define ADD_SCORE_BONUS3 400
#define ADD_NEWGAME_WATER 3
#define ADD_NEWGAME_LAND 3
#define ADD_NEWGAME_BOMB 1
#define ADD_ACTION_BONUS1 1
#define ADD_ACTION_BONUS2 3
#define ADD_ACTION_BONUS3 5
#define ADD_ACTION_BOMB1 1
#define ADD_ACTION_BOMB2 1
#define ADD_ACTION_BOMB3 2

#define PERCENT_OF_LAND 65

class Square {
  public :
    QPoint position;
  backgroundType background;
  spriteType sprite;
};

class Line {
 public:
  Line(int size);
  Square * square;
};

class Game {
 public:
  Game(int w, int h, difficulty diff, int l, int remaining_action_water, int remaining_action_land, int remaining_action_bomb, int lscore, char *pic_dir, KAudio *_audio);
  ~Game();

  void generateGame();
  bool playerMove(int dx, int dy);
  void targetMove(int dx, int dy);
  void toggleTargetSprite();
  void setActionMode(typeAction act);
  bool doAction();
  void enemyTurn();
  void detectCollisionPlayerMove();
  void detectCollisionEnemyMove();
  void gameOver();

  int level;
  typeAction getActionMode();
  Line * array;
  SpriteBase *playerSprite, *penguinSprite;
  QList<SpriteBase> listBonusSprite;
  QList<SpriteBase> listEnemySprite;
  QwTextSprite *scoreQwTextSprite, *levelQwTextSprite;
  QwTextSprite *actionQwTextSprite;
  SpriteBase *targetSprite;
  QSize gameSize;
  QwSpritePixmapSequence *pixmapSequence[NB_SPRITES_SEQUENCES];
  int score, nr_action_land, nr_action_water, nr_action_bomb;
  gameStateType gameState;

 private:
  KAudio *audio;
  typeAction action;
  difficulty gameDifficulty;
  int nr_enemy, nr_bonus;
  bool isOccupied(int x, int y);
  bool isNearPlayer(int x, int y);
  void makeListOfPossibleMoves(QList<QPoint> *list, int x, int y);
  void cleanListOfPossibleMoves(QList<QPoint> *list);
  bool jumpOnBomb(SpriteBase *s);	
  char picDir[255];

  int nr_rots[] = { 32, 32, 32, 32,
		    32, 32, 32 ,32, 32 };

  char *img_sprite_data[] = { "pics/player/player%d.ppm" ,
			      "pics/target/target%d.ppm" ,
			      "pics/enemyblue/blue%d.ppm",
			      "pics/enemyyellow/yellow%d.ppm",
			      "pics/enemyorange/orange%d.ppm",
			      "pics/bonus1/bonus1%d.ppm",
			      "pics/bonus2/bonus2%d.ppm",
			      "pics/bonus3/bonus3%d.ppm",
			      "pics/penguin/penguin%d.ppm" };

  char *img_sprite_mask[] = { "pics/player/player%d.pbm" ,
			      "pics/target/target%d.pbm" ,
			      "pics/enemyblue/blue%d.pbm",
			      "pics/enemyyellow/yellow%d.pbm",
			      "pics/enemyorange/orange%d.pbm",
			      "pics/bonus1/bonus1%d.pbm",
			      "pics/bonus2/bonus2%d.pbm",
			      "pics/bonus3/bonus3%d.pbm",
			      "pics/penguin/penguin%d.pbm" };
};

#endif

