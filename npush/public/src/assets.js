// SPDX-FileCopyrightText: 2008 The nPush Developers
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Written by tools/make-assets.mjs from reference/npush-r37. Do not edit.

export const LEVELS = [
 {
  "name": "Level 01 - Gold and Exit",
  "text": ";Level 1 - Gold and Exit\n\n ###############    , Game Elements:\n #             #\n # $         $ #    , @ - player\n #             #    , # - wall (cannot be moved or destroyed)\n #      @      #    , $ - gold\n #             #    , x - exit (you need to collect all gold to exit level)\n # $         $ #\n #      x      #\n ###############\n\n"
 },
 {
  "name": "Level 02 - Rocks",
  "text": ";Level 2 - Rocks\n\n ###############    , Elements:\n #          O  #\n # OO       O$ #    ,  @ - player\n # O$O      OOO#    ,  # - wall (cannot be moved or destroyed)\n # OO   @  #####    ;  O - movable rock, you can push it\n # #############    ,  $ - gold\n #      O    $ #    ,  x - exit (you need to collect all gold to exit level)\n #     OxO     #\n ###############\n"
 },
 {
  "name": "Level 03 - Dynamite",
  "text": ";Level 3 - Dynamite\n\n ###############    , Elements:\n #    O        #\n # @  ###### ###    ,  @ - player\n #    #        #    ,  # - wall (cannot be moved or destroyed)\n #    #  h   h #    ,  O - movable rock (you can push it)\n ##########O####    ,  $ - gold\n #$O   x       #    ;  h - dynamite (destroys rocks)\n #O$       $   #    ,  x - exit (you need to collect all gold to exit level)\n ###############\n"
 },
 {
  "name": "Level 04 - The Show Starts",
  "text": ";Level 4 - The Show Starts\n\n #########    ,Tips:\n #@   #O$#\n #    O  #    ,You can use the UnDo key ('u' by default) to undo any move\n #hh  #  #    ,To restart level, just hold 'u' until it goes back to start\n # $h #x #\n #########\n"
 },
 {
  "name": "Level 05 - The Triangle",
  "text": ";Level 5 - The Triangle\n\n #############\n #         h #\n # @       h #\n #     O   h #    ,Tips:\n #    OOO  $h#\n #   OOO O   #    ,You can use the Quit key ('q' by default)\n #  OO OOOO  #    ,to exit the current game at any time\n # OOOOxOO O #\n #############\n"
 },
 {
  "name": "Level 06 - Moving along",
  "text": ";Level 6 - Moving along\n\n #######################\n #                     #\n # @ ################  #   ,Tips:\n #   ################  #\n ####################  #   ;Hold the left mouse button to quickly go\n #    O O O$ ########  #   ;to any reachable place on the screen\n #O    O O O ####      #\n #$O    O O O####      #   ,When you press the button down,\n #O O    O O ####  #####   ,it will show the shortest path\n #$O O    O O####  #####\n #O O O    O ####  #####   ,When you release the button,\n # x O O    O####      #   ,the player will go there\n ########  ######      #\n #         ##########  #\n #         ##########  #\n #   ################  #\n #                     #\n #                     #\n #######################\n"
 },
 {
  "name": "Level 07 - Duality",
  "text": ";Level 7 - Duality\n\n #############\n #   #$    #$#\n # @ ## ## # #\n #   h       #    ,Tip:\n # @ #######O#\n #   #$ O  # #    ,You can use the player switch key (TAB by default)\n #####  O  # #    ,to change the active player\n #    O###O# #\n # x         #\n #############\n"
 },
 {
  "name": "Level 08 - Traps and Treasure",
  "text": ";Level 8 - Traps and Treasure\n\n ########\n #      #\n # @    #########\n ###### #O $#   #\n #    # O   O   #\n # x  #$#$$O#$O$#\n ####O#######$###\n #   O $#$  #   #\n #O$O O #$  #   #\n #$O   O#   O   #\n #O O   #h##### #\n #$O OO    O O  #\n #O     #O  O   #\n ################\n"
 },
 {
  "name": "Level 09 - Cooperation",
  "text": ";Level 9 - Cooperation\n\n ################\n #@  O O O      #\n #  O O   $  h  #\n # O O O h O### #\n ##  ########$O #\n #@O$#  $$$#@ O #\n #####  OOO#### #\n #$  OOO   OOOO ###\n #x     O  O O    #\n ##################\n"
 },
 {
  "name": "Level 10 - Golden Age",
  "text": ";Level 10 - Golden Age\n\n ##################\n # h   # #     $ $#\n #   #  x#  h   O #\n ###h#########O####    ,Tip:\n #$ O   $ $$  O   #\n #O$O  #O O O O   #    ,Dynamite can destroy rocks\n ########O######  #    ,and another dynamite piece\n #   #  O  $O h ###\n # @   $O $       #\n ##################\n\n"
 },
 {
  "name": "Level 11 - Story of a lifetime",
  "text": ";Level 11 - Story of a lifetime\n\n ##################\n # O$O O O O O$O O#\n #O O O O O O O O$#\n # O O O O OxO O O#\n #O O O O O O O O #\n # O O O O O O O O#\n #O O O O@O O O O #\n # O$O O O O O O O#\n #O O O O O O O$O #\n ##################\n\n"
 },
 {
  "name": "Level 12 - In the Mine",
  "text": ";Level 12 - In the Mine\n\n ############\n #$   O  O  #\n ## #  #  # #\n #$ # O O h #\n #  # # # # #\n #$ h # #$#$#\n ## # # #####\n #$   #  @ x#\n ############\n"
 },
 {
  "name": "Level 13 - Warm-up",
  "text": ";Level 13 - Warm-up\n\n ###\n #@###########################    , Author:\n #O O  O$  $O O  O  $O$O O O$#    , Artur \"Zear\" Rojek\n #  O   hO OOOh O$O O O$  $$O#    , zeartul(at)gmail(dot)com\n #O OO$OOOOOO$O$ O  O O$  OO #\n # O  OO$ OO O  O   O $  O$hO#\n #$$OO$    O    $O$O  OO$O$ $#\n #$OOOO$O OO##O##OOOOOOOOOOO$#\n #O$O$OOOO$$#   #O$O$OOO$O$OO#\n #$   $O $  O $ O  OO   O O  #\n # h  O$O  O#   # O O OO$  O #\n #O OOO $ O$##O## O$    O$  $#\n # O$ O O  O O $ O   OO$O$ O #\n # O$  $  OOO$ O  OOhO$O$O O #\n #OOOOO  OOO$OO  $O$ $O$O   h#\n #$$O $O $O$Oh   OOO$ $ $ O $#\n ###########################x#\n                           ###\n"
 },
 {
  "name": "Level 14 - To and fro",
  "text": ";Level 14 - To and fro\n\n                 ###\n                 #x#\n #################@#################    ,Author:\n #$ O $O $  O   $OO O$O$$$O    h   #    ,Artur \"Zear\" Rojek\n #  $  #Oh  OOO OO OO$#### O $O$OOO#    ,zeartul(at)gmail(dot)com\n # $O$ #$   O$O    $ O$O  $$ $O$   #\n # O$O #OOO######O    $#O$O OOOO OO#\n # $O$ OO O      $O#####OOO$$OO  $ #\n # O$O $O #OOOOOO$O  $  O   #$  $  #\n # $O$    #$   O  O $ O#OOO$# O$# O#\n #  $O   $### OOO##### #$$  #O O$O$#\n #OOO#$   #          OO    $#$O$O$O#\n #   #h O $  $$O$OO$OO  OOO###$O O$#\n #O O#OOO##OOOO######### $ OO$     #\n # O  O$O$$O    $ $O  $#OOOO O$O$OO#\n #  O  O    $$OO$O  O $ $$$O     $$#\n ###################################\n"
 },
 {
  "name": "Level 15 - Little by little",
  "text": ";Level 15 - Little by little\n\n ########################    ,Author:\n #xO O $O  OOOO  O  $O$$#    ,Artur \"Zear\" Rojek\n ## O$O  OOOOO$O  O   O #    ,zeartul(at)gmail(dot)com\n  #O O O   O $O OO$O OOO#\n  #$O OO$  OO  OO O$OO$ #\n  # O  O    OOO$ OOO O  #\n  #$O  $O OO     O $  O$#\n  #O$$   O OOOOOO O$O   #\n  # OOO$$O   $OO    O O$#\n ##O$O OOO $OO O$O  OOhO#\n #@ O $   O  $OO O     $#\n ########################\n"
 },
 {
  "name": "Level 16 - The break in",
  "text": "; Level 16 - The Break in!\n\n, Having a messy yard doesn't mean you are lazy\n, It means that your house is hard to rob\n                         ;                  level by: Dopefish7590\n   ###############################################################\n   #@# #    #               #               OO         O  #   O  #\n   #  #          #     #     #  #  h h h h  OO             O  #  #\n   # # #      O      #   # O   # ## ###################  #  #    #\n   #  #   #  #     #    #    #  #  ## $$   #          #   O  O   #\n   # # #                            #    $ #          # O #  #   #\n   #  #     O     O     O     O     #####O##          #    O#  O #\n  ##                         O      O$                # # O   h  #\n  #x                  O     O   O   O$                #  #  O    #\n  ##  #     O     O     O     O     ##############    # O #  O   #\n   # # #              #             #$$$$$$$#         #   O O  O #\n   #  #         O   O      #  # #   #$$$$$$$O         #  #   O   #\n   # # ####O###   #   # O   #    #  #$$$$$$$#         ##  O  O   #\n   #  ## $$$h #     #   #    O #  O ###################    # O   #\n   # # #      #    #       # #  #                       O   O O  #\n   #  #########      #  O #   # O             #     #     # O  # #\n   # # #$$O        #       #        #         #        #     #   #\n   ###############################################################\n"
 },
 {
  "name": "Level 17 - The great escape",
  "text": "#####################################################\n# @  #         #   #    #   #    #O                 #\n#    # h  #    #   # h  O  O#    O ##############   #\n### ###O#### ###   ### ### ### ### # $ $ $ $    #   # ; Level 17\n#              O$  O    O  O     # #  h h h    O#   #\n### ### #### ###   ### ### ### ### # h h h h  O #   # ; The Great Escape!\n#    O  h #    #   #  h #        # ########O#O  #   # , By: Dopefish7590\n#    #    #    #   #    O O #    # ######## #   #   #\n#################O################          # O #   #\n#   #          # $$O                #########O  #   #\n# h #          #   ##########################   #   #\n#   #    h     #   O   O O O      O       O     #   #\n#   #     h    #   #     O   O O   O   O   O    #   #\n#   #   h      #OO###############################   #\n#  $O          #OO##          O  O      O O   O     #\n#   #          OOO##           OO  O  O    O O      #\n#   #  ############## #####O########O#########O######\n#   #                   ###O#####      ###$ $ $ $   #\n#   #                   ###O#####  h h ### $ $ $ $  #\n##O#################O######O##### h h  ###  $ $ $ $ #\n##$                 $######O#####      ###   $ $ $ $#\n##########################xOx########################\n                         #####\n"
 },
 {
  "name": "Level 18 - The one road",
  "text": ";                         Level 18 - The one road\n,                             By: Dopefish7590\n\n;          Remember you have 2 players to use, use them wisely... ;)\n\n #################################################\n #$#              O   $    O              O      #\n #O     $  ##########################     #### h #\n #  OOO             O $  O   O  O            #   #                     ###\n #   O  #       ## ################$$$$#     #####                     #@#\n #   O  #  OOO #$O     h   OO O$  $#####         ####################### #\n##h# O  #OO$OO  ## #######O #  OOOO  O #O#####    h h h  ##### $ OO      ##\n#xhh O  #$OO$Oh## O  h   O h$O      O  O  O$$$#  h h h h  OO h $ OO hhh  $#\n##h# O  #OO$OO  ## #####O##O#h  O  O  O#######    h h h  ##### $ OO      ##\n #   O  #  OOO #$O     O       O$h #####         ####################### #\n #   O  #       ## ################$$$$#     #####                     #@#\n #  OOO               O $O  O O              #   #                     ###\n #O     $  ##########################     #### h #\n #$#             O    $       O           O      #\n #################################################\n"
 },
 {
  "name": "Level 19 - Coffee Break",
  "text": ";Level 19 - Coffee break\n\n ###############    ,Author:\n #     O$O    $#    ,Artur \"Zear\" Rojek\n #O$O OO@OO O O#    ,zeartul(at)gmail(dot)com\n #$O O OOO O O$#\n ## # # # # # ##\n # O O O OOO OO#\n #O O O O O O O#\n #$O$O OO $O O$#\n #O O $ O$O$O$O#\n #$$$OOO O   O #\n #OO $O  $ OO O#\n # O O$O   O$$ #\n # $ OO OOOO$  #\n #$  $ $x $ O $#\n ###############\n          \n \n"
 }
];

export const LOGO = [
 "                                        .00OOOOOOOOO'0o            ",
 "                      ..             000OOOOOOOO'88'OOO'0:         ",
 "                  .00OOO00         o0OOOOOOOOOOO':.  %8OOOp        ",
 "                 .'OOOOOOO.      _0OOOOOOOOOOOOOOO'Lu  A8OOp       ",
 "                 )OOOOOOOY      jOOOOOOOOOOOOOOOOOOO'''''08O0      ",
 "                  0'OO'%       jOOOOOOOOOOOOOOOOOOOOOOOOOOO'O',    ",
 "                 _0OOO:00000000'OOOOOOOOOOOOOOOOOOOOOOOOOOOOOO'.   ",
 "                /'OOOOOOO'O'OO'OOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOO7   ",
 "               /'OO%AAA      0OOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOo  ",
 "              jOOOy          pOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOo  ",
 "             jOO'y           uOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOo  ",
 "            EOOO0/           -'OOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOO[  ",
 "          j'OO'OOO00u         pOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOO'  ",
 "        /'OO'%u %'OO'0u       -'OOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOy   ",
 "      .0OOO%u     %OOO7        -8OOOOOOOOOOOOOOOOOOOOOOOOOOOOOy    ",
 "     j'OO8'        pOO7         u0'OOOOOOOOOOOOOOOOOOOOOOOOO'y     ",
 "  o0'OO'%          'OO'            08OOOOOOOOOOOOOOOOOOOOO'8'      ",
 "EOOOOO8`          pOOO'p            uO%'OOOOOOOOOOOOOOOO'Y         ",
 "08OOO'y           8''88y                A8'OOOOOOOOOO'8%`          ",
 "                                            -UAA%8%%               "
];
