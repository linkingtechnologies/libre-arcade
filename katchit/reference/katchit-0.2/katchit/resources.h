/***************************************************************************
                          resources.h  -  description                              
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

#ifndef _RESOURCES_H
#define _RESOURCES_H

#define BG_LAND "pics/bg_normal.ppm"
#define BG_WATER "pics/bg_water.pnm"
#define BG_BOMB "pics/bg_bomb.ppm"
#define BG_SCORE  "pics/bg_score.ppm"

#define ACTION_WATER "pics/others/action_water.pnm"
#define ACTION_LAND  "pics/others/action_land.pnm"
#define ACTION_BOMB  "pics/others/action_bomb.pnm"

#define RAND_A_B(a,b) ( a + (int) ( ((float) b)*rand()/(RAND_MAX+1.0)) )

const int ScoreZoneHeight = 32;

enum difficulty { easy, normal, hard };
enum backgroundType {land, water, bomb};
enum typeAction { action_water, action_land, action_bomb };
enum gameStateType { running, over, end };

#define DEBUG 0

#if DEBUG
#define DEBUG(X) X
#else
#define DEBUG(X)
#endif

// DO CHANGE BOTH BELOW OR SEG FAULT
#define NB_SPRITES_SEQUENCES 9
enum spriteType {player, target, enemyBlue, enemyYellow, enemyOrange, bonus1, bonus2, bonus3, penguin};

#endif /* _RESOURCES_H */


