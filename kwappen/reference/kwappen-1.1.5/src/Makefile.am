# set the include path for X, qt and KDE
INCLUDES = $(all_includes)

# these are the headers for your project
noinst_HEADERS = kwappen.h

# let automoc handle all of the meta source files (moc)
METASOURCES = AUTO

messages: rc.cpp
	$(XGETTEXT) *.cpp -o $(podir)/kwappen.pot

KDE_ICON = kwappen

#########################################################################
# APPLICATION SECTION
#########################################################################
# this is the program that gets installed.  it's name is used for all
# of the other Makefile.am variables
bin_PROGRAMS = kwappen

# the application source, library search path, and link libraries
kwappen_SOURCES = main.cpp kwappen.cpp
kwappen_LDFLAGS = $(KDE_RPATH) $(all_libraries)
kwappen_LDADD = $(LIB_KDEUI)

# this is where the desktop file will go 
shelldesktopdir   = $(kde_appsdir)/Utilities
shelldesktop_DATA = kwappen.desktop

# this is where the shell's XML-GUI resource file goes
shellrcdir   = $(kde_datadir)/kwappen
shellrc_DATA = kwappenui.rc background_2.jpg background.jpg baden_wuerttemberg.jpg bayern.jpg berlin.jpg brandenburg.jpg bremen.jpg hamburg.jpg hessen.jpg mecklenburg_vorpommern.jpg niedersachsen.jpg nordrhein_westfalen.jpg rheinland_pfalz.jpg saarland.jpg sachsen_anhalt.jpg sachsen.jpg schleswig_holstein.jpg thueringen.jpg wappen.png

