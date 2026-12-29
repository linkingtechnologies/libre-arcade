# Twin Distress: licence audit

Made on 2026-12-29 on the contents of `twind-1.1.0.tar.gz`, before any porting.

## Code

The header of `twind.c` grants the GNU GPL "either version 2 of the License, or (at your option) any later version". `COPYING` is the
GPL version 2. The port is GPL-2.0-or-later. (The header's warranty paragraph names the "GNU Library General Public License"; the
grant itself names the GNU General Public License.) FreeBSD and Gentoo also record GPL 2 or later.

## Contributions

`CREDITS` names people for ideas (Michael Westerlund, Iris Bussey), not for code. The fading effect "came from" Bernhard Bliem's
Wheep; the archive does not say whether code or only the idea was taken, and Wheep's licence was not checked here.

## Assets

| Material | What the archive says | Decision |
|---|---|---|
| Pictures | Only the package-wide GPL statement in `README`; `AUTHORS` names one person | Used, by decision of the collection's maintainer |
| Snake Skin blocks | From a Gimp User Group tutorial by Marin Laetitia | Used; the tutorial was not found, so **its terms are not verified** |
| Font pictures `freeserif_*` | Nothing | Used; presumed to be rendered from GNU FreeFont, from the names only |
| Music | Lent to the author by Conrad Rotondella | **Left out**: a permission to one person |
| Sounds | From flashkit.com, "Freeware", no authors named | **Left out**: no licence that can be checked |

[Libre Game Wiki](https://libregamewiki.org/Twin_Distress) lists code and media as GPLv2. That is a third party's summary and adds no
evidence about the individual files.

## Name

"Twin Distress" is the historical name of this program and is used to name the port of it. No trademark search was made.

## Conclusion

The code can be redistributed with certainty under the GPL. The pictures rest on a package-wide statement, with the two doubts
above. The audio cannot be redistributed on the evidence available, so the port has new sounds and no music.
