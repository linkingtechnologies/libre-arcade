# Ant-Eater (Ed Fries, Romox, Atari 8-bit): M0 archaeological report

Scope: recovery, authenticity, licensing and admission audit. No port code, nothing
committed or published. Date: 2026-12-28.

## Verdict

**GO, with conditions.** Technically the material is as good as it gets: sources,
object files and graphics of one build are all on the author's disk, they agree with
each other to the byte, and they make a cartridge that runs. The game has an identity
of its own.

**The weak point is the chain of rights, not the code.** The MIT notice upstream names
Kay Savetz, not Ed Fries, and the game's own title screen says
`COPYRIGHT 1983 ROMOX INC`. Accepting that residual risk is the collection owner's
decision (see [LICENSE-AUDIT.md](LICENSE-AUDIT.md)).

## What M0 established

1. **The sources are authentic as sources of the disk's binaries.** The six exported
   `.src` files equal the tokenized MAC/65 files on the disk, 2,492 lines of 2,492.
   `TITLE.OBJ` and `DATANT.OBJ` are rebuilt byte for byte from them unchanged.
   `DSPANT.OBJ` is rebuilt byte for byte after restoring the cartridge addresses and
   three small code differences.
2. **The disk holds a whole 8K cartridge.** Three object files plus `ANTSET.CHR` fill
   `$A000-$BFFF` without overlapping, with a valid cartridge header. It boots, shows
   the title, starts a game and plays its recorded demonstration.
3. **The export is incomplete.** The title font and the demonstration's input
   recording exist only in `ANTSET.CHR`, inside the disk image.
4. **The disk build is probably not the one Romox sold.** It says 1983 and offers a
   level choice; the upstream screenshot says 1982 and has no level line, and a 2015
   interviewer states that the released version has no level choice.
5. **The MIT grant is attested second hand.** No statement in Ed Fries's own words was
   found.
6. **The disk image carries third-party commercial software** (OSS OS/A+, MAC/65,
   BUG/65). It must not enter the repository, and MIT cannot cover it.
7. **It is not a Dig Dug clone.** It shares a setting and two devices with it, and
   differs in goal, weapon, enemy movement and cast. It is not a clone of the arcade
   Anteater either, where the roles are reversed.

## Conditions for admission

| | Condition |
|---|---|
| C1 | Credit Ed Fries as author and Romox as original publisher; keep the upstream `LICENSE` verbatim and record that it names Kay Savetz. |
| C2 | Never commit `anteater.xfd`. |
| C3 | Ship no Atari font: draw own glyphs for the score line (the game uses the OS ROM font there) and leave out the unused copy at `$BE00-$BFF7`. |
| C4 | No Dig Dug or arcade Anteater asset, name or tag in branding. "Ant-Eater" is used because it is this work's own historical title. |
| C5 | Describe the port as the 1983 disk revision, not as "the cartridge Romox sold". |

## Open points

- Which revision shipped. Only a dump of a retail cartridge would settle it. That is a
  third-party copy and was not downloaded.
- Ed Fries's contract with Romox, and who holds Romox's rights today.
- Not read: the AtariAge release thread (HTTP 403), a 425business profile (HTTP 429),
  the audio of ANTIC interview 409 (no transcript exists).
- The emulator used here is approximate (no cycle-exact DMA timing) and was not
  compared with a real Atari or an established emulator. Game speed comes from delay
  loops, so M1 has to measure timing against an accurate reference before any parity
  claim.
- Trademark registers were not searched for "Ant-Eater" or "Anteater".

## Proposed M1

Port from `reference/` with the cartridge addresses. The executable oracle (level 1 of
the collection's hierarchy) is within reach: run the rebuilt cartridge in the harness
and compare the port's state after every main-loop pass, as done for Lawn Mower and
Zooming Secretary. First step: check the harness's video, collisions and timing
against an established emulator.

## Deliverables

| Requested | Here |
|---|---|
| Authenticity of the MAC/65 sources, XFD against SRC | [SOURCE-PROVENANCE.md](SOURCE-PROVENANCE.md) |
| MIT licence of 2021, third-party material | [LICENSE-AUDIT.md](LICENSE-AUDIT.md) |
| Modules, algorithms and their originality | [TECHNICAL-ANALYSIS.md](TECHNICAL-ANALYSIS.md) |
| Dig Dug, intellectual property, identity and admission | [IP-AUDIT.md](IP-AUDIT.md) |

Evidence: `evidence/m0/verify.log`, `evidence/m0/screenshots/`.
Reference: `reference/edfries-anteater/` (upstream without the disk image).

To reproduce, from `ant-eater/`, with a clone of the upstream repository:

```sh
node tools/m0/verify.mjs <clone>
node tools/m0/screens.mjs <clone> <output-directory>
```
