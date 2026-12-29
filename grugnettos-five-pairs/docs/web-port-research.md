# Search for web ports of Shubert's program

Date: 2026-12-29. Target: implementations **derived from Shubert's code** in
JavaScript, TypeScript, HTML5, WebAssembly or Emscripten.

## Outcome

**I found none.**

## Where I looked

| Search | Result |
|---|---|
| GitHub repositories: `pente+shubert` | only `theasciiverse/ninuki` |
| GitHub repositories: `pente+shubert in:readme` | `ninuki`, `bills-pente` (both C) |
| GitHub repositories: `wmslib` | none |
| GitHub repositories: `pente+emscripten` | none |
| GitHub repositories: `pente+wasm` | an unrelated Blazor game in C# (judging by the language) and a false positive |
| GitHub repositories: `ninuki` | 26, independent engines and games |
| GitHub code: `xio_plasma`, `comp_deeptree` | no copy (only a false positive; GitHub code search does not index everything) |
| Web: "Shubert pente port JavaScript / WebAssembly" | nothing |
| asciiverse.sh, Ninuki's page | terminal program only, no browser version |

## Similar games that are not ports

- `walid-111/gomoku-ai`: JavaScript, playable in the browser, "gomoku with Pente
  rules". Its own structure, minimax AI and interface; no reference to Shubert in
  the description.
- `goldentoaste/webnuki`: Ninuki in the browser (Svelte).
- pente.org, itsyourturn.com: online services (Shubert's page linked them as
  alternatives, not as ports of his).

## Limits

The search cannot rule out an unindexed page or code without the author's name. I
did not search GitLab, SourceForge, itch.io or npm specifically.

## Consequence for the project

A Ninuki in the browser derived from this AI would be the first web port on
record. The market of web Pente/gomoku-with-captures games, on the other hand, is
already crowded: the value for Libre-Arcade would be the recovery of the
historical opponent, not the rules.

The title "Ninuki" is already used by `theasciiverse/ninuki` and by several
projects: better choose another one.
