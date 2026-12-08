# Caph 1.1: C to JavaScript mapping (M1)

Source: `reference/caph-1.1/src/phys.c`, `src/maps.c`, `include/phys.h` (release 1.1, unmodified).
Translation: `public/src/phys.mjs`, `public/src/maps.mjs`, `public/src/rand.mjs` (vanilla ES modules, no
dependencies, no rendering, no input).

**Verification level 1, executable oracle** (the collection's AGENTS.md hierarchy). Every function below runs in the
41 parity scenarios. The JavaScript trace is identical, line by line, to the native harness built from the unmodified C
with strict IEEE single precision: state hash over every coordinate, previous position, rest length, weight and torn
link; events; contacts per collision pass; `rand()` calls (PHYSICS-PARITY-REPORT.md). A deliberate change of one
constant (`PHYS_PUSH_BIAS` 0.2 → 0.2001) makes the tests fail at the first collision tick, so they do detect
differences.

## Translation rules

- Same algorithms, same data layout, same loop order, same constants and thresholds, same strict or non-strict
  comparisons. No optimisation and no restructuring, including the C's `do { … break; … } while (0)` blocks.
- The object list is the same circular doubly linked list with the same head (`all`) and the same insertion point,
  because list order is part of the algorithm.
- `float` arithmetic: every operation's result is rounded with `Math.fround` (`f` in the code), and points live in
  `Float32Array`s. Integer → float conversions are rounded the same way (`f(rand())`, `f(mapW)`).
- C pointers to points become (object, index) pairs. A link's `beg`/`end` pointers are `bo, bi` / `eo, ei`. A torn
  link (`end = beg`) gets the same pair at both ends, and `torn()` tests that equality.
- `malloc`/`free` become allocation and garbage collection. `phys_free` has no counterpart.
- Module-level `static` state of `phys.c` becomes the fields of one `CaphPhysics` instance.
- Diagnostics that do not influence the simulation: `randCalls` (counts `rand()` calls), and `traceCd`/`tracePasses`,
  the JavaScript side of `tools/oracle/instrument.patch`.

## phys.c → public/src/phys.mjs

| C (phys.c line) | JavaScript | Notes |
|---|---|---|
| `PHYS_DELTA`, `PHYS_PUSH_BIAS`, `PHYS_LINK_PASSES`, `PHYS_CCD_PASSES_MAX`, `GLOB_LINKS_MAX`, `GLOB_PICK_AREA`, `GLOB_PAINT_DELTA` (27-33) | constants of the same names | float constants pre-rounded with `f()` |
| `phys_g`, `phys_f` (38-39) | `physG`, `physF` fields of `CaphPhysics` | 0.1f, 0.25f |
| `concave_t`, `link_t`, `point_t` (phys.h) | `Concave`, `Link`, `Float32Array` pairs | |
| flag `#define`s (phys.h) | `CONCAVE_*` exports | same values |
| `all_list_insert` (62) | `listInsert` | insert after the head |
| `all_list_remove` (78) | `listRemove` | |
| `phys_alloc` (90) | `alloc` / `new Concave(len)` | |
| `phys_free` (105) | (garbage collection) | |
| `phys_free_all` (114) | `freeAll` | |
| `phys_intersect_lines` (132) | `intersectLines` (module function) | |
| `phys_glob_link_put` (210) | `globLinkPut` | weight 0 / 1 / 0.5 by flags |
| `phys_intersection_links` (237) | `intersectionLinks` | joint links where strokes cross |
| `phys_intersection_links_all` (294) | `intersectionLinksAll` | |
| `phys_insert` (325) | `insert` | links by type, joints copied at the end |
| `phys_attach` (428) | `attach` | used by the map loader |
| `phys_remove` (437) | `remove` | |
| `phys_remove_links_for` (444) | `removeLinksFor` | |
| `phys_remove_links` (473) | `removeLinks` | |
| `phys_remove_hold` / `_unhold` (498, 505) | `removeHold` / `removeUnhold` | protects the level's own objects from D |
| `phys_remove_back` (510) | `removeBack` | D key |
| `phys_get_all` (531) | `getAll` | |
| `phys_verlet` (537) | `verlet` | |
| `phys_fly` (558) | `fly` | `rand()` via the injected generator |
| `phys_links` (590) | `links` | solid / bend / rope branches, tear quirk kept (PHYSICS-ENGINE-AUDIT.md) |
| `phys_reverse` (672) | `reverse` | wrap-around of flying objects |
| `phys_bbox` (708) | `bbox` | |
| `phys_bbox_intersect` (737) | `CaphPhysics.bboxIntersect` | |
| `phys_bbox_away` (748) | `bboxAway` | |
| `phys_push_point_line` (759) | `CaphPhysics.pushPointLine` | |
| `phys_ccd_point_line` (847) | `CaphPhysics.ccdPointLine` | |
| `phys_collise_point_test` (935) | `pointTest` (module function) | |
| `phys_collise_line_test` (949) | `lineTest` (module function) | |
| `phys_collise_fly` (985) | `colliseFly` | |
| `phys_collise` (1041) | `collise` | |
| `phys_collise_all` (1284) | `colliseAll` | includes the play condition |
| `phys_open` / `phys_close` (1360, 1371) | `open` / `close` | |
| `phys_fail_check` (1378) | `failCheck` | |
| `phys_update_all` (1414) | `updateAll` | |
| `phys_update` (1544) | `update(dt)` | `dt` rounded to float first, as the C parameter is a float |
| `phys_draw_paint_all` / `_flush` (1570, 1576) | `drawPaintAll` / `drawPaintFlush` | |
| `phys_get_concave_color` (1581) | `concaveColor` | |
| `phys_draw_concave`, `phys_draw` (1631, 1666) | `drawConcave`, `drawList` | return segments as data; no drawing |
| `phys_dist_point` (1683) | `CaphPhysics.distPoint` | |
| `phys_pick`, `phys_pick_move`, `phys_pick_detach` (1703-1737) | `pick`, `pickMove`, `pickDetach` | |
| `phys_play_cond`, `phys_fail_cond` (globals) | `playCond`, `failCond` | |
| `map_w`, `map_h` (globals of caph.c used by phys.c) | `mapW`, `mapH` | |
| `rand()`, `RAND_MAX` (C library) | `rand()` → injected `GlibcRandom` / `MsvcrtRandom`, `randMaxF` | `public/src/rand.mjs` |

## maps.c → public/src/maps.mjs

| C (maps.c line) | JavaScript | Notes |
|---|---|---|
| `maps_list_load` (38) | `parseMapList` | one name per line, cut at the first space |
| `get_object_by_number` (83) | `byNumber` inside `loadMap` | n-th object after the head |
| `search_for_point` (101) | (inverse, used only for saving) | `serializeMap` writes the numbers it reads |
| `load_map` (140) | `parseMap` + `loadMap` | parsing split from building, so the parser is standalone |
| `fscanf("%f")` | `strtof` | correctly rounded decimal → float32 (BigInt check), as glibc |
| `fscanf("%i")`, `fscanf("%x")` | `scanInt`, `scanHex` | C base rules |
| `maps_save_object`, `maps_save_links`, `maps_save` (295-340) | `serializeMap`, `formatFixed` | exact `printf("%4.8f")`/`("%1.2f")`; also keeps the older layout of 13 maps, so every map round-trips byte for byte |
| `maps_load_this/next/prev` (273-286) | (M2: game flow) | |

## Not translated in M1

`caph.c` (main loop, input, stroke sampling, configuration, level progression) and `draw.c` (rendering) are M2. The
input and timing behaviour they implement is described in PHYSICS-ENGINE-AUDIT.md and ORIGINAL-BUILD-REPORT.md.
