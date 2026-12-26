#!/usr/bin/env python3
"""relief.py: turn heights into a photograph, lit by the real sun.

  relief.py SCENE.js [MORE.js ...] --out picture.jpg
            [--view x,y,w,h] [--scale 2] [--samples 64] [--detail 3]
            [--set hour=9] [--each hour=7,9,12]

SCENE.js paints heights with r.raise(path, height); see the top of relief.js.
Several files are read one after the other, so shared shapes can live in their
own file. --set gives the scene a value (r.set.hour); --each takes one picture
per value, and --out then needs that name in braces: day-{hour}.jpg

A 1440 x 900 page at --scale 2 takes from ten seconds to a minute. Try ideas at
--scale 1 --samples 24. --out can end in .jpg, .png or .webp. Needs Python 3.8+
and Chrome, Chromium, Edge or Brave. Exit codes: 0 fine, 2 couldn't run.
"""
import argparse
import base64
import json
import pathlib
import sys
import time

from eye import HERE, Browser, EyeError, Tab

KINDS = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}


def value(text):
    try:
        return json.loads(text)
    except ValueError:
        return text


def pair(text):
    name, sep, rest = text.partition("=")
    if not sep or not name:
        raise argparse.ArgumentTypeError(f'"{text}" should look like name=value')
    return name, rest


def shoot(tab, source, options, tell=None):
    """Run one scene and return its result: {cols, rows, data} or {cols, rows, values}."""
    tab.js(f"window.relief.start({json.dumps(source)}, {json.dumps(options)})")
    said = ""
    while True:
        state = tab.js("(({step, done, error, result}) => ({step, done, error, ready: !!result}))(window.reliefState)")
        if state.get("error"):
            raise EyeError(state["error"])
        if state["ready"]:
            return tab.js("(() => { const r = window.reliefState.result; window.reliefState = null; return r })()")
        line = f"{state['step']} {state['done']:.0%}" if state["done"] else state["step"]
        if tell and line != said:
            tell(line)
            said = line
        time.sleep(.15)


def studio(browser):
    """A blank page with the renderer in it."""
    tab = Tab(browser, None, 800, 600)
    code = "\n".join((HERE / n).read_text(encoding="utf-8") for n in ("draw.js", "relief.js"))
    tab.js(f"(() => {{ {code}\n window.relief = makeRelief(draw) }})()")
    return tab


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("scene", nargs="+")
    p.add_argument("--out", required=True)
    p.add_argument("--view", help="x,y,w,h in design pixels")
    p.add_argument("--scale", type=float, default=2)
    p.add_argument("--samples", type=int, default=64)
    p.add_argument("--detail", type=float, default=3)
    p.add_argument("--quality", type=float, default=.92)
    p.add_argument("--set", type=pair, action="append", default=[], metavar="NAME=VALUE")
    p.add_argument("--each", type=pair, metavar="NAME=A,B,C")
    a = p.parse_args(argv)
    try:
        kind = KINDS.get(pathlib.Path(a.out).suffix.lower())
        if not kind:
            raise EyeError("--out should end in .jpg, .png or .webp")
        for name in a.scene:
            if not pathlib.Path(name).is_file():
                raise EyeError(f"Can't find {name}")
        source = "\n".join(pathlib.Path(n).read_text(encoding="utf-8") for n in a.scene)
        options = {"scale": a.scale, "samples": a.samples, "detail": a.detail, "type": kind, "quality": a.quality,
                   "set": {k: value(v) for k, v in a.set}}
        if a.view:
            options["view"] = [float(v) for v in a.view.split(",")]
            if len(options["view"]) != 4:
                raise EyeError("--view needs four numbers: x,y,w,h")
        runs = [(a.out, options)]
        if a.each:
            name, values = a.each
            if "{" + name + "}" not in a.out:
                raise EyeError(f"--out needs {{{name}}} in it, so the pictures don't overwrite each other")
            runs = [(a.out.replace("{" + name + "}", v), {**options, "set": {**options["set"], name: value(v)}})
                    for v in values.split(",")]
        tell = (lambda s: print(f"\r  {s:<40}", end="", file=sys.stderr, flush=True)) if sys.stderr.isatty() else None
        browser = None
        try:
            for out, opts in runs:
                began = time.time()
                for attempt in (1, 2):
                    if browser is None:
                        browser = Browser(gpu=True)
                        tab = studio(browser)
                    try:
                        shot = shoot(tab, source, opts, tell)
                        break
                    except (EyeError, OSError) as error:
                        # A busy graphics card can take Chrome down with it. Once is bad luck, twice is a fault.
                        if attempt == 2 or "Chrome closed" not in str(error) and not isinstance(error, OSError):
                            raise EyeError(str(error))
                        browser.close()
                        browser = None
                path = pathlib.Path(out)
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(base64.b64decode(shot["data"]))
                print(f"{out}  {shot['cols']} x {shot['rows']}, {path.stat().st_size / 1e6:.1f} MB, {time.time() - began:.0f} s")
        finally:
            if browser:
                browser.close()
        return 0
    except EyeError as error:
        print(f"relief.py: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
