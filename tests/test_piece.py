"""piece.py prints one thing on its own, for somebody else's board. So: it lands where it was asked to, there's nothing
behind it, and it never quietly uses a picture that nobody may publish."""
import base64
import json
import math
import pathlib
import struct
import subprocess
import sys
import tempfile
import threading
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
SCRIPTS = ROOT / "skill" / "medium-first-design" / "scripts"
sys.path[:0] = [str(SCRIPTS)]
import eye  # noqa: E402
import piece as tool  # noqa: E402

INKS = {"paper": "#f6c63c", "dark": "#0b0a08", "light": "#fff1ce", "spot": "#4a5bc9"}
STYLES = ["carved", "banknote", "chrome", "dots", "lines", "blocks", "pop", "words"]
KETTLE = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g stroke="#000" stroke-width="3" fill="#fff"><path d="M20 40H80V90H20Z"/>'
          '<path d="M20 40H80V60H20Z" fill="#ffd400"/><path d="M35 40Q50 5 65 40Z"/></g></svg>')

PHONE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 200"><rect x="3" y="3" width="94" height="194" rx="16" fill="#fff" stroke="#000" stroke-width="4"/></svg>'
LADDER = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g stroke="#000" stroke-width="2" fill="#fff"><path d="M20 20H28V80H20ZM46 20H54V80H46ZM72 20H80V80H72Z"/>'
          '<rect x="5" y="12" width="90" height="12"/><rect x="5" y="76" width="90" height="12"/></g></svg>')
BAND = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 40"><rect x="2" y="2" width="296" height="36" fill="#ffd400" stroke="#000" stroke-width="2"/></svg>'
RING = "data:image/svg+xml;base64," + base64.b64encode(b'<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="800"><circle cx="700" cy="400" r="200" fill="none" stroke="#fff" stroke-width="44"/></svg>').decode()
ON_RING = [[.5 + 200 / 1400 * math.cos(a / 30 * 2 * math.pi), .5 + 200 / 800 * math.sin(a / 30 * 2 * math.pi)] for a in range(30)]
IN_RING = [[.5 + x / 1400, .5 + y / 800] for x in range(-60, 61, 6) for y in range(-60, 61, 6)]
NIGHT = {"paper": "#0f0e0d", "dark": "#0b0a08", "light": "#ffe9b8", "spot": "#ff2d20"}

# what's on the see-through picture: where its solid part is, how solid, and what colour it has in some places
LOOK = """(async () => {
  const o = %s, m = await poster.piece(o), c = m.canvas, W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data, b = [W, H, 0, 0]; let solid = 0, ghost = 0, slivers = 0, flips = 0; const sum = [0, 0, 0]; let tinted = 0
  for (let y = 0; y < H; y++) { let last = -1, was = 0; for (let x = 0; x < W; x++) { const a = d[(y * W + x) * 4 + 3]; if (was !== (a > 127)) { flips++; was = a > 127 } if (a > 127) { solid++; if (d[(y * W + x) * 4 + 2] > d[(y * W + x) * 4] + 60) tinted++; for (let k = 0; k < 3; k++) sum[k] += d[(y * W + x) * 4 + k]; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x + 1); b[3] = Math.max(b[3], y + 1); if (last >= 0 && x - last > 1 && x - last < 9) slivers++; last = x } else if (a > 2) ghost++ } }
  const strip = (from, to) => { const s = [0, 0, 0, 0], down = o.ends === 'down'; let n = 0; for (let i = from; i < to; i++) for (let j = 0; j < (down ? W : H); j++, n++) { const q = (down ? i * W + j : j * W + i) * 4, a = d[q + 3] / 255; for (let k = 0; k < 3; k++) s[k] += d[q + k] * a; s[3] += d[q + 3] } return s.map(v => v / n) }, long = o.ends === 'down' ? H : W
  const low = xs => xs.map(q => { const x = q * W | 0; for (let y = H - 1; y >= 0; y--) if (d[(y * W + x) * 4 + 3] > 127) return y / H; return 0 })
  const g = m.ground && m.ground.getContext('2d').getImageData(0, 0, W, H).data; let holes = 0; if (g) for (let i = 3; i < g.length; i += 4) if (g[i] < 255) holes++
  return { size: [W, H], box: b.map((v, i) => v / (i %% 2 ? H : W)), solid: solid / W / H, mean: sum.map(v => Math.round(v / solid)), ghost: ghost / Math.max(1, solid), slivers, flips, tinted, corner: d[3], ends: o.ends ? [strip(0, 16), strip(long / 2 - 40, long / 2 + 40), strip(long - 16, long)] : null, low: low(o.probe || []), at: (o.see || []).map(([x, y]) => [...d.slice(((y * H | 0) * W + (x * W | 0)) * 4, ((y * H | 0) * W + (x * W | 0)) * 4 + 4)]), ground: m.ground ? [m.ground.width, m.ground.height, holes] : null, notes: m.notes }
})()"""


def studio(browser):
    tab = eye.Tab(browser, None, 800, 600)
    tab.js((SCRIPTS / "poster.js").read_text(encoding="utf-8").replace("const poster = ", "window.poster = ", 1) + "\n;1")
    return tab


def together(*jobs):
    wrong = []

    def safely(job):
        try:
            job()
        except BaseException as error:
            wrong.append(error)
    threads = [threading.Thread(target=safely, args=(job,)) for job in jobs]
    [t.start() for t in threads]
    [t.join() for t in threads]
    if wrong:
        raise wrong[0]


def colour(name):
    n = int(INKS[name][1:], 16)
    return [n >> 16, n >> 8 & 255, n & 255]


class Printed(unittest.TestCase):
    PIECES = {
        "snail": {"size": [1400, 800], "picture": "🐌", "draw": "carved", "at": {"x": .7, "y": .5, "wide": .4}, "shadow": False},
        "leaning": {"size": [1400, 800], "picture": "🐌", "draw": "pop", "at": {"x": .3, "y": .45, "tall": .6, "turn": 25, "flip": True}, "shadow": False},
        "off the edge": {"size": [1400, 800], "picture": "✊", "draw": "chrome", "at": {"x": 1.1, "y": .5, "wide": .6}},
        "word": {"size": [1400, 800], "picture": {"letters": "Helen"}, "font": "Bowlby One", "draw": "chrome", "at": {"x": .5, "y": .4, "wide": .9, "tall": .5}, "bottom": [0, .4, 0], "shadow": False, "probe": [.07, .5, .93]},
        "sides": {"size": [1400, 800], "picture": {"letters": "HIIIIH"}, "font": "Bowlby One", "draw": "chrome", "at": {"x": .5, "y": .3, "wide": .4}, "sides": ["#4a5bc9", "#6e7fe8"]},
        "drawing": {"size": [1000, 1000], "picture": {"drawing": KETTLE}, "draw": "pop", "at": {"x": .5, "y": .5, "tall": .8}, "ground": "rays", "see": [[.5, .5], [.5, .8]]},
        "plain drawing": {"size": [1000, 1000], "picture": {"drawing": LADDER}, "draw": "carved", "at": {"tall": .8}, "shadow": False},
        **{f"phone at {t}": {"size": [1000, 1000], "picture": {"drawing": PHONE}, "draw": "chrome", "at": {"x": .5, "y": .5, "tall": .6, "turn": t}, "shadow": False} for t in (0, 30)},
        "shadow": {"size": [1000, 1000], "picture": {"drawing": PHONE}, "draw": "shadow", "at": {"x": .4, "y": .4, "tall": .5}},
        **{f"{style} band {way}": {"size": [900, 900], "picture": {"drawing": BAND}, "draw": style, "at": {"wide": 1.6, "turn": turn}, "ends": way}
           for style in ("pop", "carved", "blocks") for way, turn in (("across", 0), ("down", 90))},
        "clear": {"size": [1400, 800], "picture": "🥚", "draw": "dots", "inks": NIGHT, "at": {"tall": 1.2}, "clear": RING, "see": ON_RING + IN_RING},
        **{f"dots {c}": {"size": [1400, 800], "picture": "🥚", "draw": "dots", "inks": NIGHT, "at": {"tall": .9}, "coarse": c} for c in (1, 2)},
        **{style: {"size": [900, 700], "picture": "🗿", "draw": style, "at": {"wide": .5}, "say": "BICYCLE NIGHT", "shadow": False} for style in STYLES},
    }

    @classmethod
    def setUpClass(cls):
        cls.made, names = {}, list(cls.PIECES)

        def draw(mine):
            with eye.Browser() as browser, studio(browser) as tab:
                for name in mine:
                    cls.made[name] = tab.js(LOOK % json.dumps({"inks": INKS, **cls.PIECES[name]}))
        together(*(lambda i=i: draw(names[i::3]) for i in range(3)))

    def test_it_lands_where_it_was_asked_to(self):
        x0, y0, x1, y1 = self.made["snail"]["box"]
        self.assertAlmostEqual((x0 + x1) / 2, .7, delta=.01)
        self.assertAlmostEqual((y0 + y1) / 2, .5, delta=.015)
        self.assertAlmostEqual(x1 - x0, .4, delta=.012)
        x0, y0, x1, y1 = self.made["leaning"]["box"]
        self.assertAlmostEqual((x0 + x1) / 2, .3, delta=.04)  # comic ink sits a little out of place

    def test_turning_it_does_not_change_its_size(self):
        """So a shadow fits the phone it belongs to when both are given the same size and the same turn."""
        upright, tilted = self.made["phone at 0"], self.made["phone at 30"]
        x0, y0, x1, y1 = upright["box"]
        self.assertAlmostEqual(y1 - y0, .6, delta=.01)
        self.assertAlmostEqual(tilted["solid"] / upright["solid"], 1, delta=.02)
        x0, y0, x1, y1 = tilted["box"]
        self.assertAlmostEqual((x0 + x1) / 2, .5, delta=.01)
        self.assertAlmostEqual((y0 + y1) / 2, .5, delta=.01)

    def test_there_is_nothing_behind_it(self):
        for name, m in self.made.items():
            with self.subTest(name):
                self.assertEqual(m["corner"], 0)
                self.assertGreater(m["solid"], .02)
                self.assertLess(m["ghost"], .5 if name == "words" else .3 if "dots" in name or name == "clear" else .2, "a haze where it should be clear")  # small dots are mostly edge

    def test_every_style_is_its_own(self):
        self.assertEqual(len({tuple(self.made[s]["mean"]) for s in STYLES}), len(STYLES))

    def test_it_says_when_most_of_it_is_off_the_board(self):
        self.assertIn("off the board", " ".join(self.made["off the edge"]["notes"]))
        self.assertEqual(self.made["snail"]["notes"], [])

    def test_letters_make_room_for_what_stands_in_front(self):
        left, middle, right = self.made["word"]["low"]
        self.assertAlmostEqual(left, right, delta=.03)
        self.assertAlmostEqual(left - middle, .5 * .4, delta=.04)
        x0, _, x1, _ = self.made["word"]["box"]
        self.assertAlmostEqual(x1 - x0, .9, delta=.02)

    def test_no_slivers_between_the_sides_of_letters(self):
        self.assertLess(self.made["sides"]["slivers"], 60)

    def test_a_drawing_keeps_its_second_colour(self):
        yellow, white = self.made["drawing"]["at"]
        near = lambda a, b: sum(abs(p - q) for p, q in zip(a, b))  # noqa: E731
        self.assertLess(min(near(yellow, colour("spot")), near(yellow, colour("dark"))), 40, yellow)
        self.assertLess(min(near(white, colour("light")), near(white, colour("spot"))), 40, white)

    def test_a_shadow_on_its_own_is_only_dark_dots_beside_the_thing(self):
        m = self.made["shadow"]
        self.assertLess(max(abs(a - b) for a, b in zip(m["mean"], colour("dark"))), 12, m["mean"])
        x0, y0, x1, y1 = m["box"]
        self.assertGreater((x0 + x1) / 2, .41)
        self.assertGreater((y0 + y1) / 2, .41)

    def test_dots_stop_at_the_letters_and_not_at_a_box_round_them(self):
        shown = [p[3] > 127 for p in self.made["clear"]["at"]]
        self.assertEqual(sum(shown[:len(ON_RING)]), 0, "dots on the letter")
        self.assertGreater(sum(shown[len(ON_RING):]), 20, "nothing in the hole of the O")

    def test_coarse_makes_the_dots_bigger(self):
        one, two = (self.made[f"dots {c}"]["flips"] for c in (1, 2))
        self.assertAlmostEqual(two / one, .5, delta=.12)

    def test_a_drawing_with_no_colour_in_it_gets_none(self):
        red, _, blue = self.made["plain drawing"]["mean"]
        self.assertGreater(red, blue, "part of it was printed in the second colour, which is blue")
        self.assertEqual(self.made["plain drawing"]["tinted"], 0)

    def test_what_runs_off_the_edge_goes_on_to_the_edge(self):
        """The shifted colour, the shadow and the outline all used to end where the board does, as if the thing stopped there."""
        for name, m in self.made.items():
            if not m["ends"]:
                continue
            start, middle, end = m["ends"]
            for which, strip in (("start", start), ("end", end)):
                with self.subTest(f"{name}, {which}"):
                    self.assertLess(max(abs(a - b) for a, b in zip(strip, middle)), 3.5)

    def test_the_ground_comes_as_a_picture_of_its_own(self):
        self.assertEqual(self.made["drawing"]["ground"], [1000, 1000, 0])
        self.assertIsNone(self.made["snail"]["ground"])


class Rights(unittest.TestCase):
    """A Mac draws emoji with Apple's art, and that isn't free to publish."""
    def test_without_googles_drawings_it_stops(self):
        with eye.Browser() as browser, studio(browser) as tab:
            tab.js("poster.net.wait = 600")
            tab.call("Fetch.enable", {"patterns": [{"urlPattern": "*fonts.g*"}]})  # asked for, and never comes
            said = tab.js("poster.piece(%s).then(() => 'printed', e => e.message)" % json.dumps({"picture": "🐌", "draw": "carved", "size": [800, 600], "inks": INKS}))
            self.assertIn("Google Fonts didn't answer", said)
            tab.call("Fetch.disable")
            tab.js("poster.net.wait = 9000")
            said = tab.js("poster.piece(%s).then(() => 'printed', e => e.message)" % json.dumps({"picture": "🐌", "draw": "carved", "size": [800, 600], "inks": INKS}))
            self.assertEqual(said, "printed", "and it works again when they're back")

    def test_it_wont_print_one_that_isnt_googles(self):
        with eye.Browser() as browser, studio(browser) as tab:
            said = tab.js("poster.piece(%s).then(() => 'printed', e => e.message)" % json.dumps({"picture": "\U0001FAFF", "draw": "carved", "size": [800, 600], "inks": INKS}))
            self.assertIn("isn't among Google's drawings", said)


class Command(unittest.TestCase):
    def run_it(self, pieces, *more):
        file = self.tmp / "pieces.json"
        file.write_text(pieces if isinstance(pieces, str) else json.dumps(pieces, ensure_ascii=False), encoding="utf-8")
        return subprocess.run([sys.executable, str(SCRIPTS / "piece.py"), str(file), "--out", str(self.tmp / "out"), *more], capture_output=True, text=True)

    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.tmp = pathlib.Path(self._tmp.name)

    def tearDown(self):
        self._tmp.cleanup()

    def size(self, name):
        return struct.unpack(">II", (self.tmp / "out" / name).read_bytes()[16:24])

    def test_it_saves_each_piece_and_its_ground(self):
        (self.tmp / "kettle.svg").write_text(KETTLE, encoding="utf-8")
        done = self.run_it([{"name": "kettle", "size": [900, 600], "picture": {"drawing": "kettle.svg"}, "draw": "carved", "inks": INKS, "ground": "echo"},
                            {"name": "snail", "size": [900, 600], "picture": "🐌", "draw": "banknote", "inks": INKS, "at": {"wide": .3}}])
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertEqual({p.name for p in (self.tmp / "out").iterdir()}, {"kettle.png", "kettle-ground.png", "snail.png"})
        self.assertEqual([self.size(n) for n in ("kettle.png", "kettle-ground.png", "snail.png")], [(900, 600)] * 3)

    def test_a_piece_can_change_one_ink_and_keep_the_rest(self):
        file = self.tmp / "pieces.json"
        file.write_text(json.dumps({"inks": {"dark": "#0d0b08", "light": "#fff2d6"}, "pieces": [{"picture": "🐌", "inks": {"paper": "#ffcb1f", "spot": "#e5311d"}}, {"picture": "🐌"}]}), encoding="utf-8")
        own, shared = tool.pieces_from(file)
        self.assertEqual(own["inks"], {"dark": "#0d0b08", "light": "#fff2d6", "paper": "#ffcb1f", "spot": "#e5311d"})
        self.assertEqual(shared["inks"], {"dark": "#0d0b08", "light": "#fff2d6"})

    def test_trimmed_it_says_where_it_goes(self):
        done = self.run_it({"name": "snail", "size": [900, 600], "picture": "🐌", "draw": "carved", "inks": INKS, "at": {"x": .7, "wide": .3}, "shadow": False}, "--trim")
        self.assertEqual(done.returncode, 0, done.stderr)
        w, _ = self.size("snail.png")
        self.assertAlmostEqual(w, 270, delta=12)
        self.assertRegex(done.stdout, r"at 4\d\d, \d+")

    def test_every_style_on_one_sheet(self):
        done = self.run_it({"name": "snail", "size": [1400, 788], "picture": "🐌", "inks": INKS}, "--try")
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertEqual([p.name for p in (self.tmp / "out").iterdir()], ["snail-styles.png"])

    def test_it_says_plainly_what_is_wrong(self):
        for pieces, wanted in [("{not json", "isn't quite JSON"), ({"name": "a", "draw": "carved"}, "needs a picture"), ([], "no pieces"),
                               ({"picture": "🐌", "draw": "watercolour"}, 'no style called "watercolour"'), ({"picture": {"drawing": "gone.svg"}, "draw": "pop"}, "Can't find gone.svg"),
                               ({"picture": "🐌", "draw": "pop", "size": "big"}, "size like [2800, 1575]")]:
            done = self.run_it(pieces)
            self.assertEqual((done.returncode, len(done.stderr.strip().split("\n"))), (2, 1), done.stderr)
            self.assertIn(wanted, done.stderr)


if __name__ == "__main__":
    unittest.main()
