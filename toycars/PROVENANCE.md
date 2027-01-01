# Provenance

## The original

- "Toy Cars" by Ruben Henner Zilibowitz. C++ with SDL 1.2, OpenGL and FMOD.
- Home: <https://sourceforge.net/projects/toycars/>. Releases 0.2.2 (August 2005) to 0.3.10 (29 June 2009).
- Baseline: `toycars-0.3.10.tar.gz`, 6,390,760 bytes, SHA-256
  `8ead77f160128231e909e9c34dc158cbffe5917eb13effcfda4712484d609658`, downloaded from SourceForge on 2027-01-01. Its
  SHA-1 `594f7cd3b586fc68289ea36945464dd4125dfded` and MD5 `6b0b7506ee5623081e002c8690c5bc78` match the ones SourceForge
  publishes.
- The project's Git repository has an unreleased 0.3.11 (a new interface, the music made optional; last commit May
  2010). It is not the baseline.
- `reference/toycars-0.3.10/`: 153 files of the archive, untouched, with checksums in `reference/SHA256SUMS`. Left out:
  `data/music/`, `toycars/celica-render.png`, the track and vehicle editors, the generated `Makefile.in` files and the
  macOS `._*` files.

## Licence

BSD 3-clause, from `COPYING` at the top of the archive ("Copyright (c) 2005-2009, Ruben Henner Zilibowitz").

## Abandonment

On 2027-01-01: last release June 2009, last commit May 2010. No successor, remake or browser version was found (GitHub,
web search, itch.io search).

## Open points

- No origin is stated for the sound effects, the title picture or the models the car pictures were rendered from. They
  are distributed with the game under its licence, and no third party is credited for them.
- The two cars renamed here were named after real makes, and their pictures show cars of those shapes.

## What is distributed

`tools/data.mjs` writes `public/data/` from `reference/`. The pictures, sounds and font are byte for byte, some under a
new name; `data.js` holds the tracks, tiles and cars of the XML and map files.

| In `public/data/` | In `reference/toycars-0.3.10/data/` | SHA-256 of the original (start) |
|---|---|---|
| `cricket1.glf` | `fonts/cricket1.glf` | `4b6eeba829cc6610` |
| `tiles.png` | `tilesets/default/tiles.png` | `6ac4826c0bae1703` |
| `title.png` | `images/title.png` | `5526673814e8c255` |
| `signs.png` | `images/signs.png` | `e8c88d37d5d57128` |
| `bombsprite.png` | `images/bombsprite.png` | `7ddaf80581a0f9a7` |
| `needle.png` | `images/needle.png` | `5d2598cc9786808a` |
| `kph.png` | `images/KPH.png` | `65d20e7690e8367b` |
| `rpm.png` | `images/RPM.png` | `e0c4008599f44ad7` |
| `yellow1.png` | `images/lights/yellow1.png` | `56e927194fc3a709` |
| `yellow2.png` | `images/lights/yellow2.png` | `f52f942a6d4c52e3` |
| `green.png` | `images/lights/green.png` | `9e06effb232655a3` |
| `engine.wav` | `sounds/engine.wav` | `0c9f2eb53352d6ff` |
| `mud.wav` | `sounds/mud.wav` | `a52a5ec5d48e7086` |
| `bang.wav` | `sounds/bang_6.wav` | `e6c2dfd27f38fc86` |
| `explosion.ogg` | `sounds/Explosion.ogg` | `801597d1fbcefb25` |
| `sedan.png` | `cars/concept_sedan/concept_sedan.png` | `7ed8a17d0d9158a1` |
| `sedan-wheel.png` | `cars/concept_sedan/concept_sedan_wheel.png` | `7c14dc68222455bd` |
| `formula.png` | `cars/ferrari-f1/ferrari-f1-sprite.png` | `7be55400784a46b7` |
| `formula-wheel.png` | `cars/ferrari-f1/ferrari-wheel-sprite.png` | `4786db25eb71160e` |
| `roadster.png` | `cars/dodge-viper/dodge-viper-sprite.png` | `b352e3acc5cc84b5` |
| `roadster-wheel.png` | `cars/dodge-viper/wheel.png` | `b975a06588a169a1` |
| `organ-c6.wav` | `sounds/organ-c6.aif` | `fb63d41100e49a65` (AIFF turned into WAV, same samples) |
| `organ-c7.wav` | `sounds/organ-c7.aif` | `f501714c8508cc2a` (the same) |

Not carried over: `dust_slide.wav` and `loading.png`, which the game does not use.

The code in `public/src/` is translated by hand from the C++ or is new: see [`specs/port-map.md`](specs/port-map.md).
