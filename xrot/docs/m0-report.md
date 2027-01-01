# XRot: M0 report

Date: 2026-12-30. Scope: whether XRot can enter Libre Arcade. No porting code was written.

## Verdict

**GO, with two decisions for the maintainer** (see the end): the game is a declared clone of the style of Taito's *Cameltry*,
and its four background photographs have no stated origin.

The code is small, runs unmodified today, and its physics uses integers on a fixed time step, so a port can be checked exactly
against the original.

**Decided by the maintainer on 2026-12-30:** port 2.0.0 and replace the four backgrounds with free pictures, keeping the
originals out of the repository. Done: see [`../README.md`](../README.md).

## Source

XRot is by Masao Shiraishi (`msiro`), 1997-1998, written in C for X11 and first shown at a Meiji University festival in
November 1997.

| Version | Where | Size | SHA-256 |
|---|---|---|---|
| 1.3.2 (1998) | [FreeBSD distfiles mirror](https://mirror.nju.edu.cn/freebsd-ports/distfiles/xrot-1.3.2.tar.gz) | 138,867 | `83a4227078045959f4106d3085ec75cac15bf2f98760ad5f4bb3c9e6d99c7c3d` |
| 2.0.0 (2015) | [msiro/xrot](https://github.com/msiro/xrot), the author's repository | 136,694 | `315d18c06647ea723cacb1572b3a874b72d2dd1b7d4edefbd70accb93af3768f` |

The 1.3.2 checksum matches the one in FreeBSD's
[`distinfo`](https://cgit.freebsd.org/ports/plain/games/xrot/distinfo). Nothing was found to compare 2.0.0 with.

**The port should follow 2.0.0.** It is the author's own later version: it moves from 256 colours to TrueColor and adds an Xcode
project for macOS. The pictures are byte for byte those of 1.3.2, the course files differ only in their header comments, and
the differences read in `xrot.c` are types, prototypes, help texts and two options removed, not play.

## Licence

The README of both versions says, in Japanese: the software is free; it may be modified and redistributed; a modified version
may be redistributed with this README and a file that lists the changes; there is no warranty.

This is a short custom licence. A port can meet it by keeping the README and listing its changes. In my reading it does not
stop the new files of the port from being GPL-3.0-or-later, while the translated code keeps the author's terms.

No picture carries its own notice. The README makes no separate statement about them.

## Abandonment

- No browser version or remake of XRot was found (web searches and `gh search repos` / `gh search code`, 2026-12-30). Other
  rotate-the-maze browser games exist; none found says it derives from XRot.
- The author's last work on the game is 2.0.0, uploaded in April and May 2015. The same account has one other repository,
  last pushed in December 2015.
- FreeBSD still has a port of 1.3.2, with no individual maintainer.

The 2015 version is a later release by the author. I read it as dormant for eleven years, not as a maintained successor; the
rule in `AGENTS.md` leaves that judgement to the maintainer.

The author was not contacted.

## The game

Turn the whole maze with the left and right keys while gravity keeps pulling the ball down the screen, and reach the flashing
red zone. Up jumps when the ball is slow, down softens a bounce if timed well, space raises acceleration and top speed.
Seven courses: five by difficulty, two special, the last one generated at random. Best three times per course. No sound.

The README calls it an action game in the style of *Cameltry*, Taito's arcade game of 1989.

## Running the original

On WSL Debian, gcc 12.2, with `xmkmf` and `make xrot CDEBUGFLAGS="-O2 -fcommon -Wno-implicit"`, no source changes:

- **2.0.0** builds and runs on a 24-bit Xvfb. Title, course selection, the start of the first course and rotation were
  captured. It needs two X fonts (New Century Schoolbook, Times) that `xfonts-base` lacks; aliases to fixed fonts stood in.
- **1.3.2** builds but stops with a segmentation fault at start on an 8-bit Xvfb, also with `-noshm -size 200`. The cause was
  not investigated.

## Pictures

| Files | What they look like | Status |
|---|---|---|
| `bg1.xpm` to `bg4.xpm`, 200x200 | Photographs: a canyon, a redwood forest, dyed cloth, the surface of Mars | **Origin not stated.** They look taken from a photo collection |
| Walls, balls, frame, arrows, title, countdown | Small drawn or textured pictures | Package licence; textures may also be third-party |

## A port

- About 2,600 lines of C: `xrot.c` (physics and loop), `xwin.c` (drawing and courses), `title.c`, `record.c`, `check_sp.c`.
- One step every 30 ms; 64 rotation angles; fixed-point arithmetic; a 1024x1024 map and a 200x200 view in a 300x225 window.
- `rand()` chooses the background and ball and builds the random course, so glibc's generator has to be reproduced, as was
  done for XDémineur.
- `check_sp.c` sizes the view to the speed of the machine; a port fixes it at 200x200.
- The keys are five, so touch needs on-screen controls.

## Decisions for the maintainer

1. **Clone.** Accept a free game in the style of a commercial one? The page would not use the name *Cameltry* or any Taito
   material.
2. **Backgrounds.** (a) Replace them with pictures of known licence, for instance NASA or CC0 photographs of the same
   subjects, and say so (recommended); or (b) keep the originals on the package licence.
3. **Version.** Port 2.0.0, as recommended.

## Not done or not verified

Courses 2 to 7 were not played and no goal was reached; records were not tried; no comparison harness exists yet; the origin
of the pictures was not searched; no trademark search was made for the name.
