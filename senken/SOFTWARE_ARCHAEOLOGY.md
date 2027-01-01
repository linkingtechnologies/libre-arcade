# Senken: recovering it

The collection's approach is in [`../SOFTWARE_ARCHAEOLOGY.md`](../SOFTWARE_ARCHAEOLOGY.md).

## What was left

Senken is an isometric city builder written in C in 2003 by Tim Martin. It is two
programs: a server that holds every rule and speaks lines of text, and a
graphical client. Development stopped around the end of 2003, the download sites
disappeared and FreeBSD dropped its package in January 2025. The archive survives
on the Gentoo mirrors.

## What made it recoverable

The split in two. The server needs no display and no library beyond C's, so it
can be built today and driven by a script. With a fixed random seed it plays the
same game twice, which turns the original into the judge of its own port.

Except that it did not, at first. It reads memory it never wrote, and how that
memory happens to be filled changes the town. The harness starts every block as
zeros; a JavaScript port starts that way by nature.

## The rules

The rules were transcribed first, without an interface, and compared byte for
byte with what the server says (`specs/port-map.md`). What that took was mostly
C itself: glibc's random numbers in the same order, integer division, single
precision where the source rounds through it, the order in which a compiler
evaluates two arguments.

Two differences were found by the comparison, not by reading:

- In one town a road ran off the edge of the map. The original looks up the type
  of that square before the start of its table, finds a zero, which means empty
  land, and carries on. The port had to say the same.
- In the same town, after eleven months, one farm too many. Closing a bankrupt
  company, the original also drops from its list the farms just before it. They
  stay on the map, and nobody is ever hired there again.

## The map

The client draws with its own routines on an SDL surface, inside a GTK window.
Those routines need no window: linked with the server and pointed at a piece of
memory, they paint the same map, which can then be compared pixel by pixel. What
had to be found was in SDL 1.2 more than in the game: how it rounds when it
blends, and which pictures it blends at all.

The comparison also explained the black holes seen when the original was first
run. On joining a game the client rebuilds the map square by square, and in doing
so forgets which squares belong to a large building. It then draws none of them.
Schools, hospitals and power stations are in the data and missing from the
screen, unless you build them yourself while playing. The port draws them.

The long blocks of flats left black too, in smaller pieces: the original places a
building of one square by two half a square off. Here the port could not be right
and identical at once, so the same correction was made to a copy of the original,
and the comparison is with that.

## Building

The same trick works for the tools. The client's handlers for the mouse are
ordinary functions, so the program that paints into memory can call them with
made-up button presses, and let its own server answer. What it marks, what it
asks the server and what the town looks like afterwards can all be compared. The
strangeness found this way stays: flattening takes a row and a column more than
it showed, and a road drawn one way loses its last square.

## Time

The server already knew how to pass a day, and had been compared over two years.
What was left was a clock: the original's was a loop that looked at the wall
between one network message and the next. The page has a timer with the same four
day lengths. Towns built by the port and by the original, then left to run, end up
the same square for square, down to the money.

## Reports

The report windows were GTK lists. Replacing the few calls that fill a list with
calls that write the row down was enough to have the original's own code state
its figures as text. Two things came out of reading it: the column headed "Last
Year" has always shown the total of all time, and a lost game is announced again
every month.

## Not done

Nobody has won a
scenario, in the original or here: the message of a goal met was compared on a
scenario made to be already won.
