# Recovering Graph Game

The collection's approach is in the root
[SOFTWARE_ARCHAEOLOGY.md](../SOFTWARE_ARCHAEOLOGY.md). This is what it meant
here.

## The find

A 63 KB source archive on its author's site of old games: sixteen Java classes
and a resource builder, written for applets and Java Web Start, neither of
which a current browser runs.

## What was worth keeping

Not the window, but two pieces of method: a generator that lays out a network
whose links do not cross, and a computer player that judges a link by how many
short routes pass through it. Two Java files of about 250 lines each carry them.

## How it was checked

Java's `Math.random` draws from a generator that can be seeded by reflection,
and `java.util.Random` is fully specified. So the unmodified classes and the
port can be given the same numbers, and must then produce the same board, the
same edge values to the last bit and the same moves. Mistakes put in on
purpose (another sort, double precision, the textbook version of Yen's
algorithm) were all caught.

## What the comparison brought to light

- Java sorts candidates with its own quicksort; ties decide which links exist.
- The crossing test gives different answers depending on which segment is
  asked, and now and then lets two links cross.
- About 2 in 1,000 of the sparsest boards start with A and B unconnected.
- A point exactly on a link can fail to select it (`NaN` from a square root).

The first three are kept. The last is fixed, because touch input turns it into
a fault a player meets; see [CODE-PROVENANCE.md](CODE-PROVENANCE.md).
