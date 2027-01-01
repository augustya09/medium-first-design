#!/usr/bin/env python3
"""eye.py: look at a design, measure it, use it, and prove nothing was lost.

  eye.py look PAGE... --out DIR [--widths 1440,390] [--size 1080x1350]
                      [--dark] [--still] [--no-images]
  eye.py measure PAGE --medium MEDIUM [--widths ...] [--size ...] [--dark] [--json]
  eye.py try PAGE --out DIR
  eye.py keep save PAGE FILE.json
  eye.py keep check FILE.json PAGE [--allow "old text"]...
  eye.py compare BEFORE_DIR AFTER_DIR --out sheet.png
  eye.py same BEFORE.png AFTER.png [--box x,y,w,h]... [--out where.png]
  eye.py boards PICTURE... --out DIR [--cover cover.png] [--page "#000000"]

  Add --do "JAVASCRIPT" to look, measure or keep to reach a state behind a
  click first: --do "document.querySelector('#menu').click()"

  try is for a page that moves, scrolls like a film, or can be played. It
  watches the opening, stops ten times on the way down, presses Tab all the way
  round, refreshes halfway, and opens it in seven window shapes, without 3D and
  without scripts.

  same is for a change that had to leave something alone. Name each part that was
  settled with --box, in pixels. It says whether that part is still the same, and
  lists every place that isn't.

  boards is for a portfolio page: pictures met one under another in a browser
  window. It puts each of them in a laptop's window and on a phone, and the cover
  at the sizes it's judged at.

PAGE is a file or a URL. MEDIUM is one of: website, product, phone, print,
social, slides, email. Needs Python 3.8+ and Chrome, Chromium, Edge or Brave.
Nothing to install. Exit codes: 0 fine, 1 something to fix, 2 couldn't run.
"""
import argparse
import base64
import collections
import functools
import http.server
import json
import math
import os
import pathlib
import re
import shutil
import socket
import subprocess
import struct
import sys
import tempfile
import threading
import time
import unicodedata
import urllib.parse

HERE = pathlib.Path(__file__).resolve().parent

# Minimum text and headline sizes. "px" is absolute; "share" is a share of the
# canvas width (of the shorter side for print), because a poster has no fixed
# pixel size. See references/media/*.md for where the numbers come from.
MEDIA = {
    "website": {"widths": [1440, 390], "min_px": 12, "body_px": 16},
    "product": {"widths": [1440, 390], "min_px": 11, "body_px": 14},
    "phone": {"widths": [390], "min_px": 11, "body_px": 16},
    "email": {"widths": [700, 390], "min_px": 12, "body_px": 14},
    "print": {"size": (1191, 1684), "min_share": .012, "head_share": .07},
    "social": {"size": (1080, 1350), "min_share": .0259, "head_share": .065},
    "slides": {"size": (1920, 1080), "min_share": .0125, "head_share": .03},
}
SCREEN = ("website", "product", "phone")
FIXED = ("print", "social", "slides")
SETTLE_MS = 1200  # time for opening animations to finish

# How `try` uses a page
MOMENTS = (.2, .6, 1.2, 2.5, 5)  # seconds after it opens
POINTS = 10  # places to stop on the way down
PAUSE = .8  # seconds for a scene to catch up with the scroll
FIRST_PICTURE = 10  # seconds for Chrome to draw its first picture. If the screen is asleep, it can start and never draw
SAME = 12  # of 255. A colour that's off by less is one nobody could tell apart
# How a portfolio page shows a picture on a laptop: measured on Behance in December 2026. Sites change these.
PORTFOLIO = {"window": (1440, 790), "shown": 1150, "first": 137, "phone": 390, "covers": (404, 202, 115), "windows": 6}
WINDOWS = [(390, 844), (844, 390), (768, 1024), (1024, 768), (1440, 900), (1920, 1080), (2560, 1080)]


class EyeError(Exception):
    """Something the person running the tool can fix; shown as one line."""


# ---------------------------------------------------------------- Chrome

def find_chrome():
    home = pathlib.Path.home()
    named = [os.environ.get("EYE_CHROME"), os.environ.get("CHROME_PATH")]
    fixed = [
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/Applications/Chromium.app/Contents/MacOS/Chromium",
        "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
        "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    ]
    on_path = [shutil.which(n) for n in (
        "google-chrome", "google-chrome-stable", "chromium", "chromium-browser",
        "microsoft-edge", "brave-browser", "chrome")]
    cached = []
    for root in (home / ".cache/ms-playwright", home / "Library/Caches/ms-playwright",
                 pathlib.Path("/opt/pw-browsers"), pathlib.Path("/ms-playwright")):
        if root.is_dir():
            for pattern in ("chromium-*/chrome-linux*/chrome",
                            "chromium-*/chrome-mac*/*.app/Contents/MacOS/*",
                            "chromium_headless_shell-*/chrome-*/headless_shell",
                            "chromium_headless_shell-*/chrome-*/chrome-headless-shell"):
                cached += sorted(map(str, root.glob(pattern)), reverse=True)
    for path in named + fixed + on_path + cached:
        if path and os.path.exists(path):
            return path
    raise EyeError("No Chrome, Chromium, Edge or Brave found. Install one, or set "
                   "EYE_CHROME to its full path.")


class _Socket:
    """Just enough WebSocket to talk to Chrome on this machine."""

    def __init__(self, port, path, patience=60):
        self.sock = socket.create_connection(("127.0.0.1", port), timeout=patience)
        key = base64.b64encode(os.urandom(16)).decode()
        self.sock.sendall((
            f"GET {path} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nUpgrade: websocket\r\n"
            f"Connection: Upgrade\r\nSec-WebSocket-Key: {key}\r\n"
            "Sec-WebSocket-Version: 13\r\n\r\n").encode())
        self.buf = b""
        while b"\r\n\r\n" not in self.buf:
            self._fill()
        head, self.buf = self.buf.split(b"\r\n\r\n", 1)
        if b" 101 " not in head.split(b"\r\n", 1)[0]:
            raise EyeError("Chrome refused the connection.")

    def _fill(self):
        self.buf += self._more()

    def _more(self):
        try:
            data = self.sock.recv(1 << 20)
        except socket.timeout:
            raise EyeError("Chrome stopped answering. Wake the screen if it's asleep, and run this again")
        if not data:
            raise EyeError("Chrome closed unexpectedly.")
        return data

    def _take(self, n):
        if len(self.buf) < n:
            parts, have = [self.buf], len(self.buf)
            while have < n:
                data = self._more()
                parts.append(data)
                have += len(data)
            self.buf = b"".join(parts)
        out, self.buf = self.buf[:n], self.buf[n:]
        return out

    def send(self, text, opcode=1):
        data = text.encode() if isinstance(text, str) else text
        n = len(data)
        head = bytes([0x80 | opcode])
        if n < 126:
            head += bytes([0x80 | n])
        elif n < 65536:
            head += bytes([0x80 | 126]) + n.to_bytes(2, "big")
        else:
            head += bytes([0x80 | 127]) + n.to_bytes(8, "big")
        # A zero mask is valid, and Chrome is on this machine.
        self.sock.sendall(head + b"\0\0\0\0" + data)

    def recv(self):
        message = b""
        while True:
            a, b = self._take(2)
            n = b & 0x7F
            if n == 126:
                n = int.from_bytes(self._take(2), "big")
            elif n == 127:
                n = int.from_bytes(self._take(8), "big")
            data, opcode = self._take(n), a & 0x0F
            if opcode == 8:
                raise EyeError("Chrome closed unexpectedly.")
            if opcode == 9:
                self.send(data, 10)
                continue
            if opcode == 10:
                continue
            message += data
            if a & 0x80:
                return message.decode("utf-8", "replace")


class _Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".mjs": "text/javascript",
                      ".woff2": "font/woff2", ".webmanifest": "application/manifest+json"}

    def log_message(self, *args):
        pass


class _Server(http.server.ThreadingHTTPServer):
    daemon_threads = True

    def handle_error(self, request, client_address):
        pass  # Chrome dropping a connection isn't worth a traceback


class Browser:
    def __init__(self, first=None, patience=60):
        self.first = first  # script to run on each page before looking at it
        self.patience = patience  # seconds to wait for any one answer
        self.servers = {}
        self.events = collections.defaultdict(list)
        self.next_id = 0
        self.ws = None
        self.profile = tempfile.mkdtemp(prefix="eye-")
        flags = ["--headless=new", "--hide-scrollbars", "--mute-audio",
                 "--no-first-run", "--no-default-browser-check", "--disable-extensions",
                 "--disable-background-networking", "--force-color-profile=srgb",
                 "--disable-features=AsyncDns",  # ask the computer for addresses: on some connections Chrome's own way takes 3 seconds for each
                 "--remote-debugging-port=0", f"--user-data-dir={self.profile}"]
        if sys.platform.startswith("linux") and os.geteuid() == 0:
            flags.append("--no-sandbox")  # Chrome won't start as root in a container otherwise
        # A page drawn in 3D shows its fallback when 3D is off, so go without only if Chrome won't start with it, or won't draw.
        for more in (["--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"], ["--disable-gpu"]):
            door = self._start([*flags, *more])
            if door:
                self.ws = _Socket(*door, patience=patience)
                if self._draws():
                    return
                self._stop()
        self.close()
        raise EyeError("Chrome didn't start.")

    def _draws(self):
        """Whether it can make a picture at all. One that can't would keep everybody waiting."""
        self.ws.sock.settimeout(FIRST_PICTURE)
        try:
            tab = Tab(self, None, 40, 40)
            tab.shot()
            tab.close()
        except EyeError:
            return False
        self.ws.sock.settimeout(self.patience)
        return True

    def _start(self, flags):
        port_file = pathlib.Path(self.profile) / "DevToolsActivePort"
        if port_file.exists():
            port_file.unlink()  # from the one before, which has gone
        self.proc = subprocess.Popen([find_chrome(), *flags, "about:blank"],
                                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(300):
            lines = port_file.read_text().split("\n") if port_file.exists() else []
            if len(lines) >= 2 and lines[1]:
                return int(lines[0]), lines[1]
            if self.proc.poll() is not None:
                return None
            time.sleep(.1)
        self.proc.kill()
        return None

    def _stop(self):
        if self.proc.poll() is None:
            self.proc.terminate()
            try:
                self.proc.wait(10)
            except subprocess.TimeoutExpired:
                self.proc.kill()
                self.proc.wait(10)
        if self.ws:
            self.ws.sock.close()
        self.events.clear()

    def close(self):
        for server in self.servers.values():
            server.shutdown()
            server.server_close()
        self.servers = {}
        self._stop()
        shutil.rmtree(self.profile, ignore_errors=True)

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.close()

    def call(self, method, params=None, session=None):
        self.next_id += 1
        mine = self.next_id
        message = {"id": mine, "method": method, "params": params or {}}
        if session:
            message["sessionId"] = session
        self.ws.send(json.dumps(message))
        while True:
            reply = json.loads(self.ws.recv())
            if reply.get("id") == mine:
                if "error" in reply:
                    raise EyeError(f"Chrome: {reply['error'].get('message')}")
                return reply["result"]
            if "method" in reply:
                self.events[reply.get("sessionId")].append((reply["method"], reply["params"]))

    def url_for(self, page):
        if re.match(r"https?://", page):
            return page
        path = pathlib.Path(page).expanduser().resolve()
        if path.is_dir():
            path = path / "index.html"
        if not path.is_file():
            raise EyeError(f"Can't find {page}")
        folder = str(path.parent)
        if folder not in self.servers:
            handler = functools.partial(_Quiet, directory=folder)
            server = _Server(("127.0.0.1", 0), handler)
            threading.Thread(target=server.serve_forever, daemon=True).start()
            self.servers[folder] = server
        port = self.servers[folder].server_address[1]
        return f"http://127.0.0.1:{port}/{urllib.parse.quote(path.name)}"

    def open(self, page, width, height, dark=False, still=False, **how):
        return Tab(self, self.url_for(page), width, height, dark, still, **how)


class Tab:
    def __init__(self, browser, url, width, height, dark=False, still=False,
                 touch=False, early="", scripts=True, wait=True):
        """early: a script to run before any of the page's own. wait: stay until it has settled."""
        self.b, self.width, self.height, self.touch, self.scripts = browser, width, height, touch, scripts
        self.target = browser.call("Target.createTarget", {"url": "about:blank"})["targetId"]
        self.session = browser.call("Target.attachToTarget",
                                    {"targetId": self.target, "flatten": True})["sessionId"]
        for domain in ("Page", "Runtime", "Network"):
            self.call(f"{domain}.enable")
        self.call("Network.setCacheDisabled", {"cacheDisabled": True})
        self.call("Emulation.setFocusEmulationEnabled", {"enabled": True})
        self.resize(width, height)
        self.call("Emulation.setEmulatedMedia", {"features": [
            {"name": "prefers-color-scheme", "value": "dark" if dark else "light"},
            {"name": "prefers-reduced-motion", "value": "reduce" if still else "no-preference"}]})
        if touch:
            self.call("Emulation.setTouchEmulationEnabled", {"enabled": True})
        if early:
            self.call("Page.addScriptToEvaluateOnNewDocument", {"source": early})
        if not scripts:
            self.call("Emulation.setScriptExecutionDisabled", {"value": True})
        if url:
            result = self.call("Page.navigate", {"url": url})
            if result.get("errorText"):
                self.close()
                raise EyeError(f"Can't open {url}: {result['errorText']}")
            self.opened = time.time()
            if not wait:
                return
            self.settle()
            if browser.first:
                try:
                    self.js(f"(async () => {{ {browser.first}\n }})()")
                except EyeError as error:
                    self.close()
                    raise EyeError(f"--do failed. {error}")
                self.settle()

    def call(self, method, params=None):
        return self.b.call(method, params, self.session)

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.close()

    def close(self):
        self.b.call("Target.closeTarget", {"targetId": self.target})
        self.b.events.pop(self.session, None)

    def resize(self, width, height):
        self.call("Emulation.setDeviceMetricsOverride",
                  {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": self.touch})

    def js(self, expression):
        out = self.call("Runtime.evaluate", {"expression": expression, "returnByValue": True,
                                             "awaitPromise": True, "userGesture": True})
        if "exceptionDetails" in out:
            detail = out["exceptionDetails"]
            text = detail.get("exception", {}).get("description") or detail.get("text")
            raise EyeError(f"Page script failed: {text}")
        return out["result"].get("value")

    def tool(self, call):
        source = (HERE / "eye.js").read_text(encoding="utf-8")
        return self.js(f"(() => {{ {source}\n return {call}; }})()")

    def settle(self):
        if not self.scripts:  # then nothing in the page can tell us when it's ready
            return time.sleep(SETTLE_MS / 1000 + .3)
        self.js("""new Promise(done => {
          const ready = () => Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 6000))])
            .then(() => setTimeout(done, %d));
          if (document.readyState === 'complete') ready();
          else { addEventListener('load', ready); setTimeout(ready, 15000); }
        })""" % SETTLE_MS)

    def scroll_through(self):
        """Scroll to the bottom and back so lazy and scroll-in content appears."""
        self.js("""(async () => {
          const wait = ms => new Promise(r => setTimeout(r, ms));
          const end = () => Math.min(document.documentElement.scrollHeight, 30000);
          for (let y = 0; y < end(); y += innerHeight * .7) {
            scrollTo({top: y, behavior: 'instant'}); await wait(90);
          }
          scrollTo({top: end(), behavior: 'instant'}); await wait(500);
          scrollTo({top: 0, behavior: 'instant'}); await wait(500);
        })()""")

    def at(self, seconds):
        """A picture this long after the page opened."""
        time.sleep(max(0, self.opened + seconds - time.time()))
        return self.shot()

    def scroll_to(self, y):
        """Jump there, give the page time to catch up, and take a picture."""
        self.js(f"scrollTo({{top: {y}, behavior: 'instant'}})")
        time.sleep(PAUSE)
        return self.shot()

    def refresh(self):
        self.js("window.eyeOld = true")
        self.call("Page.reload")
        for _ in range(100):
            time.sleep(.1)
            try:
                if self.js("!window.eyeOld && document.readyState !== 'loading'"):
                    break
            except EyeError:  # asked while the old page was going away
                pass
        self.settle()

    def press(self, key, code):
        for kind in ("rawKeyDown", "keyUp"):
            self.call("Input.dispatchKeyEvent", {"type": kind, "key": key, "code": key, "windowsVirtualKeyCode": code})

    def page_height(self):
        return min(30000, int(self.js(
            "Math.ceil(Math.max(document.documentElement.scrollHeight, document.body.scrollHeight))")))

    def shot(self, path=None, clip=None):
        params = {"format": "png"}
        if clip:
            x, y, w, h = clip
            params.update(captureBeyondViewport=True,
                          clip={"x": x, "y": y, "width": w, "height": h, "scale": 1})
        data = base64.b64decode(self.call("Page.captureScreenshot", params)["data"])
        if path:
            pathlib.Path(path).write_bytes(data)
        return data


def compose(browser, html, width, out):
    """Draw a sheet of pictures, using Chrome as the drawing tool."""
    tab = Tab(browser, None, width, 800)
    try:
        frame = tab.call("Page.getFrameTree")["frameTree"]["frame"]["id"]
        tab.call("Page.setDocumentContent", {"frameId": frame, "html": (
            "<!doctype html><style>*{box-sizing:border-box;margin:0}body{background:#8a8a8a;"
            "font:600 20px system-ui;color:#fff;padding:16px}img{display:block}</style>" + html)})
        tab.js("Promise.all([...document.images].map(i => i.decode().catch(() => 0)))")
        height = int(tab.js("Math.ceil(document.body.getBoundingClientRect().height)"))
        tab.shot(out, (0, 0, width, height))
    finally:
        tab.close()


def data_uri(png):
    return "data:image/png;base64," + base64.b64encode(png).decode()


# ---------------------------------------------------------------- look

def stem_for(page):
    path = urllib.parse.urlparse(page).path if re.match(r"https?://", page) else str(page)
    name = pathlib.PurePath(path.rstrip("/")).name if path.strip("/") else ""
    name = re.sub(r"\.\w+$", "", name) or "index"
    if not re.match(r"https?://", page) and pathlib.Path(page).is_dir():
        name = "index"
    return re.sub(r"[^\w-]+", "-", name)


def screen_height(width):
    return 844 if width < 600 else 1100 if width < 1100 else 900


NO_IMAGES = """document.querySelectorAll('img').forEach(i => { i.removeAttribute('srcset'); i.src = ''; });
document.querySelectorAll('source').forEach(s => s.remove());
document.querySelectorAll('*').forEach(e => { if (getComputedStyle(e).backgroundImage.includes('url('))
  e.style.setProperty('background-image', 'none', 'important'); })"""


def look(browser, pages, out, widths=None, size=None, dark=False, still=False, no_images=False):
    out = pathlib.Path(out)
    urls = [(page, browser.url_for(page)) for page in pages]  # fail before writing anything
    out.mkdir(parents=True, exist_ok=True)
    files, used = [], collections.Counter()
    for page, _ in urls:
        stem = stem_for(page)
        used[stem] += 1
        if used[stem] > 1:
            stem += f"-{used[stem]}"
        if size:
            files += _look_canvases(browser, page, out, stem, size, no_images)
            continue
        for width in widths or [1440, 390]:
            with browser.open(page, width, screen_height(width), dark, still) as tab:
                if no_images:
                    tab.js(NO_IMAGES)
                name = f"{stem}-{width}"
                files.append(out / f"{name}-top.png")
                tab.shot(files[-1])
                tab.scroll_through()
                height = tab.page_height()
                strip = 1400
                strips = [tab.shot(clip=(0, y, width, min(strip, height - y)))
                          for y in range(0, height, strip) if height - y > 4]
            per_sheet = 4 if width < 600 else 1
            for n, i in enumerate(range(0, len(strips), per_sheet), 1):
                files.append(out / f"{name}-{n}.png")
                group = strips[i:i + per_sheet]
                if per_sheet == 1:
                    files[-1].write_bytes(group[0])
                else:
                    imgs = "".join(f"<img src='{data_uri(s)}'>" for s in group)
                    compose(browser, f"<div style='display:flex;gap:16px;align-items:flex-start'>{imgs}</div>",
                            32 + per_sheet * width + (per_sheet - 1) * 16, files[-1])
            col = min(620, max(180, int(width * 1900 / max(height, 1))))
            whole = "".join(f"<img src='{data_uri(s)}' style='width:100%'>" for s in strips)
            files.append(out / f"{name}-overview.png")
            compose(browser, "<div style='display:flex;gap:16px'>"
                    f"<div style='width:{col}px'>{whole}</div>"
                    f"<div style='width:{col}px;overflow:hidden'><div style='filter:grayscale(1) blur({max(3, col // 90)}px)'>"
                    f"{whole}</div></div></div>", col * 2 + 48, files[-1])
    return [str(f) for f in files]


def canvases(tab, size):
    boxes = tab.js("[...document.querySelectorAll('[data-canvas]')].map(e => { const r = e.getBoundingClientRect();"
                   "return [r.left + scrollX, r.top + scrollY, r.width, r.height]; }).filter(b => b[2] > 0)")
    return boxes or [[0, 0, size[0], size[1]]]


def _look_canvases(browser, page, out, stem, size, no_images):
    files, shots = [], []
    with browser.open(page, *size) as tab:
        if no_images:
            tab.js(NO_IMAGES)
        for n, box in enumerate(canvases(tab, size), 1):
            files.append(out / f"{stem}-canvas-{n}.png")
            shots.append(tab.shot(files[-1], box))
    cells = "".join(f"<div><img src='{data_uri(s)}' style='width:300px'>"
                    f"<div style='display:flex;align-items:flex-start;gap:12px;margin-top:12px'><img src='{data_uri(s)}' style='width:110px'>"
                    f"<div style='width:178px;overflow:hidden'><img src='{data_uri(s)}' "
                    "style='width:178px;filter:grayscale(1) blur(3px)'></div></div></div>" for s in shots)
    per_row = min(5, len(shots))
    files.append(out / f"{stem}-small.png")
    compose(browser, f"<div style='display:grid;gap:28px 20px;grid-template-columns:repeat({per_row},300px)'>{cells}</div>",
            per_row * 320 + 12, files[-1])
    return files


# ---------------------------------------------------------------- measure

ORDER = {"fix": 0, "look": 1, "default": 2}


def measure(browser, page, medium, widths=None, size=None, dark=False):
    if medium not in MEDIA:
        raise EyeError(f"Unknown medium '{medium}'. Choose one of: {', '.join(MEDIA)}.")
    rules = MEDIA[medium]
    findings, seen, facts = [], set(), {}

    def add(level, rule, what, where="", width=None):
        key = (rule, what if rule != "sideways-scroll" else (what, width), where)
        if key not in seen:
            seen.add(key)
            findings.append({"level": level, "rule": rule, "what": what, "where": where, "width": width})

    if medium in FIXED:
        size = size or rules["size"]
        views = [tuple(size)]
    else:
        views = [(w, screen_height(w)) for w in widths or rules["widths"]]
    for first, (width, height) in zip([True] + [False] * len(views), views):
        with browser.open(page, width, height, dark) as tab:
            hidden = tab.tool("hiddenAtLoad()")
            boxes = canvases(tab, size) if medium in FIXED else []
            if medium not in FIXED:
                tab.scroll_through()
            seen_page = tab.tool("collect()")
            if first:
                facts = seen_page["facts"]
                focus = tab.tool("unfocused()") if medium in SCREEN else []
                _events(tab, add)
                _defaults(seen_page, hidden, add)
        _type_and_colour(seen_page, medium, rules, width, height, boxes, add)
        if medium in SCREEN + ("email",):
            _screen(seen_page, medium, width, add)
        if first:
            for where in focus:
                add("fix", "focus", "nothing changes when it has keyboard focus", where)
            if medium in SCREEN:
                _document(seen_page, add)
            if medium == "email":
                _email(browser, page, seen_page, width, add)
        if medium in FIXED:
            _canvas(seen_page, medium, rules, boxes, add)
    if medium in SCREEN:
        with browser.open(page, *views[0], still=True) as tab:
            for where in tab.tool("endless()"):
                add("fix", "reduced-motion", "keeps moving when the visitor asked for less motion", where)
    findings.sort(key=lambda f: (ORDER[f["level"]], f["rule"]))
    return {"page": page, "medium": medium, "facts": facts, "findings": findings}


def _events(tab, add):
    for method, params in list(tab.b.events[tab.session]):
        if method == "Runtime.exceptionThrown":
            detail = params["exceptionDetails"]
            text = (detail.get("exception", {}).get("description") or detail.get("text", "")).split("\n")[0]
            add("fix", "page-error", text)
        elif method == "Network.responseReceived":
            reply = params["response"]
            if reply["status"] >= 400 and not reply["url"].endswith("favicon.ico"):
                add("fix", "missing-file", f"{reply['status']} for {reply['url'][:140]}")


def _smallest(medium, rules, width, height, box):
    if "min_px" in rules:
        return rules["min_px"]
    side = min(box[2], box[3]) if medium == "print" else box[2]
    return side * rules["min_share"]


def _type_and_colour(seen_page, medium, rules, width, height, boxes, add):
    whole = [0, 0, width, height]
    for t in seen_page["texts"]:
        if t["decor"]:
            continue
        box = _box_of(t, boxes) or whole
        least = _smallest(medium, rules, width, height, box)
        words = f"“{t['text'][:48]}”"
        if t["size"] < least - .05:
            add("fix", "small-text", f"{t['size']:.4g}px, needs {math.ceil(least)}px: {words}", t["where"], width)
        big = t["size"] >= 24 or (t["size"] >= 18.66 and t["weight"] >= 700)
        need = 3 if big else 4.5
        if t["contrast"] is not None and t["contrast"] < need - .005:
            add("fix", "contrast", f"{t['contrast']:.2f}:1, needs {need}:1: {words}", t["where"], width)
        elif t["overImage"]:
            add("look", "text-over-image", f"can't be measured, check by eye: {words}", t["where"], width)
        if t["perLine"] > 90 and medium in SCREEN + ("email",):
            add("look", "long-lines", f"about {t['perLine']} characters a line: {words}", t["where"], width)
    for a, b in seen_page["overlaps"]:
        add("look", "text-overlap", f"“{a[:36]}” and “{b[:36]}” overlap", width=width)
    for name in seen_page["fontErrors"]:
        add("fix", "font-missing", f"“{name}” didn't load")
    for name in seen_page["fontsAbsent"]:
        add("look", "font-fallback", f"“{name}” isn't on this machine or loaded by the page; a fallback is showing")


def _screen(seen_page, medium, width, add):
    if seen_page["scrollWidth"] > width + 1 and medium != "email":
        add("fix", "sideways-scroll", f"page is {seen_page['scrollWidth']}px wide on a {width}px screen",
            ", ".join(seen_page["wide"][:3]), width)
    body = [t for t in seen_page["texts"] if len(t["text"]) > 60 and not t["decor"]]
    if body:
        sizes = sorted(t["size"] for t in body)
        middle = sizes[len(sizes) // 2]
        if middle < MEDIA[medium]["body_px"] - .05:
            add("look", "body-size", f"running text is mostly {middle:.4g}px; "
                f"{MEDIA[medium]['body_px']}px or more reads better here", width=width)
    if medium in SCREEN:
        for f in seen_page["fields"]:
            if not f["label"]:
                add("fix", "field-label", "no label (a placeholder disappears on typing)", f["where"])
        for c in seen_page["controls"]:
            if not re.search(r"\w", c["name"]):
                add("fix", "control-name", "a screen reader has nothing to say for it", c["where"])
    if width < 600:
        for c in seen_page["controls"]:
            if c["inline"] or c["w"] <= 2:
                continue
            if min(c["w"], c["h"]) < 24:
                add("fix", "tap-target", f"{c['w']:.0f}×{c['h']:.0f}px: {c['name'][:40] or 'no name'}", c["where"], width)
            elif c["h"] < 44:
                add("look", "tap-target", f"{c['w']:.0f}×{c['h']:.0f}px, 44px is comfortable: {c['name'][:40]}", c["where"], width)
        for f in seen_page["fields"]:
            if f["typed"] and f["size"] < 16 and medium != "email":
                add("fix", "field-zoom", f"{f['size']:.4g}px text makes iPhones zoom in; use 16px", f["where"], width)


def _document(seen_page, add):
    _images(seen_page, add)
    doc = seen_page["doc"]
    if not doc["lang"]:
        add("fix", "page-language", "<html> has no lang")
    if not doc["title"]:
        add("fix", "page-title", "no <title>")
    if not doc["viewport"]:
        add("fix", "viewport", "no viewport meta tag, so phones show the desktop page shrunk")
    if doc["headings"].count(1) != 1:
        add("look", "headings", f"{doc['headings'].count(1)} h1 headings; one is usual")
    for a, b in zip(doc["headings"], doc["headings"][1:]):
        if b > a + 1:
            add("look", "headings", f"jumps from h{a} to h{b}")


def _images(seen_page, add):
    for i in seen_page["images"]:
        if not i["hasAlt"]:
            add("fix", "alt", "no alt text (use alt=\"\" if it's decoration)", i["where"])
        if i["broken"]:
            add("fix", "image-broken", "the picture doesn't load", i["where"])


def _email(browser, page, seen_page, width, add):
    _images(seen_page, add)
    spread = seen_page["spread"]
    if seen_page["scrollWidth"] > width + 1 or spread > 645:
        add("fix", "email-width", f"content is {max(spread, seen_page['scrollWidth'] if seen_page['scrollWidth'] > width else 0):.0f}px wide; keep it to 640px")
    doc = seen_page["doc"]
    if doc["scripts"]:
        add("fix", "email-script", "scripts are stripped or get the mail blocked")
    if doc["bytes"] > 102 * 1024:
        add("fix", "email-size", f"{doc['bytes'] // 1024} KB of HTML; Gmail cuts mail off at 102 KB")
    if doc["sheets"]:
        add("look", "email-css", "linked stylesheets are ignored by most mail apps; put styles inline")
    for kind, count in doc["layout"].items():
        add("look", "email-layout", f"{count} elements use {kind}; Outlook for Windows ignores it, so check the fallback")
    if not doc["preheader"]:
        add("look", "email-preheader", "no hidden preview line after the subject")


def _box_of(t, boxes):
    x, y = t["x"] + t["w"] / 2, t["y"] + t["h"] / 2
    for box in boxes:
        if box[0] <= x <= box[0] + box[2] and box[1] <= y <= box[1] + box[3]:
            return box
    return None


def _canvas(seen_page, medium, rules, boxes, add):
    def on(t, box):  # how much of it is on this one. A line that runs into the next canvas belongs to the one most of it is on
        return max(0, min(t["x"] + t["w"], box[0] + box[2]) - max(t["x"], box[0])) * max(0, min(t["y"] + t["h"], box[1] + box[3]) - max(t["y"], box[1]))
    for n, box in enumerate(boxes, 1):
        left, top, w, h = box
        label = f"canvas {n}" if len(boxes) > 1 else ""
        mine = [t for t in seen_page["texts"] if not t["decor"] and on(t, box) and max(boxes, key=lambda b: on(t, b)) is box]
        for t in mine:
            words = f"“{t['text'][:40]}”"
            if t["x"] < left - 1 or t["y"] < top - 1 or t["x"] + t["w"] > left + w + 1 or t["y"] + t["h"] > top + h + 1:
                add("fix", "off-canvas", f"runs past the edge: {words}", label or t["where"])
            elif medium == "social" and w / h < .6 and (
                    t["y"] < top + h * .14 - 1 or t["y"] + t["h"] > top + h * .8 + 1):
                add("fix", "safe-zone", f"sits under the app's own buttons: {words}", label or t["where"])
            elif medium == "print" and min(t["x"] - left, left + w - t["x"] - t["w"],
                                           t["y"] - top, top + h - t["y"] - t["h"]) < min(w, h) * .03:
                add("look", "trim", f"very close to the cut edge: {words}", label or t["where"])
        if not mine:
            continue
        side = min(w, h) if medium == "print" else w
        biggest = max(t["size"] for t in mine)
        if biggest < side * rules["head_share"]:
            add("look", "no-headline", f"largest text is {biggest:.0f}px; "
                f"{side * rules['head_share']:.0f}px or more carries at a distance", label)
        count = sum(len(t["text"].split()) for t in mine)
        if medium == "slides" and count > 60:
            add("look", "wordy-slide", f"{count} words; people read or listen, not both", label)
    _images(seen_page, add)


DEFAULTS = {
    "default-font": "headings are set in a font every generated page uses",
    "violet-gradient": "a blue-to-violet gradient",
    "gradient-text": "gradient-filled text",
    "emoji-icons": "emoji standing in for icons",
    "eyebrow-labels": "a small spaced label above the headings",
    "card-grids": "rows of identical rounded cards",
    "one-radius": "one corner radius on everything",
    "centred": "nearly everything is centred",
    "arrow-links": "arrows stuck on the end of links",
    "number-markers": "01 / 02 / 03 markers",
    "stat-row": "a row of big numbers with small labels",
    "hover-lift": "cards and buttons that float up on hover",
    "scroll-fades": "sections that fade in as you scroll",
    "dot-joins": "facts joined with middle dots",
    "mono-labels": "small labels in a monospace font",
    "cream-serif-clay": "cream background, serif headline, clay accent",
    "black-one-neon": "near-black background with one neon accent",
}


def _defaults(seen_page, hidden, add):
    found = dict(seen_page["defaults"])
    if hidden >= 4:
        found["scroll-fades"] = f"{hidden} blocks start invisible"
    for rule, note in found.items():
        add("default", rule, f"{DEFAULTS[rule]} ({note})")


def print_report(report):
    f = report["facts"]
    print(f"{report['page']}  as {report['medium']}")
    print(f"  fonts    {', '.join(f'{n} {p}%' for n, p in f['fonts'])}")
    print(f"  sizes    {', '.join(f'{s}px×{n}' for s, n in f['sizes'])}")
    print(f"  text     {', '.join(f['inks'])}")
    print(f"  surfaces {', '.join(f['surfaces'])}")
    print(f"  corners  {', '.join(f'{r}×{n}' for r, n in f['radii']) or 'square'}"
          f"   shadows {f['shadows']}   gaps {', '.join(f['gaps'])}")
    return print_findings(report["findings"])


def print_findings(findings):
    titles = {"fix": "FIX", "look": "LOOK (check by eye)", "default": "DEFAULT LOOKS (keep only what the subject asks for)"}
    for level, title in titles.items():
        items = [x for x in findings if x["level"] == level]
        if not items:
            continue
        print(f"\n{title}")
        groups = collections.OrderedDict()
        for x in items:
            groups.setdefault(x["rule"], []).append(x)
        for rule, group in groups.items():
            print(f"  {rule}" + (f"  ×{len(group)}" if len(group) > 1 else ""))
            for x in group[:5]:
                at = f" @{x['width']}" if x["width"] else ""
                print(f"    {x['what']}" + (f"   {x['where']}{at}" if x["where"] else at))
            if len(group) > 5:
                print(f"    … and {len(group) - 5} more (--json lists all)")
    fixes = sum(x["level"] == "fix" for x in findings)
    print(f"\n{'OK: nothing to fix' if not fixes else f'{fixes} to fix'}")
    return 1 if fixes else 0


# ---------------------------------------------------------------- try

ASKS_3D = """(() => {
  const real = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    if (/webgl|webgpu/.test(kind)) { window.eye3d = true; if (%s) return null; }
    return real.call(this, kind, ...rest);
  };
})()"""
WORDS = r"document.body.innerText.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length"


def stamp(browser, png):
    """A picture as small as a stamp, 120 by 75, so grain and tiny shifts don't count when two are compared."""
    tab = Tab(browser, None, 300, 200)
    try:
        flat = tab.js("""(async () => {
          const i = new Image(); i.src = %s; await i.decode();
          const c = document.createElement('canvas'); c.width = 120; c.height = 75;
          const p = c.getContext('2d', { willReadFrequently: true });
          p.imageSmoothingQuality = 'high'; p.drawImage(i, 0, 0, 120, 75);
          return [...p.getImageData(0, 0, 120, 75).data];
        })()""" % json.dumps(data_uri(png)))
    finally:
        tab.close()
    return [tuple(flat[i:i + 3]) for i in range(0, len(flat), 4)]


def apart(a, b):
    """Which spots of one picture aren't the same in the other."""
    return [i for i, (x, y) in enumerate(zip(a, b)) if max(abs(p - q) for p, q in zip(x, y)) > 16]


def differ(a, b):
    return len(apart(a, b)) / len(a)


def try_it(browser, page, out):
    """Use a page the way visitors do and its designer never does."""
    browser.url_for(page)  # fail before writing anything
    out = pathlib.Path(out)
    out.mkdir(parents=True, exist_ok=True)
    stem, findings, seen, files = stem_for(page), [], set(), []

    def add(level, rule, what, where="", width=None):
        if (rule, what) not in seen:
            seen.add((rule, what))
            findings.append({"level": level, "rule": rule, "what": what, "where": where, "width": width})

    def errors(tab, when):
        _events(tab, lambda level, rule, what: add(level, rule, what, when))

    def presses(tab, when, whole):
        for name, top, other in tab.tool(f"covered({'true' if whole else 'false'})"):
            if other:
                add("look", "covered", f"“{other}” is on top of “{name}”, so a press there goes to the wrong one", when)
            else:
                add("fix", "covered", f"{top} is on top of “{name}”, so pressing it does nothing", when)

    def sheet(name, pictures, style):
        files.append(out / f"{stem}-{name}.png")
        compose(browser, "<div style='display:flex;flex-wrap:wrap;gap:20px'>" + "".join(
            f"<div><div style='margin-bottom:6px'>{label}</div><img src='{data_uri(png)}' style='{style}'></div>"
            for label, png in pictures) + "</div>", 1540, files[-1])

    with browser.open(page, 1440, 900, early=ASKS_3D % "false", wait=False) as tab:
        opening = [(f"{s:g} s", tab.at(s)) for s in MOMENTS]
        tab.settle()
        errors(tab, "as it opens")
        needs_3d, words = tab.js("!!window.eye3d"), tab.js(WORDS)
        far, down = tab.js("document.documentElement.scrollHeight - innerHeight"), []
        if far > 80:
            for n in range(POINTS):
                down.append((f"{n / (POINTS - 1):.0%} of the way down", tab.scroll_to(far * n / (POINTS - 1))))
            if differ(stamp(browser, opening[-1][1]), stamp(browser, tab.scroll_to(0))) > .35:
                add("look", "there-and-back", "the first screen looks different once you've been to the end and come back")
            errors(tab, "on the way down")
        presses(tab, "", True)
        _round_by_tab(tab, add)
        errors(tab, "by keyboard")
        if far > 400:
            tab.scroll_to(far / 2)
            tab.refresh()
            y = tab.js("Math.round(scrollY)")
            if y > 40:
                add("look", "refresh", f"refreshed halfway down, it opens {y}px down, past its opening. Right for reading. "
                    "If scrolling tells a story, set history.scrollRestoration = 'manual'")
            errors(tab, "after a refresh halfway down")

    with browser.open(page, 1440, 900, still=True, wait=False) as tab:
        opening.append((f"less motion, {MOMENTS[1]:g} s", tab.at(MOMENTS[1])))
        tab.settle()
        first = tab.shot()
        time.sleep(PAUSE * 2)
        opening.append(("less motion, later", tab.shot()))
        moved = apart(stamp(browser, first), stamp(browser, opening[-1][1]))
        if len(moved) > 90:  # a hundredth of the screen: a clock may tick
            (x, y), _ = collections.Counter((i % 120 // 10, i // 120 // 10) for i in moved).most_common(1)[0]
            add("fix", "moves-anyway", f"{len(moved) / 9000:.0%} of the screen keeps moving for someone who asked for less motion, "
                f"most of it around {x * 120 + 60}, {min(y * 120 + 60, 870)}")
        errors(tab, "with less motion")

    if needs_3d:
        with browser.open(page, 1440, 900, early=ASKS_3D % "true", wait=False) as tab:
            opening.append(("without 3D", tab.at(MOMENTS[-1])))
            tab.settle()
            errors(tab, "without 3D")
        left = stamp(browser, opening[-1][1])
        ground = collections.Counter(left).most_common(1)[0][0]
        if differ(left, [ground] * len(left)) < .01:
            add("fix", "blank-without-3d", "nothing is left on the first screen when a computer can't draw 3D")

    with browser.open(page, 1440, 900, scripts=False) as tab:
        opening.append(("without scripts", tab.shot()))
        left = tab.js(WORDS)
        if words > 7 and left < words / 2:
            add("look", "no-script", f"{left} of {words} words are there when the scripts don't load")

    with browser.open(page, 390, 844, touch=True) as tab:
        presses(tab, "on a phone", True)
        errors(tab, "on a phone")

    views = []
    for width, height in WINDOWS:
        with browser.open(page, width, height, still=True, touch=min(width, height) < 500) as tab:
            views.append((f"{width} × {height}", tab.shot()))
            wide = tab.js("document.documentElement.scrollWidth")
            if wide > width + 1:
                add("fix", "sideways-scroll", f"the page is {wide}px wide in a {width}×{height} window")
            presses(tab, f"in a {width}×{height} window", False)
            errors(tab, f"in a {width}×{height} window")

    sheet("opening", opening, "width:480px")
    if down:
        sheet("scroll", down, "width:356px")
    sheet("windows", views, "height:300px")
    findings.sort(key=lambda f: (ORDER[f["level"]], f["rule"]))
    return {"page": page, "findings": findings, "files": [str(f) for f in files]}


def _round_by_tab(tab, add):
    """Press Tab all the way round, and see what it reaches and whether anyone could follow it."""
    tab.js("scrollTo({top: 0, behavior: 'instant'}); document.activeElement && document.activeElement.blur()")
    things = tab.tool("remember()")
    reached, same = set(), 0
    for _ in range(min(240, len(things) + 40)):
        tab.press("Tab", 9)
        spot = tab.tool("focused()")
        if spot and not spot["seen"]:  # it may still be sliding into view
            time.sleep(.3)
            spot = tab.tool("focused()")
        if not spot:
            break
        same = same + 1 if spot["same"] else 0
        if same == 10:  # a date field keeps the key for a few presses, and nothing keeps it for ten
            add("fix", "keyboard-trap", f"Tab can't leave “{spot['name']}”", spot["where"])
            return
        if not spot["seen"]:
            add("fix", "focus-out-of-sight", f"Tab lands on “{spot['name']}”, and nobody can see it", spot["where"])
        reached.add(spot["n"])
    links = {things[n]["href"] for n in reached if n >= 0 and things[n]["href"]}
    for n, thing in enumerate(things):
        if n not in reached and not thing["arrows"] and thing["href"] not in links:
            add("fix", "mouse-only", f"“{thing['name']}” can be pressed, but Tab never gets to it", thing["where"])


def print_tried(report):
    print(report["page"])
    code = print_findings(report["findings"])
    print("\nNow look at these. The lists above can't see whether it's any good:")
    says = {"opening": "it starts at once, and ends on a picture that says everything. With less motion, that picture is there from the start",
            "scroll": "every stop on the way down is worth stopping at, and nothing jumps",
            "windows": "the main thing to press is in sight in all seven, and nothing runs into anything"}
    for file in report["files"]:
        print(f"  {file}\n    {says[file.rsplit('-', 1)[1][:-4]]}")
    return code


# ---------------------------------------------------------------- same

DIFFER = """(async () => {
  const load = async s => { const i = new Image(); i.src = s; await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); return { c, g, w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data } }
  const [a, b] = await Promise.all([%s, %s].map(load)), boxes = %s, least = %d, draw = %s, { w, h } = a; if (b.w !== w || b.h !== h) return { sizes: [w, h, b.w, b.h] }
  const parts = boxes.map(() => ({ n: 0, most: 0 })), cell = Math.max(8, Math.ceil(Math.max(w, h) / 120)), cols = Math.ceil(w / cell), rows = Math.ceil(h / cell), grid = new Map(), red = draw && b.g.getImageData(0, 0, w, h); let most = 0, all = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, v = Math.max(Math.abs(a.d[i] - b.d[i]), Math.abs(a.d[i + 1] - b.d[i + 1]), Math.abs(a.d[i + 2] - b.d[i + 2]), Math.abs(a.d[i + 3] - b.d[i + 3])), on = v > least
    if (v) { most = Math.max(most, v); boxes.forEach(([p, q, r, s], k) => { if (x >= p && y >= q && x < p + r && y < q + s) { parts[k].most = Math.max(parts[k].most, v); if (on) parts[k].n++ } }) }
    if (red) { const g = on ? 0 : .25 * (.3 * b.d[i] + .59 * b.d[i + 1] + .11 * b.d[i + 2]) + 170; red.data[i] = on ? 230 : g; red.data[i + 1] = on ? 20 : g; red.data[i + 2] = on ? 60 : g; red.data[i + 3] = 255 }
    if (on) { all++; const k = (y / cell | 0) * cols + (x / cell | 0), c = grid.get(k); if (c) { c[0] = Math.min(c[0], x); c[1] = Math.min(c[1], y); c[2] = Math.max(c[2], x + 1); c[3] = Math.max(c[3], y + 1); c[4]++ } else grid.set(k, [x, y, x + 1, y + 1, 1]) }
  }
  const places = []; for (const first of [...grid.keys()]) if (grid.has(first)) {        // spots that touch are one place
    const todo = [first], p = [...grid.get(first)]; grid.delete(first)
    while (todo.length) { const k = todo.pop(), x = k %% cols, y = k / cols | 0; for (let j = y - 1; j <= y + 1; j++) for (let i = x - 1; i <= x + 1; i++) { const q = j * cols + i, c = i >= 0 && i < cols && grid.get(q); if (!c) continue; grid.delete(q); todo.push(q); p[0] = Math.min(p[0], c[0]); p[1] = Math.min(p[1], c[1]); p[2] = Math.max(p[2], c[2]); p[3] = Math.max(p[3], c[3]); p[4] += c[4] } }
    if (p[4] > 3) places.push(p)
  }
  let png = null; if (red) { b.g.putImageData(red, 0, 0); b.g.lineWidth = Math.max(2, w / 500); boxes.forEach((q, k) => { b.g.strokeStyle = parts[k].n > 3 ? '#e6143c' : '#0a8f4f'; b.g.strokeRect(...q) }); png = b.c.toDataURL('image/png').slice(22) }
  return { size: [w, h], parts, most, changed: all / w / h, places: places.sort((p, q) => q[4] - p[4]).map(p => [p[0], p[1], p[2] - p[0], p[3] - p[1]]), png }
})()"""


def picture_uri(path):
    path = pathlib.Path(path).expanduser()
    if not path.is_file():
        raise EyeError(f"Can't find {path}")
    kind = {".jpg": "jpeg", ".jpeg": "jpeg", ".webp": "webp"}.get(path.suffix.lower(), "png")
    return f"data:image/{kind};base64," + base64.b64encode(path.read_bytes()).decode()


def same(browser, before, after, boxes=(), out=None):
    """What's different between two pictures, and whether the parts that were settled stayed as they were."""
    pair, boxes = [json.dumps(picture_uri(p)) for p in (before, after)], [list(b) for b in boxes]
    tab = Tab(browser, None, 300, 200)
    try:
        found = tab.js(DIFFER % (*pair, json.dumps(boxes), SAME, "true" if out else "false"))
    finally:
        tab.close()
    if "sizes" in found:
        w, h, w2, h2 = found["sizes"]
        raise EyeError(f"They're {w} x {h} and {w2} x {h2}. Save both at the same size first")
    w, h = found["size"]
    for x, y, bw, bh in boxes:
        if x < 0 or y < 0 or bw < 1 or bh < 1 or x + bw > w or y + bh > h:
            raise EyeError(f"The box {x},{y},{bw},{bh} isn't all on the picture, which is {w} x {h}")
    if out:
        pathlib.Path(out).write_bytes(base64.b64decode(found["png"]))
    return {"size": found["size"], "most": found["most"], "changed": found["changed"], "places": found["places"],
            "parts": [{"box": box, "same": p["n"] <= 3, "changed": p["n"] / (box[2] * box[3]), "most": p["most"]} for box, p in zip(boxes, found["parts"])]}


def print_same(report):
    for part in report["parts"]:
        box = ",".join(map(str, part["box"]))
        print(f"same {box}" if part["same"] else f"CHANGED {box}  {max(.1, part['changed'] * 100):.1f}% of it")
    if not report["places"]:
        print(f"Nothing else is different, or only by a shade nobody could see ({report['most']} of 255)" if report["parts"]
              else f"The two are the same, or only a shade nobody could see apart ({report['most']} of 255)")
    else:
        print(f"{report['changed'] * 100:.1f}% of the picture is different, in {len(report['places'])} place{'s' * (len(report['places']) > 1)}:")
        for place in report["places"][:12]:
            print("  " + ",".join(map(str, place)))
        if len(report["places"]) > 12:
            print(f"  … and {len(report['places']) - 12} smaller ones")
    return 0 if all(p["same"] for p in report["parts"]) else 1


# ---------------------------------------------------------------- boards

def boards(browser, pictures, out, cover=None, page="#ffffff"):
    """A portfolio page the way people meet it: one window at a time, or on a phone, after they've seen the cover."""
    (win_w, win_h), shown, phone = PORTFOLIO["window"], PORTFOLIO["shown"], PORTFOLIO["phone"]
    urls, out = [browser.url_for(p) for p in pictures], pathlib.Path(out)
    cover_url = browser.url_for(cover) if cover else None
    tab = Tab(browser, None, 300, 200)
    try:                                   # how big each one is, and what colour it is round its edge
        frame = tab.call("Page.getFrameTree")["frameTree"]["frame"]["id"]
        tab.call("Page.setDocumentContent", {"frameId": frame, "html": "<!doctype html><body style='margin:0'>" + "".join(f"<img src='{u}' style='display:block'>" for u in urls + [cover_url] * bool(cover))})
        sizes = tab.js("Promise.all([...document.images].map(i => i.decode().then(() => [i.naturalWidth, i.naturalHeight], () => null)))")
        for path, size in zip([*pictures, cover], sizes):
            if not size:
                raise EyeError(f"{path} won't open as a picture")
        tab.js("document.querySelectorAll('img').forEach(i => { i.style.width = '240px'; i.style.height = '150px' })")
        edges = []
        for i in range(len(urls)):
            spots = stamp(browser, tab.shot(clip=(0, i * 150, 240, 150)))
            rim = [c for n, c in enumerate(spots) if n % 120 in (1, 2, 117, 118) or n // 120 in (1, 2, 72, 73)]
            edges.append(tuple(sorted(c[k] for c in rim)[len(rim) // 2] for k in range(3)))
    finally:
        tab.close()
    findings, names = [], [pathlib.Path(p).stem for p in pictures]

    def add(level, rule, what, where=""):
        findings.append({"level": level, "rule": rule, "what": what, "where": where, "width": None})
    heights = [round(shown * h / w) for w, h in sizes[:len(urls)]]
    for i, (name, tall) in enumerate(zip(names, heights)):
        room = win_h - (PORTFOLIO["first"] if i == 0 else 0)
        if tall > win_h:
            add("fix", "fit", f"{tall}px tall where a laptop shows {win_h}: nobody sees all of it at once", name)
        elif tall > room:
            add("look", "first", f"the site's own bar takes {PORTFOLIO['first']}px, so the foot of this one starts out of sight", name)
        if sizes[i][0] < 2 * shown:
            add("look", "soft", f"{sizes[i][0]}px wide. Sharp screens want {2 * shown} or more", name)
        if i and math.dist(edges[i], edges[i - 1]) < 60:
            add("look", "alike", "the same colour as the one above it, so two boards read as one", name)
    windows = (sum(heights) + PORTFOLIO["first"]) / win_h
    if windows > PORTFOLIO["windows"]:
        add("look", "long", f"{len(urls)} boards, {windows:.0f} windows of scrolling. Most people leave before that: say it in fewer")
    if cover:
        w, h = sizes[-1]
        if not 1.2 <= w / h <= 1.4:
            add("look", "cover", f"{w} x {h}. Covers are about 4 wide and 3 high, so this one gets cropped")
        if w < 2 * PORTFOLIO["covers"][0]:
            add("look", "cover", f"{w}px wide. Sharp screens want {2 * PORTFOLIO['covers'][0]} or more")

    out.mkdir(parents=True, exist_ok=True)
    half, files = .5, []

    def window(i):
        tall, top = heights[i], PORTFOLIO["first"] if i == 0 else max(0, (win_h - heights[i]) / 2)
        cut = max(0, tall + top - win_h)
        bar = f"<div style='height:{68 * half}px;background:#fff;border-bottom:1px solid #ddd'></div>" if i == 0 else ""
        end = f"<div style='position:absolute;left:0;right:0;bottom:0;border-bottom:6px dashed #e6143c;text-align:right;color:#e6143c;padding:4px 12px;background:#fffc'>{cut:.0f}px more, out of sight</div>" if cut else ""
        return (f"<div><div style='margin-bottom:8px'>{names[i]}</div><div style='position:relative;width:{win_w * half}px;height:{win_h * half}px;overflow:hidden;background:{page}'>{bar}"
                f"<img src='{urls[i]}' style='position:absolute;left:{(win_w - shown) / 2 * half}px;top:{top * half}px;width:{shown * half}px'>{end}</div></div>")
    compose(browser, f"<div style='display:grid;grid-template-columns:repeat(2,{win_w * half}px);gap:24px 16px'>{''.join(map(window, range(len(urls))))}</div>", int(win_w * half * 2 + 48), out / "laptop.png")
    files.append(str(out / "laptop.png"))
    columns = max(1, math.ceil(sum(phone * h / w for w, h in sizes[:len(urls)]) / 1500))
    compose(browser, f"<div style='columns:{columns} {phone}px;column-gap:16px;width:{columns * phone + (columns - 1) * 16}px'>" + "".join(f"<img src='{u}' style='width:{phone}px;margin-bottom:8px;break-inside:avoid'>" for u in urls) + "</div>",
            columns * phone + (columns - 1) * 16 + 32, out / "phone.png")
    files.append(str(out / "phone.png"))
    if cover:
        rows = "".join("<div style='display:flex;gap:12px;margin-bottom:20px'>" + "".join(
            f"<div style='width:{w}px;height:{round(w * 158 / 202)}px;overflow:hidden;background:{colour}'>" + (f"<img src='{cover_url}' style='width:100%;height:100%;object-fit:cover'>" if n == 1 else "") + "</div>"
            for n, colour in enumerate(("#c9c4ba", "#fff", "#3a4048"))) + "</div>" for w in PORTFOLIO["covers"])
        compose(browser, f"<div style='background:#fff;padding:16px 16px 1px'>{rows}</div>", 3 * PORTFOLIO["covers"][0] + 24 + 64, out / "cover.png")
        files.append(str(out / "cover.png"))
    return {"findings": findings, "files": files, "windows": windows}


def print_boards(report):
    print(f"{report['windows']:.1f} windows of scrolling on a laptop")
    code = print_findings(report["findings"])
    says = {"laptop": "each one can be taken in at a glance, and no two show the same thing in the same way",
            "phone": "you can read every caption at this size", "cover": "you can tell what it is at the smallest size, next to others"}
    print("\nNow look at these. The list above can't see whether it's any good:")
    for file in report["files"]:
        print(f"  {file}\n    {says[pathlib.Path(file).stem]}")
    return code


# ---------------------------------------------------------------- keep

def inventory(browser, page):
    with browser.open(page, 1440, 900) as tab:
        tab.scroll_through()
        found = tab.tool("inventory()")
    found["page"] = str(page)
    return found


def squash(text):
    """Letters, digits and money signs only, so layout and punctuation don't count."""
    return "".join(c for c in unicodedata.normalize("NFKC", text).casefold()
                   if c.isalnum() or c == "%" or unicodedata.category(c) == "Sc")


BREAK = "\x1f"  # marks a space or the end of a piece of text


def haystack(texts):
    return BREAK.join(squash(word) for text in texts for word in text.split())


def _contains(hay, needle):
    """Is it there, even if the page now splits it differently? 140 isn't in 1400."""
    start = r"(?<!\d)" if needle[0].isdigit() else ""
    end = r"(?!\d)" if needle[-1].isdigit() else ""
    return re.search(start + f"{BREAK}*".join(map(re.escape, needle)) + end, hay) is not None


def compare_inventory(before, after, allow=()):
    lost, allowed = [], {squash(a) for a in allow}
    hay = haystack(after["texts"] + after["hints"])
    for text in before["texts"] + before["hints"]:
        needle = squash(text)
        if needle and needle not in allowed and not _contains(hay, needle):
            lost.append({"kind": "text", "what": text})

    def gone(kind, key, show):
        have = [json.dumps(x, sort_keys=True) for x in after[key]]
        for item in before[key]:
            wanted = json.dumps(item, sort_keys=True)
            if wanted in have:
                continue
            lost.append({"kind": kind, "what": show(item)})
            have.append(wanted)

    gone("link", "links", lambda x: x)
    gone("form", "forms", lambda x: f"{x['method']} {x['action']}")
    gone("field", "fields", lambda x: f"{x['name']} ({x['type']}{', required' if x['required'] else ''}"
         f"{', options ' + '/'.join(x['options']) if x['options'] else ''}) in form {x['form']}")
    gone("data", "data", lambda x: x)
    gone("anchor", "anchors", lambda x: f"#{x}")
    gone("image", "images", lambda x: x)
    gone("script", "scripts", lambda x: x)
    for name, value in before["meta"].items():
        if after["meta"].get(name) != value and squash(value) not in allowed:
            lost.append({"kind": "meta", "what": f"{name}: “{value}” is now “{after['meta'].get(name, 'missing')}”"})
    old = haystack(before["texts"] + before["hints"])
    added = []
    for text in after["texts"] + after["hints"]:
        needle = squash(text)
        if needle and not _contains(old, needle) and text not in added \
                and (len(text.split()) > 1 or any(c.isdigit() for c in text)):
            added.append(text)
    ids = [i for i in before["ids"] if i not in after["ids"]]
    return {"lost": lost, "added": added, "ids": ids}


def print_kept(result):
    for item in result["lost"]:
        print(f"LOST {item['kind']}: {item['what']}")
    if result["ids"]:
        print("Ids that are gone (does any script or stylesheet still use them?): " + ", ".join(result["ids"]))
    if result["added"]:
        print("New words. Each needs a source, or to be interface wording only:")
        for text in result["added"]:
            print(f"  + {text}")
    print(f"{len(result['lost'])} lost" if result["lost"] else "OK: nothing lost")
    return 1 if result["lost"] else 0


# ---------------------------------------------------------------- compare

def compare(browser, before, after, out):
    before, after = pathlib.Path(before), pathlib.Path(after)
    names = sorted({p.name for p in before.glob("*.png")} & {p.name for p in after.glob("*.png")})
    names = [n for n in names if re.search(r"-(top|overview|canvas-\d+)\.png$", n)]
    if not names:
        raise EyeError(f"No matching pictures in {before} and {after}. Run look on both with the same widths.")

    # One sheet that fits on a screen: first screens side by side, then phones and whole pages underneath.
    pages = {}
    for name in names:
        stem, width, kind = re.match(r"(.+?)-(\d+|canvas)-(top|overview|\d+)\.png$", name).groups()
        pages.setdefault(stem, []).append((0 if width == "canvas" else int(width), kind, name))

    def picture(folder, name, label, wide, tall, half=False):
        data = (folder / name).read_bytes()
        w, h = struct.unpack(">II", data[16:24])
        w = w / 2 if half else w  # an overview's right half is the blurred copy
        scale = min(wide / w, tall / h)
        return (f"<div><div style='margin-bottom:8px'>{label}</div><div style='width:{w * scale:.0f}px;overflow:hidden'>"
                f"<img src='{data_uri(data)}' style='display:block;height:{h * scale:.0f}px'></div></div>")

    html = ""
    for items in pages.values():
        items.sort(key=lambda i: (-i[0], i[1]))
        widest = items[0][0]
        rows = [[], []]
        for width, kind, name in items:
            if kind == "top" and width == widest:
                rows[0].append((name, 792, 900, False))
            elif width in (0, min(i[0] for i in items)) or width == widest:
                rows[1].append((name, 280 if kind == "overview" else 310, 1000, kind == "overview"))
        rows[1].sort(key=lambda r: r[3])  # screens before whole pages
        for row in rows:
            cells = "".join(f"<div style='display:flex;gap:20px;align-items:flex-start'>{picture(before, name, 'Before', wide, tall, half)}"
                            f"{picture(after, name, 'After', wide, tall, half)}</div>" for name, wide, tall, half in row)
            if cells:
                html += f"<div style='display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start;margin-bottom:24px'>{cells}</div>"
    compose(browser, html, 1640, out)


# ---------------------------------------------------------------- command line

def _size(text):
    found = re.fullmatch(r"(\d+)[x×](\d+)", text.strip().lower())
    if not found:
        raise argparse.ArgumentTypeError("write a size like 1080x1350")
    return int(found.group(1)), int(found.group(2))


def _widths(text):
    try:
        return [int(w) for w in text.split(",")]
    except ValueError:
        raise argparse.ArgumentTypeError("write widths like 1440,820,390")


def _box(text):
    try:
        x, y, w, h = (round(float(v)) for v in text.split(","))
        return x, y, w, h
    except ValueError:
        raise argparse.ArgumentTypeError("write a box like 120,80,400,300: left, top, width, height")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    p = sub.add_parser("look")
    p.add_argument("pages", nargs="+")
    p.add_argument("--out", required=True)
    p.add_argument("--widths", type=_widths)
    p.add_argument("--size", type=_size)
    p.add_argument("--dark", action="store_true", help="as a visitor with dark mode on")
    p.add_argument("--still", action="store_true", help="as a visitor who asked for less motion")
    p.add_argument("--no-images", action="store_true", help="with pictures blocked, as many mail apps do")
    p = sub.add_parser("measure")
    p.add_argument("page")
    p.add_argument("--medium", required=True)
    p.add_argument("--widths", type=_widths)
    p.add_argument("--size", type=_size)
    p.add_argument("--dark", action="store_true", help="as a visitor with dark mode on")
    p.add_argument("--json", action="store_true")
    p = sub.add_parser("try")
    p.add_argument("page")
    p.add_argument("--out", required=True)
    keep = sub.add_parser("keep").add_subparsers(dest="action", required=True)
    p = keep.add_parser("save")
    p.add_argument("page")
    p.add_argument("file")
    p = keep.add_parser("check")
    p.add_argument("file")
    p.add_argument("page")
    p.add_argument("--allow", action="append", default=[], help="old text you meant to change; repeatable")
    p = sub.add_parser("compare")
    p.add_argument("before")
    p.add_argument("after")
    p.add_argument("--out", required=True)
    p = sub.add_parser("same")
    p.add_argument("before")
    p.add_argument("after")
    p.add_argument("--box", action="append", type=_box, default=[], help="a part that had to stay the same: left,top,width,height; repeatable")
    p.add_argument("--out", help="save a picture that shows where")
    p = sub.add_parser("boards")
    p.add_argument("pictures", nargs="+")
    p.add_argument("--out", required=True)
    p.add_argument("--cover")
    p.add_argument("--page", default="#ffffff", help="the page's own background")
    for command in (sub.choices["look"], sub.choices["measure"], *keep.choices.values()):
        command.add_argument("--do", help="JavaScript to run first, to reach a state behind a click; await works")
    args = parser.parse_args(argv)
    try:
        with Browser(getattr(args, "do", None)) as browser:
            if args.command == "look":
                files = look(browser, args.pages, args.out, args.widths, args.size,
                             args.dark, args.still, args.no_images)
                print("\n".join(files))
                return 0
            if args.command == "measure":
                report = measure(browser, args.page, args.medium, args.widths, args.size, args.dark)
                if args.json:
                    print(json.dumps(report, indent=1, ensure_ascii=False))
                    return 1 if any(f["level"] == "fix" for f in report["findings"]) else 0
                return print_report(report)
            if args.command == "try":
                return print_tried(try_it(browser, args.page, args.out))
            if args.command == "same":
                return print_same(same(browser, args.before, args.after, args.box, args.out))
            if args.command == "boards":
                return print_boards(boards(browser, args.pictures, args.out, args.cover, args.page))
            if args.command == "compare":
                compare(browser, args.before, args.after, args.out)
                print(args.out)
                return 0
            if args.action == "save":
                found = inventory(browser, args.page)
                pathlib.Path(args.file).write_text(json.dumps(found, indent=1, ensure_ascii=False), encoding="utf-8")
                print(f"Saved {len(found['texts'])} pieces of text, {len(found['links'])} links and "
                      f"{len(found['fields'])} form fields to {args.file}")
                return 0
            try:
                before = json.loads(pathlib.Path(args.file).read_text(encoding="utf-8"))
            except (OSError, ValueError) as error:
                raise EyeError(f"Can't read {args.file}: {error}")
            return print_kept(compare_inventory(before, inventory(browser, args.page), args.allow))
    except EyeError as error:
        print(f"eye: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
