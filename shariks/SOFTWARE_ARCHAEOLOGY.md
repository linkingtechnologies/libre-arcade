# Software archaeology: Shariks

The shared approach is described in
[`../SOFTWARE_ARCHAEOLOGY.md`](../SOFTWARE_ARCHAEOLOGY.md).

## What was found

A source archive on the author's own site, dated February 2014, holding about
2,200 lines of Java with no dependency beyond the standard library, the
pictures, and the program that packed them. It was written to run both as a
desktop program and as an applet. Browsers no longer run applets.

## What made it recoverable

The simulation is small and self-contained, so the original classes can be
driven without a window: the oracle calls `Field.update` directly with a fixed
frame time and seeds the two random generators, one of them by reflection.
The renderer can likewise draw into an off-screen image.

## What had to be matched

- Single-precision arithmetic. Collisions are solved one by one in order of
  occurrence, so a difference in the last bit soon sends balls elsewhere.
- The order of random draws. Each rope consumes a number every time it pulls.
- Java's smooth image reduction. The browser's own scaling gives visibly
  different sprites, so the area-averaging filter is rewritten.
- Faint pixels. A canvas multiplies colours by transparency and loses them, so
  the page decodes the sprite PNGs itself.

## A detour

A first web edition prepared for this game kept the physics idea but replaced
the goal with a timed score. It was not a port of Shariks, and this port was
written from the Java source instead.
