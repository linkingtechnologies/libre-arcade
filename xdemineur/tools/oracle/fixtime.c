/*
 * SPDX-FileCopyrightText: 2026 Libre Arcade contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * LD_PRELOAD for the picture oracle: time() answers FIXTIME, so that the seed
 * is known, and the interval timer never starts, so that a second passes only
 * when the script sends SIGALRM.
 */
#include <stdlib.h>
#include <time.h>

time_t time ( time_t *t )
{
   time_t v = strtoul ( getenv ( "FIXTIME" ) ? getenv ( "FIXTIME" ) : "0" , NULL , 10 ) ;
   if ( t ) *t = v ;
   return v ;
}

int setitimer ( int which , const void *value , void *old )
{
   (void) which ; (void) value ; (void) old ;
   return 0 ;
}
