# Roadmap

D1 (licence) accepted and M1 authorised on 2026-12-28. M2 includes the
GoatCounter snippet required by `AGENTS.md` (owner's decision, which overrides the
brief's "no tracking").

The estimates are of my (Claude's) working time, approximate, without the waits
for the owner's reviews.

| Stage | Content | Done when | Estimate |
|---|---|---|---|
| M1 (done 2026-12-28) | Engine and AI in pure JS modules; oracle on the original routines | 10,000 hands identical (15,372,736 values), see `specs/port-map.md` | done |
| M2 (done 2026-12-28) | Responsive interface, Italian and English, Milanese deck, GoatCounter | complete games played in Chrome at 1280×800, 390×844, 844×390 and 320×568; not tried on a real phone, Firefox or Safari | done |
| M3 (done 2026-12-28) | Neapolitan and Sicilian decks from Commons, new card backs, choice in the menu, credits | provenance in `public/assets/*/NOTICE.txt`, photos and hashes in `reference/` | done |
| M4 (done 2026-12-28) | Release: README, STORY, PROVENANCE, NOTICES, LICENSE, cover, card on the arcade page | `npm run check` green; the test on a real phone is still to be done | done, except the phone |

## Constraints

Vanilla, without frameworks, emulators, WebAssembly, backend; the only tracking is
the collection's GoatCounter counter; `public/` → `game/` layout and the
collection's common scripts; new code GPLv3; no reference to the laboratory in the
interface.

## Risks

- Order-dependent tie-breaks: covered by the oracle with random orders.
- Behaviour on a tie at 11+: decide in M2 between the original dialogue and what
  the README says (proposal: the dialogue).
