# SPDX-FileCopyrightText: 2026 Umberto Bresciani
# SPDX-License-Identifier: GPL-3.0-or-later
"""Cuts the Neapolitan and Sicilian cards out of the photos in reference/decks.

Each drawing is centred on a new card of the Milanese proportions, so the thin
borders, shadows and crooked edges of the photos are left out. The backs are
drawn here; they are not from any printed deck.

    python -I tools/cards/crop.py            (needs Pillow)

Card numbers: coppe 1-10, denari 11-20, spade 21-30, bastoni 31-40; 0 is the back.
"""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SOURCES = ROOT / "reference" / "decks"
ASSETS = ROOT / "public" / "assets"
CARD = (208, 336)
SUITS = ("coppe", "denari", "spade", "bastoni")


def clean(part):
    """Whitens specks of dirt and slivers of the neighbouring card's edge.

    Left in place they would stretch the box of the drawing and push it off
    centre.
    """
    r, g, b = part.split()
    darkest = ImageChops.darker(ImageChops.darker(r, g), b)
    width, height = part.size
    pale = darkest.tobytes()
    ink = darkest.point(lambda v: 1 if v < 236 else 0).tobytes()
    seen = bytearray(width * height)
    paper = ImageDraw.Draw(part)
    for start in range(width * height):
        if not ink[start] or seen[start]:
            continue
        seen[start] = 1
        blob = [start]
        for at in blob:  # grows while it is walked
            x, y = at % width, at // width
            for nx in (x - 1, x, x + 1):
                for ny in (y - 1, y, y + 1):
                    n = ny * width + nx
                    if 0 <= nx < width and 0 <= ny < height and ink[n] and not seen[n]:
                        seen[n] = 1
                        blob.append(n)
        xs = [at % width for at in blob]
        ys = [at // width for at in blob]
        thin = min(max(xs) - min(xs), max(ys) - min(ys)) < width * 0.03
        near = width * 0.03
        at_edge = min(xs) < near or min(ys) < near or max(xs) > width - near or max(ys) > height - near
        # A long, mostly empty shape down one side: an edge with its corner.
        tall, wide = max(ys) - min(ys) + 1, max(xs) - min(xs) + 1
        side = min(xs) > width * 0.85 or max(xs) < width * 0.15
        rim = side and tall > height * 0.4 and len(blob) < 0.3 * tall * wide
        # A pale sliver is shadow too; no drawn line is as pale.
        shade = (thin or side) and min(pale[at] for at in blob) > 150
        if len(blob) < width * height * 0.0008 or (thin and at_edge) or shade or rim:
            paper.point([(at % width, at // width) for at in blob], fill=(255, 255, 255))
    return part


def drawing(photo, cell, inset):
    """The part of a grid cell that is not card paper."""
    left, top, width, height = cell
    dx, dy = width * inset, height * inset
    part = clean(photo.crop((round(left + dx), round(top + dy), round(left + width - dx), round(top + height - dy))))
    r, g, b = part.split()
    darkest = ImageChops.darker(ImageChops.darker(r, g), b)
    box = darkest.point(lambda v: 255 if v < 190 else 0).getbbox()
    pad = round(width * 0.015)
    return part.crop((max(box[0] - pad, 0), max(box[1] - pad, 0),
                      min(box[2] + pad, part.width), min(box[3] + pad, part.height)))


def card(art, scale, size=CARD):
    art = art.point(lambda v: 255 if v >= 236 else v * 255 // 236)
    edge = size[0] / CARD[0]
    scale = min(scale, (size[0] - 10 * edge) / art.width, (size[1] - 10 * edge) / art.height)
    art = art.resize((round(art.width * scale), round(art.height * scale)), Image.LANCZOS)
    big = (size[0] * 4, size[1] * 4)
    face = Image.new("RGBA", big, (0, 0, 0, 0))
    ImageDraw.Draw(face).rounded_rectangle((0, 0, big[0] - 1, big[1] - 1), round(56 * edge), "#ffffff", "#000000", round(10 * edge))
    face = face.resize(size, Image.LANCZOS)
    face.paste(art, ((size[0] - art.width) // 2, (size[1] - art.height) // 2))
    return face


def save(deck, number, image):
    folder = ASSETS / deck
    folder.mkdir(parents=True, exist_ok=True)
    image.save(folder / f"{number}.webp", "WEBP", quality=82, method=6)


def neapolitan():
    # One sheet, ten columns by four rows.
    photo = Image.open(SOURCES / "Carte_napoletane_al_completo.jpg").convert("RGB")
    width, height = photo.width / 10, photo.height / 4
    for row, suit in enumerate(("denari", "coppe", "bastoni", "spade")):
        for column in range(10):
            art = drawing(photo, (column * width, row * height, width, height), 0.04)
            save("napoletano", SUITS.index(suit) * 10 + column + 1, card(art, CARD[0] / width))


def cover_cards():
    """Four Neapolitan cards at the photo's own resolution, for the cover."""
    photo = Image.open(SOURCES / "Carte_napoletane_al_completo.jpg").convert("RGB")
    width, height = photo.width / 10, photo.height / 4
    size = (round(width), round(width * CARD[1] / CARD[0]))
    folder = Path(__file__).resolve().parent / "cover"
    folder.mkdir(exist_ok=True)
    # Ace of cups, seven of coins, ace of clubs, knight of swords.
    for number, (row, column) in {1: (1, 0), 17: (0, 6), 31: (2, 0), 29: (3, 8)}.items():
        art = drawing(photo, (column * width, row * height, width, height), 0.04)
        card(art, 1, size).save(folder / f"{number}.webp", "WEBP", quality=92, method=6)


def sicilian():
    # One photo a suit: four, four, then two cards in the middle.
    for index, suit in enumerate(SUITS):
        photo = Image.open(SOURCES / f"Carte_da_gioco_siciliane_-_{suit}.jpg").convert("RGB")
        width, height = photo.width / 4, photo.height / 3
        places = [(c, r) for r in (0, 1) for c in range(4)] + [(1, 2), (2, 2)]
        for rank, (column, row) in enumerate(places, start=1):
            art = drawing(photo, (column * width, row * height, width, height), 0.05)
            save("siciliano", index * 10 + rank, card(art, CARD[0] / width))


def back(colour, light):
    cells = "".join(
        f'<path d="M{x} {y}l4 4-4 4-4-4z"/>' for y in range(10, 70, 8) for x in range(14, 44, 8)
    )
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 84" width="52" height="84">'
        '<rect x=".5" y=".5" width="51" height="83" rx="3.5" fill="#fff" stroke="#000"/>'
        f'<rect x="2.5" y="2.5" width="47" height="79" rx="2.5" fill="{colour}"/>'
        f'<rect x="5.5" y="5.5" width="41" height="73" rx="1" fill="none" stroke="{light}"/>'
        f'<g fill="{light}">{cells}</g></svg>\n'
    )


if __name__ == "__main__":
    neapolitan()
    sicilian()
    cover_cards()
    (ASSETS / "napoletano" / "0.svg").write_text(back("#a3141c", "#f2c94c"), newline="\n")
    (ASSETS / "siciliano" / "0.svg").write_text(back("#173f7a", "#f2c94c"), newline="\n")
    print("2 decks written")
