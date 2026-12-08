# Third-party notices

## Caph 1.1, by Roman Belov

- **Author.** Roman Belov ("Copyright (C) 2009 Roman Belov" in every source file; SourceForge user `amaora`, named
  in the README's feedback section). The project page is `https://sourceforge.net/projects/caphgame/`.
- **Licence.** Every C source and header of the release says: "This program is free software: you can redistribute
  it and/or modify it under the terms of the GNU General Public License as published by the Free Software
  Foundation, either version 3 of the License, or (at your option) any later version." The release's `COPYING` is
  the text of the GNU GPL version 3, and is this folder's `LICENSE`.
- **What of it is here.**
  - `reference/caph-1.1.tar.bz2`, the release, unchanged, and `reference/caph-1.1/`, its extraction;
  - `reference/caphgame-code.bundle`, the author's git repository with all its refs;
  - `public/maps/`, the 25 levels and `maps.list`, unchanged;
  - `public/img/`, the release's `paper.png`, `brush.png` and `icon.png`, unchanged;
  - `public/src/phys.mjs`, `maps.mjs`, `game.mjs` and `render.mjs`, translations of `src/phys.c`, `src/maps.c`,
    `src/caph.c` and `src/draw.c`, which carry the author's copyright line next to their own.
- **Maps and images.** They have no notice of their own. They are treated as the author's, under the release's
  licence, by inference (`docs/m1/LICENSE-AUDIT.md`). The three images (`icon.png`, `brush.png`, `paper.png`) are
  shipped in `public/img/` on that inference; the owner decided on 2026-12-07 to keep the original paper.
- **The name.** "Caph" is the name the author gave his game, used here to say which game this is.

## Alexander Potashev

A patch to the release's `src/draw.c` ("amd64 fix", commit 785d34c, 2009-12-31, committed by the author with this
attribution), under the file's GPL-3.0-or-later licence. It is part of the release kept in `reference/`, and of the
`draw.c` that `public/src/render.mjs` translates.

## Mesa

`public/src/render.mjs` draws Caph's OpenGL calls the way Mesa 22.3.6's llvmpipe draws them, so that its pictures
equal the original's on that implementation (`docs/m2/RENDERER.md`). The rules were transcribed from Mesa's sources
(tag `mesa-22.3.6`): the line set-up of `lp_setup_line.c`, the triangle set-up of `lp_setup_tri.c` and
`lp_state_setup.c`, the rasterizer's edge test, the interpolation of `lp_bld_interp.c`, the blending of
`lp_bld_blend_aos.c` and `lp_bld_arit.c`, the clipping of `draw_pipe_clip.c` (Copyright 2007-2010 VMware, Inc.), and
the matrix arithmetic of `m_matrix.c` (Copyright 1999-2005 Brian Paul). Those files are under the MIT licence, whose
text, as it stands in `lp_setup_line.c`, is:

> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
> documentation files (the "Software"), to deal in the Software without restriction, including without limitation
> the rights to use, copy, modify, merge, publish, distribute, sub license, and/or sell copies of the Software, and
> to permit persons to whom the Software is furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice (including the next paragraph) shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO
> THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NON-INFRINGEMENT. IN NO EVENT SHALL VMWARE
> AND/OR ITS SUPPLIERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
> OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

`render.mjs` is therefore `GPL-3.0-or-later AND MIT`. No Mesa file is copied into this folder.

## Not redistributed

- The Windows release's `SDL.dll` (SDL 1.2, GNU LGPL 2.1), `libpng3.dll` (libpng licence) and `zlib1.dll` (zlib
  licence), and its `caph.exe`: kept only locally in `reference/local/`, ignored by git.
- SDL 1.2.14, zlib 1.2.5 and libpng 1.2.44, which `tools/oracle/build-deps.sh` downloads (with SHA-256 checks) and
  builds outside this folder to run the original. They are not part of the port.
- The AmigaOS 4 port (`caphgame.lha`) and the OS/2 fork, used only for comparison.
- Mesa 22.3.6 (OSMesa, llvmpipe; MIT and other permissive licences), LLVM 15 and their Debian 12 dependencies, which
  `tools/oracle/fetch-osmesa.sh` downloads (with SHA-256 checks) outside this folder to run the original's OpenGL
  build headless. They are not part of the port.

## Tooling

ESLint (MIT) is a development dependency, installed by `npm install` and not committed.
