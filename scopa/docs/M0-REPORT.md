# M0: Aldo Cumani's Scopa (2011), recovery audit

Audit date: 2026-12-28. No game implemented, nothing published.

## Verdict: GO

**Update 2026-12-28.** The owner accepted reading A of the licence (D1),
authorised M1 and decided to keep GoatCounter (D4). The verdict moves from HOLD to
GO; the text that follows stands as it was at the time of the audit.

### Verdict of the audit: HOLD

The recovery is technically ready and interesting. A single point remains to be
decided, on the licence of the code (D1). If the owner accepts the reading of
section 9 of the GPLv2 described in [LICENSE-AUDIT.md](LICENSE-AUDIT.md), the
verdict becomes **GO**.

Why not GO at once: the author writes "GNU General Public License (GPL - see the
file COPYING for details)" without a version number, the sources have no licence
headers and COPYING is the GPLv2. Section 9 allows choosing any version when the
program states none; one can however argue that the reference to COPYING points to
version 2. Besides, the collection's `AGENTS.md` says that a GPL-2.0 COPYING
without an explicit "or later" stays GPL-2.0-only.

| Criterion for GO | Outcome |
|---|---|
| Sources available and complete | Yes, rebuilt (5 bytes of difference: the serial number) |
| Licences compatible with GPLv3 | **To be decided** (code); graphics solvable |
| Archaeological interest | Yes: graphical Z-machine V6 and an AI with anomalies that can be documented |
| Playability of the original | Yes, with a test patch on Frotz 2.54 |
| No native HTML5/JS port | None found (search not exhaustive) |

## Verified facts

**Distribution and history**
- `scopa_z6.zip` from the IF Archive: 259219 bytes, SHA-256 `e31c2d72…9fd8ac`
  (all the hashes in [../reference/SHA256SUMS](../reference/SHA256SUMS)).
- Release 1, serial 110321; published on 21 March 2011 (IF Archive, IFWiki).
- A single author, Aldo Cumani. The date in the README is February 2011.

**Sources**
- `scopa.inf` and `milcards.h` are enough: they do not include the Inform library.
- Inform 6.31 (the version stated in the binary's header) produces 101376 bytes
  identical to `scopa.z6` except for 5 bytes of the serial number (compilation
  date). Inform 6.41 compiles without warnings but generates different code.

**Execution** (details below)
- The original binary **stops with "Illegal opcode"** in Frotz SDL 2.54 at the
  first button drawn; with the two `EXT:29` calls removed it plays.

**AI**: deterministic, one turn deep, plus a full search in the last deal. Three
anomalies, detailed in [ORIGINAL-AI-ANALYSIS.md](ORIGINAL-AI-ANALYSIS.md).

## Tests actually run

Interpreter: `sfrotz` 2.54 (Debian) in WSL, `dummy` video driver, simulated
clicks.

| Check | Outcome | How |
|---|---|---|
| Start of the unmodified original | "Illegal opcode" error | frame |
| Start of the test copy | Menu and table correct | frames |
| Complete game against the computer | 13 to 1 for the computer, "I WIN!!!", back to the menu | automatic clicks always on the cards in hand |
| Hand summaries | Points consistent with the counts shown in the frames checked | visual reading |
| French, Neapolitan, Sicilian decks | All drawn | frames |
| Scopa penalty, parity, tie-breaks | Confirmed | original routines in a test bench ([evidence/oracle.txt](evidence/oracle.txt)) |

**Not verified in execution**: that every capture follows the rules (read in the
source, not checked move by move), the choice among several combinations, a tie at
11 or more, the primiera with a suit missing, ESC and "abort", the Help and
Credits screens, a win by the human player, other interpreters (Windows Frotz,
Bocfel).

## Existing ports

- No HTML5/JavaScript port of Cumani's game found with web searches.
- The original runs in V6 interpreters (Frotz). V6 graphics support in web
  interpreters appears to be partial or absent
  ([Bocfel](https://cspiegel.github.io/bocfel/v6.html)); not tried.
- There are many online Scopas and at least a few in JavaScript
  ([OMerkel/Scopa](https://github.com/OMerkel/Scopa),
  [scopa.nongnu.org](https://scopa.nongnu.org)): from the search results they do
  not appear to derive from this game. The code was not compared.

## Abandonment

**Inactivity, not declared abandonment.** No later version, no repository, fork or
maintenance of Scopa was found, and no statement by the author. The IF Archive
also hosts, by the same author, Zen Speaks! (1999) and Mysterious Adventures in Z6
(January 2011); the author also wrote `sfrotz`, later merged into Frotz (from web
search, dates do not agree). The search is not exhaustive.

## Hypotheses (not proven)

- The `EXT:29` error depends on the interpreter (current Frotz), not on the game:
  the author's `sfrotz` probably handled the opcode.
- The three anomalies of the AI are oversights and not design choices.
- Serial 110321 indicates that `scopa.z6` matches the distributed `scopa.inf` (the
  rebuild confirms it except for the 5 bytes).

## Decisions for the owner

| | Question | Proposal |
|---|---|---|
| D1 | Accept the GPL "any version" (section 9) and therefore GPLv3? | Yes, documenting it in PROVENANCE. Alternatively, ask the author for confirmation (address in the README; not contacted) |
| D2 | Reproduce the AI's anomalies? | Yes in the faithful player; a separate corrected variant, if any, later |
| D3 | Which decks in the release? | Milanese (vectorised from `milcards.h`) plus Neapolitan; Sicilian redone from the Commons originals under CC BY-SA |
| D4 | GoatCounter counter? | The brief says no tracking, `AGENTS.md` requires it in every game: without instructions I follow the brief |

## Other warnings

- **The premise about BriscoLab's CC0 decks does not hold.** The bitmap decks in
  `briscola/public/assets/decks` are not declared CC0: their `NOTICE.txt` asks for
  a check before redistribution and `THIRD_PARTY_NOTICES.md` says the regional
  graphics are not included, while they are. Decks declared CC0 are found in
  `klondike/` (French suits).
- The brief asks for `docs/` and `reference/`: I used those inside `scopa/`, even
  though the other games use `specs/` and `reference/<name>/`.

Estimate and stages: [PORTING-ROADMAP.md](PORTING-ROADMAP.md). M1 does not start
without authorisation.
