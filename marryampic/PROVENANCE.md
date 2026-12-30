# Provenance

## The original

- Marryampic II 0.8 (dated 1st/2nd January 2009 in its own files), by Marc Le Douarain, C++ with SDL 1.2.
- Author's page: <https://sites.google.com/site/mavati56/marryampic2>, whose download folder holds the archives.
- Archive used: `marryampic2-linux.zip`, downloaded from that folder on 29 December 2026, 222,303 bytes, SHA-256
  `f21abaef8775cec679bcf251dbe259dfd645677c357ddccac6c6a186b2d9a9cd`. The author publishes no checksum to compare it with.
- `reference/marryampic2/` is the whole content of that archive, unchanged, including the Linux program it came with
  (which was not run).

## Licence

The headers of `marryampic2.cpp` say: "either version 2 of the License, or (at your option) any later version". This is
evidence read in the source itself. `README` says "GNU General Public License"; the page says "GPL license (for the game
engine, not the cardsets themes)". `COPYING` is the GPL version 2.

## What was not taken

- The author's downloadable card sets and the Amiga ones: no licence is stated for them and many show other people's
  characters or use extracts of songs.
- `load_aiff.c` and `my_load_sound.c` (LGPL, from SDL_mixer), which read IFF and AIFF samples: the card sets here are WAV.

## Other copies seen

OS2World's and OSSGames' repositories on GitHub hold modified copies, and an OS/2 build of 0.8 is listed on eCSoft2.
They were not used.
