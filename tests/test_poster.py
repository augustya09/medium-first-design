"""poster.py draws on its own, and nobody checks its work but the person who posts it. So these check what they would:
the words are the right ones, on the sheet and easy to read, and the page works for somebody who's never seen it."""
import json
import pathlib
import struct
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import zlib
from unittest import mock

ROOT = pathlib.Path(__file__).resolve().parents[1]
SCRIPTS = ROOT / "skill" / "medium-first-design" / "scripts"
sys.path[:0] = [str(SCRIPTS), str(ROOT / "tools")]
import eye  # noqa: E402
import page  # noqa: E402
import poster  # noqa: E402

FACTS = {"title": "Bicycle night", "lines": ["Sat 28 Feb", "8.36 PM", "Old mill"], "link": "https://example.com/ride", "from": "Wheel club"}
SAID = "BICYCLE NIGHT SAT 28 FEB 8.36 PM OLD MILL EXAMPLE.COM/RIDE WHEEL CLUB".split()
RECIPES = [
    {"idea": "An octopus rides four bicycles", "picture": {"emoji": "🐙", "with": "🚲", "where": "tips", "count": 4}, "draw": "carved", "words": "grip", "ground": "rays", "font": "Bowlby One", "inks": {"paper": "#ff5a1f", "dark": "#1a0a05", "light": "#fff6e6", "spot": "#00a08a"}},
    {"idea": "A snail in a hurry", "picture": "🐌", "draw": "pop", "words": "beside", "ground": "stripes", "font": "Anton", "inks": {"paper": "#1238ff", "dark": "#050a24", "light": "#f4f6ff", "spot": "#ffd400"}},
    {"idea": "The moon has a puncture", "picture": "🌕", "draw": "dots", "words": "burst", "ground": "plain", "font": "Dela Gothic One", "inks": {"paper": "#0b0b14", "dark": "#050509", "light": "#fff8e1", "spot": "#ff4fa3"}},
]
MORE = [
    {"picture": "🦷", "draw": "lines", "words": "inside", "ground": "sun", "font": "Rubik", "inks": {"paper": "#00a37a", "dark": "#04170f", "light": "#ffffff", "spot": "#ff7ac0"}},
    {"picture": "🦆", "draw": "blocks", "words": "behind", "ground": "giant", "font": "Pixelify Sans", "inks": {"paper": "#6a3dff", "dark": "#0d0624", "light": "#fff9ec", "spot": "#ffd23f"}},
    {"picture": {"letters": "28"}, "draw": "chrome", "words": "behind", "ground": "echo", "font": "Titan One", "inks": {"paper": "tomato", "dark": "black", "light": "ivory", "spot": "teal"}},
    {"picture": {"pixels": [".##.", "#oo#", "#**#", ".##."]}, "draw": "words", "words": "beside", "side": "left", "ground": "fade", "font": "Unbounded", "inks": {"paper": "#ffd400", "dark": "#17130a", "light": "#ffffff", "spot": "#e5352b"}},
    {},
    {"picture": "🗿", "draw": "banknote", "words": "beside", "ground": "rays", "font": "Bowlby One", "inks": {"paper": "#2f8f6b", "dark": "#07190f", "light": "#f4f1dc", "spot": "#ffb02e"}},
]
MARGINS = {"story": (60, 250, 1020, 1580), "post": (60, 54, 1020, 1296), "a3": (48, 48, 1032, 1480)}  # Instagram covers the top and the foot of a story
SIZES = {"story": (1080, 1920), "post": (1080, 1350), "a3": (1080, 1528)}

LOOK = """(async () => {
  const m = await poster.draw(%s, %s, { sheet: %s, index: %d }), g = m.canvas.getContext('2d'), w = m.canvas.width, h = m.canvas.height
  const words = m.words.map(t => {            // how well the ink stands out from what's round each line of small type
    const ink = t.ink.match(/\\d+/g).map(Number), [x0, y0, x1, y1] = t.box.map(Math.round), all = []
    for (const [x, y, a, b] of [[x0, y0 - 8, x1 - x0, 5], [x0, y1 + 3, x1 - x0, 5]]) { const d = g.getImageData(x, y, Math.max(1, a), b).data; for (let i = 0; i < d.length; i += 4) all.push(poster.contrast([d[i], d[i + 1], d[i + 2]], ink)) }
    all.sort((p, q) => p - q); return { text: t.text, box: t.box, size: t.size, font: t.font, clear: all[all.length * .1 | 0] }
  })
  return { size: [w, h], words, mix: m.mix, notes: m.notes, inks: m.recipe.inks }
})()"""


def studio(browser):
    tab = eye.Tab(browser, None, 800, 600)
    tab.js((SCRIPTS / "poster.js").read_text(encoding="utf-8").replace("const poster = ", "window.poster = ", 1) + "\n;1")
    return tab


def together(*jobs):
    """Slow things at the same time. What one of them raises, this raises."""
    wrong = []

    def safely(job):
        try:
            job()
        except BaseException as error:
            wrong.append(error)
    threads = [threading.Thread(target=safely, args=(job,)) for job in jobs]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    if wrong:
        raise wrong[0]


def png(path, w, h, at):
    """A picture made here, so there's nobody's photo in the tests."""
    raw = b"".join(b"\0" + b"".join(bytes(at(x, y)) for x in range(w)) for y in range(h))
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + b"".join(struct.pack(">I", len(d)) + n + d + struct.pack(">I", zlib.crc32(n + d)) for n, d in (
        (b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)), (b"IDAT", zlib.compress(raw)), (b"IEND", b""))))


class Drawn(unittest.TestCase):
    """Nine recipes on three sheets."""
    @classmethod
    def setUpClass(cls):
        cls.made = {}

        def draw(sheet, part):
            with eye.Browser() as browser, studio(browser) as tab:
                for i, recipe in list(enumerate(RECIPES + MORE))[part::2]:
                    cls.made[sheet, i] = tab.js(LOOK % (json.dumps(recipe), json.dumps(FACTS), json.dumps(sheet), i))
        together(*(lambda s=s, part=part: draw(s, part) for s in SIZES for part in (0, 1)))

    def each(self):
        for (sheet, i), m in sorted(self.made.items()):
            with self.subTest(sheet=sheet, recipe=i, mix=m["mix"]):
                yield sheet, i, m

    def test_the_words_are_the_ones_they_gave(self):
        for _, _, m in self.each():
            got = [w for t in m["words"] for w in t["text"].upper().replace("|", " ").split()]
            self.assertEqual(sorted(got), sorted(SAID))

    def test_every_word_is_on_the_sheet_and_clear_of_the_buttons(self):
        for sheet, _, m in self.each():
            self.assertEqual(tuple(m["size"]), SIZES[sheet])
            left, top, right, foot = MARGINS[sheet]
            for t in m["words"]:
                x0, y0, x1, y1 = t["box"]
                self.assertTrue(x0 >= left and y0 >= top and x1 <= right and y1 <= foot, (t["text"], t["box"]))

    def test_the_small_words_can_be_read(self):
        for sheet, _, m in self.each():
            for t in m["words"]:
                if t["size"] < 60:
                    self.assertGreaterEqual(t["size"], 22 if sheet == "a3" else 28, t["text"])
                    self.assertGreaterEqual(t["clear"], 4, t["text"])

    def test_the_date_is_never_in_a_typeface_that_mixes_up_its_digits(self):
        for sheet, i, m in self.each():
            fonts = {t["font"] for t in m["words"] if any(c.isdigit() for c in t["text"])}
            self.assertNotIn("Pixelify Sans", fonts)
            if i == 4:
                self.assertIn("Pixelify Sans", {t["font"] for t in m["words"]}, "but the title keeps it")

    def test_colours_can_be_called_by_their_names(self):
        self.assertEqual(self.made["story", 5]["inks"]["spot"], "#008080")

    def test_an_empty_recipe_still_makes_a_poster(self):
        self.assertEqual(self.made["post", 7]["mix"][0] in ("carved", "banknote", "chrome", "dots", "lines", "blocks", "pop", "words"), True)


class OnItsOwn(unittest.TestCase):
    """One poster at a time: slow answers, wrong names, and what the printer would see."""
    def test_a_bad_line_never_leaves_you_waiting(self):
        draw = "poster.draw(%s, %s, { sheet: 'post' }).then(m => [m.rough, m.notes.join(' '), m.words.map(w => w.font)])" % (json.dumps(RECIPES[0]), json.dumps(FACTS))
        with eye.Browser() as browser, studio(browser) as tab:
            tab.js("poster.net.wait = 800")
            tab.call("Fetch.enable", {"patterns": [{"urlPattern": "*gstatic*"}]})  # the font files are asked for, and never come
            began = time.time()
            rough, notes, _ = tab.js(draw)
            self.assertLess(time.time() - began, 15)
            self.assertTrue(rough and "Google Fonts didn't answer" in notes, notes)
            tab.call("Fetch.disable")
            tab.js("poster.net.wait = 9000")  # as long as anybody gets: a real answer can take a second
            rough, notes, fonts = tab.js(draw)
            self.assertFalse(rough, notes)
            self.assertIn("Bowlby One", fonts)
            self.assertIn("no typeface called Impact Pro Ultra", tab.js(draw.replace("Bowlby One", "Impact Pro Ultra"))[1])

    def test_the_sides_of_big_letters_meet(self):
        """Paper that shows through between the sides of two letters looks like a crack in the print."""
        count = """(async () => {               // rows of cracks: paper less than 8 wide with print on both sides of it, for 25 rows or more
          const m = await poster.draw(%s, %s, { sheet: 'post' }), c = m.canvas, w = c.width, d = c.getContext('2d').getImageData(0, 0, w, c.height).data, paper = poster.hex(m.recipe.inks.paper); let n = 0
          for (const t of m.words.filter(t => t.size > 84)) {
            const [x0, y0, x1, y1] = t.box; let open = []; const shut = l => { if (l.rows >= 25) n += l.rows }
            for (let y = y0; y < y1; y++) {
              const runs = []; let from = -1; for (let x = x0; x < x1; x++) { const i = (y * w + x) * 4; if (Math.hypot(d[i] - paper[0], d[i + 1] - paper[1], d[i + 2] - paper[2]) >= 60) { if (from >= 0 && x - from > 1 && x - from < 9) runs.push({ a: from, b: x, rows: 1 }); from = x } }
              for (const r of runs) { const was = open.find(o => o.a <= r.b && o.b >= r.a); if (was) { r.rows = was.rows + 1; was.used = 1 } } open.filter(o => !o.used).forEach(shut); open = runs
            } open.forEach(shut) }
          return n })()"""
        inks = {"paper": "#f6c63c", "dark": "#0b0a08", "light": "#fff1ce", "spot": "#4a5bc9"}
        with eye.Browser() as browser, studio(browser) as tab:
            for recipe in ({"picture": "🐌", "draw": "carved", "words": "behind", "font": "Bowlby One", "lift": True, "inks": inks}, {"picture": "🦆", "draw": "blocks", "words": "grip", "font": "Titan One", "inks": inks}):
                with self.subTest(recipe["draw"]):
                    self.assertEqual(tab.js(count % (json.dumps(recipe), json.dumps(FACTS))), 0)

    def test_grain_for_the_printer_is_not_little_squares(self):
        steps = """(async () => {
          const k = 3, m = await poster.draw(%s, %s, { sheet: 'post', k }), c = m.canvas, w = c.width, T = m.plan.T, d = c.getContext('2d').getImageData(0, 0, w, c.height).data, sum = [0, 0], n = [0, 0]
          for (let y = 0; y < c.height; y += 5) for (let x = 0; x < w - 1; x++) if (T.m[(y / k / 4 | 0) * T.w + (x / k / 4 | 0)]) { const i = (y * w + x) * 4, q = x %% k === k - 1 ? 1 : 0; sum[q] += Math.abs(d[i] - d[i + 4]); n[q]++ }
          return [sum[0] / n[0], sum[1] / n[1]] })()"""
        with eye.Browser() as browser, studio(browser) as tab:
            inside, between = tab.js(steps % (json.dumps({"picture": "🐌", "draw": "carved", "words": "behind", "font": "Anton"}), json.dumps(FACTS)))
        self.assertLess(between, inside * 2, "every third step is a jump, so the grain is made of squares")

    def test_it_says_when_a_picture_isnt_googles(self):
        """This number is kept for an emoji nobody has drawn yet. A Mac would draw its own box, or one day its own art."""
        with eye.Browser() as browser, studio(browser) as tab:
            notes = tab.js("poster.draw(%s, %s, { sheet: 'post' }).then(m => m.notes.join(' '))" % (json.dumps({"picture": "\U0001FAFF", "draw": "pop", "words": "beside", "font": "Anton"}), json.dumps(FACTS)))
            self.assertIn("isn't among Google's drawings", notes)
            self.assertEqual(tab.js("[poster.borrowed('🐌'), poster.borrowed('❤️'), poster.borrowed('🧑‍🚀'), poster.borrowed('👍🏽')]"), [False] * 4)

    def test_an_accent_sits_close_to_its_letter(self):
        with eye.Browser() as browser, studio(browser) as tab:
            plain, marked, natural = tab.js("""poster.face('Bowlby One', 'CAFÉ').then(f => {
              const g = document.createElement('canvas').getContext('2d'); g.font = '400px "Bowlby One"'
              return [...['CAFE', 'CAFÉ'].map(word => poster.measured(word, f)[0].up), g.measureText('CAFÉ').actualBoundingBoxAscent / 400] })""")
        self.assertLess(marked - plain, (natural - plain) * .75, "CAFÉ would leave a hole under the line above it")
        self.assertGreater(marked - plain, (natural - plain) * .5, "the accent would run into the line above it")


class Run(unittest.TestCase):
    """The command, with everything it might be given."""
    @classmethod
    def setUpClass(cls):
        cls.dir = tempfile.TemporaryDirectory()
        here = cls.here = pathlib.Path(cls.dir.name)
        png(here / "logo.png", 90, 60, lambda x, y: (230, 40, 60, 255) if 8 < x < 82 and 8 < y < 52 else (0, 0, 0, 0))
        png(here / "jug.png", 240, 320, lambda x, y: (max(20, 230 - 2 * abs(x - 90)),) * 3 + (255,) if abs(x - 120) < 40 + 30 * (y > 120) and 30 < y < 290 else (236, 238, 240, 255))
        (here / "kettle.svg").write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M20 40H80V90H20Z" fill="#fff" stroke="#000" stroke-width="4"/></svg>', encoding="utf-8")
        cls.said = {}
        photo = {"facts": {**FACTS, "photo": "jug.png", "logo": "logo.png"}, "posters": [{**RECIPES[0], "picture": {"photo": "mine"}, "words": "behind"}, {**RECIPES[1], "picture": {"photo": "jug.png", "shape": "❤️"}, "words": "grip"}, RECIPES[2]]}
        good = {"facts": FACTS, "posters": RECIPES}
        together(
            lambda: (cls.run_it("first", good, "--sheet", "story,post", past="same"), cls.run_it("second", {"facts": {**FACTS, "title": "Another one"}, "posters": RECIPES}, past="same")),
            lambda: cls.run_it("photo", photo, "--sheet", "post"),
            lambda: cls.run_it("drawing", {"facts": FACTS, "posters": [{**RECIPES[1], "picture": "kettle.svg"}]}, "--sheet", "post"),
            lambda: cls.run_it("large", {"facts": FACTS, "posters": RECIPES[1:2]}, "--sheet", "a3", "--large"),
            lambda: cls.run_it("broken", '{"facts": '), lambda: cls.run_it("no title", {"facts": {}, "posters": RECIPES}),
            lambda: cls.run_it("no logo", {**good, "facts": {**FACTS, "logo": "gone.png"}}), lambda: cls.run_it("no sheet", good, "--sheet", "square"))

    @classmethod
    def tearDownClass(cls):
        cls.dir.cleanup()

    @classmethod
    def run_it(cls, name, job, *flags, past=None):
        file = cls.here / f"{name}.json"
        file.write_text(job if isinstance(job, str) else json.dumps(job), encoding="utf-8")
        cls.said[name] = subprocess.run([sys.executable, str(SCRIPTS / "poster.py"), str(file), "--out", str(cls.here / name), "--past", str(cls.here / f"{past or name}-past.json"), *flags],
                                        capture_output=True, encoding="utf-8", errors="replace")

    def size(self, name, file):
        return struct.unpack(">II", (self.here / name / file).read_bytes()[16:24])

    def test_it_saves_every_poster_and_a_page(self):
        self.assertEqual(self.said["first"].returncode, 0, self.said["first"].stderr)
        self.assertEqual({p.name for p in (self.here / "first").iterdir()}, {f"{i}-{s}.png" for i in (1, 2, 3) for s in ("story", "post")} | {"all.jpg", "posters.html"})
        self.assertEqual([self.size("first", f"2-{s}.png") for s in ("story", "post")], [SIZES["story"], SIZES["post"]])
        self.assertIn(RECIPES[1]["idea"], (self.here / "first" / "posters.html").read_text(encoding="utf-8"))

    def test_the_next_event_looks_different(self):
        looks = {name: [line.split(", ")[1:3] for line in self.said[name].stdout.splitlines() if "-story.png" in line] for name in ("first", "second")}
        self.assertEqual([len(v) for v in looks.values()], [3, 3], self.said["second"].stderr)
        for look in looks["second"]:
            self.assertNotIn(look, looks["first"])
        self.assertIn("made one like this lately", self.said["second"].stdout)

    def test_a_photo_and_a_logo_get_used(self):
        self.assertEqual(self.said["photo"].returncode, 0, self.said["photo"].stderr)
        self.assertNotIn("there isn't one", self.said["photo"].stdout)
        self.assertEqual((self.here / "photo" / "posters.html").read_text(encoding="utf-8").count("data:image/png;base64,"), 3)

    def test_a_drawing_of_your_own_gets_used(self):
        self.assertEqual(self.said["drawing"].returncode, 0, self.said["drawing"].stderr)
        self.assertEqual(self.size("drawing", "1-post.png"), SIZES["post"])
        self.assertIn("data:image/svg+xml;base64,", (self.here / "drawing" / "posters.html").read_text(encoding="utf-8"))

    def test_an_a3_for_the_printer_is_three_times_as_big(self):
        self.assertEqual(self.size("large", "1-a3.png"), (3240, 4584), self.said["large"].stderr)

    def test_it_says_plainly_what_is_wrong(self):
        for name, why in (("broken", "isn't quite JSON"), ("no title", "It needs"), ("no logo", "Can't find gone.png"), ("no sheet", "no sheet called")):
            with self.subTest(name):
                self.assertEqual(self.said[name].returncode, 2)
                self.assertIn(why, self.said[name].stderr)

    def test_without_a_browser_you_still_get_the_page(self):
        with mock.patch.object(poster, "Browser", side_effect=eye.EyeError("No browser here")), mock.patch("builtins.print"):
            self.assertEqual(poster.main([str(self.here / "first.json"), "--out", str(self.here / "bare"), "--past", str(self.here / "bare.json")]), 0)
        self.assertEqual([p.name for p in (self.here / "bare").iterdir()], ["posters.html"])


class ThePage(unittest.TestCase):
    """scripts/poster.html, the way somebody without any of this would use it."""
    FILL = """(() => { const f = document.querySelector('#ticket').elements, v = { title: 'Bicycle night', about: 'We ride out to the mill and back', when: 'Sat 28 Feb', time: '8.36 PM', where: 'Old mill', from: 'Wheel club', link: 'https://example.com/ride' }
      for (const n in v) f[n].value = v[n]; for (const n of ['feel', 'own', 'odd']) document.querySelector(`[name=${n}]`).click(); return 1 })()"""
    DONE = "document.querySelectorAll('figure.done').length === 3 && !document.querySelector('.busy')"

    def until(self, tab, what, seconds=60):
        end = time.time() + seconds
        while not tab.js(f"!!({what})"):
            wrong = [p["exceptionDetails"].get("exception", {}).get("description") for m, p in tab.b.events[tab.session] if m == "Runtime.exceptionThrown"]
            self.assertFalse(wrong)
            self.assertLess(time.time(), end, f"still waiting for {what}")
            time.sleep(.05)

    def test_it_carries_the_drawing_and_the_guide(self):
        text = (SCRIPTS / "poster.html").read_text(encoding="utf-8")
        self.assertTrue(page.filled(text) == text, "run tools/page.py")
        self.assertIn('id="job"></script>', text, "the place where poster.py puts a job has to be empty")

    def test_from_a_blank_ticket_to_three_posters(self):
        answer = "Here you go!\n```json\n" + json.dumps({"posters": RECIPES}, ensure_ascii=False) + "\n```"
        with eye.Browser() as browser, eye.Tab(browser, browser.url_for(str(SCRIPTS / "poster.html")), 1280, 800) as tab:
            self.until(tab, "window.quick")
            tab.js(self.FILL)
            message = tab.js("message()")
            for said in ("Bicycle night", "Sat 28 Feb, 8.36 PM, Old mill", "We ride out to the mill", "**Write three poster recipes.**"):
                self.assertIn(said, message)
            put = "document.querySelector('#answer').value = %s; document.querySelector('#ticket').requestSubmit(); 1"
            tab.js(put % json.dumps(message))
            self.assertIn("message for the AI", tab.js("document.querySelector('#said').textContent"), "people paste the wrong thing")
            tab.js(put % json.dumps(answer))
            self.until(tab, self.DONE)
            self.assertEqual(tab.js("quick.state.made.map(m => m.words.map(w => w.text).join(' ').includes('SAT 28 FEB'))"), [True] * 3)
            # change one by hand: another emoji, then plain letters
            tab.js("document.querySelectorAll('.sheet')[1].click(); 1")
            for typed, want in (("🦂", {"emoji": "🦂"}), ("GO!", {"letters": "GO!"})):
                tab.js(f"(() => {{ const i = document.querySelector('#thing'); i.value = {json.dumps(typed)}; i.dispatchEvent(new Event('change')); return 1 }})()")
                self.until(tab, self.DONE)
                self.assertEqual(tab.js("quick.state.recipes[1].picture"), want)
            # come back tomorrow, and it's all still there
            tab.js("keep(); location.reload(); 1")
            time.sleep(.5)
            self.until(tab, "window.quick && " + self.DONE)
            self.assertEqual(tab.js("[document.querySelector('#title').value, quick.state.recipes[1].picture.letters]"), ["Bicycle night", "GO!"])
            self.assertIn("🐙", tab.js("(() => { document.querySelector('#title').value = 'The next one'; return message() })()").split("so pick others: ")[1].split("\n")[0])

    def test_a_job_inside_it_draws_itself_on_a_phone(self):
        with tempfile.TemporaryDirectory() as folder, eye.Browser() as browser:
            sent = pathlib.Path(folder) / "posters.html"
            sent.write_text(poster.page_with({"facts": FACTS, "posters": RECIPES, "sheet": "post"}), encoding="utf-8")
            with eye.Tab(browser, browser.url_for(str(sent)), 390, 844, touch=True) as tab:
                self.until(tab, "window.quick && " + self.DONE)
                self.assertFalse(tab.js("document.documentElement.scrollWidth > innerWidth"), "it scrolls sideways")
                self.assertEqual(tab.js("[document.querySelector('#title').value, quick.state.sheet]"), ["Bicycle night", "post"])


if __name__ == "__main__":
    unittest.main()
