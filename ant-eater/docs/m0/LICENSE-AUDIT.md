# Licence audit

Not legal advice. It records what the evidence says and what it does not.

## The MIT grant

| Source | What it says | Who speaks |
|---|---|---|
| `LICENSE` (2021-03-30) | MIT text, `Copyright (c) 2021 Kay Savetz` | the repository |
| `README.md` | Ed has released this code under the MIT License | Savetz |
| ANTIC interview 409 page | Ed sent the sources and released them as open source (no licence named) | Savetz |

Findings:

- **The notice does not name Ed Fries.** Savetz's other Fries repositories
  (`seachase`, `frog`, `nitro`, `chess`) started with the same line, so it looks like
  a template filled with the uploader's name. Sea Chase's now reads
  `1983 Ed Fries`; that change came in 2022 from a third party's formatting pull
  request, so it is not evidence from Fries.
- **No first-hand statement by Fries was found** in the pages read. The grant is
  attested by a named person who says he received the disk from the author. This is
  credible and was public for years, but it is second hand.
- The grant says "this code". Graphics and music data are part of those source files
  or of the disk from Fries; the README does not list them separately.

## Chain of title

- The title screen of the author's own source says `COPYRIGHT 1983 ROMOX INC`.
- Romox commissioned the game: Fries says they sent a hand-drawn sketch of the screen
  and a short description of the gameplay, and he built the game from that, working on
  his own (Atari Compendium, 2015).
- Romox ceased in 1984 (Fries, same interview; Wikipedia says late 1984).
- Contract terms: not seen. A search summary of a 425business profile mentions a 5%
  royalty and no advance; the page itself could not be read, so this is unconfirmed.
- No successor claiming Romox's catalogue was identified. No dedicated search of
  corporate or copyright records was made.

So it is **not established** whether Fries kept the copyright, licensed it to Romox or
assigned it. The MIT notice cannot settle that. The practical chance of a claim looks
small (publisher gone for over forty years, source public since 2021), but that is a
judgement, not a licence.

## What MIT does not cover

| Item | Owner / origin | Where | Action |
|---|---|---|---|
| OS/A+ 2.00 (`DOS.SYS`) | OSS, Inc., 1982 | disk | disk not kept |
| MAC/65 | Stephen D. Lawrow / OSS, 1982 | disk | disk not kept |
| BUG/65 2.0 | McStuff Co., 1982 | disk | disk not kept |
| `KEYBUF.COM` | no notice, origin unknown | disk | disk not kept |
| Atari OS font, graphics and lower case | Atari | `ANTSET.CHR`, `$BE00-$BFF7`; never displayed | do not ship |
| Atari OS font at `$E000` | Atari | used at run time for the score line, not in the files | draw own glyphs |
| Title music | J. S. Bach, Invention No. 8 in F, BWV 779 | `title.src`, `NOTES` | composition is public domain |
| `anteater.jpg` | screenshot, capture source unknown | upstream | reference only |

Notes:

- The Atari glyphs were recognised from a few characters (heart, `a`, `b`, `e`) typed
  from memory and found in the file; no ROM dump was used for comparison.
- The bold capitals at `$BC00-$BDFF`, used by the title, differ from the Atari ones.
  Fries says he drew all the graphics himself (a general statement about his games).
- The tune was identified from its note values, not by ear. Fries says he took music
  from classical sheet music.
- No third-party code was found in the game: its only external calls are three OS
  entry points (`$E45C`, `$E462`, `$E465`).

## For the collection

- Upstream files: MIT, notice kept verbatim in `reference/`.
- New tools and any port: GPL-3.0-or-later, as elsewhere in the collection; the MIT
  notice travels with derived code and data.
- A port's `PROVENANCE.md` and `THIRD_PARTY_NOTICES.md` must state the two gaps above
  (name on the notice, Romox line) plainly.
