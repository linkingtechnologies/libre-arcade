# Caph 1.1: the renderer (M2)

`public/src/render.mjs` draws what `src/draw.c` draws in its OpenGL build, into a 1024×768 RGBA framebuffer that the
page copies to a canvas. This file says which picture it reproduces, how that picture was obtained, and what each
rule of the renderer rests on.

## Which picture

The release can be built with either of two renderers. It builds with OpenGL by default (`confg` defines `_OPENGL`);
the README lists OpenGL as optional and says how to build without it. The two pictures differ:

- the software renderer swaps red and blue on the paper;
- it draws none of the fade, failure and time overlays (their bodies are OpenGL-only);
- it does not tint the brush.

The port follows the OpenGL build.

OpenGL does not fix a picture to the pixel. Rasterization rules, rounding and blending precision belong to the
implementation. The oracle is therefore one named implementation, **Mesa 22.3.6's llvmpipe** (Debian 12 packages,
LLVM 15.0.6, AVX2). The original runs on it headless through OSMesa (`tools/oracle/fetch-osmesa.sh`,
`build-game-gl.sh`, `game-shim.c` with `-DSHIM_GL`). On another driver the original itself would differ by a pixel
here and there. The port reproduces this one exactly.

### One deliberate choice: uncompressed textures

`draw_load_bg()` and `draw_load_bs()` ask for `GL_COMPRESSED_RGB` and `GL_COMPRESSED_RGBA`. Those are *generic*
compressed formats: the specification lets the implementation pick any compressed format, or none.

- llvmpipe picks DXT1/DXT5, which is lossy: 4×4 blocks are visible on the paper.
- An implementation that keeps the texture uncompressed is equally conformant, and shows the files' own pixels.

The shim wraps `glTexImage2D` and asks for `GL_RGB8`/`GL_RGBA8`. `CAPH_GL_COMPRESS=1` keeps Mesa's choice. The port
shows `paper.png` and `brush.png` as they are, as a driver that does not compress would.

## The rules

Every rule below was read in the Mesa 22.3.6 sources (tag `mesa-22.3.6`) and then confirmed against the oracle's
pictures. Where the source left a choice open, the oracle decided, and the section says so.

### Vertices

- **The matrix.** The projection of `draw_init()` is multiplied by the modelview in float, as Mesa's `matmul4` does
  (left to right, no fused multiply-add). `glTranslatef` and `glScalef` follow `_math_matrix_translate` and
  `_math_matrix_scale`.
- **The vertex program.** It is the fixed-function program, compiled by gallivm with `lower_ffma32`, so each clip
  coordinate is a chain of float multiplies and adds: x·m0, then + y·m4, + 0·m8, + 1·m12.
- **The window position.** draw_llvm takes 1/w by a division, multiplies, then applies the viewport with
  `fmuladd` (one rounding). The renderer computes that fused step exactly (`fma32`).

### Clipping

Mesa's `draw` module clips against the four planes x = ±w and y = ±w (`draw_pipe_clip.c`). llvmpipe declares a
guard band, but the clip mask is computed without it, so primitives are clipped all the same. A primitive with every
vertex beyond the same plane is dropped.

- **Lines** (`do_clip_line`): each end that lies outside moves to `t` along the line, in clip space.
- **Triangles** (`do_clip_tri`): clipped plane by plane, with Mesa's choice of which vertex to interpolate from, and
  re-emitted as a fan `(v[i-1], v[i], v[0])` with the provoking vertex last.
- **Positions of new vertices.** These are computed by C code (`pos * oow * scale + trans`, rounded twice), not by
  the vertex program. So a clipped end can land a fraction of a unit away from where the unclipped formula puts it.

This mattered: before it was emulated, the map lines lying along the left edge of levels 15, 18 and 20 differed by a
column of pixels.

### Lines (`lp_setup_line.c`, non-rectangular path)

- **Width.** 4, 3 or 2 pixels by style, rounded to an integer and turned into 1/256-pixel fixed point.
- **The diamond-exit rule.** It decides whether the end pixels are drawn, and moves the ends by the half-pixel offsets
  that the rule computes.
- **Widening.** A mostly horizontal line widens in y, otherwise in x. That gives four edges.
- **Snapping.** Positions snap with `util_iround` (round half away from zero) in float.
- **Fill rule.** Each edge function is `c + 256·dcdy·y − 256·dcdx·x`, with c adjusted by the left/bottom fill rule. A
  pixel is in when every edge is positive.
- **Bottom-edge rule.** It applies because the framebuffer is top-down (`Y_0_TOP`). The pictures confirm it.

The renderer finds, row by row, the exact interval where every edge is positive, in integers (all values stay well
inside 2^53). That is exact and much faster than testing every pixel of the bounding box.

### Triangles and quads

- **Quad split.** A `GL_QUADS` quad becomes the triangles (0, 1, 2) and (0, 2, 3). The other diagonal, (0, 1, 3) and
  (1, 2, 3), was the first guess and was wrong. The paper showed it: on the rows where (y + 0.5)·2/3 is an integer, the
  texture coordinate lies exactly on a texel boundary, and the float rounding sends each pixel up or down by which
  triangle it is in. With the (0, 2) diagonal every pixel of the paper matches, on every frame.
- **Setup** (`lp_setup_tri.c`). Positions snap with SSE's round-half-to-even. When the area is negative, v0 and v1
  swap. The same edge functions and fill rule as lines apply.
- **Attributes** (`lp_state_setup.c`, `calc_coef4`). The texture coordinates get their plane equations in float,
  relative to the first vertex's pixel centre. Each pixel evaluates `fma(dady, y, fma(dadx, x, a0))`
  (`lp_bld_interp.c`), with x and y the integer pixel coordinates. Perspective correction multiplies by 1/w, which is
  exactly 1 here.
- **Sampling.** Nearest, repeat, power-of-two textures: `floor(s·size) & (size − 1)`.
- **GL_MODULATE.** The texel and the vertex colour are converted to float (×1/255 and /255), multiplied, and converted
  back to 8 bits the way llvmpipe converts a float colour (×255/256, +2^15, the low byte).

### Blending

`GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA` on an 8-bit framebuffer is `mul_norm(src, a) + mul_norm(dst, 255 − a)`, added
with saturation, where `mul_norm(x, y)` is `t = x·y; t += t >> 8; (t + 128) >> 8`.

The source reading first suggested a single rounded lerp, `dst + (src − dst)·a`. Fitted against 58,704 blended pixels
of the oracle:

| Formula | Matching pixels |
|---|---|
| single rounded lerp | 45,391 |
| float blend, rounded | 35,181 |
| two `mul_norm` products, saturated sum | **all 58,704** |

The renderer uses the last formula, through tables.

### What draw.c draws

| `draw.c` | What it does in the port |
|---|---|
| `draw_init()` | The projection matrix of the window, column-major `{2/w, 0, 0, 0, 0, −2/h, 0, 0, 0, 0, 0, 0, −1, 1, −1, 1}`. |
| `draw_clear()` | The paper as a map-sized textured quad, white, unblended. It is drawn *before* `draw_scale()`, so it uses the previous frame's modelview. The texture coordinate of its first vertex is the current one left by the last `glTexCoord2f`, always (0, 0). |
| `draw_scale()` | `glLoadIdentity` and `glScalef(screen/map)`. |
| `draw_line()` | `GL_LINES` with texture 0 bound, which is incomplete, so untextured. Style by the colour's code: 1 is alpha 100, width 4, blended; 2 is width 3, opaque, yellow when red and green are both ≥ 150; 3 is alpha 100, width 2, blended; 4 is alpha 60, width 4, blended, or white at alpha 200 when all three channels are ≥ 150; anything else is opaque, width 2. |
| `draw_brush()` | `brush.png` on a 32×32 quad, tinted by the pen's colour (lightened by 100 for style 0), always blended. The quad is translated to the mouse and rotated toward the lagging point when they are more than 0.001 apart. |
| `draw_fade()`, `draw_fail()`, `draw_time()` | Map-sized quads in green, red and grey, the alpha clamped to [0, 1] as fixed-function colour is. |

## Two things about the original that the port keeps

- **The brush before the mouse moves.** `mpos` and `mpos_l` are uninitialised locals in `main()`. In the oracle they
  hold zeros, so until the first mouse motion the brush is drawn at the top-left corner, and the oracle's screenshots
  show it there. The port starts from the same zeros.
- **The paper of the first frame.** It uses the identity modelview, and every later frame uses the previous frame's
  scale. With every map at 1024×768 the two are the same.

## Performance

The paper depends only on the map size and the modelview. The renderer draws it once and copies it while neither
changes. Blending uses per-colour tables. Filling works by row intervals.

A frame costs 1.5 to 7 ms in Node on the development machine:

- the heaviest levels are at the top of that range;
- a full-screen overlay adds about 4 ms;
- the first frame, which builds the paper, costs about 100 ms.

## Verification

`tools/picture-compare.mjs` runs a game script through `game.mjs` and this renderer and compares each screenshot with
the original's, pixel by pixel. `test/game-gl.test.mjs` does the same against the committed hashes in
`evidence/game-gl/`. Every one of the 53 screenshots of the four scripts is identical:

| Script | Screenshots | What it covers |
|---|---|---|
| `objects` | 6 | solid, rope and bendable strokes; delete; time stopped (grey overlay); reload |
| `progression` | 9 | the level drawing in; a stroke; the win (green fade); the next level |
| `levels` | 25 | every level as loaded |
| `edges` | 13 | the brush at all four edges and a corner, rotated and clipped; an object dragged across the edge in edit mode; edit-mode pens and flags; the rope and bend pens; the brush lag off and on; a failed level (red overlay) and its reload |

Across them, every line style (1 to 4, the yellow and white variants included), the brush in four styles and all
three overlays are drawn.
