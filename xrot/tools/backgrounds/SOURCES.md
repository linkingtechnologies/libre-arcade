# Sources of the new backgrounds

The four backgrounds of XRot 2.0.0 (`pixmap/bg1.xpm` to `bg4.xpm`) are photographs with no stated origin. They are not in
this repository. These replace them, on the same subjects.

| File here | Replaces | Source | Author and terms | SHA-256 |
|---|---|---|---|---|
| `canyon.jpg` | `bg1` | [Flickr](https://www.flickr.com/photos/88123769@N02/14901312411), file `live.staticflickr.com/5568/14901312411_46d7dba49b_b.jpg` | Bernard Spragg, CC0 (stated on the Flickr page) | `d5cf3bd3d42f75373333e5c60e41edeecd5a368b3d9812469553f3c07692a93a` |
| `redwoods.jpg` | `bg2` | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Redwood_Forest_inspiration.jpg); [NPS original entry](https://www.nps.gov/media/photo/gallery-item.htm?pg=220291&id=021B7BF2-155D-4519-3E97663F811BB580&gid=03151F2A-155D-4519-3E325ACD1F3E1115) | US National Park Service, CC0 | `69f5ed386bf4a0700886b97175c4b262a71dad6c08b11577f251411b07badef2` |
| none (drawn) | `bg3` | `tieDye()` in `../make-assets.mjs` | written for this port, GPL-3.0-or-later | |
| `mars.jpg` | `bg4` | [NASA PIA00563](http://images-assets.nasa.gov/image/PIA00563/PIA00563~orig.jpg) | NASA/JPL, public domain | `6240c1e322eed887fd5d5985c021b5f413ec9ff5468b6c5b0e207e25aa8cc31d` |

All three photographs were downloaded on 2026-12-30.

`crop.ps1` (Windows PowerShell) cuts the square of each photograph and scales it to `bg1.png`, `bg2.png` and `bg4.png`;
`npm run assets` then reduces them to 64 colours.
