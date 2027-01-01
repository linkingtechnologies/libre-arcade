# Third-party notices

This project's own code is GPL-3.0-or-later. It is a port of Netris, whose
original copyright and license are preserved below and in `reference/netris/`.

## Netris 0.52

- Upstream project: Netris — "A free networked version of T\*tris"
- Upstream author: Mark H. Weaver <mhw@netris.org>
- Copyright: 1994, 1995, 1996, 1999 Mark H. Weaver
- Upstream license: GNU GPL version 2 or later (`GPL-2.0-or-later`), stated
  verbatim in the header of every original source file, e.g. `game.c`:
  "either version 2 of the License, or (at your option) any later version"
- Original site: `netris.org` (no longer resolving; last archived by the
  Wayback Machine on 31 August 2011:
  https://web.archive.org/web/20110831162119/http://netris.org/)
- Distribution source used here: the pristine `netris_0.52.orig.tar.gz`
  preserved in Debian's package archive (`ftp://ftp.netris.org/pub/netris/`
  at the time of packaging), unchanged since 2005
- Full upstream license text: `reference/netris/COPYING`
- Reference snapshot: `reference/netris/`

The JavaScript ports (`public/src/engine.js`, `robot.js`, `screen.js`, `loop.js` and `timer.js`) are
distributed as part of this project under `GPL-3.0-or-later`, using the "or
later" permission of the upstream `GPL-2.0-or-later` license. The untouched C
sources in `reference/netris/` remain under their original license and
copyright notices; this project's GPL-3.0-or-later declaration does not
replace them.

## xtbot, from xtris 1.15

- Upstream project: xtris, "a multi-player version of Tetris for the X Window
  system", with its automatic player xtbot
- Author: Roger Espel Llima <roger.espel.llima@pobox.com>
- Copyright: 1996 Roger Espel Llima
- License: GNU GPL version 2 or later (`GPL-2.0-or-later`). The source headers
  name the GNU General Public License without a number and point to `COPYING`;
  the project's README says "either version 2 of the License, or (at your
  option) any later version"
- Distribution source used: Debian's archive of xtris 1.15-9,
  https://sources.debian.org/src/xtris/1.15-9/ (fetched 2026-12-31)
- Reference snapshot: `reference/xtbot/` (only the files that concern the bot),
  license text in `reference/xtbot/COPYING`
- SHA-256: `decide.c` 83f7579852559a458db7b0d01a5d8838180e6dc33e60e67a1f9d248c07256023,
  `xtbot.c` bda0d53495b8717beaebaadbbabcf31b9786e2eddd7f7ea7d7fd485ce077463c

`public/src/xtbot.js` and `public/src/pace.js` (`make_simkeys()`) are ports of
it, distributed under `GPL-3.0-or-later` using that "or later" permission.

## PyTetris

- Upstream project: https://github.com/janmaltel/pytetris
- Author: janmaltel
- Commit: `a60475c89ed0fd9666c6e0f1df42c63f62a5b2aa`
- License: MIT, full text below
- What is used: the definitions of the eight BCTS features in
  `tetris/board.py`. `public/src/features.js` computes them in JavaScript,
  written from those definitions rather than transcribed; it keeps this notice.
  `tests/fixtures/features.json` holds numbers produced by PyTetris's own code.
  No PyTetris file, game engine, graphics or other asset is included.

```
MIT License

Copyright (c) 2019 janmaltel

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

## xlockmore 5.91, tetris mode

- Project: https://www.sillycycle.com/xlockmore.html
- Copyright: 1998 Jouk Jansen; 1992-1995 Q. Alex Zhao; changes by David Bagley
- License: a permission notice in the file itself, kept in
  `reference/xlockmore/tetris.c` and in `public/src/ai/xlock.js`
- Reference: `reference/xlockmore/tetris.c`, SHA-256
  `288a1dba45d1808a5b69826b1fb1f4a53f94e9262dab83ec323f4a15320e1e3a`
  (the archive's SHA-512 matched the project's)

## KSirtet (KDE games 2.2.2)

- Copyright: 1995 Eirik Eng; 1996-2001 Nicolas Hadacek
- License: GNU GPL version 2 or later, as stated for the program in
  `reference/ksirtet/LICENSE` (its source files carry no header); text in
  `reference/ksirtet/COPYING`
- Source: http://archive.debian.org/debian/pool/main/k/kdegames/ (the files that
  concern the player)
- Port: `public/src/ai/ksirtet.js`

## LTris 2.0.4

- Copyright: 2001 Michael Speck
- License: GNU GPL version 2 or later, stated in `cpu.c`; text in
  `reference/ltris/COPYING`
- Source: http://deb.debian.org/debian/pool/main/l/ltris/
- Port: `public/src/ai/ltris.js`

## Bastet 0.43.2

- Copyright: 2005-2009 Federico Poloni
- License: GNU GPL version 3 or later, stated in every source file; text in
  `reference/bastet/LICENSE`
- Source: http://deb.debian.org/debian/pool/main/b/bastet/
- Port: `public/src/ai/bastet.js`

## NullpoMino

- Project: https://github.com/nullpomino/nullpomino
- Copyright: 2010 NullNoname (`BasicAI.java`); the repository's `LICENSE` names
  TSTman, 2019
- License: BSD 3-Clause. Port: `public/src/ai/nullpomino.js`, which carries the
  notice. The repository's text:

```
BSD 3-Clause License

Copyright (c) 2019, TSTman
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its
   contributors may be used to endorse or promote products derived from
   this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

## Custom Tetris

- Project: https://github.com/ondras/custom-tetris
- License: BSD 3-Clause. Port: `public/src/ai/custom.js`, which carries the
  notice. The repository's text:

```
Copyright (c) 2005-2012, Ondrej Zara
All rights reserved.

Redistribution and use in source and binary forms, with or without modification, 
are permitted provided that the following conditions are met:

	* Redistributions of source code must retain the above copyright notice, 
	  this list of conditions and the following disclaimer.
	* Redistributions in binary form must reproduce the above copyright notice, 
	  this list of conditions and the following disclaimer in the documentation 
	  and/or other materials provided with the distribution.
	* Neither the name of Ondrej Zara nor the names of its contributors may be used 
	  to endorse or promote products derived from this software without specific 
	  prior written permission.
			
THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND 
ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED 
WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. 
IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, 
INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, 
BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, 
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY 
OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING 
NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, 
EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

## tetrisai

- Project: https://github.com/LeeYiyuan/tetrisai
- License: MIT. Port: `public/src/ai/tetrisai.js`, which carries the notice.

```
MIT License

Copyright (c) 2017 Yiyuan Lee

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

## El-Tetris

The method and its six weights are Islam El-Ashi's, from the article named in
`PROVENANCE.md`. `public/src/ai/eltetris.js` was written for this project; no
file of the AGPL program is included.
