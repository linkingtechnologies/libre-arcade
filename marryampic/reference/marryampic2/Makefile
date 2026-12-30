#
# Marryampic II - Makefile
#
# By Marc Le Douarain - 29 December 2002
#
# Last update 2st January 2009
#

PREFIX_PATH=/usr

CFLAGS := $(shell sdl-config --cflags)

CFLAGS += -DPREFIX_PATH_GAME=\"$(PREFIX_PATH)/share/games/marryampic2/\"

# uncomment if your SDL_image can display IFF ILBM 24bits pictures
CFLAGS += -DILBM_24BITS_SUPPORT

LDFLAGS := $(shell sdl-config --libs)
LDFLAGS += -lSDL_image -lSDL_mixer

all: marryampic2


marryampic2: marryampic2.o load_aiff.o my_load_sound.o SFont.o
	gcc -o $@ marryampic2.o $(LDFLAGS) load_aiff.o my_load_sound.o SFont.o

marryampic2.o: marryampic2.cpp
	gcc -c $< -o $@ $(CFLAGS)
load_aiff.o: load_aiff.c
	gcc -c $< -o $@ $(CFLAGS)
my_load_sound.o: my_load_sound.c
	gcc -c $< -o $@ $(CFLAGS)
SFont.o: SFont.c
	gcc -c $< -o $@ $(CFLAGS)


clean:
	rm -f *.o
	rm -f .marryampic2_prefs

dist: clean
	(cd ..;rm -f marryampic2.zip;zip -r marryampic2.zip marryampic2/*)

install: all
	cp marryampic2 $(PREFIX_PATH)/games
	-mkdir $(PREFIX_PATH)/share/games/marryampic2
	-mkdir $(PREFIX_PATH)/share/games/marryampic2/datas
	cp datas/* $(PREFIX_PATH)/share/games/marryampic2/datas
	-mkdir $(PREFIX_PATH)/share/games/marryampic2/cards
	cp cards/* $(PREFIX_PATH)/share/games/marryampic2/cards
	cp po/fr.mo $(PREFIX_PATH)/share/locale/fr/LC_MESSAGES/marryampic2.mo
	
	