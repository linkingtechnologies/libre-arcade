SHELL		= /bin/sh
MAKE		= make

COREDIR		= core
AIMDIR		= aim
UICXDIR		= uicx

MAKEFILE	= makefile
SUBDIRS		= $(COREDIR)\
		$(AIMDIR)\
		$(UICXDIR)

all: static

dynamic: makefiles headers
	for SUBDIR in $(SUBDIRS);\
	do\
		(\
			cd $$SUBDIR;\
			$(MAKE) dynamic;\
		);\
	done

static: makefiles headers
	for SUBDIR in $(SUBDIRS);\
	do\
		(\
			cd $$SUBDIR;\
			$(MAKE) static;\
		);\
	done

headers: makefiles
	cd $(COREDIR)	&& $(MAKE) hnefatafl.h
	cd $(AIMDIR)	&& $(MAKE) hnefatafl_aim.h

makefiles: build/mk.config build/makefile.in\
		$(COREDIR)/mk.config	$(COREDIR)/makefile.in\
		$(AIMDIR)/mk.config	$(AIMDIR)/makefile.in\
		$(UICXDIR)/mk.config	$(UICXDIR)/makefile.in
	for SUBDIR in $(SUBDIRS);\
	do\
		cat\
			build/mk.config\
			$$SUBDIR/mk.config\
			build/makefile.in\
			$$SUBDIR/makefile.in\
			> $$SUBDIR/$(MAKEFILE);\
	done

clean: makefiles
	for SUBDIR in $(SUBDIRS);\
	do\
		(\
			cd $$SUBDIR;\
			$(MAKE) clean;\
		);\
	done
	cd $(UICXDIR)/gleipnir	&& $(MAKE) clean

mrproper: clean
	for SUBDIR in $(SUBDIRS);\
	do\
		(\
			cd $$SUBDIR;\
			$(MAKE) mrproper;\
			rm -f $(MAKEFILE);\
		);\
	done
	rm -f $(COREDIR)/hnefatafl.h
	rm -f $(AIMDIR)/hnefatafl_aim.h
	cd $(UICXDIR)/gleipnir	&& $(MAKE) mrproper

clean-dist: mrproper
	cd $(UICXDIR)/gleipnir	&& $(MAKE) clean-dist

dist: clean-dist
	cd $(UICXDIR)/gleipnir	&& $(MAKE) roff

.PHONY: all clean mrproper clean-dist dist\
	dynamic static\
	headers makefiles

