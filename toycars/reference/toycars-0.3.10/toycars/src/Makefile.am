SUBDIRS = glf MyFisix Scoobie tinyxml

bin_PROGRAMS = toycars

AM_CXXFLAGS = -Wall @SDL_CFLAGS@ @GL_CFLAGS@ @GLU_CFLAGS@ @FMOD_CFLAGS@
AM_CPPFLAGS = -I $(top_srcdir)/toycars/src/glf -I $(top_srcdir)/toycars/src/MyFisix -I $(top_srcdir)/toycars/src/Scoobie -I $(top_srcdir)/toycars/src/tinyxml -I/usr/include/fmodex

toycars_SOURCES = CarGame.cpp RobotPlayer.cpp Player.cpp Wheel.cpp Kaboom.cpp PlayerBomb.cpp WheelSprite.cpp Minimap.cpp Startline.cpp main.cpp NeedleImage.cpp ToyCar.cpp PacejkaCurve.cpp Vehicle.cpp Menu.cpp TcPreferences.cpp HotPotatoGame.cpp KnockOutGame.cpp TrackEditor.cpp RobotHotPotatoPlayer.cpp StartLight.cpp Controllers.cpp Tileset.cpp StaticImage.cpp

noinst_HEADERS = CarGame.h Minimap.h PlayerBomb.h ToyCar.h GameConstants.h NeedleImage.h Rectangle.h Vehicle.h GetSeconds.h PacejkaCurve.h Wheel.h Kaboom.h RobotPlayer.h Player.h Startline.h WheelSprite.h Menu.h TcPreferences.h HotPotatoGame.h KnockOutGame.h TrackEditor.h main.h PathLine.h RobotHotPotatoPlayer.h StartLight.h Controllers.h Tileset.h StaticImage.h

toycars_LDADD   =                 \
        ./glf/libglf.a            \
        ./MyFisix/libmyfisix.a    \
        ./Scoobie/libscoobie.a    \
        ./tinyxml/libtinyxml.a    \
        @SDL_LIBS@ @GL_LIBS@ @GLU_LIBS@ @FMOD_LIBS@ @WIN_LIBS@

#toycars_LDFLAGS = @SDL_LIBS@ @GL_LIBS@ @GLU_LIBS@ @FMOD_LIBS@
