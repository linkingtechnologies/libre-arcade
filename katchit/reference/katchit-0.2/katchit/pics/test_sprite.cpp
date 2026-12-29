#include "test_sprite.h"

#define BACKGROUND "bg_normal.ppm"
#define W 300
#define H 250
 
MainWidget::MainWidget (char * spriteFileName, char * maskFileName, int count) : QMainWindow(0, "Test sprite") {

  numberOfImages = count;
  QwImageSpriteField * spriteField = new QwImageSpriteField( BACKGROUND, W, H );
  setFixedSize(W, H);
  QwSpritePixmapSequence * pixmapSequence = new QwSpritePixmapSequence(spriteFileName, maskFileName, numberOfImages);
  cout << spriteFileName << " "<< maskFileName << " " << numberOfImages << endl;

  view =  new QwSpriteFieldView( spriteField, this );
  setCentralWidget( view );     

  sprite = new QwSprite(pixmapSequence);
  sprite->moveTo((int) W/2,(int) H/2 );
  sprite->frame(1);      
  timer = new QTimer();
  connect( timer, SIGNAL(timeout()), this, SLOT(animate()));
  timer->start(100, FALSE);
}     

void MainWidget::animate() {
   sprite->frame( (sprite->frame()+1) % numberOfImages ); 
   view->update();
}

/* -------------------------------------------------------
        The Main function
   -------------------------------------------------------
 */
int main( int argc, char **argv )
{
  char spriteFileName[255];
  char maskFileName[255];
  int count = 1;

  MainWidget * mainWidget;
  // Parse the command line
  if (argc != 3) {
    printf("Usage : \n\ttest_sprite spriteName numberOfImages\n");
    exit(0);
  }

  strcpy( spriteFileName, argv[1] );
  strcpy( maskFileName, argv[1] );

  strcat( spriteFileName, "%d.ppm" );
  strcat( maskFileName, "%d.pbm" );

  count = (int) strtol(argv[2], NULL, 10);
 
  QApplication application( argc, argv );

  mainWidget = new MainWidget( spriteFileName, maskFileName, count);

  application.setMainWidget( mainWidget );
  mainWidget->show();

  return application.exec();
}                                  
