/* Minimal stand-in for the parts of GLib that rules.c and game.c use. */
#ifndef SHIM_GLIB_H
#define SHIM_GLIB_H
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdarg.h>
#include <unistd.h>
#include <assert.h>
typedef int gint, gboolean; typedef char gchar; typedef void *gpointer;
typedef unsigned short guint16; typedef unsigned int GQuark;
typedef struct { gchar *str; } GString; typedef struct { int x; } GThread;
typedef struct { gchar *message; int code; } GError;
#define TRUE 1
#define FALSE 0
#define g_malloc(n) calloc(1, (n))
#define g_free free
#define g_strdup strdup
#define g_message(...) ((void)0)
#define g_error(...) (fprintf(stderr, __VA_ARGS__), exit(1))
#define g_assert assert
#define g_quark_from_static_string(s) 1
#define g_thread_create(f, d, j, e) ((GThread *)(d))
static inline void g_set_error(GError **e, GQuark d, int code, const char *m) {
  static GError err; (void)d; err.code = code; err.message = (char *)m; if (e) *e = &err; }
static inline gchar *g_strdup_printf(const char *f, ...) {
  va_list a; char *s = calloc(1, 512); va_start(a, f); vsnprintf(s, 512, f, a); va_end(a); return s; }
static inline gchar *g_strconcat(const char *a, const char *b, ...) { return g_strdup_printf("%s%s", a, b); }
static inline gchar *g_get_current_dir(void) { return strdup("."); }
#endif
