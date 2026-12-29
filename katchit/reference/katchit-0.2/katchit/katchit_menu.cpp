/***************************************************************************
                          katchit_menu.cpp  -  description                              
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

/****************************************************************
**
** Menus for katchit application
**
****************************************************************/

#include "katchit.h"
#include "resources.h"
#include <qmessagebox.h>
#include <qimage.h>
#include <kapp.h>
#include <klocale.h>

/* ---------------------------
 */
void Katchit::menuBuild()
{
  // The menu
  menu = this->menuBar();

  QPopupMenu* file = new QPopupMenu();
  file->insertItem("&New game", this, SLOT(startNewGame()), CTRL+Key_N);
  file->insertSeparator();
  file->insertItem("&Quit", this, SLOT(quit()), CTRL+Key_Q);
  menu->insertItem("&Game", file);

  difficultyMenu = new QPopupMenu();
  CHECK_PTR( difficultyMenu );
  difficultyMenu->insertItem("easy", this, SLOT( changeDifficulty1() ));
  difficultyMenu->insertItem("normal", this, SLOT( changeDifficulty2() ));
  difficultyMenu->insertItem("hard", this, SLOT( changeDifficulty3() ));

  viewSize = new QPopupMenu;
  CHECK_PTR( viewSize );
  viewSize->insertItem("10x8", this, SLOT( changeViewSize1() ));
  viewSize->insertItem("15x12", this, SLOT( changeViewSize2() ));
  viewSize->insertItem("20x16", this, SLOT( changeViewSize3() ));
  viewSize->setCheckable(TRUE);

  boardSize = new QPopupMenu();
  CHECK_PTR( boardSize );
  boardSize->insertItem("20x20", this, SLOT( changeBoardSize1() ));
  boardSize->insertItem("20x30", this, SLOT( changeBoardSize2() ));
  boardSize->insertItem("20x40", this, SLOT( changeBoardSize3() ));
  boardSize->insertItem("50x50", this, SLOT( changeBoardSize4() ));
  boardSize->insertItem("100x100", this, SLOT( changeBoardSize5() ));
  boardSize->setCheckable(TRUE);

  speedMenu = new QPopupMenu;
  CHECK_PTR( speedMenu );
  speedMenu->insertItem("slow", this, SLOT( changeAnimateSpeed1() ));
  speedMenu->insertItem("normal", this, SLOT( changeAnimateSpeed2() ));
  speedMenu->insertItem("fast", this, SLOT( changeAnimateSpeed3() ));
  speedMenu->insertItem("very fast", this, SLOT( changeAnimateSpeed4() ));
  speedMenu->setCheckable(TRUE);

  options = new QPopupMenu();
  options->insertItem( "&difficulty", difficultyMenu, CTRL+Key_D );
  options->insertItem( "&view size", viewSize, CTRL+Key_V );
  options->insertItem( "&board size", boardSize, CTRL+Key_B );
  options->insertItem( "&Animation", speedMenu, CTRL+Key_A );

  menu->insertItem("&Options", options);

  QPopupMenu *helpMenu = new QPopupMenu();
  CHECK_PTR(helpMenu);
  helpMenu->insertItem( "Content", this, SLOT( helpContent() ), Key_F1 );
  helpMenu->insertSeparator();
  helpMenu->insertItem( "About katchit", this, SLOT( aboutKatchit() ) );
  menu->insertItem("&Help", helpMenu);
}

void Katchit::helpContent() {
    kapp->invokeHTMLHelp("", NULL);
}

void Katchit::aboutKatchit() {
  QMessageBox::information( this, "Katchit", "Katchit 0.1\nby Pascal Georges\nHelp and feedback welcome !");
}

void Katchit::changeDifficulty1() {
  diff = easy;
  for (int i=0; i<3; i++)  difficultyMenu->setItemChecked( difficultyMenu->idAt(i), FALSE);
  difficultyMenu->setItemChecked( difficultyMenu->idAt(0), TRUE);
  if (game != NULL) newGame();
}
void Katchit::changeDifficulty2() {
  diff=normal;
  for (int i=0; i<3; i++)  difficultyMenu->setItemChecked( difficultyMenu->idAt(i), FALSE);
  difficultyMenu->setItemChecked( difficultyMenu->idAt(1), TRUE);
  if (game != NULL) newGame();
}
void Katchit::changeDifficulty3() {
  diff = hard;
  for (int i=0; i<3; i++)  difficultyMenu->setItemChecked( difficultyMenu->idAt(i), FALSE);
  difficultyMenu->setItemChecked( difficultyMenu->idAt(2), TRUE);
  if (game != NULL) newGame();
}

void Katchit::changeViewSize1() {
  viewWidth = 10;
  viewHeight = 8;
  for (int i=0; i<3; i++)  viewSize->setItemChecked( viewSize->idAt(i), FALSE);
  viewSize->setItemChecked( viewSize->idAt(0), TRUE);
  if (game != NULL) newGame();
}
void Katchit::changeViewSize2() {
  viewWidth = 15;
  viewHeight = 12;
  for (int i=0; i<3; i++)  viewSize->setItemChecked( viewSize->idAt(i), FALSE);
  viewSize->setItemChecked( viewSize->idAt(1), TRUE);
  if (game != NULL) newGame();
}
void Katchit::changeViewSize3() {
  viewWidth = 20;
  viewHeight = 16;
  for (int i=0; i<3; i++)  viewSize->setItemChecked( viewSize->idAt(i), FALSE);
  viewSize->setItemChecked( viewSize->idAt(2), TRUE);
  if (game != NULL) newGame();
}

void Katchit::changeBoardSize1() {
  boardWidth = 20;
  boardHeight = 20;
  for (int i=0; i<5; i++)  boardSize->setItemChecked( boardSize->idAt(i), FALSE);
  boardSize->setItemChecked( boardSize->idAt(0), TRUE);
  if (game != NULL) newGame();
}
void Katchit::changeBoardSize2() {
  boardWidth = 20;
  boardHeight = 30;
  for (int i=0; i<5; i++)  boardSize->setItemChecked( boardSize->idAt(i), FALSE);
  boardSize->setItemChecked( boardSize->idAt(1), TRUE);
  if (game != NULL) newGame();
}
void Katchit::changeBoardSize3() {
  boardWidth = 20;
  boardHeight = 40;
  for (int i=0; i<5; i++)  boardSize->setItemChecked( boardSize->idAt(i), FALSE);
  boardSize->setItemChecked( boardSize->idAt(2), TRUE);
  if (game != NULL) newGame();
}
void Katchit::changeBoardSize4() {
  boardWidth = 50;
  boardHeight = 50;
  for (int i=0; i<5; i++)  boardSize->setItemChecked( boardSize->idAt(i), FALSE);
  boardSize->setItemChecked( boardSize->idAt(3), TRUE);
  if (game != NULL) newGame();
}
void Katchit::changeBoardSize5() {
  boardWidth = 100;
  boardHeight = 100;
  for (int i=0; i<5; i++)  boardSize->setItemChecked( boardSize->idAt(i), FALSE);
  boardSize->setItemChecked( boardSize->idAt(4), TRUE);
  if (game != NULL) newGame();
}

void Katchit::changeAnimateSpeed1() {
  for (int i=0; i<4; i++)  speedMenu->setItemChecked( speedMenu->idAt(i), FALSE);
  speedMenu->setItemChecked( speedMenu->idAt(0), TRUE);
  setAnimateSpeed(250);
}

void Katchit::changeAnimateSpeed2() {
  for (int i=0; i<4; i++)  speedMenu->setItemChecked( speedMenu->idAt(i), FALSE);
  speedMenu->setItemChecked( speedMenu->idAt(1), TRUE);
    setAnimateSpeed(100);
}

void Katchit::changeAnimateSpeed3() {
  for (int i=0; i<4; i++)  speedMenu->setItemChecked( speedMenu->idAt(i), FALSE);
  speedMenu->setItemChecked( speedMenu->idAt(2), TRUE);
  setAnimateSpeed(50);
}

void Katchit::changeAnimateSpeed4() {
  for (int i=0; i<4; i++)  speedMenu->setItemChecked( speedMenu->idAt(i), FALSE);
  speedMenu->setItemChecked( speedMenu->idAt(3), TRUE);
  setAnimateSpeed(20);
}

