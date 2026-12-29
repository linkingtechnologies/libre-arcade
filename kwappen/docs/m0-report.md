# KWappen: M0 report

Date: 2026-12-29. Scope: rights and feasibility. This page was written after the port, to record in one place what the
decision rested on. The decision itself was taken before any code, on the owner's brief and a plan the owner approved.

## Verdict

**GO**, for a direct port of Jens Schulz's C++ to JavaScript, **without any of the original pictures**.

## Evidence

| Requirement | Finding | Where |
|---|---|---|
| Original sources | The 1.1.5 tarball, on a magazine DVD kept by the Internet Archive; same checksum as the copy archived from the author's site | [archaeology.md](archaeology.md) |
| Licence of the code | GPL-2.0-or-later, in the headers of the three source files | [license-audit.md](license-audit.md) |
| Pictures | Real arms of the German Länder, a starship from a television series, one of unknown origin: not usable | same |
| Abandonment | Last release found: 1.1.5, 2004. KDE 3 programs no longer build on current systems | [upstream-history.md](upstream-history.md) |
| No web port | None found | [web-port-research.md](web-port-research.md) |
| Can be checked against the original | Yes: the C++ compiles unchanged against stand-ins for Qt and KDE | [technical-analysis.md](technical-analysis.md) |

## Decisions

| Choice | Taken |
|---|---|
| Original pictures | None in the repository, `reference/` included; 16 invented arms and two new backgrounds |
| Name | Keep "KWappen", and the "Heraldry" menu |
| Quirks that affect the game | Keep, and document |
| "Save options", which never worked | Fix |
| Where the original hangs | Go on |
