# Software archaeology: Toy Cars

The collection's principles are in [`../SOFTWARE_ARCHAEOLOGY.md`](../SOFTWARE_ARCHAEOLOGY.md). This is what recovering
this game took.

## The find

Toy Cars grew on SourceForge from 2005 to 2009: a racing game seen from above, with a tyre model borrowed from vehicle
dynamics (Pacejka's curves), its own small libraries for collisions and sprites, and editors for tracks and cars. A new
interface was started after the last release and never published.

## Running it again

The sources of 0.3.10 still compile, with an old SDL built for the purpose. The sound library, FMOD, is not free: a
stand-in that plays nothing and writes down each call takes its place. To compare a port with it, the game must be made repeatable. It reads the time of day to know how long each picture
lasts, so a race never happens twice; `tools/oracle/` gives it a clock that advances by a fixed step, keys from a script,
and writes down the whole state of the race at every picture. The original's code is not touched.

## Getting the same numbers

Two things stood between the port and equality. The game does not use the system's `drand48`: a macro that is always
true makes it define its own, on top of `random()`. And the sines and exponentials of two libraries differ now and then
in the last bit, which in a physics game becomes a different race. The oracle therefore records those results, and the
comparison hands them to the port. With that, all 15,215 pictures recorded are equal.

Even the order in which the compiled program evaluates two arguments had to be followed: the spray of dust draws two
random numbers in one call, and the second comes first.

## Listening without the library

The calls to FMOD say what the game wants heard, and they could be compared like the rest. They showed two things a
reading had missed. The places of the cars are taken after they have moved and before the ones that touch are pushed
apart, so the port now takes them at the same point. And the explosion never receives its four metres of full volume,
because the line that should set them names the crash sound again: it keeps FMOD's own metre, and so does the port.

## What the original gets wrong, and what the port does about it

- The Corner track does not load on a system where the case of a file name counts.
- In Hot Potato the bomb is deleted when it explodes, and the next hard collision still speaks to it. A long test race
  crashed the original with a corrupted memory report; with AddressSanitizer the cause showed.
- The small map is painted over memory that was never written, so it comes with coloured patches.
- The pause writes its text and does not show it.

The port does not reproduce these. Quirks of play stay.

## What was not recovered

The title song has no licence and stayed behind. Nobody states where the sound effects and the title picture come from.
The calls for sound match the original's; what FMOD made of them was rebuilt on Web Audio and not compared by ear. No
real phone has run it.
