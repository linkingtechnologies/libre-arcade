# Third-party notices

## Ant-Eater, by Ed Fries

- Author: Ed Fries. Original publisher: Romox, Inc. (the title screen reads `COPYRIGHT 1983 ROMOX INC`).
- Sources: <https://github.com/savetz/edfries-anteater>, published by Kay Savetz in 2021, preserved without the disk image in `reference/edfries-anteater/`.
- Licence: MIT, as published there. The notice names Kay Savetz; the repository's README states that Ed Fries released the code under it. See [`PROVENANCE.md`](PROVENANCE.md) for what that does and does not establish.

```
MIT License

Copyright (c) 2021 Kay Savetz

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

This notice applies to `public/src/data.js` (the game's graphics, tables, demonstration and music, taken from the program) and, together with the GPL, to `public/src/game.js` and `title.js` (the transcription of the program). The game in `public/` is deployed with these files; their headers carry the copyright.

## The port

The code written for the port is GNU General Public License, version 3 or later (`LICENSE`).

## Not included

No disk image, no Atari operating system or font, no program of OSS or McStuff, no asset of any other game. The interface uses the system's own font. The only external request is the analytics beacon described in the collection's root `AGENTS.md`.

## Tools

`tools/m0/lib/mos6502.mjs` is a copy, with decimal mode added, of the processor written for Lawn Mower's oracle in this collection.
