/* SPDX-FileCopyrightText: 2026 Libre Arcade contributors
   SPDX-License-Identifier: GPL-3.0-or-later */
/* Stand-in for the Table widget's header: Main.c and Strategy.c only need the
   names below. The widget itself has no licence and is not in reference/; the
   harness draws nothing, so it places nothing. Written for this harness. */
#ifndef ORACLE_TABLE_H
#define ORACLE_TABLE_H

#define TBL_LEFT 1
#define TBL_RIGHT 2
#define TBL_SM_WIDTH 16
#define TBL_SM_HEIGHT 32
#define TBL_LK_WIDTH 64
#define TBL_LK_HEIGHT 128
#define TBL_DEF_OPT -1

extern WidgetClass tableWidgetClass;
extern void XtTblConfig();

#endif
