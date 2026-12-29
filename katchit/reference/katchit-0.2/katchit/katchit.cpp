/***************************************************************************
                          katchit.cpp  -  description                              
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

/****************************************************************
**
** 	Main File for katchit application
**
****************************************************************/

#include "katchit.h"
#include "board.h"
#include "resources.h"
#include <qmessagebox.h>
#include <qimage.h>
#include <qevent.h>
#include <time.h>
#include <stdlib.h>
#include <kapp.h>

/* ------------------------------------------
 *     (1) keyboard event -> animate player
 *     (2) scroll the board if necessary
 *     (3) animate the sprites and detect the collisions
 * ------------------------------------------
 */
Katchit::Katchit() : Board() {
  { time_t t; srand(time(&t)); }

  audio = new KAudio();
  if (audio->serverStatus() != 0 )
     cerr << "Failed contacting audio server\n";

  game = NULL;
  menuBuild();
  level = 1;
  score = remaining_action_water = remaining_action_land = remaining_action_bomb = 0;

  // Setup the default options
  changeDifficulty2();
  changeViewSize2();
  changeBoardSize1();
  changeAnimateSpeed2();

  // Test the installation first : try to find the images & sprites
  // 1) the sprite directory is a subdirectory of the current one
  // 2) or the sprite directory is in KDEDIR/katchit/sprite

  QImage image;
  char name[255];
  char _picDir[255];

  strcpy( name, kapp->kde_datadir() );
  strcat( name, "/katchit/");
  strcpy( _picDir, name );
  strcat( name, BG_LAND );

  if (image.load(BG_LAND) == TRUE) {
    strcpy(picDir, "");
  } else if (image.load(name)  == TRUE ) {
    strcpy(picDir, _picDir);
  } else {
      printf("init image failed :: check the installation or setup KDEDIR\n");
      quit();
    }

  newGame();
  QMessageBox::information( NULL, "Katchit", basicPresentation);
}

Katchit::~Katchit() {
  DEBUG(cout << "entering Katchit::~Katchit " << endl;)

  delete audio;

  timerAnimateSprites->stop();

  if ( game != NULL )
    delete game;

  DEBUG(cout << "leaving Katchit::~Katchit " << endl;)
}

/* ====================================================
 *  SPACE -> show the target on the player or hides it
 *  KPD   -> the player places the target
 *  ENTER -> change the action
 *  0 or INSERT    -> do the action
 * ====================================================
 */
void Katchit::keyPressEvent(QKeyEvent *e) {
  int dx=0;
  int dy=0;

DEBUG(cout << "in Katchit::keyPressEvent" << endl;)
 if (game->gameState == over || game->gameState == end || pendingAnimation)
   return;

  switch (e->key()) {
  case Key_P : break;
  case Key_Enter :
  case Key_Return :
    game->setActionMode( (typeAction) ((game->getActionMode()+1) % (action_bomb+1) ) );
    setBackgroundImage();
    allSpriteMove();
    return;
  case Key_Space :
  case Key_Plus :
    game->toggleTargetSprite();
    allSpriteMove();
    return;
  case Key_0 :
  case Key_Insert :
    if ( ! game->targetSprite->sprite->visible() ) return;
    if (game->doAction()) {
      setBackgroundImage();
      allSpriteMove();
    }
    return;
  case Key_1 :
  case Key_End : dx=-1; dy=1; break;
  case Key_2 :
  case Key_Down : dx=0; dy=1; break;
  case Key_3 :
  case Key_PageDown : dx=1; dy=1; break;
  case Key_4 :
  case Key_Left : dx=-1; dy=0; break;
  case Key_5 : dx=0; dy=0; break;
  case Key_6 :
  case Key_Right : dx=1; dy=0;break;
  case Key_7 :
  case Key_Home : dx=-1; dy=-1; break;
  case Key_8 :
  case Key_Up : dx=0; dy=-1; break;
  case Key_9 :
  case Key_PageUp : dx=1; dy=-1; break;
  default : e->ignore(); return;
 }

  if (game->targetSprite->sprite->visible()) {
    game->targetMove(dx, dy);
  } else {
    if (game->playerMove(dx, dy)) {
      scrollView();
      game->detectCollisionPlayerMove();
      if (checkGameState()) return;
      game->enemyTurn();
      game->detectCollisionEnemyMove();
      if (checkGameState()) return;
    }
  }

  allSpriteMove();
}

/* =========================================
 */
bool Katchit::checkGameState() {
  if (game->gameState == over) {
    remaining_action_water = 0;
    remaining_action_land =  0;
    remaining_action_bomb =  0;
    score = 0;
    level = 1;
    allSpriteMove();
    QMessageBox::information( NULL, "Katchit", "Game over !\nstart a new game");
    startNewGame();
    return true;
  }

  if (game->gameState == end) {
    level++;
    remaining_action_water = game->nr_action_water;
    remaining_action_land =  game->nr_action_land;
    remaining_action_bomb =  game->nr_action_bomb;
    score = game->score;
    allSpriteMove();
    QMessageBox::information( NULL, "Katchit", "Linux Penguin !");
    newGame();
    return true;
  }
  return false;
}

/* =========================================
 */
void Katchit::startNewGame() {
  game = NULL;
  level = 1;
  score = remaining_action_water = remaining_action_land = remaining_action_bomb = 0;
  newGame();
}

/* =========================================
 */
void Katchit::newGame() {
  cout << endl << "entering Katchit::new game " << endl;

  timerAnimateSprites->stop();
  timerSmoothScroll->stop();
  qApp->processEvents(); // to avoid seg fault ?
  // Game init
  if ( game != NULL )
    delete game;

  game = new Game(boardWidth, boardHeight, diff, level, remaining_action_water, remaining_action_land, remaining_action_bomb, score, picDir, audio);

  strcpy(Board::picDir, picDir);
  // give Board a ptr to game for it to be able to display all the stuff
  Board::setGame(game);

  cout << "leaving Katchit::new game " << endl;
}

/* =========================================
 */
void Katchit::quit()
{
  qApp->quit(); // this does not work
  exit(1);
}








