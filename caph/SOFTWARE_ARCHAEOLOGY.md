# The software archaeology behind Caph

This is the recovery story of this one game. The philosophy shared by every game in the collection (preserve the
reasoning and not just the artifact, verify by execution rather than resemblance, record provenance instead of erasing
it) is in [`../SOFTWARE_ARCHAEOLOGY.md`](../SOFTWARE_ARCHAEOLOGY.md).

## A drawing game from 2009-2010

Caph's own `CHANGELOG` starts on 27 December 2009, when the author rebuilt the build system and created the git
repository. Flying objects, map conversion and a patch by Alexander Potashev follow on 31 December. The data files are
committed in June 2010, version 1.0 in September 2010 ("Fixed greatest bug in physics core by one line :)"), and 1.1 a
month later. The release tarball's files are dated 25 October 2010; the commit it equals, ea84a0a, is of 16 October.
Two small fixes in December 2010 and a help file by another contributor in 2018 are the repository's last commits.

The game is a single C program with no physics library: about 1500 lines of Verlet integration in `phys.c`, where
every stroke the player draws is an object made of its own sample points, held together by distance links. A solid
links every pair of points, a rope links neighbours and can tear, a bendable object lets its links drift toward their
current length. Levels are text files written by the game's own editor.

## What M0 found, and what M1 had to settle

The M0 audit reached a HOLD verdict. It knew the release's published hash but had only seen the OS/2 fork of 2026, so
the licence and the identity of "1.1" rested on a derivative. M1 fetched the tarball and found three independent
records of its hash (FreeBSD ports, Arch Linux, FreshPorts). It cloned the author's SourceForge repository, which has
no tags, and found the 1.1 commit by content: a checkout of ea84a0a equals the tarball apart from two `.gitignore`
files. The source headers grant GPL version 3 "or (at your option) any later version" explicitly, so nothing about
the licence had to be assumed. One downstream package labels it version 3 only, and the headers win.

## Running a program from 2010

The original was built in WSL with gcc 12 against SDL 1.2.14, libpng 1.2.44 and zlib 1.2.5, the versions of its time,
compiled from their own tarballs. The game ran headless on SDL's dummy video driver through its own software renderer,
a build option the README documents. A link-time shim replaced the clock and the event queue, so a run is a script of
mouse and key events on a virtual 16 ms frame, and the same script gives the same screenshots every time.

For the physics, a small C harness drives `phys.c` and `maps.c` through their public functions and prints the whole
world as float bit patterns after every step. Counters for the collision passes were added in a separate patch, and
the instrumented and plain builds were shown to print identical traces.

## The float question

The release builds with `-O3 -ffast-math`. That flag lets the compiler reorder float sums, so the program's numbers
are a property of one compiler at one optimisation level as much as of the source. The study in
`evidence/fastmath-study.txt` takes the flag apart and finds the change in `-fassociative-math`. The same source at
`-O2` gives a third set of numbers, as far from the `-O3` build as the JavaScript is.

The translation therefore targets the one well-defined reading of the source: each `float` operation rounded once,
as IEEE single precision says. JavaScript gets there with `Math.fround` after every operation. On 41 scenarios,
including every level for 8 seconds, its trace equals the strict C build's bit for bit, and its events (creations,
deletions, tears, wins) match the release build's at the same ticks in 38 of 40. The two exceptions are float-mode
effects: one rope link of the supermassive level that tears only in IEEE arithmetic, and a NaN object that only the
`-O3` build keeps.

## Whose picture?

M2 translated the game loop and the drawing. The loop was the easy half. Run under the same scripted mouse and keyboard
events as the original, the port's world equals the strict C build's on every frame.

The drawing raised a question M1 could avoid: which picture is the original? The release builds with OpenGL by
default and has a software renderer as an option. The M1 shim had used the software one, because it runs without a
graphics driver, and it turned out not to be the release's look: it swaps red and blue on the paper, draws no
overlays, and leaves the brush untinted.

OpenGL itself does not define a picture to the pixel; each driver rounds in its own way. So the oracle became one
named driver. The original runs headless on Mesa 22.3.6's software rasterizer, llvmpipe, through OSMesa, from Debian
packages pinned by hash. Even that needed a decision. Caph asks for "some compressed format" for its textures, llvmpipe
chooses a lossy one, and the paper came out in 4x4 blocks. Keeping the textures uncompressed is just as conformant, and
shows the files as their author drew them, so the shim asks for that.

The port then follows llvmpipe's own rules, read in Mesa's source and checked against its frames. Four of them showed
up only in the pictures:

1. **The quad split.** A quad is split along the diagonal from its first vertex to its third, not the other one. On the
   paper's rows that fall exactly on a texel boundary, float rounding picks the texel by triangle.
2. **Blending.** It rounds two products separately; a single rounded mix gets one pixel in four wrong.
3. **Clipping.** Lines along the screen's edge are clipped in Mesa's C code, which places the new end a fraction away
   from the vertex shader's arithmetic.
4. **The brush before the first mouse motion.** It is drawn from two uninitialised variables, which hold zeros, so it
   sits in the top-left corner.

With those, the 53 screenshots of four scripts are identical, pixel for pixel.

The Windows release is kept but was not run.
