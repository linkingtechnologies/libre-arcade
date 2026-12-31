SHELL		= /bin/sh
MAKE		= make

DESTDIR		=
PREFIX		= /usr/local
INCDIR		= $(PREFIX)/inc
LIBDIR		= $(PREFIX)/lib
MANDIR		= $(PREFIX)/man

PRGNAM		= gleipnir
MANCAT		= 7
VERSION		= 140816

GLINE		= gleipnir_line
GLINE_DIR	= $(GLINE)
GLINE_A		= lib$(GLINE).a
GLINE_SO	= lib$(GLINE).so
GLINE_H		= $(GLINE).h

GLINES		= gleipnir_lines
GLINES_DIR	= $(GLINES)
GLINES_A	= lib$(GLINES).a
GLINES_SO	= lib$(GLINES).so
GLINES_H	= $(GLINES).h

GLINEREAD	= gleipnir_lineread
GLINEREAD_DIR	= $(GLINEREAD)
GLINEREAD_A	= lib$(GLINEREAD).a
GLINEREAD_SO	= lib$(GLINEREAD).so
GLINEREAD_H	= $(GLINEREAD).h

GLANG		= gleipnir_lang
GLANG_DIR	= $(GLANG)
GLANG_A		= lib$(GLANG).a
GLANG_SO	= lib$(GLANG).so
GLANG_H		= $(GLANG).h

SUBDIRS		= $(GLINE)\
		$(GLINES)\
		$(GLINEREAD)\
		$(GLANG)
BUILDDIR	= build
MAKEFILE	= makefile
MDTOROFF	= $(BUILDDIR)/mdtoroff.sh

all: static

makefiles: $(BUILDDIR)/mk.config $(BUILDDIR)/makefile.in
	for SUBDIR in $(SUBDIRS);\
	do\
		cat\
			$(BUILDDIR)/mk.config\
			$$SUBDIR/mk.config\
			$(BUILDDIR)/makefile.in\
			$$SUBDIR/makefile.in\
			> $$SUBDIR/$(MAKEFILE);\
	done;\
	cat\
		$(BUILDDIR)/mk.config\
		gleipnir_test/mk.config\
		$(BUILDDIR)/makefile.in\
		gleipnir_test/makefile.in\
		> gleipnir_test/$(MAKEFILE)

dynamic: makefiles
	for SUBDIR in $(SUBDIRS);\
	do\
		(\
			cd $$SUBDIR;\
			$(MAKE) dynamic	CC="$(CC)"\
					CFLAGS="$(CFLAGS)"\
					CPPFLAGS="$(CPPFLAGS)";\
			cp lib$$SUBDIR.so ../;\
			cp $$SUBDIR.h ../;\
		);\
	done

static: makefiles
	for SUBDIR in $(SUBDIRS);\
	do\
		(\
			cd $$SUBDIR;\
			$(MAKE) static	CC="$(CC)"\
					CFLAGS="$(CFLAGS)"\
					CPPFLAGS="$(CPPFLAGS)";\
			cp lib$$SUBDIR.a ../;\
			cp $$SUBDIR.h ../;\
		);\
	done

clean: makefiles
	for SUBDIR in $(SUBDIRS);\
	do\
		(\
			cd $$SUBDIR;\
			$(MAKE) clean;\
		);\
	done
	cd gleipnir_test;\
	$(MAKE) clean

mrproper: clean
	for SUBDIR in $(SUBDIRS);\
	do\
		(\
			cd $$SUBDIR;\
			$(MAKE) mrproper;\
			rm -f $(MAKEFILE);\
		);\
		rm -f lib$$SUBDIR.a;\
		rm -f lib$$SUBDIR.so;\
		rm -f $$SUBDIR.h;\
	done;\
	cd gleipnir_test;\
	$(MAKE) mrproper;\
	rm -f $(MAKEFILE)

clean-roff:
	for SUBDIR in $(SUBDIRS);\
	do\
		rm -f $$SUBDIR/$$SUBDIR_eng.$(MANCAT);\
		rm -f $$SUBDIR/$$SUBDIR_swe.$(MANCAT);\
	done

roff:
	for SUBDIR in $(SUBDIRS);\
	do\
		cat $$SUBDIR/$${SUBDIR}_eng.txt\
			| $(MDTOROFF)\
				-c "$(MANCAT)"\
				-p "$$SUBDIR"\
				-v "$(VERSION)"\
			> $$SUBDIR/$${SUBDIR}_eng.$(MANCAT);\
		cat $$SUBDIR/$${SUBDIR}_swe.txt\
			| $(MDTOROFF)\
				-c "$(MANCAT)"\
				-p "$$SUBDIR"\
				-v "$(VERSION)"\
			> $$SUBDIR/$${SUBDIR}_swe.$(MANCAT);\
	done

clean-dist: mrproper clean-roff

dist: clean-dist roff
	FILES=`echo *`				;\
	mkdir -p	"$(PRGNAM)$(VERSION)"	;\
	cp -r $$FILES	"$(PRGNAM)$(VERSION)/"
	tar -cf		"$(PRGNAM)$(VERSION).tar" "$(PRGNAM)$(VERSION)"
	gzip -9		"$(PRGNAM)$(VERSION).tar"
	rm -rf		"$(PRGNAM)$(VERSION)"

install:	install-line\
		install-lines\
		install-lineread\
		install-lang

install-line:
	mkdir -p $(DESTDIR)$(INCDIR)
	mkdir -p $(DESTDIR)$(LIBDIR)
	mkdir -p $(DESTDIR)$(MANDIR)/man$(MANCAT)/
	mkdir -p $(DESTDIR)$(MANDIR)/sv/man$(MANCAT)/
	cp $(GLINE_H)	$(DESTDIR)$(INCDIR)/
	cp $(GLINE_SO)	$(DESTDIR)$(LIBDIR)/
	cp $(GLINE_DIR)/$(GLINE)_eng.$(MANCAT)\
		$(DESTDIR)$(MANDIR)/man$(MANCAT)/$(GLINE).$(MANCAT)
	cp $(GLINE_DIR)/$(GLINE)_swe.$(MANCAT)\
		$(DESTDIR)$(MANDIR)/sv/man$(MANCAT)/$(GLINE).$(MANCAT)

install-lines:
	mkdir -p $(DESTDIR)$(INCDIR)
	mkdir -p $(DESTDIR)$(LIBDIR)
	mkdir -p $(DESTDIR)$(MANDIR)/man$(MANCAT)/
	mkdir -p $(DESTDIR)$(MANDIR)/sv/man$(MANCAT)/
	cp $(GLINES_H)	$(DESTDIR)$(INCDIR)/
	cp $(GLINES_SO)	$(DESTDIR)$(LIBDIR)/
	cp $(GLINES_DIR)/$(GLINES)_eng.$(MANCAT)\
		$(DESTDIR)$(MANDIR)/man$(MANCAT)/$(GLINES).$(MANCAT)
	cp $(GLINES_DIR)/$(GLINES)_swe.$(MANCAT)\
		$(DESTDIR)$(MANDIR)/sv/man$(MANCAT)/$(GLINES).$(MANCAT)

install-lineread:
	mkdir -p $(DESTDIR)$(INCDIR)
	mkdir -p $(DESTDIR)$(LIBDIR)
	mkdir -p $(DESTDIR)$(MANDIR)/man$(MANCAT)/
	mkdir -p $(DESTDIR)$(MANDIR)/sv/man$(MANCAT)/
	cp $(GLINEREAD_H)	$(DESTDIR)$(INCDIR)/
	cp $(GLINEREAD_SO)	$(DESTDIR)$(LIBDIR)/
	cp $(GLINEREAD_DIR)/$(GLINEREAD)_eng.$(MANCAT)\
		$(DESTDIR)$(MANDIR)/man$(MANCAT)/$(GLINEREAD).$(MANCAT)
	cp $(GLINEREAD_DIR)/$(GLINEREAD)_swe.$(MANCAT)\
		$(DESTDIR)$(MANDIR)/sv/man$(MANCAT)/$(GLINEREAD).$(MANCAT)

install-lang:
	mkdir -p $(DESTDIR)$(INCDIR)
	mkdir -p $(DESTDIR)$(LIBDIR)
	mkdir -p $(DESTDIR)$(MANDIR)/man$(MANCAT)/
	mkdir -p $(DESTDIR)$(MANDIR)/sv/man$(MANCAT)/
	cp $(GLANG_H)	$(DESTDIR)$(INCDIR)/
	cp $(GLANG_SO)	$(DESTDIR)$(LIBDIR)/
	cp $(GLANG_DIR)/$(GLANG)_eng.$(MANCAT)\
		$(DESTDIR)$(MANDIR)/man$(MANCAT)/$(GLANG).$(MANCAT)
	cp $(GLANG_DIR)/$(GLANG)_swe.$(MANCAT)\
		$(DESTDIR)$(MANDIR)/sv/man$(MANCAT)/$(GLANG).$(MANCAT)

uninstall:	uninstall-line\
		uninstall-lines\
		uninstall-lineread\
		uninstall-lang

uninstall-line:
	rm -f $(DESTDIR)$(INCDIR)/$(GLINE_H)
	rm -f $(DESTDIR)$(LIBDIR)/$(GLINE_SO)
	rm -f $(DESTDIR)$(MANDIR)/man$(MANCAT)/$(GLINE).$(MANCAT)
	rm -f $(DESTDIR)$(MANDIR)/sv/man$(MANCAT)/$(GLINE).$(MANCAT)

uninstall-lines:
	rm -f $(DESTDIR)$(INCDIR)/$(GLINES_H)
	rm -f $(DESTDIR)$(LIBDIR)/$(GLINES_SO)
	rm -f $(DESTDIR)$(MANDIR)/man$(MANCAT)/$(GLINES).$(MANCAT)
	rm -f $(DESTDIR)$(MANDIR)/sv/man$(MANCAT)/$(GLINES).$(MANCAT)

uninstall-lineread:
	rm -f $(DESTDIR)$(INCDIR)/$(GLINEREAD_H)
	rm -f $(DESTDIR)$(LIBDIR)/$(GLINEREAD_SO)
	rm -f $(DESTDIR)$(MANDIR)/man$(MANCAT)/$(GLINEREAD).$(MANCAT)
	rm -f $(DESTDIR)$(MANDIR)/sv/man$(MANCAT)/$(GLINEREAD).$(MANCAT)

uninstall-lang:
	rm -f $(DESTDIR)$(INCDIR)/$(GLANG_H)
	rm -f $(DESTDIR)$(LIBDIR)/$(GLANG_SO)
	rm -f $(DESTDIR)$(MANDIR)/man$(MANCAT)/$(GLANG).$(MANCAT)
	rm -f $(DESTDIR)$(MANDIR)/sv/man$(MANCAT)/$(GLANG).$(MANCAT)

style:
	$(BUILDDIR)/style.sh	`find . -type f -name '*\.[ch]'`\
				CHANGES LICENSE README

.PHONY: all clean mrproper clean-dist dist\
	dynamic static\
	makefiles\
	clean-roff roff\
	install uninstall\
	install-line uninstall-line\
	install-lines uninstall-lines\
	install-lineread uninstall-lineread\
	install-lang uninstall-lang\
	style

