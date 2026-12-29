#ifndef _TEST_SPRITE_H
#define _TEST_SPRITE_H

#include "QwSpriteField.h"        

#include <qapplication.h>
#include <qmainwindow.h>
#include <qtimer.h>

#include <stdlib.h>
#include <stdio.h> 
#include <iostream.h>         

class MainWidget : public QMainWindow {
  Q_OBJECT

 public:
  MainWidget(char*, char*, int);
  QwImageSpriteField * spriteField;
  QwSpritePixmapSequence * pixmapSequence;
  QwSprite * sprite;
  QwSpriteFieldView * view;
  QTimer * timer;
  
 private:
  int numberOfImages;

  public slots:
    void animate();            

};
                                              
#endif /* _TEST_SPRITE_H */
