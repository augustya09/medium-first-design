"""Tests for `eye.py try`. Each faulty page here looks fine in a picture and goes wrong when somebody uses it.

Run: python3 -m unittest tests.test_try
"""
import pathlib
import re
import subprocess
import sys
import unittest
from unittest import mock

import tests.test_eye as shared
from tests.test_eye import SCRIPTS, eye, png_size

# The test pages have nothing to wait for, and most of their faults show in any window.
QUICK = mock.patch.multiple(eye, SETTLE_MS=40, MOMENTS=(.05, .1), POINTS=3, PAUSE=.05, WINDOWS=[(1440, 900)])
EVERY_WINDOW = eye.WINDOWS
BROWSER = None

BIG = "style='font-size:20px;padding:14px 20px'"
CANVAS = "<canvas id='c' width='1440' height='900' style='position:absolute;inset:0;width:100%;height:100%'></canvas>"


def setUpModule():
    global BROWSER
    QUICK.start()
    BROWSER = eye.Browser()


def tearDownModule():
    BROWSER.close()
    QUICK.stop()


class Base(shared.Base):
    def tried(self, body, head=""):
        return eye.try_it(BROWSER, self.page(body, head), self.tmp / "out")

    def expect(self, report, level, rule, says=""):
        hits = [f for f in report["findings"] if (f["level"], f["rule"]) == (level, rule)]
        self.assertTrue(hits, f"no {level} {rule} in {report['findings']}")
        self.assertIn(says, " ".join(f["what"] + " " + f["where"] for f in hits))

    def expect_no(self, report, rule):
        self.assertEqual([f for f in report["findings"] if f["rule"] == rule], [])


class Pressing(Base):
    def test_a_plain_page_has_nothing_to_report(self):
        self.assertEqual(self.tried(f"<h1>Title</h1><p>Words</p><a href='#x' {BIG}>Go there</a>")["findings"], [])

    def test_a_button_under_something_else(self):
        r = self.tried(f"<button {BIG}>Register</button><div id='haze' style='position:absolute;inset:0'></div>")
        self.expect(r, "fix", "covered", "Register")
        self.expect(r, "fix", "covered", "#haze")

    def test_a_button_far_down_the_page_is_checked_too(self):
        r = self.tried(f"<div style='height:3000px'></div><div style='position:relative'><button {BIG}>Register</button>"
                       "<div id='haze' style='position:absolute;inset:0'></div></div>")
        self.expect(r, "fix", "covered", "Register")

    def test_a_press_that_goes_to_another_button(self):
        at = "style='position:absolute;top:0;height:60px;left:%dpx;width:%dpx'"
        r = self.tried(f"<button {at % (0, 200)}>Back</button><button {at % (60, 80)}>Register</button>")
        self.expect(r, "look", "covered", "“Register” is on top of “Back”")

    def test_things_that_only_look_covered(self):
        r = self.tried(f"{CANVAS}<button style='position:relative;font-size:20px;padding:14px'><span><svg width='30' height='30'>"
                       "<rect width='30' height='30'/></svg></span>Play</button>"
                       "<p style='position:relative;width:200px;font-size:20px'>Some words, then <a href='#a'>a link long enough to run over two lines</a> and more.</p>"
                       "<label style='position:relative;display:inline-block'><input type='checkbox' style='width:30px;height:30px'>"
                       "<span style='position:absolute;inset:0;background:#eee'>Yes</span></label>")
        self.expect_no(r, "covered")

    def test_behind_an_open_dialog_is_not_covered(self):
        r = self.tried(f"<button {BIG}>Register</button><dialog><button {BIG}>Close</button></dialog><script>document.querySelector('dialog').showModal()</script>")
        self.expect_no(r, "covered")


class Keyboard(Base):
    def test_something_only_a_mouse_can_press(self):
        r = self.tried(f"<div onclick='1' style='cursor:pointer;width:200px;height:60px'>Open the map</div><a href='#x' {BIG}>Go</a>")
        self.expect(r, "fix", "mouse-only", "Open the map")

    def test_parts_the_arrow_keys_reach_are_fine(self):
        r = self.tried(f"<div role='tablist'><button role='tab' {BIG}>One</button><button role='tab' tabindex='-1' {BIG}>Two</button></div>"
                       "<label>A <input type='radio' name='r' checked></label><label>B <input type='radio' name='r'></label>")
        self.expect_no(r, "mouse-only")

    def test_the_focus_goes_where_nobody_can_see_it(self):
        r = self.tried(f"<a href='#x' {BIG}>Go</a><button style='position:fixed;left:-900px;top:0;width:200px;height:60px'>Start the game</button>")
        self.expect(r, "fix", "focus-out-of-sight", "Start the game")

    def test_a_skip_link_comes_into_sight_when_it_has_the_focus(self):
        r = self.tried(f"<a class='skip' href='#x'>Skip to the words</a><a href='#x' {BIG}>Go</a>",
                       "<style>.skip{position:absolute;left:-900px;font-size:20px;padding:14px}.skip:focus{left:0}</style>")
        self.expect_no(r, "focus-out-of-sight")

    def test_a_field_that_keeps_the_tab_key(self):
        r = self.tried(f"<label>Name <input {BIG} onkeydown=\"if(event.key==='Tab')event.preventDefault()\"></label><button {BIG}>Send</button>")
        self.expect(r, "fix", "keyboard-trap", "Name")


class Motion(Base):
    BARS = (CANVAS + "<script>const p=c.getContext('2d');(function f(){p.fillStyle=`hsl(${Math.random()*360} 80% 50%)`;"
            "p.fillRect(Math.random()*1300,Math.random()*800,300,300);if(GOING)requestAnimationFrame(f)})()</script>")

    def test_a_drawing_that_keeps_moving_for_someone_who_asked_for_less(self):
        r = self.tried(self.BARS.replace("GOING", "true").replace("Math.random()*800", "500+Math.random()*100"))
        self.expect(r, "fix", "moves-anyway", "most of it around")
        x, y = re.search(r"around (\d+), (\d+)", str(r["findings"])).groups()
        self.assertTrue(480 < int(y) < 900, "it says where to look")

    def test_one_that_holds_still_for_them(self):
        self.expect_no(self.tried(self.BARS.replace("GOING", "!matchMedia('(prefers-reduced-motion: reduce)').matches")), "moves-anyway")

    def test_a_clock_may_tick(self):
        r = self.tried("<h1>Title</h1><p id='t'>0</p><script>setInterval(()=>t.textContent=performance.now()|0,30)</script>")
        self.expect_no(r, "moves-anyway")

    TALL = "<div style='height:4000px'><h1>Title</h1></div>"

    def test_a_refresh_halfway_down_misses_the_opening(self):
        self.expect(self.tried(self.TALL), "look", "refresh", "scrollRestoration")

    def test_a_page_that_starts_again_at_the_top(self):
        self.expect_no(self.tried(self.TALL + "<script>history.scrollRestoration='manual'</script>"), "refresh")

    def test_a_first_screen_that_does_not_come_back(self):
        r = self.tried(self.TALL + "<div id='d' style='position:fixed;inset:0;background:#c30'></div>"
                       "<script>addEventListener('scroll',()=>{if(scrollY>900)d.style.background='#036'})</script>")
        self.expect(r, "look", "there-and-back")


class Without(Base):
    DRAW = ("<canvas id='c' style='position:fixed;inset:0;width:100vw;height:100vh'></canvas><script>const g=c.getContext('webgl');"
            "if(g)(function f(){g.clearColor(.9,.3,.1,1);g.clear(16384);g.enable(3089);g.scissor(20,20,120,90);g.clearColor(0,.2,.6,1);g.clear(16384);"
            "g.disable(3089);requestAnimationFrame(f)})();%s</script>")

    def test_nothing_is_left_without_3d(self):
        self.expect(self.tried(self.DRAW % ""), "fix", "blank-without-3d")

    def test_words_take_its_place(self):
        r = self.tried(self.DRAW % "else document.body.insertAdjacentHTML('beforeend','<h1 style=\"font-size:140px\">The market opens at six</h1>')")
        self.expect_no(r, "blank-without-3d")

    def test_a_script_that_needs_3d_to_run(self):
        r = self.tried(self.DRAW % "g.finish()" + "<h1>Title</h1>")
        self.expect(r, "fix", "page-error", "without 3D")

    def test_words_that_wait_for_a_script(self):
        body = "<h1 id='h'></h1><p id='q'></p><script>h.textContent='The market opens at six every evening';q.textContent='Come hungry, bring cash and a friend'</script>"
        self.expect(self.tried(body), "look", "no-script", "0 of 14 words")
        self.expect_no(self.tried("<h1>The market opens at six every evening</h1>"), "no-script")


class Windows(Base):
    def setUp(self):
        super().setUp()
        every = mock.patch.object(eye, "WINDOWS", EVERY_WINDOW)
        every.start()
        self.addCleanup(every.stop)

    def test_a_window_shape_that_breaks_it(self):
        r = self.tried("<h1>Title</h1><script>if(innerWidth/innerHeight>2)throw Error('too wide')</script>")
        self.expect(r, "fix", "page-error", "too wide")
        self.expect(r, "fix", "page-error", "844×390")

    def test_sideways_scroll_between_phone_and_desktop(self):
        r = self.tried("<h1>Title</h1><div class='stage' style='height:40px'></div>", "<style>@media(min-width:700px) and (max-width:1100px){.stage{width:1300px}}</style>")
        self.expect(r, "fix", "sideways-scroll", "768")

    def test_a_menu_that_slides_over_the_main_button_on_one_shape(self):
        r = self.tried(f"<button {BIG}>Register</button><nav id='menu' style='position:fixed;inset:0;display:none'></nav>",
                       "<style>@media(min-width:1000px) and (max-width:1100px){#menu{display:block!important}}</style>")
        self.expect(r, "fix", "covered", "1024×768")


class NightMarket(Base):
    """The page in examples/late was made by the skill's own rules, so it has to pass the skill's own check."""
    def test_nothing_to_fix_in_the_example(self):
        report = eye.try_it(BROWSER, str(SCRIPTS.parent.parent.parent / "examples" / "late" / "index.html"), self.tmp / "out")
        self.assertEqual([f for f in report["findings"] if f["level"] == "fix"], [])


class Sheets(Base):
    def test_three_sheets_and_no_scroll_sheet_for_a_page_that_does_not_scroll(self):
        names = lambda r: {pathlib.Path(f).name for f in r["files"]}
        self.assertEqual(names(self.tried("<h1>Title</h1>")), {"page-opening.png", "page-windows.png"})
        r = self.tried(Motion.TALL)
        self.assertEqual(names(r), {"page-opening.png", "page-scroll.png", "page-windows.png"})
        for file in r["files"]:
            self.assertGreater(png_size(file)[0], 900)

    def test_the_command(self):
        eye_py = [sys.executable, str(SCRIPTS / "eye.py")]
        good = self.page("<h1>Title</h1>", name="good.html")
        done = subprocess.run([*eye_py, "try", good, "--out", str(self.tmp / "o")], capture_output=True, text=True)
        self.assertEqual(done.returncode, 0, done.stderr + done.stdout)
        self.assertIn("good-windows.png", done.stdout)
        done = subprocess.run([*eye_py, "try", str(self.tmp / "none.html"), "--out", str(self.tmp / "o2")], capture_output=True, text=True)
        self.assertEqual(done.returncode, 2)
        self.assertNotIn("Traceback", done.stderr)
        self.assertFalse((self.tmp / "o2").exists(), "nothing should be written for a page that isn't there")


if __name__ == "__main__":
    unittest.main()
