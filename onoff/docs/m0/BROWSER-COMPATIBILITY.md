# ONOFF: modern browser compatibility

Two kinds of statement are kept apart: **Tested** means run here on
2026-12-08 with the M0 tools; **Assessed** means reasoned from the code and
known platform behaviour, not run.

## Test environment actually available

- Windows 11, Google Chrome (installed stable, driven headless with
  `--headless=new` over the DevTools protocol), Node 24.20.0.
- Not available: Firefox, Edge as a separate test, Safari, Android, iOS, a
  real gamepad, a touch screen, a high-refresh display, a low-powered or
  Raspberry Pi-class device.

## Tested

| Item | Result |
|---|---|
| Rendering of title, controls, editor, levels, congratulations (Chrome) | correct; screenshots in `evidence/m0/screenshots-zip/` |
| Console errors over http (sources, zip, hosted) | none from the game; one 404 for `/favicon.ico` (the original has no favicon) |
| Network requests | only `index.html`, `index.js`, `styles.css` (and the favicon probe); no external host |
| Keyboard input | works (synthetic `KeyboardEvent`s and trusted CDP key events) |
| Gamepad (simulated `navigator.getGamepads`) | works if the pad is reported on the first frame; never works if it appears later (polling loop stops) |
| Web Audio under `document-user-activation-required` | `AudioContext` created `suspended` at load; `running` after trusted Enter and Space presses (Chrome). Audible output not checked (muted, headless) |
| `file://` | competition zip and sources: **do not run** (module script blocked by CORS; title shows, nothing responds); hosted single-file copy: runs, audio context unlocks the same way |
| Frame-rate independence | **fails**: see the table in `GAMEPLAY-SPECIFICATION.md` (virtual clock at 30–240 fps) |
| Identical behaviour of sources, zip, hosted | yes, at 60 and 144 fps on all 25 levels |
| Editor menu flow and export | works; removal bug confirmed |

## Assessed (not run)

| Item | Assessment |
|---|---|
| Firefox, Edge | Edge is Chromium: same as Chrome expected. Firefox supports every API used; its autoplay handling differs and must be tested. |
| Safari (macOS, iOS) | All APIs exist in current Safari. Risk: an `AudioContext` created before a gesture may stay suspended without an explicit `resume()` in a gesture handler. Needs a real device. |
| Android browsers | Chrome-based: same as desktop Chrome for rendering and audio. No touch controls: **not playable** without a keyboard or pad. |
| iOS browsers | All WebKit: as Safari. Not playable without touch controls. |
| High-refresh displays (90/120/144 Hz phones and laptops) | **broken jump height** (measured in virtual time). Most current phones run at 90 or 120 Hz. |
| Low-powered desktops, Raspberry Pi-class | The game draws a few dozen SVG elements and needs little CPU; frames dropping below 60 Hz also change the physics (at 30 fps the jump doubles to 260 px). |
| Touch input | none in play; editor drag relies on mouse events only. |
| Viewport resizing | SVGs scale with `width: 100%` and `max-height: 100vh`, aspect kept by the viewBox: resizing works without distortion (by code; title and levels looked right at 1280 × 720). |
| High-DPI | vector SVG with `crispEdges`: sharp at any density. |
| Local storage | not used: nothing to break, nothing persisted. |
| Offline | the three files are self-contained; served over http(s) they need no network. From `file://` only the single-file form runs. |
| GitHub Pages | static files, relative paths only (`styles.css`, `index.js`, module imports `./src/...`): compatible; https also satisfies the Clipboard API and any secure-context requirement on the Gamepad API. |
| Hidden tab | rAF pauses; on return the first frame's long duration can drop an airborne guy off the screen (code reading). |

## Modern-browser problems to solve in a restoration

1. Frame-rate dependence (must fix, M1).
2. No touch controls (must add, M3).
3. Gamepad polling stops if no pad at load (fix around the engine, M3).
4. Gamepad cannot use menus (add, M3).
5. Autoplay: verify on Safari/iOS and Firefox; add a gesture-time
   `resume()` around the engine if needed (M3).
6. Modules do not load from `file://` (only matters for the offline ZIP; a
   bundled single-file build, like the js13k hosted copy, would avoid it, but
   the collection's rule is "no bundling" for `public/`; see roadmap D6).
