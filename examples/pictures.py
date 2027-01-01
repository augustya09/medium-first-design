"""pictures.py: every still picture on the repository's page, taken fresh from the pages behind it.

  python3 pictures.py [folder]

The pieces have no background of their own, so they sit on a light page or a dark one.
"""
import base64
import json
import pathlib
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
SITES = HERE.parent / "tests" / "sites"
SCRIPTS = HERE.parent / "skill" / "medium-first-design" / "scripts"
sys.path.insert(0, str(SCRIPTS))
from eye import Browser, Tab  # noqa: E402

DRAW = r"""
async (pieces, w, h, q, shade) => {
  const c = new OffscreenCanvas(w, h), x = c.getContext('2d')
  x.imageSmoothingQuality = 'high'
  for (const p of pieces) {
    let img = await createImageBitmap(await (await fetch('data:image/png;base64,' + p.png)).blob())
    const tall = Math.min(img.height, Math.round(img.width * p.h / p.w))         // crop from the bottom, never squash
    img = await createImageBitmap(img, 0, 0, img.width, tall, { resizeWidth: Math.round(p.w), resizeHeight: Math.round(p.h), resizeQuality: 'high' })
    if (shade) { x.save(); x.shadowColor = 'rgba(24, 34, 56, .3)'; x.shadowBlur = 26; x.shadowOffsetX = 9; x.shadowOffsetY = 16; x.fillRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2); x.restore() }
    x.drawImage(img, Math.round(p.x), Math.round(p.y))
  }
  const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality: q })).arrayBuffer())
  let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768))
  return btoa(s)
}"""


def take(browser, page, selector, size, scale=1, height=None, first="0"):
    """A picture of each thing on a page that matches. first is JavaScript to run before looking."""
    with browser.open(str(page), *size, still=True) as tab:
        tab.js(f"document.fonts.ready.then(() => {{ {first} }})")
        boxes = tab.js(f"[...document.querySelectorAll({json.dumps(selector)})].map(e => {{ const b = e.getBoundingClientRect(); return [b.x + scrollX, b.y + scrollY, b.width, b.height] }})")
        return [tab.call("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": True, "clip": {
            "x": x, "y": y, "width": w, "height": height or h, "scale": scale}})["data"] for x, y, w, h in boxes]


def main():
    out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else HERE
    with Browser() as browser:
        desk = Tab(browser, None, 400, 300)

        def save(name, pieces, w, h, quality=.86, shade=False):
            path = out / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(base64.b64decode(desk.js(f"({DRAW})({json.dumps(pieces)}, {w}, {h}, {quality}, {json.dumps(shade)})")))
            print(f"{name}  {w} x {h}, {path.stat().st_size / 1000:.0f} KB")

        for name in ("before", "after"):
            png = take(browser, SITES / f"piano-{name}" / "index.html", "html", (1440, 900), height=900)[0]
            save(f"website/{name}.webp", [{"png": png, "x": 0, "y": 0, "w": 960, "h": 600}], 960, 600)

        with tempfile.TemporaryDirectory() as folder:
            subprocess.run([sys.executable, str(SCRIPTS / "poster.py"), str(HERE / "quick" / "bread.json"),
                            "--out", folder, "--sheet", "post", "--past", str(pathlib.Path(folder) / "past.json")], check=True, stdout=subprocess.DEVNULL)
            save("quick/posters.webp", [{"png": base64.b64encode((pathlib.Path(folder) / f"{n + 1}-post.png").read_bytes()).decode(), "x": 540 * n, "y": 0, "w": 520, "h": 650}
                                        for n in range(3)], 1600, 650, .8)

        # The cover and the whole app at the top, and the three parts under them
        with tempfile.TemporaryDirectory() as folder:
            subprocess.run([sys.executable, str(HERE / "shed" / "make.py"), folder], check=True, stdout=subprocess.DEVNULL)
            save("shed/boards.webp", [{"png": base64.b64encode((pathlib.Path(folder) / f"{name}.png").read_bytes()).decode(), "x": x, "y": y, "w": w, "h": h}
                                      for name, x, y, w, h in (("cover", 0, 0, 710, 555), ("all", 730, 0, 987, 555), ("hold", 0, 575, 559, 314),
                                                               ("home", 579, 575, 559, 314), ("lend", 1158, 575, 559, 314))], 1717, 889, .8)

        for letter, png in zip("abc", take(browser, HERE / "taste" / "how-full.html", "svg", (1200, 344), scale=2)):
            save(f"taste/{letter}.webp", [{"png": png, "x": 0, "y": 0, "w": 640, "h": 400}], 640, 400)

        # Sizes at which a dot is a whole number of pixels: 2 in the wide ones, and 1 on the phone, which is shown at half size
        market = HERE / "late" / "index.html"
        with browser.open(str(market), 720, 422, wait=False) as tab:
            tab.at(1.3)  # the name is still being wired up
            start = tab.call("Page.captureScreenshot", {"format": "png"})["data"]
        end, phone = (take(browser, market, "#stage", size, scale=scale)[0] for size, scale in (((720, 422), 1), ((390, 844), .5)))
        save("late/late.webp", [{"png": png, "x": x, "y": 0, "w": w, "h": 422} for png, x, w in ((start, 0, 720), (end, 740, 720), (phone, 1480, 195))],
             1712, 462, quality=.92, shade=True)

        other = SITES / "piano-other"
        poster = take(browser, other / "poster.html", "[data-canvas]", (1200, 900))[0]
        cards = take(browser, other / "carousel.html", "[data-canvas]", (1200, 900))
        slides = take(browser, other / "slides.html", "[data-canvas]", (1200, 900))
        email = take(browser, other / "email.html", "html", (600, 800), scale=2,
                     first="document.body.innerHTML = document.body.innerHTML.replace('{{first_name}}', 'Ruth')")[0]
        # The poster is as tall as everything beside it, so find the width that makes that true
        full, gap = 1640, 44
        for wide in range(400, 900):
            rest = full - gap - wide
            card, slide = (rest - 8) / 3, (rest - 32) / 2
            tall = card * 1.25 + gap + slide * 9 / 8 + 24
            if wide * 420 / 297 >= tall:
                break
        x, y = wide + gap, card * 1.25 + gap
        pieces = [{"png": poster, "x": 0, "y": 0, "w": wide, "h": tall}]
        pieces += [{"png": p, "x": x + i * (card + 4), "y": 0, "w": card, "h": card * 1.25} for i, p in enumerate(cards)]
        pieces += [{"png": p, "x": x, "y": y + i * (slide * 9 / 16 + 24), "w": slide, "h": slide * 9 / 16} for i, p in enumerate(slides)]
        pieces += [{"png": email, "x": x + slide + 32, "y": y, "w": slide, "h": slide * 9 / 8 + 24}]
        save("one-idea.webp", pieces, 1676, round(tall) + 48, shade=True)


if __name__ == "__main__":
    main()
