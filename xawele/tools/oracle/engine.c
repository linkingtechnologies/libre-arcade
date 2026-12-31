/* SPDX-FileCopyrightText: 2026 Libre Arcade contributors
   SPDX-License-Identifier: GPL-3.0-or-later

   Runs the four commands of the original program (awelewish.c, with move.c, util.c and alphabeta.c, all unchanged),
   one per line of standard input, words separated by spaces. After each line it prints the two variables that the
   program shares with its script, awcur and levelname.

     seed N | setlevel NAME AWCUR | computer_play AWCUR | computer_rand_play AWCUR | human_play HOLE AWCUR */
#include <stdio.h>
#include <string.h>
#include <tk.h>
#include "awelewish.h"
#include "awele.h"

extern char *levelname, *awstr;
void link_global_variables(Tcl_Interp *, Tk_Window);

int main(void) {
    static char line[512];
    Tcl_Interp interp = {0};
    link_global_variables(&interp, 0);
    awstr[0] = 0;
    strcpy(levelname, "REGULAR");

    while (fgets(line, sizeof line, stdin)) {
        char *argv[4];
        int argc = 0;
        for (char *word = strtok(line, " \r\n"); word && argc < 4; word = strtok(0, " \r\n")) argv[argc++] = word;
        if (!argc) continue;
        if (!strcmp(argv[0], "seed")) srand48(atol(argv[1]));
        else if (!strcmp(argv[0], "setlevel")) setlevel(0, &interp, argc, argv);
        else if (!strcmp(argv[0], "computer_play")) computer_play(0, &interp, argc, argv);
        else if (!strcmp(argv[0], "computer_rand_play")) computer_rand_play(0, &interp, argc, argv);
        else if (!strcmp(argv[0], "human_play")) human_play(0, &interp, argc, argv);
        printf("%s %s\n", awstr[0] ? awstr : "-", levelname);
        fflush(stdout);
    }
    return 0;
}
