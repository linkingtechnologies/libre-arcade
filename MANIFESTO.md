# The Libre Arcade manifesto

*Playable software archaeology: old open-source games, restored with their
reasoning intact.*

## What we keep

1. **Rescue the abandoned.** No author remake, no maintained fork and, for a
   port, no existing browser version. Check upstream itself before calling a
   project dead.
2. **Preserve the reasoning, not just the artifact.** Algorithms, computer
   players, quirks and bugs are the heritage.
3. **Change only what must change,** and write down every change and why.
4. **Build on what exists.** A port we are given is verified and corrected, not
   rewritten.
5. **Look like the original.** Keep its title screen, art and sound wherever the
   licence allows.

## How we prove it

6. **Verify by execution, not resemblance.** The original program is the oracle:
   state, pixels and sound calls.
7. **Never overstate.** Say what was not checked. An unverified result is never
   presented as verified.

## Rights and credit

8. **Record provenance:** exact revision, licence and notices, file by file.
9. **Never assume permission.** No "or later" without evidence.
10. **What cannot be cleared is not shipped.** Replace it, and say it is new.
    Never use a trademarked game name as our branding.
11. **Authors first,** then "Ported to the browser by Libre Arcade".

## The player

12. **A browser is enough.** Plain HTML, CSS and JavaScript on any static
    server: no framework, no backend.
13. **A game, not a lab report.** It fits the window, keeps help and credits on
    their own screen, links back to the arcade and has no nerd talk in the
    interface.
14. **Open to more people.** English and Italian, keyboard, mouse and touch.
    Game names are not translated.
15. **Respect the visitor.** No ads and no tracking beyond cookie-free
    GoatCounter.

## The collection

16. **Every game stands alone.** Copy its folder and it still works.
17. **Same shape everywhere:** `public/` to `game/`, the same npm scripts, a
    cover and a "Play here" link.
18. **Write the project in English.** Code comments and documents are in
    English; a game may speak more languages.
19. **Ready means clean.** Tests pass, the collection's README and index are
    updated, the changelog is reset for the first commit, and milestone notes
    and temporary files are gone. The maintainer commits.

---

These are the principles. The working rules are in [`AGENTS.md`](AGENTS.md),
which wins where the two differ, and the reasons behind them in
[`SOFTWARE_ARCHAEOLOGY.md`](SOFTWARE_ARCHAEOLOGY.md). Some older games predate
some of these principles.
