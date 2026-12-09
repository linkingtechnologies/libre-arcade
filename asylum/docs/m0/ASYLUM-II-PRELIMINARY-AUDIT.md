# Asylum II: preliminary audit (M0)

Scope: the `AsylumSrc/AsylumII/` tree of archive A (96 files, 1,767,200 bytes). Inventory and first reading only; no
restoration is proposed.

## 1. What the author says

`AsylumSrc/ReadMe` (2002): "Asylum II was a project which didn't get very far, but is included nevertheless."

## 2. Inventory

| Subtree | Files | Bytes | RISC OS dates | Contents |
|---|---|---|---|---|
| `AsylumII/!AsylumII` | 60 | 757,770 | 1989-11-14 .. 1994-04-24 (1 undated) | a full application shell: `!Run`, `Code/*`, `Modules/` (BodgeMusic, FastSpr, FastSprO, Stasis, **VsyncPatrol**), `Resources/` (same names as Asylum's), `Sources/D2` and `Sources/D2t`, `Text/`, 21 `Voices/` |
| `AsylumII/Graphics` | 25 | 778,630 | 1993-03-25 .. 1994-04-24 | sprite sheets: `Chars`, `circuit`, `Daleks`, `Landscape`, `Shooters` |
| `AsylumII/Maker` | 11 | 230,800 | 1993-11-21 .. 1994-09-05 | a copy of the level editor (`Mk1`, `Mk2`, editor sprites, FastSpr) |

There are **no zone folders and no boards** (`Brain`, `Neurons/CellN`): no level of Asylum II exists in the archive.
`Code/GameCode` (45,520 bytes, undated) is in the same damaged state as Asylum's (`HISTORICAL-PROVENANCE.md`,
inconsistency 2): not ARM code.

## 3. The source

`Sources/D2` (215,953 bytes, 1994-04-24) detokenises to 11,982 lines. Compared with Asylum's D2 (12,091 lines,
1995-07-03), about 305 lines differ (`diff` of the two listings without line numbers). Examples:

- `SWI "XVsyncPatrol_Wait"` where Asylum has `XBlitz_Wait`;
- no clamp of the elapsed-frame count to 2 in the main loop;
- no `xmode` variable and no `Blitz_ScreenExpand` (mode 49 came later);
- a different condition before `permitid`, and a high-score display call when a zone is done;
- `storearealen` &60000 instead of &40000, and the store area not DIMmed.

`Sources/D2t` (171,216 bytes, untyped) is a text file starting with `#speed 1000` and `#set` lines for the same tile
constants (`firstzone=0`, `platblim=64`, `blim=112`…): a text form of the program for some preprocessor or editor,
not compared further in M0.

**Reading (inference, not proven).** Despite its name, `AsylumII` looks like a **snapshot of the Asylum engine from
April 1994**, nine months before the shipped GameCode, with a different vsync module and some art experiments around
it. That fits the author's "didn't get very far": there is no sign of a new game design in the code. Whether
`Graphics/` was meant for a sequel or for Asylum itself is not stated anywhere.

## 4. Rights and risks

- Covered by the 2002 public-domain declaration (it is inside archive A).
- `Graphics/Daleks/` contains nine sprite files (`blackdar`, `goldar`, `Gits`, `Sprite1`…), named after a trademark
  and character design owned by the BBC. Public-domain status from Andy Southgate cannot clear a third party's
  trademark or character rights. **Never to be used or displayed** in Libre Arcade, whatever happens to the rest.
- Nothing else in the tree is third-party by name; the files were not viewed one by one in M0.

## 5. Verdict

| Question | Answer |
|---|---|
| Is there a playable Asylum II? | No: no levels, no working object code, and the engine is an older Asylum. |
| Is it worth a restoration milestone? | No. It is useful as evidence of how the Asylum engine evolved (§3) and nothing more. |
| What to keep | The archive as is (frozen in `reference/original-source/`). No extraction into any published folder. |
