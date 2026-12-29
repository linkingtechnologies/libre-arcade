/***************************************************************************
                          main.cpp  -  description                              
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

#include "katchit.h"
 
int main(int argc, char* argv[]) { 
  KApplication a(argc,argv,"katchit");  
  
  Katchit* katchit = new Katchit;
  a.setMainWidget(katchit);
  katchit->show();  
  return a.exec();
}


