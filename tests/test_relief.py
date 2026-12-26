"""relief.py is only worth having if its light is right, so these measure it: shadow lengths, the sundial, the shade."""
import contextlib
import io
import json
import math
import pathlib
import subprocess
import sys
import tempfile
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "skill" / "medium-first-design" / "scripts"))
import relief  # noqa: E402

PARTS = (ROOT / "examples" / "samrat-yantra" / "parts.js").read_text(encoding="utf-8")
LAT = math.radians(26.92)


def shade(hour):
    """Where the tip of a one-metre stick's shadow falls on the equinox, south up: (right, down)."""
    a = math.radians((12 - hour) * 15)
    return math.tan(a) / math.cos(LAT), math.tan(LAT)


class Light(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.browser = relief.Browser(gpu=True)
        cls.tab = relief.studio(cls.browser)

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()

    def look(self, scene, samples=24, scale=1, **options):
        got = relief.shoot(self.tab, scene, {"scale": scale, "samples": samples, "detail": 3, "type": "image/png", "quality": 1, "raw": True, "set": {}, **options}, None)
        rows = [got["values"][i * got["cols"]:(i + 1) * got["cols"]] for i in range(got["rows"])]
        return lambda x, y: rows[int(y)][int(x)]

    def edge(self, at, start, step, limit=400):
        """Walk from inside the shade until it is halfway back to sunlight. Returns how far that was."""
        x, y = start
        values = [sum(at(x + step[0] * i, y + step[1] * i)) for i in range(limit)]
        dark, light = min(values[:8]), max(values)
        for i in range(1, limit):
            if values[i] > (dark + light) / 2:
                return i
        self.fail("never came out of the shade")

    def test_shadow_lengths_match_the_sun(self):
        for hour in (8, 9, 10.5, 13.5, 16):
            with self.subTest(hour=hour):
                right, down = shade(hour)
                at = self.look(f"r.size(560, 420).ground({{fine: 0, coarse: 0, mottle: 0}}); r.raise(draw.rect(260, 60, 40, 200), 90); r.hour({hour}, {{latitude: 26.92, top: 'south'}})")
                y = 60 + 200 - 20 + 90 * down * .5
                if right > 0:
                    got = self.edge(at, (301, y), (1, 0), 250)
                else:
                    got = self.edge(at, (258, y), (-1, 0), 250)
                self.assertAlmostEqual(got, abs(right) * 90, delta=2.5)

    def test_noon_shade_falls_away_from_the_sun(self):
        at = self.look("r.size(300, 300).ground({fine: 0, coarse: 0, mottle: 0}); r.raise(draw.rect(100, 80, 100, 60), 100); r.hour(12, {latitude: 26.92, top: 'south'})")
        self.assertAlmostEqual(self.edge(at, (150, 141), (0, 1), 140), 100 * math.tan(LAT), delta=2)

    def test_the_sundial_tells_the_time(self):
        for hour in (8, 9.5, 11, 14):
            with self.subTest(hour=hour):
                scene = PARTS + f"""
r.size(760, 700).ground({{color: STONE, fine: 0, coarse: 0, mottle: 0}}); r.margin = 340
const d = instrument({{x: 380, foot: 60, k: 14}}); d.build(r, {{minutes: false}}); r.hour({hour}, JAIPUR)"""
                at = self.look(scene, samples=16)
                # follow the marble from the wall outwards; the shade ends at the time
                spots = subprocess.run(["node", "-e", f"""
globalThis.draw = require({str(ROOT / 'skill/medium-first-design/scripts/draw.js')!r}); const p = require({str(ROOT / 'examples/samrat-yantra/parts.js')!r})
const d = p.instrument({{x: 380, foot: 60, k: 14}}); const out = []; for (let a = 2; a < 86; a += .5) if (Math.abs((a % 15) - 0) > 1 && Math.abs((a % 15) - 15) > 1) out.push([a, ...d.spot({1 if hour < 12 else -1}, a, 9).slice(0, 2)]); console.log(JSON.stringify(out))"""],
                                       capture_output=True, text=True, check=True).stdout
                path = [(a, sum(at(x, y))) for a, x, y in json.loads(spots)]
                dark, light = min(v for _, v in path), max(v for _, v in path)
                lit = [a for a, v in path if v > (dark + light) / 2]
                self.assertAlmostEqual(min(lit), abs(12 - hour) * 15, delta=1.6)

    def test_people_show_up_beside_tall_walls(self):
        at = self.look("r.size(300, 200).ground({color: '#888888', fine: 0, coarse: 0, mottle: 0}); r.raise(draw.rect(10, 10, 30, 180), 150); r.person({at: [200, 100], tall: 60, wear: '#ff0000', skirt: true}); r.hour(12, {latitude: 26.92, top: 'south'})", scale=1)
        red = sum(1 for x in range(180, 221) for y in range(80, 121) if at(x, y)[0] > 4 * at(x, y)[1] + 1e-6)
        self.assertGreater(red, 200, "seen from above, the red dress should cover about 260 pixels")

    def test_shade_is_lit_by_the_sky(self):
        at = self.look("r.size(400, 300).ground({color: '#888888', fine: 0, coarse: 0, mottle: 0}); r.raise(draw.rect(150, 40, 60, 200), 120); r.hour(9, {latitude: 26.92, top: 'south'})", samples=64)
        sun, dark = [sum(at(380, y)[1] for y in range(100, 140)) / 40, sum(at(260, y)[1] for y in range(150, 190)) / 40]
        self.assertGreater(dark / sun, .02)
        self.assertLess(dark / sun, .5)

    def test_spill_tames_the_glare_beside_a_wall_and_leaves_the_shade_alone(self):
        # The sun is low on the left. The tall wall's lit face shines back on the sunlit ground in front of it (190),
        # and into the shade that the low wall throws between the two (290).
        scene = "r.size(480, 200).ground({color: '#d99a78', fine: 0, coarse: 0, mottle: 0}); r.raise(draw.rect(%s, -200, 24, 600), %s); r.sun({altitude: 12, azimuth: 270}); r.spill = %s"
        patch = lambda at, x: sum(sum(at(u, v)) for u in range(x - 6, x + 7) for v in range(80, 121)) / (13 * 41)
        glare = lambda spill: (lambda at: patch(at, 190) / patch(at, 40))(self.look(scene % (204, 90, spill), samples=96))
        free, tamed = glare(1000), glare(1)
        self.assertGreater(free, 1.35, "this scene should glare, or it proves nothing")
        self.assertLess(tamed, 1 + (free - 1) * .6)
        both = scene.replace("; r.sun", "; r.raise(draw.rect(340, -200, 24, 600), 120); r.sun")
        dark, dark_tamed = [patch(self.look(both % (204, 34, spill), samples=96), 290) for spill in (1000, 1)]
        self.assertAlmostEqual(dark_tamed / dark, 1, delta=.04)

    def test_time_can_change_down_the_page(self):
        at = self.look("r.size(500, 700).ground({fine: 0, coarse: 0, mottle: 0}); r.raise(draw.rect(230, 60, 40, 120), 80); r.raise(draw.rect(230, 460, 40, 120), 80); r.hour(y => y < 350 ? 9 : 15, {latitude: 26.92, top: 'south'})")
        self.assertAlmostEqual(self.edge(at, (271, 170), (1, 0), 200), shade(9)[0] * 80, delta=2.5)
        self.assertAlmostEqual(self.edge(at, (228, 570), (-1, 0), 200), -shade(15)[0] * 80, delta=2.5)

    def test_a_whole_slab_has_no_joints_running_through_it(self):
        ground = "r.size(300, 300).ground({color: '#888888', fine: 0, coarse: 0, mottle: 0}).slabs(50, {gap: 3, depth: 4, vary: 0%s}); r.hour(9, {latitude: 26.92, top: 'south'})"
        cut, whole = self.look(ground % ""), self.look(ground % ", whole: [[100, 100, 150, 100]]")
        dark = lambda at, x0, y0, x1, y1: sum(1 for x in range(x0, x1) for y in range(y0, y1) if at(x, y)[1] < .6 * at(20, 20)[1])
        self.assertGreater(dark(cut, 105, 105, 245, 195), 200, "ordinary paving has joints here")
        self.assertEqual(dark(whole, 105, 105, 245, 195), 0, "words will sit here, so nothing may cross it")
        self.assertGreater(dark(whole, 98, 105, 103, 195), 80, "the slab still has an edge")
        self.assertGreater(dark(whole, 5, 205, 295, 295), 200, "the paving around it is unchanged")

    def test_a_tilted_camera_sees_the_front_of_a_wall(self):
        flat = "r.size(300, 300).ground({color: '#404040', fine: 0, coarse: 0, mottle: 0}); r.raise(draw.rect(100, 120, 100, 40), 80, {color: '#ff2020'}); r.sun({altitude: 50, azimuth: 180}); "
        above, leaning = self.look(flat), self.look(flat + "r.camera({tilt: 45})")
        red = lambda at: sum(1 for x in range(0, 300, 4) for y in range(0, 300, 4) if at(x, y)[0] > 3 * at(x, y)[1])
        self.assertGreater(red(leaning), red(above) * 1.4)


class Command(unittest.TestCase):
    def run_it(self, *argv):
        err = io.StringIO()
        with contextlib.redirect_stderr(err), contextlib.redirect_stdout(io.StringIO()):
            code = relief.main(list(argv))
        return code, err.getvalue()

    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.dir.cleanup)
        self.scene = pathlib.Path(self.dir.name) / "scene.js"
        self.scene.write_text("r.size(60, 40); r.raise(draw.rect(20, 10, 10, 20), 10); r.hour(r.set.hour || 9)", encoding="utf-8")

    def test_makes_one_picture_per_value(self):
        out = pathlib.Path(self.dir.name) / "at-{hour}.png"
        code, err = self.run_it(str(self.scene), "--out", str(out), "--scale", "1", "--samples", "4", "--each", "hour=9,15")
        self.assertEqual((code, err), (0, ""))
        a, b = [pathlib.Path(str(out).replace("{hour}", h)).read_bytes() for h in ("9", "15")]
        self.assertEqual(a[:4], b"\x89PNG")
        self.assertNotEqual(a, b)

    def fall(self, times):
        """Kill Chrome just before the first `times` pictures."""
        real, fallen = relief.shoot, []

        def shaky(tab, *rest):
            if len(fallen) < times:
                fallen.append(1)
                tab.b.proc.kill()
                tab.b.proc.wait()
            return real(tab, *rest)
        relief.shoot = shaky
        self.addCleanup(setattr, relief, "shoot", real)

    def test_starts_again_once_if_chrome_falls_over(self):
        self.fall(1)
        out = pathlib.Path(self.dir.name) / "after.png"
        self.assertEqual(self.run_it(str(self.scene), "--out", str(out), "--scale", "1", "--samples", "4"), (0, ""))
        self.assertEqual(out.read_bytes()[:4], b"\x89PNG")

    def test_gives_up_the_second_time(self):
        self.fall(2)
        code, err = self.run_it(str(self.scene), "--out", f"{self.dir.name}/never.png", "--scale", "1", "--samples", "4")
        self.assertEqual(code, 2)
        self.assertIn("Chrome", err)

    def test_each_needs_a_place_in_the_name(self):
        code, err = self.run_it(str(self.scene), "--out", f"{self.dir.name}/x.png", "--each", "hour=9,15")
        self.assertEqual(code, 2)
        self.assertIn("{hour}", err)

    def test_says_what_is_wrong(self):
        broken = pathlib.Path(self.dir.name) / "broken.js"
        broken.write_text("r.riase(draw.rect(0, 0, 5, 5), 10)", encoding="utf-8")
        for argv, words in (((str(broken), "--out", f"{self.dir.name}/x.png"), "riase"), (("missing.js", "--out", f"{self.dir.name}/x.png"), "Can't find missing.js"), ((str(self.scene), "--out", f"{self.dir.name}/x.gif"), ".jpg, .png or .webp"), ((str(self.scene), "--out", f"{self.dir.name}/x.png", "--view", "1,2"), "four numbers")):
            with self.subTest(words=words):
                code, err = self.run_it(*argv)
                self.assertEqual(code, 2)
                self.assertIn(words, err)


if __name__ == "__main__":
    unittest.main()
