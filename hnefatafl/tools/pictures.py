# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
# Turns the XPM pictures of the original into PNG files with the same pixels.
# usage: python -I tools/pictures.py     (needs Pillow; run from the game's folder)
import re
from pathlib import Path

from PIL import Image

SOURCE = Path('reference/hnefatafl/data/xlib')
TARGET = Path('public/pictures')


def colour(spec):
    """An XPM colour as the X server shows it on a 24-bit screen: the high byte of each part."""
    if spec == 'None':
        return (0, 0, 0, 0)
    digits = spec.removeprefix('#')
    if digits == spec or len(digits) % 3:
        raise ValueError(f'unexpected colour {spec}')
    size = len(digits) // 3
    return tuple(int(digits[i * size:i * size + 2], 16) for i in range(3)) + (255,)


def read_xpm(path):
    strings = re.findall(r'"([^"]*)"', path.read_text(encoding='ascii'))
    width, height, count, wide = map(int, strings[0].split()[:4])
    palette = {}
    for line in strings[1:1 + count]:
        words = line[wide:].split()
        palette[line[:wide]] = colour(words[words.index('c') + 1])
    picture = Image.new('RGBA', (width, height))
    rows = strings[1 + count:1 + count + height]
    picture.putdata([palette[row[x * wide:(x + 1) * wide]] for row in rows for x in range(width)])
    return picture


# The page draws with the largest pictures and shrinks them to fit.
for theme in ('50',):
    (TARGET / theme).mkdir(parents=True, exist_ok=True)
    for source in sorted((SOURCE / theme).glob('*.xpm')):
        picture = read_xpm(source)
        picture.save(TARGET / theme / f'{source.stem}.png', optimize=True)
        print(theme, source.stem, picture.size)
