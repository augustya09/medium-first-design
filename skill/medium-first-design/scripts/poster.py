#!/usr/bin/env python3
"""poster.py: three posters from three short recipes.

  poster.py ANSWER --out DIR [--sheet story,post,a3] [--large] [--past FILE]

ANSWER is a file with the facts and the recipes in it:

  {"facts": {"title": "Staying calm", "lines": ["WED 14 JAN", "6 PM", "ROOM 12"],
             "link": "example.com/calm", "from": "Counselling unit",
             "logo": "logo.png", "photo": "cactus.jpg"},
   "posters": [{"idea": "...", "picture": "...", ...}, {...}, {...}]}

Only the title is needed. See references/quick.md for what goes in a recipe.
Every sheet is saved as a PNG: a story is 1080 x 1920, a post 1080 x 1350, an
A3 poster 1080 x 1528. --large makes them twice as big, and A3 three times, for
printing. all.jpg has them side by side. posters.html is the same three in a
page where anybody can change them by hand.

It remembers what it made for other events, so that no two in a row share a
look. That list is in ~/.medium-first-design/posters.json unless --past says
otherwise. Needs Python 3.8+, the internet for Google Fonts, and Chrome,
Chromium, Edge or Brave. Without a browser it still writes posters.html, which
draws the posters when somebody opens it. Exit codes: 0 fine, 2 couldn't run.
"""
import argparse
import base64
import json
import mimetypes
import pathlib
import re
import sys
import time

from eye import HERE, Browser, EyeError, Tab

SHEETS = {"story": 2, "post": 2, "a3": 3}  # and how much bigger --large makes each one


def embedded(source, folder):
    """A picture as a data: address, so the page works wherever it's sent."""
    if re.match(r"data:|https?:", source):
        return source
    path = pathlib.Path(source).expanduser()
    path = path if path.is_absolute() else folder / path
    if not path.is_file():
        raise EyeError(f"Can't find {source}")
    kind = mimetypes.guess_type(path.name)[0] or "image/png"
    return f"data:{kind};base64,{base64.b64encode(path.read_bytes()).decode()}"


def packed(picture, folder):
    """The picture in a recipe, with its file inside it. "mine" means the photo in the facts."""
    if isinstance(picture, str) and re.search(r"\.(svg|png|jpe?g|webp)$", picture, re.I):
        picture = {"drawing" if picture.lower().endswith(".svg") else "photo": picture}
    if not isinstance(picture, dict):
        return picture
    return {kind: embedded(v, folder) if kind in ("drawing", "photo") and isinstance(v, str) and not v.lstrip().startswith("<") and re.search(r"[./:]", v) else v
            for kind, v in picture.items()}


def job_from(path):
    """The facts and the recipes, with every picture packed in."""
    try:
        job = json.loads(path.read_text(encoding="utf-8"))
    except OSError:
        raise EyeError(f"Can't open {path}")
    except ValueError as error:
        raise EyeError(f"{path} isn't quite JSON: {error}")
    facts, posters = (job.get("facts"), job.get("posters")) if isinstance(job, dict) else (None, None)
    if not isinstance(facts, dict) or not facts.get("title") or not isinstance(posters, list) or not posters:
        raise EyeError('It needs {"facts": {"title": ...}, "posters": [...]}')
    for name in ("logo", "photo"):
        if facts.get(name):
            facts[name] = embedded(facts[name], path.parent)
    posters = [{**r, "picture": packed(r["picture"], path.parent)} if isinstance(r, dict) and "picture" in r else r for r in posters]
    return {"facts": facts, "posters": posters[:3]}


def page_with(job):
    """The page people use, with this job already in it."""
    page = (HERE / "poster.html").read_text(encoding="utf-8")
    slot = '<script type="application/json" id="job">'
    if slot + "</script>" not in page:
        raise EyeError("poster.html has lost the place where a job goes")
    return page.replace(slot + "</script>", slot + json.dumps(job, ensure_ascii=False).replace("</", "<\\/") + "</script>")


def memory(path):
    try:
        past = json.loads(path.read_text(encoding="utf-8"))
        return [p for p in past if isinstance(p, dict)] if isinstance(past, list) else []
    except (OSError, ValueError):
        return []


DRAW = """(async () => {
  const { facts, recipe, sheet, k, index, avoid } = %s
  if (facts.logo) facts.logoImage = await new Promise((yes, no) => { const i = new Image(); i.onload = () => yes(i); i.onerror = () => no(new Error("The logo won't open. Try a PNG")); i.src = facts.logo })
  const draw = () => poster.draw(recipe, facts, { sheet, k, index, avoid }); let m = await draw(); if (m.rough) m = await draw()      // a bad line often works the second time
  const c = m.canvas, s = document.createElement('canvas')
  s.height = 960; s.width = Math.round(960 * c.width / c.height); const g = s.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, s.width, s.height)
  return { png: c.toDataURL('image/png').slice(22), w: c.width, h: c.height, notes: m.notes, mix: m.mix, small: s.toDataURL('image/jpeg', .9), sw: s.width }
})().catch(e => ({ error: e.message }))"""

TOGETHER = """(async () => {
  const rows = %s, gap = 24, w = Math.max(...rows.map(r => r.reduce((t, p) => t + p.sw + gap, gap))), c = document.createElement('canvas'); c.width = w; c.height = rows.length * (960 + gap) + gap
  const g = c.getContext('2d'); g.fillStyle = '#8b8d8c'; g.fillRect(0, 0, w, c.height)
  for (const [j, r] of rows.entries()) { let x = gap; for (const p of r) { const i = new Image(); i.src = p.small; await i.decode(); g.drawImage(i, x, gap + j * (960 + gap)); x += p.sw + gap } }
  return c.toDataURL('image/jpeg', .9).slice(23)
})()"""


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("answer")
    p.add_argument("--out", required=True)
    p.add_argument("--sheet", default="story")
    p.add_argument("--large", action="store_true")
    p.add_argument("--past", default="~/.medium-first-design/posters.json")
    a = p.parse_args(argv)
    try:
        began = time.time()
        sheets = [s.strip() for s in a.sheet.split(",") if s.strip()]
        for s in sheets:
            if s not in SHEETS:
                raise EyeError(f'There\'s no sheet called "{s}". Use story, post or a3')
        job, out = job_from(pathlib.Path(a.answer)), pathlib.Path(a.out)
        name = " ".join([job["facts"]["title"]] if isinstance(job["facts"]["title"], str) else job["facts"]["title"]).lower()
        past_file = pathlib.Path(a.past).expanduser()
        past = [q for q in memory(past_file) if q.get("title") != name]
        out.mkdir(parents=True, exist_ok=True)
        job["sheet"] = sheets[0]
        try:
            browser = Browser(patience=300)
        except EyeError as error:
            (out / "posters.html").write_text(page_with(job), encoding="utf-8")
            print(f"{out / 'posters.html'}  draws the posters when it's opened in a browser\n{error}")
            return 0
        with browser, Tab(browser, None, 800, 600) as tab:
            tab.js((HERE / "poster.js").read_text(encoding="utf-8").replace("const poster = ", "window.poster = ", 1) + "\n;1")
            kept = tab.js(f"(() => {{ const v = poster.vary({json.dumps(job['posters'])}, {json.dumps(past)}); return {{ ...v, marks: v.recipes.map(poster.mark) }} }})()")
            job["posters"], job["notes"], rows = kept["recipes"], kept["notes"], []
            for sheet in sheets:
                row = []
                for i, recipe in enumerate(job["posters"]):
                    ask = {"facts": job["facts"], "recipe": recipe, "sheet": sheet, "index": i, "k": SHEETS[sheet] if a.large else 1, "avoid": [r["mix"][1] for r in row] + [p["words"] for p in past[-9:] if p.get("draw") == recipe["draw"] and p.get("words")]}
                    made = tab.js(DRAW % json.dumps(ask))
                    if made.get("error"):
                        raise EyeError(f"Poster {i + 1}: {made['error']}")
                    path = out / f"{i + 1}-{sheet}.png"
                    path.write_bytes(base64.b64decode(made["png"]))
                    print(f"{path}  {made['w']} x {made['h']}, {', '.join(made['mix'])}. {recipe.get('idea') or ''}".rstrip())
                    for note in (kept["notes"][i] if sheet == sheets[0] else []) + made["notes"]:
                        print(f"  {note}")
                    row.append(made)
                rows.append([{"small": m["small"], "sw": m["sw"]} for m in row])
                if sheet == sheets[0]:
                    marks = [{**mark, "words": m["mix"][1], "title": name} for mark, m in zip(kept["marks"], row)]
            (out / "all.jpg").write_bytes(base64.b64decode(tab.js(TOGETHER % json.dumps(rows))))
        (out / "posters.html").write_text(page_with(job), encoding="utf-8")
        try:
            past_file.parent.mkdir(parents=True, exist_ok=True)
            past_file.write_text(json.dumps((past + marks)[-30:], ensure_ascii=False), encoding="utf-8")
        except OSError:
            pass  # a borrowed machine: nothing to remember
        print(f"{out / 'all.jpg'}  all of them side by side\n{out / 'posters.html'}  the same ones, to change by hand\n{time.time() - began:.0f} s")
        return 0
    except EyeError as error:
        print(f"poster.py: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
