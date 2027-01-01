bin_PROGRAMS = senken
INCLUDES = -I../lib -DPACKAGE_NAME=\"senken\"
senken_SOURCES = callbacks.c client.c interface.c main.c screen.c sdl.c SDL_rotozoom.c sdlwin.c support.c
senken_DEPENDENCIES = ../lib/libsarah.a
senken_LDADD = ../lib/libsarah.a
SUBDIRS = m4  lib server src img games intl po
ACLOCAL_AMFLAGS = -I m4
EXTRA_DIST = config.rpath
EXTRA_DIST = codeset.m4 gettext.m4 glibc21.m4 iconv.m4 isc-posix.m4 lcmessage.m4 lib-ld.m4 lib-link.m4 lib-prefix.m4 progtest.m4
noinst_LIBRARIES = libsarah.a
libsarah_a_SOURCES = function.c heightmap.c landvalue.c map.c map_item.c mapspot.c player.c senkenconfig.c tiles.c  utils.c
pkgdatadir = $(datadir)/@PACKAGE@/img/zone
pkgdata_DATA = commerce.png farm.png farm_slope.png house.png industry.png office.png
EXTRA_DIST = $(pkgdata_DATA)
pkgdatadir = $(datadir)/@PACKAGE@/img/terrain
pkgdata_DATA = \
	sea.png
EXTRA_DIST = $(pkgdata_DATA)

pkgdatadir = $(datadir)/@PACKAGE@/img/road
pkgdata_DATA = \
	road_0.png road_1.png \
	road_end_ne.png road_end_nw.png road_end_se.png road_end_sw.png \
	road_no_ne.png road_no_nw.png road_no___.png road_no_se.png road_no_sw.png \
	road_ne.png road_nw.png road_se.png road_sw.png \
	road_turn_e.png road_turn_n.png road_turn_s.png road_turn_w.png
EXTRA_DIST = $(pkgdata_DATA)
pkgdatadir = $(datadir)/@PACKAGE@/img/power
pkgdata_DATA = \
	nuclear-045.png nuclear-135.png nuclear-225.png nuclear-315.png
EXTRA_DIST = $(pkgdata_DATA)
pkgdatadir = $(datadir)/@PACKAGE@/img
pkgdata_DATA = aboutimg.xpm apartment2.png apartment3.png apartment4.png apartment.png bar.png brothel.png coal.png conveniencestore.png dessert_pattern.png dump_empty.png dump_full.png factory2.png factory.png farm.png field_pattern.png f_small_green.bmp gas.png golfcourse.png hospital2.png hospital.png house1.png house2.png minifactory.png minirestaurant.png minischool.png office2.png office.png park.png police.png pool.png port.png powergas.png pump.png restaurant.png rowhouse.png school.png sewage.png sfhouses.png supermarket.png tiles.data tree2.png tree3.png tree4.png tree.png watertower.png w_cloudy.png w_partcloudy.png w_rain.png w_sunny.png
EXTRA_DIST = $(pkgdata_DATA)
SUBDIRS = commercial government house industrial power road terrain zone
pkgdatadir = $(datadir)/@PACKAGE@/img/industrial
pkgdata_DATA = \
	tanks-045.png tanks-135.png tanks-225.png tanks-315.png \
	warehouse-045.png warehouse-135.png warehouse-225.png warehouse-315.png
EXTRA_DIST = $(pkgdata_DATA)
pkgdatadir = $(datadir)/@PACKAGE@/img/house
pkgdata_DATA = \
	house1-045.png house1-135.png house1-225.png house1-315.png
EXTRA_DIST = $(pkgdata_DATA)
pkgdatadir = $(datadir)/@PACKAGE@/img/government
pkgdata_DATA = \
	firedept-045.png firedept-135.png firedept-225.png firedept-315.png \
	police-045.png police-135.png police-225.png police-315.png
EXTRA_DIST = $(pkgdata_DATA)
pkgdatadir = $(datadir)/@PACKAGE@/img/commercial
pkgdata_DATA = \
	foodstand-045.png foodstand-135.png foodstand-225.png foodstand-315.png
EXTRA_DIST = $(pkgdata_DATA)
pkgdata_DATA = bigcity.game easy.game growcity.game iowa.game justplay.game makemoney.game
EXTRA_DIST = $(pkgdata_DATA)
## Process this file with automake to produce Makefile.in

SUBDIRS = intl po src

EXTRA_DIST = \
	autogen.sh \
	sarahgame.glade

install-data-local:
	@$(NORMAL_INSTALL)
	if test -d $(srcdir)/pixmaps; then \
	  $(mkinstalldirs) $(DESTDIR)$(pkgdatadir)/pixmaps; \
	  for pixmap in $(srcdir)/pixmaps/*; do \
	    if test -f $$pixmap; then \
	      $(INSTALL_DATA) $$pixmap $(DESTDIR)$(pkgdatadir)/pixmaps; \
	    fi \
	  done \
	fi

dist-hook:
	if test -d pixmaps; then \
	  mkdir $(distdir)/pixmaps; \
	  for pixmap in pixmaps/*; do \
	    if test -f $$pixmap; then \
	      cp -p $$pixmap $(distdir)/pixmaps; \
	    fi \
	  done \
	fi

