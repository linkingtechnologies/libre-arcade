# Source provenance

## The recovered archive

| | |
|---|---|
| Program | Graph Game 1.1a |
| Author | Mikhail Kryshen (`Mikhail A. Kryshen` in the oldest header) |
| URL | https://www.games1729.com/archive/graphg-1.1a-src.tar.gz |
| Listed on | https://www.games1729.com/archive/ |
| Retrieved | 2026-12-28 |
| Size | 63,441 bytes |
| Server `Last-Modified` | Sat, 08 Feb 2014 20:42:06 GMT |
| SHA-256 | `0a516168bfe5c1ac07d291b4909acf4590dda6789e18ce28c8726a96320529a2` |

The hash matches the one supplied with the request for this port.

The archive is kept as downloaded in `reference/graphg-1.1a-src.tar.gz`, and
extracted, untouched, in `reference/graphg-1.1a/`.
`reference/SHA256SUMS` records the hash of the archive and of each of the 25
extracted files; `npm test` checks them.

## Versions and status

- The sources are labelled 1.1a (`build.xml`, `Game.java`). The Java Web Start
  link on the site is named 1.1. Only the sources were used; the published
  binary was neither downloaded nor compared.
- The archive page introduces its games as "Old games that are no longer
  developed". This statement is the author's site's own, not an inference from
  a packager's history. No later source release was found on games1729.com or
  in the repository index at kryshen.net.
- The older address `https://kryshen.net/games/graphg.html` redirects to the
  archive page.

## What was not used

A package named `GRAPH-GAME-M8.zip`, holding earlier analyses and
implementations, was mentioned in the request. It was not found on this
machine where searched, and the requester then asked for the work to start
from the original sources. No code, test or figure comes from it.

## Authorship of the port

The JavaScript, the page, the tests and the documents were written in 2026 for
Libre Arcade, directly from the Java sources above.
