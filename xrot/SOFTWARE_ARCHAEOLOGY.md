# The software archaeology behind XRot

This is XRot's own recovery story. For the philosophy shared by every game in this collection, see
[`../SOFTWARE_ARCHAEOLOGY.md`](../SOFTWARE_ARCHAEOLOGY.md).

## A festival game

Masao Shiraishi wrote XRot in 1997 and first showed it at a Meiji University festival in November of that year. It was a
Unix program for X11 displays of 256 colours; FreeBSD still has a port of version 1.3.2 of 1998. In 2015 the author
published version 2.0.0 on GitHub, moved to 24-bit colour and with a project for macOS. The pictures and the courses are
those of 1.3.2.

## Running it today

2.0.0 builds on a current Linux without changing its sources and runs on a virtual X server. It asks for two fonts, New
Century Schoolbook and Times, that a modern system often lacks: they come from the X11 font distribution, and the port
draws its letters from the same files. 1.3.2 needs a 256-colour display and stopped at start in our attempt.

## What could not be kept

The four backgrounds are photographs: a canyon, a forest, dyed cloth, the surface of Mars. Nothing says where they came
from, so they are left out and replaced by free pictures of the same subjects. The comparison with the original makes its
own flat backgrounds, the same on both sides, and needs none of them.

## The original as judge

`tools/oracle/driver.c` calls the original's functions as they are and prints the state and a checksum of the picture after
every step. The first comparison found the game identical and five screens different. The causes were two: the port wrote a
space too many before the final time, and the driver had not set the highlighted line before drawing the course list, as the
original does. After both were put right there was no difference.

The arithmetic had one trap. In C an integer has no minus zero; JavaScript has one, and a jump could produce it. It changes
nothing on screen, but a strict test found it.

## What was not recovered

Nothing of 1.3.2's 256-colour behaviour. The Xcode project of 2.0.0 was not looked into.
