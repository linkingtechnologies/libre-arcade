# Reference material

Never modified. Every build works on a copy. Hashes and URLs: [`../docs/m1/SOURCE-MANIFEST.json`](../docs/m1/SOURCE-MANIFEST.json).

| Path | What it is |
|---|---|
| `caph-1.1.tar.bz2` | the Caph 1.1 release from SourceForge, 685 093 bytes, SHA-256 `6415970e7d32aefc6da2740f931052be8741d3f6663910a36962400b7b9a7ae8` |
| `caph-1.1/` | that tarball extracted (`tar xjf`), file for file; `test/reference.test.mjs` checks every hash |
| `caphgame-code.bundle` | a mirror clone of `https://git.code.sf.net/p/caphgame/code`, all refs. The 1.1 release is commit `ea84a0a3c339a7db681aaf7c54a82149c7eba9dd` |
| `local/` | **not committed** (ignored): `caph-1.1-mingw32.zip` (the Windows release, never run), `caphgame.lha` (the AmigaOS 4 port of 1.0), `os2-caph.bundle` (the OS/2 fork). Comparison evidence only |

To look at the author's history:

```sh
git clone reference/caphgame-code.bundle caph-src
git -C caph-src -c core.autocrlf=false checkout ea84a0a
```

Use `core.autocrlf=false` on Windows, or the checkout will not compare equal to the tarball.
