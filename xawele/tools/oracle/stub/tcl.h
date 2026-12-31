/* SPDX-License-Identifier: GPL-3.0-or-later
   The few things of Tcl that awelewish.c uses, so that it compiles unchanged without Tcl. */
#ifndef STUB_TCL_H
#define STUB_TCL_H
#include <stdlib.h>
#include <string.h>
#include <time.h>

typedef void *ClientData;
typedef struct { char *result; } Tcl_Interp;
typedef int Tcl_CmdProc(ClientData, Tcl_Interp *, int, char **);

#define TCL_OK 0
#define TCL_ERROR 1
#define TCL_LINK_STRING 3

static inline void Tcl_CreateCommand(Tcl_Interp *i, const char *n, Tcl_CmdProc *p, ClientData d, void *f) { (void)i; (void)n; (void)p; (void)d; (void)f; }
static inline void Tcl_LinkVar(Tcl_Interp *i, const char *n, char **p, int t) { (void)i; (void)n; (void)p; (void)t; }
static inline void Tcl_SetVar(Tcl_Interp *i, const char *n, const char *v, int f) { (void)i; (void)n; (void)v; (void)f; }
static inline int Tcl_GetInt(Tcl_Interp *i, const char *s, int *out) { (void)i; *out = atoi(s); return TCL_OK; }

#endif
