# Hnefatafl: the recovery

The rules of the collection are in the [root document](../SOFTWARE_ARCHAEOLOGY.md).

## Where it was

A repository on GitLab last touched in August 2014. The program is written in plain C to be small and portable: a library
for the rules, one for the computer player, a text interface, and a window drawn directly with Xlib. It builds today, with
one catch: the makefile names the maths library before the object files, so the last step has to be done by hand.

## How it was brought back

The rules are not in the code: each variant is a text file that says which pieces capture which, what the special squares
do, who may stand where. The port reads the same files.

The original could be run in two ways, and both were used. Its two libraries answer a small C program that asks for the
legal moves, the captures, the winner and the computer's move, position after position; the JavaScript has to give the
same answers. And its X window can be opened on a virtual display and photographed, so the board the page draws can be
compared with it pixel by pixel.

The window needed one thing first. It waits, after opening, for an event that only a window manager sends, and a virtual
display has none: the photographs came out black until a window manager of twenty lines was written for it.

## What the program does that is kept

- **The computer never varies.** It uses no random numbers: the same position and level always give the same move.
- **A move that would repeat the last two moves of both sides is not allowed**, so it is not offered.
- **Moving between two enemies is safe**: captures happen only around the square a piece arrives on.
- **Who begins depends on the rule file.** White, the king's side, in the program's own rules; black in Damian Walker's
  reconstructions.
- **Petteia and Latrunculi may go on for a long time**, above all between two computers.
- **No announcement of why.** The original only says that the game is over; the page adds who won and how.
