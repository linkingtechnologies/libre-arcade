SUBDIRS = m4 toycars toycars_track_editor toycars_vehicle_editor
pkgdatadir=$(datadir)/@PACKAGE_NAME@

finddata=( cd $(top_srcdir) && find data -not \( -name .svn -prune \) -not \( -name .DS_Store -prune \) -not -type d )
finddatadirs=( cd $(top_srcdir) && find data -not \( -name .svn -prune \) -type d )

install-data-local:
	@$(NORMAL_INSTALL)
	test -z "$(pkgdatadir)" || $(mkdir_p) "$(DESTDIR)$(pkgdatadir)"
	( $(finddatadirs) ) | while read p; do \
	  $(mkdir_p) "$(DESTDIR)$(pkgdatadir)/$$p"; \
	done; \
	( $(finddata) ) | while read p; do \
	  echo $(INSTALL_DATA) "$(top_srcdir)/$$p" "$(DESTDIR)$(pkgdatadir)/$$p"; \
	  $(INSTALL_DATA) "$(top_srcdir)/$$p" "$(DESTDIR)$(pkgdatadir)/$$p"; \
	done

uninstall-local:
	@$(NORMAL_UNINSTALL)
	( $(finddata) ) | while read p; do \
	  echo "rm -f '$(DESTDIR)$(pkgdatadir)/$$p'"; \
	  rm -f "$(DESTDIR)$(pkgdatadir)/$$p"; \
	done

dist-hook:
	cp -r $(top_srcdir)/data $(distdir)
	rm -rf `find $(distdir) -name .svn -type d`

# Strangely the following line causes "make dist" to fail.
# I need to resolve this little problem.
ACLOCAL_AMFLAGS = -I m4 --install

# The following line is usually needed if on Mac OS X
DISTCHECK_CONFIGURE_FLAGS = @OSX_DISTCHECKFLAGS@
