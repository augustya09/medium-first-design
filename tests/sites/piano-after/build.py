"""Draws the three SVGs in index.html from real piano geometry, so nothing is placed by hand.
Run it after editing index.src.html: python3 build.py"""
import pathlib
import random

here = pathlib.Path(__file__).parent
W, SCALE = 1440, 130 / 403          # px across; px per mm, so the A above middle C (403 mm) hangs 130 px


def length(n):                       # speaking length of note n (1 = lowest A, 88 = top C), in mm
    if n >= 27:
        return 52 * 1.0539 ** (88 - n)
    return 1280 + (27 - n) * 28      # the wound bass strings grow more slowly


def x(n):
    return round((n - .5) / 88 * W, 1)


def harp():
    strings_out, ends = [], []
    for n in range(1, 89):
        y = round(length(n) * SCALE, 1)
        ends.append((x(n), y))
        thick = round(1 + 2.6 * max(0, (40 - n) / 40) ** 1.2, 2)
        kind = "wound" if n < 27 else "steel"
        if n == 49:
            strings = "".join(f'<path class="a" data-n="49" d="M{x(n) + dx},0 Q{x(n) + dx},{y / 2} {x(n) + dx},{y}"/>' for dx in (-4, 0, 4))
        else:
            strings = f'<path class="{kind}" data-n="{n}" stroke-width="{thick}" d="M{x(n)},0 Q{x(n)},{y / 2} {x(n)},{y}"/>'
        strings_out.append(strings)
    curve = "M" + " L".join(f"{a},{b}" for a, b in ends)
    return (f'<svg class="harp" id="harp" viewBox="0 0 {W} 660" preserveAspectRatio="none" aria-hidden="true">'
            f'<path class="bridge" d="{curve}"/>{"".join(strings_out)}</svg>')


def keyboard():
    random.seed(1987)
    w, out, black = 1200 / 52, [], []
    letters = "ABCDEFG"
    for i in range(52):
        uneven = max(0, 1 - i / 30)
        drop = round(random.uniform(-9, 11) * uneven, 1)
        out.append(f'<rect class="w" x="{i * w:.2f}" y="{drop}" width="{w - 1.6:.2f}" height="96" rx="1.5"/>')
        if letters[i % 7] in "ACDFG" and i < 51:
            d2 = round(random.uniform(-6, 7) * uneven, 1)
            black.append(f'<rect class="b" x="{(i + 1) * w - 6.8:.2f}" y="{d2 - 4}" width="12.4" height="62" rx="1"/>')
    return ('<svg class="keys" viewBox="0 0 1200 112" role="img" aria-label="All 88 keys. On the left they sit at '
            'different heights, on the right they are level.">' + "".join(out + black) + "</svg>")


def pins():
    out = []
    for i in range(212):
        col, row = divmod(i, 4)
        cx, cy = 10 + col * 22.4 + row * 5.6, 10 + row * 24
        out.append(f'<circle cx="{cx:.1f}" cy="{cy}" r="7"/><rect x="{cx - 2.6:.1f}" y="{cy - 2.6:.1f}" width="5.2" height="5.2" '
                   f'transform="rotate({(i * 37) % 90} {cx:.1f} {cy})"/>')
    return f'<svg class="pins" viewBox="0 0 1202 92" aria-hidden="true">{"".join(out)}</svg>'


page = (here / "index.src.html").read_text(encoding="utf-8")
for name, draw in {"HARP": harp, "KEYS": keyboard, "PINS": pins}.items():
    page = page.replace(f"<!--{name}-->", draw())
(here / "index.html").write_text(page, encoding="utf-8")
