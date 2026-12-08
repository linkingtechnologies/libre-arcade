# AGENTS.md

These rules cover Caph's own folder. The collection-wide rules are in the root [`AGENTS.md`](../AGENTS.md).

- **Licences.** Every source file of the original says "either version 3 of the License, or (at your option) any
  later version", so the original and this port are **GPL-3.0-or-later**. The Arch Linux package says
  `GPL-3.0-only`: that is a downstream label, and the headers win (`docs/m1/LICENSE-AUDIT.md`).
  - `public/src/render.mjs` also transcribes rules of Mesa (MIT). It is `GPL-3.0-or-later AND MIT` and keeps
    Mesa's copyright lines.
  - `LICENSE` is the release's own `doc/caph/COPYING`, unchanged; a test checks its hash.
  - The maps and the three pictures carry no notice. Their licence is an inference, written down as one. Do not
    turn it into a fact.
- **`reference/` is the author's, untouched**: the 1.1 tarball, its extraction and `caphgame-code.bundle`, the
  author's git history. `.gitattributes` keeps them byte for byte whatever `core.autocrlf` says, and
  `test/reference.test.mjs` checks their hashes. `reference/local/` holds the Windows build and the other ports. It
  is gitignored, comparison evidence only. **Never run the Windows executables.**
- **The reference arithmetic is strict IEEE single precision** (owner decision of 2026-12-07).
  - Every `float` operation of the C is one `Math.fround` (`f`) in the port, in the C's own evaluation order.
  - Do not merge, reorder or "simplify" these expressions. `(0.7f·dt)·0.001f` is not `0.7f·(dt·0.001f)`.
  - The release itself was built with `-O3 -ffast-math`. That build is for comparison only. Its two known
    differences are documented in `docs/m1/M1-REPORT.md`.
- **The original is the specification, and the oracle is how it is read.** All of it runs in WSL Debian
  (`docs/m1/ORIGINAL-BUILD-REPORT.md`).
  - **Physics:** `tools/oracle.mjs` (`npm run oracle:native`, `oracle:js`, `oracle:compare`).
  - **Game and pictures:** the original's default OpenGL build on Mesa 22.3.6 llvmpipe. `tools/oracle/fetch-osmesa.sh`
    fetches the packages and `build-game-gl.sh` builds the game. Then `CAPH_GL=1 tools/oracle/run-game.sh <script>
    <dir>` runs a script; `tools/game-replay.mjs` compares the frames and `tools/picture-compare.mjs` the pixels.
  - The shim keeps textures uncompressed (`docs/m2/RENDERER.md` says why).
  - Run the oracle **alone**. Its traces go to `traces/`, about 1.4 GB, gitignored, and the C: drive filled up once.
- **After any change to `public/src`, run `npm run check`.** It replays the recorded oracle runs (physics traces,
  2,191 game frames, 53 screenshot hashes) without WSL. If the drawing or the game could have changed, also run the
  four scripts in `tools/oracle/game-scripts/` against the original itself. A difference is the port's bug until
  the original shows otherwise. There is no tolerance in the picture comparison; do not add one.
- **Do not "improve" the original's quirks.** Each one below is shown by the oracle.
  - **The brush before any mouse motion.** It is drawn at the top-left corner, because `mpos` starts at zero.
  - **The stroke jitter.** It adds both the `cos` and the `sin` term to x.
  - **The right button outside the editor.** It cycles the pen and does not end a stroke on release.
  - **Deleting objects with D.** This never fails a level.
- **The renderer follows llvmpipe, not the OpenGL specification in general.** Each of these rules was found by a
  pixel difference; do not change one without the oracle (`docs/m2/RENDERER.md`):
  - quads are split as (0,1,2),(0,2,3);
  - blending is two rounded 8-bit products and a saturated sum;
  - lines are clipped as Mesa's `draw_pipe_clip.c` clips them;
  - the rounding of line and triangle setup is llvmpipe's own.
- **The page (`app.mjs`) stands in for SDL** and is not compared with anything. Its rules:
  - **Input.** Events are queued and handed over at the start of the next frame. A frame runs once at least 16
    whole milliseconds have passed.
  - **The seed.** It is the milliseconds since the page started, as `srand(SDL_GetTicks())`, unless `?seed=` gives one.
  - **Q and K.** Q is not forwarded. K (save a level) has nowhere to write; saving from the editor was out of scope.
  - **The words.** No developer vocabulary on screen. The debug view has no button: the backtick key opens it.
  - **The Move switch.** It belongs to the editor's buttons and turns itself off when the editor closes.
  - **Languages.** The page speaks English and Italian. Short texts are in `public/src/i18n.mjs`, the same keys in
    both. The help and the credits are written twice in `index.html` (`data-lang` blocks). The game draws no text,
    so a language never changes a picture.
- **Owner decisions of 2026-12-07; do not ask again:**
  - strict IEEE is the reference;
  - the original `paper.png` is kept, its licence by inference;
  - glibc `rand()` is seeded from time, with the seed in the debug view;
  - the Windows build is not run.
- **`SHA256SUMS.txt` lists every committed file of the folder.** After any change, `node scripts/checksums.mjs`
  rewrites it; `--check` reports what differs without changing anything.
- **Screenshots.** `screenshots/01-in-play.png` and `02-level-16.png` are frames drawn by the port's renderer at
  1024×768. `03-editor.png` and `04-mobile.png` are the page in headless Chrome. The second is a 390×844 phone at 2×.
