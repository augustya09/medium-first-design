#!/usr/bin/env python3
"""piece.py: one big printed object at a time, with nothing behind it.

  piece.py PIECES --out DIR [--trim]      print each piece
  piece.py PIECES --out DIR --try         each piece in all eight styles, small, on one sheet to choose from

For a board, a slide, a site or a Figma frame that you lay out yourself.
PIECES is a file with what they share, and the pieces:

  {"size": [2800, 1575],
   "inks": {"paper": "#f6c63c", "dark": "#0b0a08", "light": "#fff1ce", "spot": "#4a5bc9"},
   "pieces": [{"name": "snail", "picture": "🐌", "draw": "carved",
               "at": {"x": 0.7, "y": 0.5, "wide": 0.5}, "ground": "rays"}]}

One piece on its own, or a plain list of them, works too. references/printed.md
lists everything a piece can say. Each is saved as a see-through PNG the size of
the board, so it goes on top at 0, 0. A piece with a ground gets that as a second
picture. --trim cuts a piece down to what's there and says where it goes.

Installs nothing. Needs Python 3.8+, Chrome, Chromium, Edge or Brave, and the
internet for emoji and typefaces. Exit codes: 0 fine, 2 couldn't run.
"""
import argparse
import base64
import json
import pathlib
import re
import sys
import threading
import time

from eye import HERE, Browser, EyeError, Tab
from poster import embedded, packed

AT_ONCE = 3  # more than this and they slow each other down

MAKE = """(async () => {
  const o = %s, once = () => poster.piece(o), m = await once().catch(e => /didn't answer/.test(e.message) ? once() : Promise.reject(e)), png = c => c.toDataURL('image/png').slice(22); let c = m.canvas
  if (o.trim) { const [x, y, a, b] = m.box, t = document.createElement('canvas'); t.width = a - x; t.height = b - y; t.getContext('2d').drawImage(c, -x, -y); c = t }
  if (o.shrink) { const t = document.createElement('canvas'), g = t.getContext('2d'); t.width = c.width; t.height = c.height; if (m.ground) g.drawImage(m.ground, 0, 0); else { g.fillStyle = o.under; g.fillRect(0, 0, c.width, c.height) } g.drawImage(c, 0, 0); return { small: t.toDataURL('image/jpeg', .9), w: t.width, h: t.height, notes: m.notes } }
  return { png: png(c), ground: m.ground && png(m.ground), w: c.width, h: c.height, box: m.box, notes: m.notes, draw: m.draw }
})().catch(e => ({ error: e.message }))"""

SHEET = """(async () => {
  const all = %s, across = all[0].w > all[0].h * 1.2 ? 2 : 4, gap = 24, name = 44, w = all[0].w, h = all[0].h, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = across * (w + gap) + gap; c.height = Math.ceil(all.length / across) * (h + gap + name) + gap
  g.fillStyle = '#6f7170'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.font = '700 28px Archivo, Arial, sans-serif'
  for (const [n, p] of all.entries()) { const x = gap + n %% across * (w + gap), y = gap + (n / across | 0) * (h + gap + name), i = new Image(); i.src = p.small; await i.decode(); g.fillText(p.style, x, y + 28); g.drawImage(i, x, y + name) }
  return c.toDataURL('image/png').slice(22)
})()"""


def pieces_from(path):
    """The pieces, each with what they share, a name of its own and its files packed in."""
    try:
        found = json.loads(path.read_text(encoding="utf-8"))
    except OSError:
        raise EyeError(f"Can't open {path}")
    except ValueError as error:
        raise EyeError(f"{path} isn't quite JSON: {error}")
    shared = {}
    if isinstance(found, dict) and "pieces" in found:
        shared = {k: v for k, v in found.items() if k != "pieces"}
        found = found["pieces"]
    found = [found] if isinstance(found, dict) else found
    if not isinstance(found, list) or not found or not all(isinstance(p, dict) for p in found):
        raise EyeError(f"There are no pieces in {path}")
    names, pieces = set(), []
    for i, piece in enumerate(found, 1):
        piece = {**shared, **piece, "inks": {**(shared.get("inks") or {}), **(piece.get("inks") or {})}}  # one colour of its own, and it keeps the others
        name = re.sub(r"[^\w-]+", "-", str(piece.get("name") or f"piece-{i}")).strip("-") or f"piece-{i}"
        while name in names:
            name += "-2"
        names.add(name)
        if isinstance(piece.get("clear"), str):
            piece["clear"] = embedded(piece["clear"], path.parent)
        pieces.append({**piece, "picture": packed(piece.get("picture"), path.parent), "name": name})
    return pieces


def print_all(asks):
    """Every ask, a few at a time, each browser with its own share. The answers come back in the same order."""
    code = (HERE / "poster.js").read_text(encoding="utf-8").replace("const poster = ", "window.poster = ", 1) + "\n;1"
    made, wrong, left, lock = [None] * len(asks), [], list(range(len(asks))), threading.Lock()

    def work():
        try:
            with Browser(patience=300) as browser, Tab(browser, None, 800, 600) as tab:
                tab.js(code)
                while True:
                    with lock:
                        if not left or wrong:
                            return
                        i = left.pop(0)
                    answer = tab.js(MAKE % json.dumps(asks[i]))
                    if answer.get("error"):
                        raise EyeError(f"{asks[i]['name']}: {answer['error']}")
                    made[i] = answer
        except EyeError as error:
            wrong.append(error)
    threads = [threading.Thread(target=work) for _ in range(min(AT_ONCE, len(asks)))]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    if wrong:
        raise wrong[0]
    return made


def styles():
    return re.findall(r"'(\w+)'", re.search(r"const DRAW = \[(.*?)\]", (HERE / "poster.js").read_text(encoding="utf-8")).group(1))


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("pieces")
    p.add_argument("--out", required=True)
    p.add_argument("--try", dest="tries", action="store_true")
    p.add_argument("--trim", action="store_true")
    a = p.parse_args(argv)
    try:
        began, pieces, out = time.time(), pieces_from(pathlib.Path(a.pieces)), pathlib.Path(a.out)
        if a.tries:
            asks = []
            for piece in pieces:
                size = piece.get("size") or [2800, 1575]
                longest = max(size) if isinstance(size, list) and all(isinstance(v, (int, float)) for v in size) else 1
                paper = (piece.get("inks") or {}).get("paper", "#e9dfc8")
                asks += [{**piece, "draw": style, "shrink": min(1, 700 / longest), "under": paper} for style in styles()]
            made = print_all(asks)
        else:
            made = print_all([{**piece, "trim": a.trim} for piece in pieces])
        out.mkdir(parents=True, exist_ok=True)
        if a.tries:
            with Browser() as browser, Tab(browser, None, 800, 600) as tab:
                for piece in pieces:
                    mine = [{**m, "style": ask["draw"]} for m, ask in zip(made, asks) if ask["name"] == piece["name"]]
                    path = out / f"{piece['name']}-styles.png"
                    path.write_bytes(base64.b64decode(tab.js(SHEET % json.dumps(mine))))
                    print(f"{path}  the same thing in {len(mine)} styles")
        else:
            for piece, m in zip(pieces, made):
                path, (x0, y0, x1, y1) = out / f"{piece['name']}.png", m["box"]
                path.write_bytes(base64.b64decode(m["png"]))
                where = f"Place it at {x0}, {y0}" if a.trim else f"It covers {x0}, {y0} to {x1}, {y1}"
                print(f"{path}  {m['w']} x {m['h']}, {m['draw']}. {where}")
                if m.get("ground"):
                    path = out / f"{piece['name']}-ground.png"
                    path.write_bytes(base64.b64decode(m["ground"]))
                    print(f"{path}  what goes behind it")
                for note in m["notes"]:
                    print(f"  {note}")
        print(f"{time.time() - began:.0f} s")
        return 0
    except EyeError as error:
        print(f"piece.py: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
