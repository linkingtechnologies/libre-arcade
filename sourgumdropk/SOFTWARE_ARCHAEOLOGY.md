# The software archaeology behind SourGumdropK

This is SourGumdropK's own recovery story. For the philosophy shared by every game in this collection, see
[`../SOFTWARE_ARCHAEOLOGY.md`](../SOFTWARE_ARCHAEOLOGY.md).

## A program that teaches

Rod Gerstad's program plays Kakuro, but its centre is the solver: fifteen ways of reasoning about a puzzle, each with a
button that turns red when it has something to show, the cells that cause the deduction in one colour and those it changes in
another. Version 2.10 is dated May 2011. The author's site, sourgumdrop.org.uk, has since gone.

## Python 2 and Tkinter

The program is one file of about eleven thousand lines. Python 2 is no longer installed on most machines, so it is converted
in memory by `lib2to3` to be run: whole-number division keeps its old meaning, and sets are walked in ascending order.

## Translating instead of rewriting

The solver decides what a hint is by the order in which it looks at things, and the window code is where the rules of play
live: what a click on a candidate does, what is greyed out, what is redrawn. Writing either again would have meant guessing.
So a script translates the whole file, statement by statement, and a small replacement of Tkinter keeps the widgets that the
program builds. The page draws those widgets; it knows nothing about Kakuro.

This also gives the comparison: the same replacement, written in Python, runs the original. After every action both sides
list every widget with its options, and the lists must be equal.

## What the comparison found

- In the port, a division of two numbers with decimals was rounded down, as Python 2 does for whole numbers. The "best guess"
  method then picked another cell.
- The first translation left out the program's `assert` lines. They are part of how it behaves: a failing one stops the
  action halfway, for instance when an undo would bring back a candidate that is already there.
- `list[0]` was written as a plain JavaScript lookup, which does not fail on a number. On a puzzle typed twice, the port
  went on where the original stops.
- A few places where Python treats `True` as 1, where a method is passed around without being called, and where an option has
  two names in Tk.
- In the original, some damaged puzzle files make the program close itself. The port says so instead, and starts again.
