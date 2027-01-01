"""Tests for scripts/eye.py. They drive a real headless Chrome on small pages.

Run: python3 -m unittest discover -s tests
"""
import json
import os
import pathlib
import socket
import struct
import subprocess
import sys
import tempfile
import time
import zlib
import unittest
from unittest import mock

ROOT = pathlib.Path(__file__).resolve().parent.parent
SCRIPTS = ROOT / "skill" / "medium-first-design" / "scripts"
PIANO = ROOT / "tests" / "sites" / "piano-before" / "index.html"
sys.path.insert(0, str(SCRIPTS))
sys.dont_write_bytecode = True

import eye  # noqa: E402

eye.SETTLE_MS = 200  # the test pages have nothing to wait for
BROWSER = None


def setUpModule():
    global BROWSER
    BROWSER = eye.Browser()


def tearDownModule():
    BROWSER.close()


def png_size(path):
    data = pathlib.Path(path).read_bytes()
    return struct.unpack(">II", data[16:24])


class Base(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.tmp = pathlib.Path(self._tmp.name)

    def tearDown(self):
        self._tmp.cleanup()

    def page(self, body, head="", name="page.html"):
        path = self.tmp / name
        path.write_text(
            "<!doctype html><html lang='en'><head><meta charset='utf-8'>"
            "<meta name='viewport' content='width=device-width,initial-scale=1'>"
            f"<title>Test page</title>{head}</head><body>{body}</body></html>",
            encoding="utf-8")
        return str(path)

    def measure(self, body, medium="website", head="", **kw):
        return eye.measure(BROWSER, self.page(body, head), medium, **kw)

    def rules(self, report, level):
        return {f["rule"] for f in report["findings"] if f["level"] == level}


class Look(Base):
    def test_true_phone_width(self):
        # headless Chrome windows stop at about 500px; emulation must not
        page = self.page("<script>document.title=innerWidth</script><p>hi</p>")
        with BROWSER.open(page, 390, 844) as tab:
            self.assertEqual(tab.js("innerWidth"), 390)

    def test_writes_top_overview_and_slices(self):
        page = self.page("<div style='height:4000px;background:linear-gradient(red,blue)'>x</div>")
        out = self.tmp / "out"
        files = eye.look(BROWSER, [page], out, widths=[1440, 390])
        names = {pathlib.Path(f).name for f in files}
        self.assertIn("page-1440-top.png", names)
        self.assertIn("page-1440-overview.png", names)
        self.assertIn("page-1440-1.png", names)
        self.assertIn("page-1440-3.png", names)
        self.assertIn("page-390-top.png", names)
        self.assertEqual(png_size(out / "page-1440-top.png")[0], 1440)

    def test_reveals_content_hidden_until_scrolled(self):
        body = ("<div style='height:3000px'></div><p id='r' style='opacity:0'>late</p>"
                "<script>new IntersectionObserver(e=>e.forEach(x=>{if(x.isIntersecting)"
                "x.target.style.opacity=1})).observe(document.getElementById('r'))</script>")
        with BROWSER.open(self.page(body), 1440, 900) as tab:
            tab.scroll_through()
            self.assertEqual(tab.js("document.getElementById('r').style.opacity"), "1")
            self.assertEqual(tab.js("scrollY"), 0)

    def test_fixed_canvases_each_get_a_picture(self):
        body = ("<section data-canvas style='width:1080px;height:1350px;background:#123'>a</section>"
                "<section data-canvas style='width:1080px;height:1350px;background:#321'>b</section>")
        out = self.tmp / "out"
        files = eye.look(BROWSER, [self.page(body)], out, size=(1080, 1350))
        names = {pathlib.Path(f).name for f in files}
        self.assertTrue({"page-canvas-1.png", "page-canvas-2.png", "page-small.png"} <= names, names)
        self.assertEqual(png_size(out / "page-canvas-2.png"), (1080, 1350))

    def test_serves_modules_from_a_folder(self):
        (self.tmp / "m.js").write_text("document.body.dataset.ran='yes'")
        page = self.page("<p>x</p>", "<script type='module' src='./m.js'></script>")
        with BROWSER.open(page, 800, 600) as tab:
            self.assertEqual(tab.js("document.body.dataset.ran"), "yes")

    def test_sees_a_page_drawn_in_3d(self):
        # with graphics off, a page like this shows its fallback, and nobody is told
        page = self.page("<canvas id='c'></canvas><script>document.title=!!c.getContext('webgl')</script>")
        with BROWSER.open(page, 800, 600) as tab:
            self.assertEqual(tab.js("document.title"), "true")

    def test_missing_page_is_a_plain_error(self):
        with self.assertRaises(eye.EyeError) as ctx:
            eye.look(BROWSER, [str(self.tmp / "nope.html")], self.tmp / "o")
        self.assertIn("nope.html", str(ctx.exception))


class MeasureFixes(Base):
    def test_clean_page_has_no_fixes(self):
        report = self.measure(
            "<main style='max-width:600px;font:18px/1.6 Georgia;color:#111'><h1>Title</h1>"
            "<p>Some words that are easy to read.</p>"
            "<a href='#x' style='display:inline-block;padding:14px 20px'>Go there</a></main>")
        self.assertEqual(self.rules(report, "fix"), set(), report["findings"])

    def test_low_contrast(self):
        r = self.measure("<p style='color:#bbb;background:#fff'>faint words</p>")
        self.assertIn("contrast", self.rules(r, "fix"))

    def test_large_text_needs_less_contrast(self):
        r = self.measure("<p style='color:#888;font-size:40px'>big words</p>")
        self.assertNotIn("contrast", self.rules(r, "fix"))

    def test_contrast_against_worst_gradient_stop(self):
        r = self.measure("<div style='background:linear-gradient(90deg,#000,#fff)'><p style='color:#fff'>words</p></div>")
        self.assertIn("contrast", self.rules(r, "fix"))

    def test_contrast_uses_what_is_painted_behind_not_the_parent(self):
        r = self.measure("<div style='position:relative'><div style='position:absolute;inset:0;background:#000;"
                         "pointer-events:none'></div><p style='position:relative;color:#fff'>white on black</p></div>")
        self.assertNotIn("contrast", self.rules(r, "fix"), r["findings"])

    def test_text_over_a_photo_is_a_look_not_a_fix(self):
        img = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E"
        r = self.measure(f"<div style=\"background:url(&quot;{img}&quot;)\"><p style='color:#fff'>words</p></div>")
        self.assertNotIn("contrast", self.rules(r, "fix"))
        self.assertIn("text-over-image", self.rules(r, "look"))

    def test_small_text(self):
        r = self.measure("<p style='font-size:10px'>tiny words</p>")
        self.assertIn("small-text", self.rules(r, "fix"))

    def test_sideways_scroll_on_phone(self):
        r = self.measure("<div style='width:700px;background:#eee'>wide</div>")
        hit = [f for f in r["findings"] if f["rule"] == "sideways-scroll"]
        self.assertTrue(hit)
        self.assertEqual(hit[0]["width"], 390)

    def test_field_without_label(self):
        r = self.measure("<form><input name='email' placeholder='Email'></form>")
        self.assertIn("field-label", self.rules(r, "fix"))

    def test_field_with_label_is_fine(self):
        r = self.measure("<form><label>Email <input name='email'></label></form>")
        self.assertNotIn("field-label", self.rules(r, "fix"))

    def test_no_visible_focus(self):
        r = self.measure("<a href='#' style='outline:none'>link here</a>")
        self.assertIn("focus", self.rules(r, "fix"))

    def test_visible_focus_is_fine(self):
        r = self.measure("<a href='#'>link here</a>")
        self.assertNotIn("focus", self.rules(r, "fix"))

    def test_text_in_a_sticky_column_is_read_where_it_is(self):
        r = self.measure("<div style='display:flex'><div style='width:300px;height:4000px'></div><aside style='position:sticky;top:0;align-self:start'>"
                         "<p style='margin:760px 0 0;padding:6px;background:#111;color:#eee'>Pale words on their own dark strip</p></aside></div>")
        self.assertNotIn("contrast", self.rules(r, "fix"))

    def test_a_disabled_button_may_be_faint(self):
        faint = "<button {} style='padding:14px;font-size:16px;color:#bbb;background:#fff'>Back</button>"
        self.assertIn("contrast", self.rules(self.measure(faint.format("")), "fix"))
        self.assertNotIn("contrast", self.rules(self.measure(faint.format("disabled")), "fix"))

    def test_a_slider_has_no_text_to_zoom(self):
        r = self.measure("<label>Speed <input type='range' style='width:200px;height:48px'></label>")
        self.assertNotIn("field-zoom", self.rules(r, "fix"))

    def test_nameless_button(self):
        r = self.measure("<button><svg width='20' height='20'></svg></button>")
        self.assertIn("control-name", self.rules(r, "fix"))

    def test_symbol_only_button_has_no_real_name(self):
        r = self.measure("<button>☰</button>")
        self.assertIn("control-name", self.rules(r, "fix"))

    def test_image_without_alt(self):
        r = self.measure("<img src='data:image/gif;base64,R0lGODlhAQABAAAAACw=' width='90' height='90'>")
        self.assertIn("alt", self.rules(r, "fix"))

    def test_page_error(self):
        r = self.measure("<script>nope()</script><p>hi</p>")
        self.assertIn("page-error", self.rules(r, "fix"))

    def test_font_that_never_loaded(self):
        r = self.measure("<p style=\"font-family:'No Such Face',serif\">words</p>",
                         head="<style>@font-face{font-family:'No Such Face';src:url(missing.woff2)}</style>")
        self.assertIn("font-missing", self.rules(r, "fix"))

    def test_overlapping_text(self):
        r = self.measure("<div style='position:relative;height:80px'><p style='position:absolute;top:0;margin:0'>one line of words</p>"
                         "<p style='position:absolute;top:4px;margin:0'>other line of words</p></div>")
        self.assertIn("text-overlap", self.rules(r, "look"))

    def test_tight_lines_are_not_overlap(self):
        r = self.measure("<h1 style='font:800 120px/.8 Georgia;margin:0'>Restoration</h1><p style='margin:0'>New strings, hammers, felts and pins</p>")
        self.assertNotIn("text-overlap", self.rules(r, "look"))

    def test_motion_that_ignores_reduced_motion(self):
        css = "<style>@keyframes s{to{transform:rotate(1turn)}}b{display:block;animation:s 2s infinite}</style>"
        r = self.measure("<b>spin</b>", head=css)
        self.assertIn("reduced-motion", self.rules(r, "fix"))


class Fresh(Base):
    def test_an_edit_shows_up_even_with_the_same_file_time(self):
        for size in (20, 40):
            path = self.page(f"<p style='font-size:{size}px'>words here</p>")
            os.utime(path, (1_700_000_000, 1_700_000_000))
            self.assertEqual(eye.measure(BROWSER, path, "website")["facts"]["sizes"][0][0], size)

    def test_it_finds_an_address_as_fast_as_the_computer_does(self):
        """Chrome has a way of its own to look up addresses. On some connections it waits 3 seconds for every one before it asks the computer."""
        host = "fonts.googleapis.com"
        start = time.time()
        socket.getaddrinfo(host, 443)
        computer = (time.time() - start) * 1000
        with eye.Browser() as browser:  # a new one, which hasn't been there yet
            tab = eye.Tab(browser, None, 200, 200)
            looked = tab.js(f"fetch('https://{host}/css2?family=Archivo').then(r => r.text()).then(async () => {{ let e; while (!(e = performance.getEntriesByType('resource')[0])) await new Promise(r => setTimeout(r, 20)); return e.domainLookupEnd - e.domainLookupStart }})")
        self.assertLess(looked, computer + 1500)


class Compare(Base):
    def picture(self, folder, name, w, h):
        chunk = lambda kind, data: struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
        folder.mkdir(exist_ok=True)
        (folder / name).write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 0, 0, 0, 0))
                                    + chunk(b"IDAT", zlib.compress((b"\0" + b"\xc8" * w) * h)) + chunk(b"IEND", b""))

    def test_before_and_after_stay_on_one_row(self):
        one, two = self.tmp / "one", self.tmp / "two"
        for folder in (one, two):
            for name, w, h in (("p-1280-top.png", 1280, 800), ("p-1280-overview.png", 1400, 1200),
                               ("p-390-top.png", 390, 844), ("p-390-overview.png", 500, 1000)):
                self.picture(folder, name, w, h)
        with mock.patch.object(eye, "compose") as made:
            eye.compare(BROWSER, one, two, self.tmp / "sheet.png")
        html, width = made.call_args[0][1:3]
        page = self.page(f"<style>*{{box-sizing:border-box}}</style><div style='padding:16px'>{html}</div>")
        with BROWSER.open(page, width, 900) as tab:
            tops = tab.js("[...document.querySelectorAll('div')].filter(d=>/^(Before|After)$/.test(d.innerHTML))"
                          ".map(d=>Math.round(d.getBoundingClientRect().top))")
        self.assertEqual(len(tops), 8)
        self.assertEqual(tops[0::2], tops[1::2])


class MeasureMedium(Base):
    def test_same_text_size_passes_on_a_site_and_fails_on_a_slide(self):
        body = "<section data-canvas style='width:1920px;height:1080px'><p style='font-size:18px'>words here</p></section>"
        self.assertNotIn("small-text", self.rules(self.measure(body, "website"), "fix"))
        self.assertIn("small-text", self.rules(self.measure(body, "slides", size=(1920, 1080)), "fix"))

    def test_social_minimum_scales_with_the_canvas(self):
        body = "<div data-canvas style='width:{0}px;height:{0}px'><p style='font-size:20px'>words here</p></div>"
        big = self.measure(body.format(1080), "social", size=(1080, 1080))
        small = self.measure(body.format(540), "social", size=(540, 540))
        self.assertIn("small-text", self.rules(big, "fix"))
        self.assertNotIn("small-text", self.rules(small, "fix"))

    def test_content_past_the_canvas_edge(self):
        body = ("<div data-canvas style='position:relative;width:1080px;height:1080px'>"
                "<p style='position:absolute;left:900px;top:20px;font-size:60px;white-space:nowrap;margin:0'>runs off the edge</p></div>")
        r = self.measure(body, "social", size=(1080, 1080))
        self.assertIn("off-canvas", self.rules(r, "fix"))

    def test_a_line_that_runs_into_the_next_canvas_counts_once(self):
        r = self.measure("<body style='margin:0;display:flex'>" + "".join(f"<div data-canvas style='flex:none;width:300px;height:300px;background:#fff'>{words}</div>" for words in (
            "<p style='font:700 40px Arial;white-space:nowrap;margin:100px 0 0 120px'>much too long</p>", "<p style='font:700 40px Arial;margin:200px 0 0 20px'>fits</p>")), medium="social")
        self.assertEqual([f["where"] for f in r["findings"] if f["rule"] == "off-canvas"], ["canvas 1"])

    def test_story_safe_zone(self):
        body = ("<div data-canvas style='position:relative;width:1080px;height:1920px'>"
                "<p style='position:absolute;left:80px;top:60px;font-size:60px;margin:0'>under the app bar</p></div>")
        r = self.measure(body, "social", size=(1080, 1920))
        self.assertIn("safe-zone", self.rules(r, "fix"))

    def test_email_rules(self):
        r = self.measure("<div style='display:flex;width:900px'><p>Hello there</p></div><script>1</script>", "email")
        fixes = self.rules(r, "fix")
        self.assertTrue({"email-width", "email-script"} <= fixes, fixes)
        self.assertIn("email-layout", self.rules(r, "look"))

    def test_unknown_medium_lists_the_choices(self):
        with self.assertRaises(eye.EyeError) as ctx:
            self.measure("<p>x</p>", "hologram")
        self.assertIn("slides", str(ctx.exception))


class DefaultLooks(Base):
    def looks(self, body, head=""):
        return self.rules(self.measure(body, head=head), "default")

    def test_the_plain_site_shows_its_defaults(self):
        r = eye.measure(BROWSER, str(PIANO), "website")
        got = self.rules(r, "default")
        want = {"default-font", "violet-gradient", "gradient-text", "emoji-icons", "eyebrow-labels",
                "card-grids", "centred", "arrow-links", "number-markers", "stat-row", "hover-lift"}
        self.assertEqual(want - got, set())
        fixes = self.rules(r, "fix")
        self.assertTrue({"contrast", "field-label", "focus", "control-name"} <= fixes, fixes)

    def test_plain_document_shows_none(self):
        self.assertEqual(self.looks("<main style='font-family:Georgia'><h1>Tide tables</h1><p>High water at noon.</p></main>"), set())

    def test_one_cream_background_alone_is_not_the_cream_look(self):
        self.assertNotIn("cream-serif-clay", self.looks("<main style='background:#F4F1EA'><p>words</p></main>"))

    def test_cream_serif_and_clay_together_is(self):
        head = "<style>body{background:#F4F1EA}h1{font-family:Georgia,serif}a{background:#D97757;color:#000}</style>"
        self.assertIn("cream-serif-clay", self.looks("<h1>Hello</h1><a href='#'>Go now</a>", head))


class Keep(Base):
    FORM = ("<h1>Fees</h1><p>A visit is $140.</p><a href='/privacy'>Privacy</a>"
            "<form action='/api/b' method='post'><input name='email' type='email' required aria-label='Email'>"
            "<button data-track='send'>Send</button></form>")

    def check(self, before, after, **kw):
        a = eye.inventory(BROWSER, self.page(before, name="a.html"))
        b = eye.inventory(BROWSER, self.page(after, name="b.html"))
        return eye.compare_inventory(a, b, **kw)

    def lost(self, result):
        return {item["kind"] for item in result["lost"]}

    def test_identical_page_loses_nothing(self):
        self.assertEqual(self.check(self.FORM, self.FORM)["lost"], [])

    def test_moved_and_resplit_text_is_not_lost(self):
        after = self.FORM.replace("<p>A visit is $140.</p>", "") + "<p>A visit <b>is</b><br><i>$140.</i></p>"
        self.assertEqual(self.check(self.FORM, after)["lost"], [])

    def test_changed_price(self):
        self.assertIn("text", self.lost(self.check(self.FORM, self.FORM.replace("$140", "$150"))))

    def test_lost_link_field_rename_and_tracking(self):
        after = (self.FORM.replace("<a href='/privacy'>Privacy</a>", "Privacy")
                 .replace("name='email'", "name='mail'").replace(" data-track='send'", ""))
        self.assertTrue({"link", "field", "data"} <= self.lost(self.check(self.FORM, after)))

    def test_no_longer_required(self):
        self.assertIn("field", self.lost(self.check(self.FORM, self.FORM.replace(" required", ""))))

    def test_form_action(self):
        self.assertIn("form", self.lost(self.check(self.FORM, self.FORM.replace("/api/b", "/api/c"))))

    def test_dropped_emoji_is_not_lost_text(self):
        self.assertEqual(self.check("<h3>🎵 Tuning</h3>", "<h3>Tuning</h3>")["lost"], [])

    def test_text_in_a_collapsed_panel_still_counts(self):
        self.assertEqual(self.check("<p>Answer here</p>", "<details><summary>Q</summary><p>Answer here</p></details>")["lost"], [])

    def test_a_field_with_only_an_id(self):
        self.assertIn("field", self.lost(self.check("<input id='range'>", "<p>x</p>")))

    def test_neighbouring_numbers_do_not_hide_each_other(self):
        self.assertEqual(self.check("<p>8:00 to 17:00</p><b>Call</b><p>555-0142</p>", "<p>8:00 to 17:00</p><p>555-0142</p><b>Call</b>")["lost"], [])

    def test_a_longer_number_is_not_the_same_number(self):
        self.assertIn("text", self.lost(self.check("<p>$140</p>", "<p>$1400</p>")))

    def test_words_split_into_letters_for_animation(self):
        self.assertEqual(self.check("<h1>Tuning</h1>", "<h1><i>T</i><i>u</i><i>n</i><i>i</i><i>n</i><i>g</i></h1>")["lost"], [])

    def test_new_words_are_listed(self):
        r = self.check(self.FORM, self.FORM + "<p>Trusted by 500 schools</p>")
        self.assertIn("Trusted by 500 schools", r["added"])

    def test_allowed_change(self):
        r = self.check("<h3>Our Simple Process</h3><p>x</p>", "<h3>Four steps</h3><p>x</p>", allow=["Our Simple Process"])
        self.assertEqual(r["lost"], [])


class CommandLine(Base):
    def run_eye(self, *args):
        return subprocess.run([sys.executable, str(SCRIPTS / "eye.py"), *map(str, args)],
                              capture_output=True, text=True, timeout=120)

    def test_keep_round_trip_and_exit_codes(self):
        a, b = self.page(Keep.FORM, name="a.html"), self.page("<h1>Fees</h1>", name="b.html")
        saved = self.tmp / "keep.json"
        self.assertEqual(self.run_eye("keep", "save", a, saved).returncode, 0)
        self.assertIn("links", json.loads(saved.read_text()))
        self.assertEqual(self.run_eye("keep", "check", saved, a).returncode, 0)
        done = self.run_eye("keep", "check", saved, b)
        self.assertEqual(done.returncode, 1)
        self.assertIn("LOST", done.stdout)

    def test_measure_exit_code_and_compare(self):
        a = self.page("<p style='font-size:9px'>tiny words</p>", name="a.html")
        done = self.run_eye("measure", a, "--medium", "website")
        self.assertEqual(done.returncode, 1)
        self.assertIn("small-text", done.stdout)
        one, two, sheet = self.tmp / "one", self.tmp / "two", self.tmp / "sheet.png"
        self.run_eye("look", a, "--out", one, "--widths", "1440")
        self.run_eye("look", a, "--out", two, "--widths", "1440")
        done = self.run_eye("compare", one, two, "--out", sheet)
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertGreater(png_size(sheet)[0], 1000)

    def test_do_reaches_a_state_behind_a_click(self):
        a = self.page("<button onclick=\"document.body.insertAdjacentHTML('beforeend','<p style=font-size:9px>second screen</p>')\" "
                      "style='padding:20px;font-size:16px'>Next</button>", name="app.html")
        self.assertNotIn("small-text", self.run_eye("measure", a, "--medium", "website").stdout)
        done = self.run_eye("measure", a, "--medium", "website", "--do", "document.querySelector('button').click()")
        self.assertIn("small-text", done.stdout)
        kept = self.tmp / "state.json"
        self.run_eye("keep", "save", a, kept, "--do", "document.querySelector('button').click()")
        self.assertIn("second screen", kept.read_text())

    def test_measure_in_dark_mode(self):
        a = self.page("<style>body{background:#fff;color:#111}@media(prefers-color-scheme:dark){body{background:#111}}</style><p>Hard to read at night</p>", name="night.html")
        self.assertNotIn("contrast", self.run_eye("measure", a, "--medium", "website").stdout)
        self.assertIn("contrast", self.run_eye("measure", a, "--medium", "website", "--dark").stdout)

    def test_do_that_fails_says_so(self):
        a = self.page("<p>x</p>", name="bad.html")
        done = self.run_eye("look", a, "--out", self.tmp / "b", "--do", "nothing.here()")
        self.assertEqual(done.returncode, 2)
        self.assertIn("--do", done.stderr)
        self.assertIn("not defined", done.stderr)
        self.assertNotIn("Traceback", done.stderr)

    def test_comparing_a_long_page_still_fits_on_a_screen(self):
        a = self.page("<div style='height:9000px;background:linear-gradient(red,blue)'>long</div>", name="long.html")
        one, sheet = self.tmp / "l1", self.tmp / "long.png"
        self.run_eye("look", a, "--out", one)
        done = self.run_eye("compare", one, one, "--out", sheet)
        self.assertEqual(done.returncode, 0, done.stderr)
        width, height = png_size(sheet)
        self.assertGreater(width, 1000)
        self.assertLess(height, width * 1.6)

    def test_bad_path_prints_one_line_not_a_traceback(self):
        done = self.run_eye("look", self.tmp / "none.html", "--out", self.tmp / "o")
        self.assertEqual(done.returncode, 2)
        self.assertNotIn("Traceback", done.stderr)



def png(path, w, h, at):
    """A picture made here: at(x, y) gives the red, green and blue of each dot."""
    raw = b"".join(b"\0" + b"".join(bytes(at(x, y)) for x in range(w)) for y in range(h))
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + b"".join(struct.pack(">I", len(d)) + n + d + struct.pack(">I", zlib.crc32(n + d)) for n, d in (
        (b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)), (b"IDAT", zlib.compress(raw, 1)), (b"IEND", b""))))
    return str(path)


class Same(Base):
    """What was agreed stays as it was, and here's the proof."""
    def setUp(self):
        super().setUp()
        def drawn(moved, noise=0):
            return lambda x, y: (250, 80, 40) if moved <= x < moved + 60 and 40 <= y < 100 else (30, 60 + noise, 160 + (x + y) % 40)
        self.before = png(self.tmp / "before.png", 400, 200, drawn(300))
        self.after = png(self.tmp / "after.png", 400, 200, drawn(240))
        self.almost = png(self.tmp / "almost.png", 400, 200, drawn(300, noise=3))

    def test_a_locked_part_that_stayed(self):
        report = eye.same(BROWSER, self.before, self.after, [(20, 20, 150, 150)])
        self.assertEqual([p["same"] for p in report["parts"]], [True])

    def test_a_locked_part_that_moved(self):
        report = eye.same(BROWSER, self.before, self.after, [(20, 20, 150, 150), (220, 20, 160, 100)])
        self.assertEqual([p["same"] for p in report["parts"]], [True, False])
        self.assertGreater(report["parts"][1]["changed"], .2)

    def test_it_finds_what_changed_without_being_told_where(self):
        (x, y, w, h), = eye.same(BROWSER, self.before, self.after)["places"]
        self.assertTrue(200 <= x <= 240 and 20 <= y <= 40 and 355 <= x + w <= 400 and 100 <= y + h <= 125, (x, y, w, h))

    def test_a_shade_nobody_could_see_is_the_same(self):
        report = eye.same(BROWSER, self.before, self.almost)
        self.assertEqual(report["places"], [])
        self.assertAlmostEqual(report["most"], 3, delta=1)

    def test_the_command(self):
        def run(*args):
            return subprocess.run([sys.executable, str(SCRIPTS / "eye.py"), "same", *args], capture_output=True, text=True)
        small = png(self.tmp / "small.png", 200, 100, lambda x, y: (0, 0, 0))
        together_ = [run(self.before, self.after, "--box", "20,20,150,150"), run(self.before, self.after, "--box", "220,20,160,100", "--out", str(self.tmp / "where.png")), run(self.before, small), run(self.before, self.after, "--box", "350,20,160,100")]
        self.assertEqual([r.returncode for r in together_], [0, 1, 2, 2], [r.stdout + r.stderr for r in together_])
        self.assertIn("CHANGED 220,20,160,100", together_[1].stdout)
        self.assertEqual(png_size(self.tmp / "where.png"), (400, 200))
        self.assertIn("400 x 200 and 200 x 100", together_[2].stderr)
        self.assertIn("isn't all on the picture", together_[3].stderr)


class Boards(Base):
    """A portfolio page is met one window at a time."""
    def setUp(self):
        super().setUp()
        def flat(r, g, b):
            return lambda x, y: (r, g, b)
        self.gold, self.blue = (png(self.tmp / f"{n}.png", 280, 157, flat(*c)) for n, c in (("1-gold", (246, 198, 60)), ("2-blue", (37, 99, 210))))
        self.blue2 = png(self.tmp / "3-blue.png", 280, 157, flat(40, 105, 214))
        self.tall = png(self.tmp / "4-tall.png", 280, 400, flat(20, 20, 20))
        self.cover = png(self.tmp / "cover.png", 162, 126, flat(246, 198, 60))

    def rules(self, report, level):
        return {f["rule"] for f in report["findings"] if f["level"] == level}

    def test_boards_that_fit_and_one_that_has_to_be_scrolled(self):
        report = eye.boards(BROWSER, [self.gold, self.blue], self.tmp / "out", self.cover)
        self.assertEqual(self.rules(report, "fix"), set())
        self.assertEqual({p.name for p in (self.tmp / "out").iterdir()}, {"laptop.png", "phone.png", "cover.png"})
        self.assertIn("fit", self.rules(eye.boards(BROWSER, [self.gold, self.tall], self.tmp / "two"), "fix"))

    def test_two_neighbours_on_the_same_colour(self):
        self.assertIn("alike", self.rules(eye.boards(BROWSER, [self.gold, self.blue, self.blue2], self.tmp / "out"), "look"))
        self.assertNotIn("alike", self.rules(eye.boards(BROWSER, [self.blue, self.gold, self.blue2], self.tmp / "out"), "look"))

    def test_too_small_for_a_sharp_screen(self):
        self.assertIn("soft", self.rules(eye.boards(BROWSER, [self.gold], self.tmp / "out"), "look"))

    def test_a_page_that_goes_on_and_on(self):
        self.assertIn("long", self.rules(eye.boards(BROWSER, [self.gold, self.blue] * 6, self.tmp / "out"), "look"))


class Stuck(Base):
    """With the display asleep, Chrome starts and then never draws."""
    def test_it_starts_again_without_the_graphics_card(self):
        with mock.patch.object(eye.Browser, "_draws", side_effect=[False, True]), eye.Browser() as browser:
            self.assertIn("--disable-gpu", browser.proc.args)
            with browser.open(self.page("<p>hi</p>"), 400, 300) as tab:
                self.assertGreater(len(tab.shot()), 500)

    def test_the_first_try_has_a_time_limit(self):
        with eye.Browser() as browser, mock.patch.object(eye, "FIRST_PICTURE", .001):
            self.assertFalse(browser._draws())

    def test_one_that_stops_answering_says_so(self):
        with eye.Browser() as browser:
            tab = eye.Tab(browser, None, 300, 200)
            browser.ws.sock.settimeout(.3)
            with self.assertRaisesRegex(eye.EyeError, "stopped answering"):
                tab.js("new Promise(() => 0)")


if __name__ == "__main__":
    unittest.main()
