dnl Process this file with autoconf to produce a configure script.

AC_PREREQ(2.61)
AC_INIT(toycars, 0.3.10, rzilibowitz@users.sourceforge.net)

AC_CONFIG_SRCDIR(toycars/src/CarGame.cpp)
AM_CONFIG_HEADER(config.h)
AM_INIT_AUTOMAKE([1.9 tar-ustar])

AC_PROG_CC
AC_PROG_CXX
AC_PROG_RANLIB
AC_PROG_INSTALL
AM_PROG_MKDIR_P

# Set the DATA_DIR value
# expand it several times to try and deal with nested variables
FC_EXPAND_DIR(DATA_DIR, "$datadir/$PACKAGE_NAME")
FC_EXPAND_DIR(DATA_DIR, "$DATA_DIR")
FC_EXPAND_DIR(DATA_DIR, "$DATA_DIR")
DATA_DIR="\"$DATA_DIR\""
AC_DEFINE_UNQUOTED(DATA_DIR, $DATA_DIR, [Location of data directory])

# Check for FLTK
FLTK_VERSION=1.1.9
AM_PATH_FLTK($FLTK_VERSION, ,
   AC_MSG_ERROR([*** FLTK version $FLTK_VERSION not found!]))
AC_SUBST(FLTK_CFLAGS)
AC_SUBST(FLTK_LIBS)

# Check for FMOD Ex
HAVE_FMOD_LIB="0"
AC_CHECK_LIB(fmodex, FMOD_System_Create,
   [FMOD_LIBS="$FMOD_LIBS -lfmodex"; FMOD_CFLAGS="$FMOD_CFLAGS -I/usr/local/include/fmodex/ -I/usr/include/fmodex/"; HAVE_FMOD_LIB="1"],
   AC_MSG_NOTICE([*** Sounds will be disabled]))
AC_SUBST(FMOD_CFLAGS)
AC_SUBST(FMOD_LIBS)
AC_DEFINE_UNQUOTED(HAVE_FMOD_LIB, $HAVE_FMOD_LIB, [FMOD library is present])

# Check for SDL
SDL_VERSION=1.2.10
AM_PATH_SDL($SDL_VERSION, ,
   AC_MSG_ERROR([*** SDL version $SDL_VERSION not found!]))
AC_SUBST(SDL_CFLAGS)
AC_SUBST(SDL_LIBS)

# Check for SDL_image
AC_CHECK_LIB(SDL_image, IMG_Load,
   [SDL_LIBS="$SDL_LIBS -lSDL_image"],
   AC_MSG_ERROR([*** IMG_Load function in SDL_image not found!]), $SDL_LIBS)

# Filter OpenGL from the SDL_LIBS. On some configurations (eg Mac OS X) it
# is included in sdl-config --libs for some reason.
SDL_LIBS=`echo $SDL_LIBS | sed -e 's/-framework OpenGL//' -e 's/-lGLU//' -e 's/-lGL//'`

# Check for GL
AX_CHECK_GL
if test "X$no_gl" = "Xyes"; then
   AC_MSG_ERROR([*** No GL implementation found!])
fi

# Check for GLU
AX_CHECK_GLU
if test "X$no_glu" = "Xyes"; then
   AC_MSG_ERROR([*** No GLU implementation found!])
fi

#AM_CONDITIONAL([ON_OS_X],
# [AC_REQUIRE([AC_CANONICAL_HOST])
#  case $host_os in
#    darwin*) true ;;
#    *) false ;;
#  esac
# ])

OSX_DISTCHECKFLAGS=`case $host_os in darwin*) echo "--with-apple-opengl-framework" ;; *) echo "" ;; esac`
AC_SUBST(OSX_DISTCHECKFLAGS)

WIN_LIBS=`case $host_os in mingw32*) echo "-lWinmm" ;; *) echo "" ;; esac`
AC_SUBST(WIN_LIBS)

AC_CONFIG_FILES([Makefile
                 m4/Makefile
                 toycars/Makefile
                 toycars/src/Makefile
                 toycars/src/MyFisix/Makefile
                 toycars/src/Scoobie/Makefile
                 toycars/src/glf/Makefile
                 toycars/src/tinyxml/Makefile
                 toycars_vehicle_editor/Makefile
                 toycars_vehicle_editor/src/Makefile
                 toycars_vehicle_editor/src/Scoobie/Makefile
                 toycars_vehicle_editor/src/tinyxml/Makefile
                 toycars_track_editor/Makefile
                 toycars_track_editor/src/Makefile
                 toycars_track_editor/src/Scoobie/Makefile
                 toycars_track_editor/src/tinyxml/Makefile])
AC_OUTPUT
