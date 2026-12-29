# Recovering Holotz's Castle

Part of [Libre Arcade](../SOFTWARE_ARCHAEOLOGY.md), which explains why the
collection does this.

The game is a single author's platformer from 2004, last released as 1.3.14 in
2009. Its website is gone; Debian still packages it. The port follows the C++
line by line instead of rebuilding the game from how it looks, because much of
its behaviour lives in details that look like accidents and that the levels were
played with:

- a ball enemy always sets out to the right, because its constructor picks the
  direction before the level file's parameter is read;
- a `switch` that stops you at breakable floor also keeps the old column for the
  downward test, even after the floor has started to give way;
- `Actions() & HCACTION_UP != 0` does not mean what it reads like, and happens
  to give the intended answer;
- the "static" enemy only animates: it does not even fall;
- the chaser's search does not clear what the previous search tried, and its
  author left the jump commented out, so it never jumps.

The chaser also writes past the end of its map and reads memory it never set.
How it behaved on a real machine depended on what that memory held; the port
takes the case where it holds zeroes.

The second of these was found by the oracle, on a random run, after every
hand-checked run had matched.

Of the 45 numbered level files, 11 are never played. Each has a script beside
it, and the game shows them as scenes: the characters walk and talk, and the
next level follows. The port does the same.
