# Caph 1.1: C to JavaScript mapping (M2)

This covers the game loop and the drawing. The physics and the maps are in [`../m1/C-TO-JS-MAPPING.md`](../m1/C-TO-JS-MAPPING.md).

| | |
|---|---|
| **Source** | `reference/caph-1.1/src/caph.c`, `src/draw.c` (release 1.1, unmodified) |
| **Translation** | `public/src/game.mjs` (caph.c without SDL), `public/src/render.mjs` (draw.c's OpenGL path, as Mesa's llvmpipe draws it), `public/src/png.mjs` (`img_load_png`). `public/src/app.mjs` stands in for SDL itself: window, clock, events. |

**Verification: level 1, executable oracle.** The original game was built in its default OpenGL configuration with
strict IEEE floats (`tools/oracle/build-game-gl.sh`). It ran headless on OSMesa, driven by four input scripts on a
virtual clock. The port runs the same scripts and matches the original on every point:

- the per-frame trace (map, win and fail flags, number of objects, a hash of every point) on 2,191 of 2,191 frames;
- the pixels of 53 of 53 screenshots.

The tests are `test/game-gl.test.mjs`. How the pictures were matched is in [`RENDERER.md`](RENDERER.md).

## Translation rules

The rules are those of M1, applied to these two files:

- **Statement order.** The same statements run in the same order.
- **Floats.** Every `float` operation is rounded with `Math.fround` (`f`). C's own evaluation order is kept, for
  instance `0.7f * (float) dt * 0.001f` is `(0.7f·dt)·0.001f`. `sqrt` on a `double` stays a double, as the C does.
- **Integers.** `int` milliseconds stay integers.

## caph.c → public/src/game.mjs

| C | JavaScript | Notes |
|---|---|---|
| `sys_get_data_dir`, `sys_chdir`, `sys_get_config` | (none) | No files and no configuration in a page. The screen is 1024×768, the release's own `caph.conf`. |
| `phys_paint_click` | `CaphGame.paintClick` | A stroke becomes an object on release when it has more than 2 points. |
| `phys_paint_move` | `CaphGame.paintMove` | Minimum distances 8 and 36. The distance uses a double `sqrt`. The jitter adds both `cos` and `sin` terms to x (the original's slip, kept). `STRIP_SIZE` is 512. |
| `phys_paint_draw` | `CaphGame.paintDrawList` | |
| `phys_flags_draw` | `CaphGame.flagsLine` | The editor's status line. The original prints it only in edit mode; the page shows it in the debug view. |
| `main`, event switch | `CaphGame.event` | Every key of the release. Q stops the game object; the page does not forward Q. K calls `onSave`, which the page does not supply. The right button cycles the pen outside edit mode (with no paint flush on release, as the C breaks out of the switch) and picks and detaches in edit mode. A motion sets the brush position (`y − 32`) and drags the picked object. |
| `main`, loop body | `CaphGame.frame(dt, renderer)` | Physics with `dt·0.001`; the 2-second wait on a win (next level) or a failure (reload); the brush lag of 0.05 per frame; the drawing calls; the fade (0.7/s), failure (0.7/s) and time (2/s, up to 0.5) alphas. The alphas advance even without a renderer, so traces do not depend on drawing. |
| `main`, timing | `app.mjs`, `step` | Whole milliseconds; a frame waits until at least 16 have passed (`dt_min = 1000/60`). |
| `srand(SDL_GetTicks())` | `app.mjs`, `startSeed` | The milliseconds since the page started, or `?seed=` to replay. Shown in the debug view. |
| `mpos`, `mpos_l` (uninitialised) | start at 0 | The reference build holds zeros there, so the brush starts at the top-left corner (see RENDERER.md). |

## maps.c (the parts M2 uses)

| C | JavaScript | Notes |
|---|---|---|
| `maps_list_load` | `parseMapList` (M1) | |
| `maps_load_this`, `_next`, `_prev` | `CaphGame.mapsLoadThis`, `mapsLoadNext`, `mapsLoadPrev` | They log `Loaded from "maps/<name>"` as the C prints it. |
| `maps_save` | (not translated) | Saving from the editor is outside M2's scope. The serializer of M1 (`serializeMap`) is there if it is wanted. |

## draw.c → public/src/render.mjs, png.mjs

| C | JavaScript | Notes |
|---|---|---|
| `img_load_png` | `decodePng` | libpng 1.2 with `png_set_palette_to_rgb`: palette images expand to RGB, or to RGBA when they have `tRNS` (brush.png does, paper.png does not). 16-bit samples keep the high byte. No gamma or colour management, as the C asks for none. |
| `draw_init` | `GLRenderer` constructor | The projection matrix, the viewport. |
| `draw_load_bg`, `draw_load_bs` | `GLRenderer` constructor | Textures kept uncompressed (RENDERER.md). |
| `draw_scale` | `GLRenderer.scale` | |
| `draw_setup_color` (OpenGL) | `lineStyle`, `brushColor` | |
| `draw_clear` | `GLRenderer.clear` | Cached while the map size and modelview stay the same. |
| `draw_line` | `GLRenderer.line` → `rasterLine` | Clipped as `draw_pipe_clip.c` clips, rasterized as `lp_setup_line.c` does. |
| `draw_brush` | `GLRenderer.brush` → `quad` | |
| `draw_fade`, `draw_fail`, `draw_time` | `GLRenderer.overlay` | |
| `clip_code`, `clip_line`, `draw_int_line`, the software `draw_setup_color` | (not translated) | These belong to the software renderer. The port follows the OpenGL build, the release's default. |
| `phys_draw` (phys.c) | `CaphPhysics.drawList` | The segments and colours of every object, in list order. |
