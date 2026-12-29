/*
 * SPDX-FileCopyrightText: 2026 Libre Arcade contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Drives the original demineur.c. One command per line on stdin, one state
 * line per command on stdout.
 *
 *   new SEED ROWS COLUMNS MINES   srand(SEED), then a game
 *   again                         the next game from the same rand() stream
 *   u ROW COLUMN                  button 1
 *   m ROW COLUMN                  button 3
 *   c ROW COLUMN                  button 2
 *   rand SEED N                   print N values of rand()
 *
 * The guards in front of u, m and c are transcribed from the event loop of
 * xdemineur.c, which needs an X server; the rules themselves are the original
 * object code.
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "demineur.h"

extern board_t board;
extern int mines;
extern state_t state;

static char calls[1 << 16];
static int ncalls;

static void note ( const char *s )
{
   int n = strlen ( s ) ;
   if ( ncalls + n < (int) sizeof calls ) { memcpy ( calls + ncalls , s , n ) ; ncalls += n ; }
}

void xdemineur_square ( int r , int c )
{
   char s[32] ;
   sprintf ( s , "%d,%d;" , r , c ) ;
   note ( s ) ;
}
void xdemineur_display ( void ) { note ( "display;" ) ; }
void xdemineur_face ( void ) { note ( "face;" ) ; }

static void report ( void )
{
   int r , c ;
   printf ( "%c %d %d " , "PWL"[state] , board.mines , mines ) ;
   for ( r = 1 ; r <= board.rows ; r ++ )
      for ( c = 1 ; c <= board.columns ; c ++ )
      {
         square_t *s = &board.board[r][c] ;
         /* mine, neighbour count and state in one character */
         putchar ( '0' + s->state + 4 * s->mine + 8 * s->around ) ;
      }
   printf ( " %.*s\n" , ncalls , calls ) ;
   ncalls = 0 ;
}

int main ( void )
{
   char line[128] ;
   int live = 0 , option = 0 , r , c ;

   setvbuf ( stdout , NULL , _IOLBF , 0 ) ;
   while ( fgets ( line , sizeof line , stdin ) )
   {
      unsigned long seed ;
      int rows , columns , n , i ;

      if ( sscanf ( line , "rand %lu %d" , &seed , &n ) == 2 )
      {
         srand ( seed ) ;
         for ( i = 0 ; i < n ; i ++ ) printf ( "%d " , rand ( ) ) ;
         putchar ( '\n' ) ;
         continue ;
      }
      if ( sscanf ( line , "new %lu %d %d %d" , &seed , &rows , &columns , &option ) == 4 )
      {
         if ( live ) demineur_end ( ) ;
         board.rows = rows ; board.columns = columns ;
         srand ( seed ) ;
         ncalls = 0 ;
         demineur_initialize ( option ) ;
         live = 1 ;
      }
      else if ( strncmp ( line , "again" , 5 ) == 0 )
      {
         demineur_end ( ) ;
         ncalls = 0 ;
         demineur_initialize ( option ) ;
      }
      else if ( sscanf ( line + 1 , "%d %d" , &r , &c ) == 2 && state == PLAYING )
      {
         int s = board.board[r][c].state ;
         if ( line[0] == 'u' && s == HIDDEN )
            demineur_play ( r , c ) ;
         else if ( line[0] == 'm' && s != UNCOVERED )
            demineur_flag_question ( r , c ) ;
         else if ( line[0] == 'c' && s == UNCOVERED && demineur_hidden ( r , c ) != 0
                   && board.board[r][c].around == demineur_flags ( r , c ) )
            demineur_clear ( r , c ) ;
      }
      report ( ) ;
   }
   return 0 ;
}
