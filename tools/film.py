"""film.py: turn still pictures into one moving WebP, which plays in a README.

  python3 tools/film.py FRAME.jpg [FRAME.jpg ...] --out film.webp [--width 1000] [--ms 58] [--quality .5] [--last .8] [--loops 1]

Frames play in the order given. Keep the whole thing under five seconds, or give readers a way
to stop it. --loops 0 never stops. --last is the quality of the final frame, the one that
stays on screen. Chrome squeezes each frame; this packs them into one file.
"""
import argparse
import base64
import json
import pathlib
import struct
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "skill" / "medium-first-design" / "scripts"))
from eye import Browser, Tab  # noqa: E402

SQUEEZE = """async (src, width, quality) => {
  const img = await createImageBitmap(await (await fetch(src)).blob()), w = width - width % 2, h = Math.round(img.height * w / img.width / 2) * 2
  const small = await createImageBitmap(img, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' })
  const c = new OffscreenCanvas(w, h); c.getContext('2d', { alpha: false }).drawImage(small, 0, 0)
  const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality })).arrayBuffer())
  let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768))
  return { w, h, data: btoa(s) }
}"""

READ = """(async () => {
  const d = new ImageDecoder({ type: 'image/webp', data: await (await fetch(location.href)).arrayBuffer() }); await d.completed; await d.tracks.ready
  const n = d.tracks.selectedTrack.frameCount, last = (await d.decode({ frameIndex: n - 1 })).image; return [n, last.displayWidth, last.displayHeight]
})()"""


def chunk(name, body):
    return name + struct.pack("<I", len(body)) + body + b"\0" * (len(body) % 2)


def picture(webp):
    """The compressed picture inside a still WebP, without its wrapping."""
    at, kept = 12, b""
    while at < len(webp):
        name, size = webp[at:at + 4], struct.unpack("<I", webp[at + 4:at + 8])[0]
        if name in (b"ALPH", b"VP8 ", b"VP8L"):
            kept += chunk(name, webp[at + 8:at + 8 + size])
        at += 8 + size + size % 2
    return kept


def pack(frames, w, h, ms, loops):
    three = lambda n: struct.pack("<I", n)[:3]  # noqa: E731
    body = chunk(b"VP8X", b"\x02\0\0\0" + three(w - 1) + three(h - 1)) + chunk(b"ANIM", struct.pack("<IH", 0, loops))
    for still in frames:
        body += chunk(b"ANMF", three(0) * 2 + three(w - 1) + three(h - 1) + three(ms) + b"\x02" + picture(still))
    return b"RIFF" + struct.pack("<I", len(body) + 4) + b"WEBP" + body


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("frame", nargs="+")
    p.add_argument("--out", required=True)
    p.add_argument("--width", type=int, default=1000)
    p.add_argument("--ms", type=int, default=58)
    p.add_argument("--quality", type=float, default=.5)
    p.add_argument("--last", type=float, default=.8)
    p.add_argument("--loops", type=int, default=1)
    a = p.parse_args()
    stills = []
    with Browser() as browser:
        tab = Tab(browser, None, 400, 300)
        for at in range(0, len(a.frame), 6):
            some = [f"data:image/{'png' if n.lower().endswith('png') else 'jpeg'};base64,{base64.b64encode(pathlib.Path(n).read_bytes()).decode()}"
                    for n in a.frame[at:at + 6]]
            end = at + len(some) == len(a.frame)
            got = tab.js(f"Promise.all({json.dumps(some)}.map((src, i, all) => ({SQUEEZE})(src, {a.width}, {json.dumps(end)} && i === all.length - 1 ? {a.last} : {a.quality})))")
            stills += [base64.b64decode(g["data"]) for g in got]
        w, h = got[0]["w"], got[0]["h"]
        film = pack(stills, w, h, a.ms, a.loops)
        pathlib.Path(a.out).write_bytes(film)
        # Ask the browser to read it back, so a broken file never gets any further
        with Tab(browser, browser.url_for(a.out), 400, 300) as reader:
            seen = reader.js(READ)
    if seen != [len(stills), w, h]:
        sys.exit(f"film.py: the browser read back {seen}, not {len(stills)} frames")
    print(f"{a.out}  {seen[0]} frames, {seen[1]} x {seen[2]}, {seen[0] * a.ms / 1000:.1f} s, {len(film) / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
