# Sea Chase: provenance and rights (M0)

Facts and their sources, as found on 2026-12-28. This is not legal advice.

## Chain of the material

1. Fries wrote the game on an Atari 800; the source header reads `SEA CHASE BY EDDY FRIES / FOR ROMOX INC.
   4/14/83`.
2. In March 2021 Kay Savetz interviewed Fries. The
   [interview page](https://ataripodcast.libsyn.com/ed-fries-romox-ant-eater-princess-and-frog-sea-chase)
   says: "After the interview, Ed sent me the assembly language source code to five games, which he
   graciously released as open source."
3. On 2021-03-30 Savetz published the repository (commits `4714bfe`, `50874d9`): the disk image, a title
   screenshot, a PDF listing and text exports of six source files.
4. In 2022 a third party (`ElectronicsArchiver`) reorganised it; Savetz merged the pull request
   (`1138143`).

## The MIT release

| Question | Answer |
|---|---|
| Is the repository MIT? | yes, since its first commit |
| Who does the licence file name? | first `Copyright (c) 2021 Kay Savetz`; changed on 2022-08-03 (commit `699f9fd`, third party) to `Copyright (c) 1983 Ed Fries` |
| Did the author release it? | according to Savetz, who received the files from him: the interview page above, and the READMEs of the sibling repositories [Nitro](https://github.com/savetz/edfries-nitro) and [Ant Eater](https://github.com/savetz/edfries-anteater): "Ed has released this code under the MIT License." |
| Is there a statement in Fries's own words? | **none found** |

The licence is well supported for Fries's work, through a consistent second-hand account. Credit it as
"released by Ed Fries, published by Kay Savetz, MIT", keep the licence text as it is now, and record its
history. The `(c) 1983 Ed Fries` line was not written by either of them.

## Romox

- The title screen reads `COPYRIGHT 1983 / ROMOX INC`, so the published work carried Romox's notice, not
  Fries's alone. The prototype already reads `COPYRIGHT 1982 / ROMOX INC`.
- Its frame is made of boxed letters "R" (`SETSEA`, characters `$07`-`$0A`). They read as Romox's mark;
  that was not checked against a Romox logo.
- In a [2015 interview](https://www.ataricompendium.com/archives/interviews/ed_fries/interview_ed_fries.html)
  Fries says he worked on his own for Romox, mostly doing what they asked.
- **No contract, assignment or royalty term was found.** Whether Fries kept the copyright, licensed it or
  assigned it is unknown.
- Romox closed in 1984 ([Wikipedia](https://en.wikipedia.org/wiki/Romox)). No successor claiming its
  software was found; no thorough search was possible and the copyright registry was unreachable.

The MIT grant can cover only what Fries owns. A claim from a company gone for forty years looks unlikely,
but it has not been excluded.

## By kind of material

| Material | Where | Author, as far as known | Status | For a release |
|---|---|---|---|---|
| Program code | `DSPSEA`, `TITLE`, `PLAYER`, `BRDSEA`, `SCORER`, `BONUS` | Fries | MIT | use |
| Game tiles, sprites, treasures | `DATSEA`, tables in `DSPSEA` | Fries (interview: he did his own graphics; AtariMania credits him) | MIT | use; see the note below |
| Title font | `SETSEA.CHR` | bold letters: drawn for the game; thin ones: apparently Atari's | mixed, see below | use only the redrawn characters |
| "R" frame, `ROMOX INC` text | `SETSEA`, `TITLE` | Romox's name and apparent mark | not Fries's to license | decide: keep as historical fact, or replace the frame and state the publisher in the credits |
| Title tune | `NOTES` in `TITLE` | transcription by Fries; **composition unidentified** | the MIT grant cannot cover another composer's tune | identify before release |
| Sound effects | POKEY register writes in the code | Fries | MIT | use |
| Status line and message font | Atari OS ROM, `$E000` | Atari | not in the material, not free | replace |
| `Title.jpg`, `title.pdf` | repository | screenshot and listing, published by Savetz | derived from the above | not needed |

The title font keeps thin shapes for characters the game never shows. They match the Atari ROM font as I
know it, which was not compared with a ROM file. The prototype has thin `3`, `L` and `U`, and the release
bold ones, drawn once `1983` and `DIFFICULTY` needed them. That points to a copy of the ROM font edited
letter by letter.

The two dumps are third parties' copies from AtariMania. The repository's MIT file does not speak of them,
and the prototype's binary is not in the release, so neither is copied here.

Fries says in the 2015 interview that for music he mostly converted classical pieces from sheet music. That
is a general statement and does not identify this tune.

One of the nine treasure shapes is a disc with a wedge-shaped mouth and resembles Pac-Man. That is an
observation about 8x8 pixels, not a finding about intent.

## Third-party software on the disk

`seachase.xfd` is not only Fries's work. It contains:

| File | Its own notice |
|---|---|
| `DOS.SYS` | OSS OS/A+ version 2.00, Copyright (C) 1982 OSS, Inc. |
| `MAC65.COM` | OSS MAC/65, (c) 1982 Stephen D. Lawrow |
| `BUG65.COM` | BUG/65 Version 2.0, Copyright 1982 McStuff Co. |
| `KEYBUF.COM`, `MOVIT.COM` | no notice seen |

The repository's MIT file cannot license these. **Do not copy the disk image into libre-arcade.** Extract
Fries's files from a clone instead; `tools/m0/analyze.mjs` does so in memory, and
[SOURCE-MANIFEST.json](SOURCE-MANIFEST.json) records the hashes.

## Name

"Sea Chase" is the game's own historical name, which `AGENTS.md` allows as a folder and title. No trademark
search was made.
