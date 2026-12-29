# Pente (William Shubert): M0 report

Date: 2026-12-29. Audit only: no game developed, no commit, push or publication.

## Outcome: GO with conditions

GO for a new web game that ports Shubert's **engine and AI**.

| Criterion | Status | Evidence |
|---|---|---|
| Authenticity and completeness | verified | Debian's 2.2.5 identical to the copy on the author's site (Wayback); some intermediate versions are missing |
| GPLv3 compatibility of what is used | verified for engine and AI | GPL-2.0-or-later declared in `configure.h.in`, referred to in the files |
| Original project abandoned | yes, with a reservation | last version 2001, site gone |
| No derived HTML5 port | none found | GitHub and web |
| Actual playability | verified in text mode | X11 and curses not run |

### Conditions

1. **A name other than Pente** (registered trademark). Proposed working name:
   *Grugnetto's Five Pairs*; not checked in trademark registers.
2. Use only `board`, `play`, `comp` and, for comparison, `rnd`. Exclude
   `remAcc.c`, all Debian material, the icon, `pente.gif`.
3. New graphics, texts and translations.
4. Visible credit to William Shubert, GPL-3.0 licence.

### Reservation to be decided

`theasciiverse/ninuki` redistributes 2.2.5 for the terminal and is up to date
(last push 2026-12-22); Debian maintains the package (2026-12-04). Neither of
them develops the game or brings it to the web. If "abandoned" also means
"without copies looked after by others", the outcome becomes **NO GO**.

## Sources

Full SHA-256 sums in `checksums.sha256`.

| Version | Bytes | SHA-256 (start) | Note |
|---|---|---|---|
| 2.1.11 | 193,226 | `3d96dc61…` | |
| 2.2.1 | 203,864 | `634be3a4…` | contains third-party `vroot.h` code |
| 2.2.2 | 203,789 | `7c3f326b…` | |
| **2.2.5** | 201,851 | `bcd2a43d…` | **reference** |

## Remaining risks

- Current trademark holder and European trademarks not verified.
- Translations and `remAcc.c` without an explicit grant (they are not used).
- X11, curses, sounds and network not tried.
- `pente -perf` does not add up (30 moves instead of 34), cause unknown.
- The search for ports cannot be exhaustive.
- Author not contacted.

## Following work (estimate, Claude's working time)

| Phase | Content | Estimate |
|---|---|---|
| M1 | port of rules and AI to JavaScript, move-by-move comparison with the C | 1-2 hours |
| M2 | responsive IT/EN interface, AI in a Web Worker, sounds | 1-2 hours |
| M3 | tests, licence documents, cover, card in the arcade | 1 hour |
| M4 optional | laboratory: each further AI, after its audit | cannot be estimated before the audit |

The estimates do not include the user's trials on phones and browsers.
