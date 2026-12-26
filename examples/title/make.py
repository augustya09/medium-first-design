"""make.py: the title at the top of the repository's page, as four see-through pictures.

  python3 make.py [folder]

title.js stands the letters up under a lamp. This keeps the shade and throws the rest away, so
the letters and the paper around them are whatever page the picture is put on. For dark mode it
turns the same shade into light, brightest beside the letters and dying down as it travels.
"""
import base64
import json
import pathlib
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
SCRIPTS = HERE.parents[1] / "skill" / "medium-first-design" / "scripts"
sys.path.insert(0, str(SCRIPTS))
from eye import Browser, Tab  # noqa: E402

CUT = r"""
async (src, scene, shape, scale) => {
  const img = await createImageBitmap(await (await fetch(src)).blob()), w = img.width, h = img.height, N = w * h
  const canvas = () => { const c = new OffscreenCanvas(w, h); return [c, c.getContext('2d', { willReadFrequently: true })] }
  const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, enc = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055
  const clamp = v => Math.min(1, Math.max(0, v))

  // Run the scene once more with a stand-in, only to learn where the letters are
  const paths = [], r = new Proxy({ set: { shape } }, { get: (o, k) => k in o ? o[k] : (...a) => { if (k === 'raise') paths.push(a[0]); if (k === 'sun') o.lamp = a[0]; if (k === 'raise') o.tall = a[1]; return r }, set: () => true })
  new Function('r', 'draw', scene)(r, draw)
  const [, mx] = canvas(); mx.scale(scale, scale); for (const p of paths) mx.fill(new Path2D(p))
  const letters = Float32Array.from({ length: N }, ((m) => (_, i) => m[i * 4 + 3] / 255)(mx.getImageData(0, 0, w, h).data))

  // How bright each point is beside open ground in the bottom left corner
  const [, x] = canvas(); x.drawImage(img, 0, 0)
  const d = x.getImageData(0, 0, w, h).data, L = Float32Array.from({ length: 256 }, (_, i) => lin(i / 255)), open = [0, 0, 0]
  for (let j = h - 12; j < h; j++) for (let i = 0; i < 24; i++) for (let k = 0; k < 3; k++) open[k] += L[d[(j * w + i) * 4 + k]] / 288
  // Smooth the grain out, without letting the letters bleed into the shade
  const R = Math.round(scale * 2), G = Float32Array.from({ length: R * 2 + 1 }, (_, i) => Math.exp(-((i - R) ** 2) / (2 * (scale * .8) ** 2)))
  const blur = src => { const mid = new Float32Array(N), out = new Float32Array(N)
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let s = 0; for (let q = -R; q <= R; q++) s += G[q + R] * src[j * w + Math.min(w - 1, Math.max(0, i + q))]; mid[j * w + i] = s }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let s = 0; for (let q = -R; q <= R; q++) s += G[q + R] * mid[Math.min(h - 1, Math.max(0, j + q)) * w + i]; out[j * w + i] = s }
    return out }
  const free = Float32Array.from(letters, m => m > 0 ? 0 : 1), weight = blur(free)
  const lit = [0, 1, 2].map(k => { const b = blur(Float32Array.from({ length: N }, (_, i) => free[i] * L[d[i * 4 + k]] / open[k])); return b.map((v, i) => weight[i] > 1e-4 ? v / weight[i] : 1) })

  // How far each point is from the letter that shades it
  const az = r.lamp.azimuth * Math.PI / 180, dx = -Math.sin(az), dy = Math.cos(az), reach = r.tall / Math.tan(r.lamp.altitude * Math.PI / 180) * scale
  const near = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, m = (a, b) => a < 0 || b < 0 ? 0 : letters[Math.min(h - 1, b) * w + Math.min(w - 1, a)]
    return (m(i, j) * (1 - u) + m(i + 1, j) * u) * (1 - v) + (m(i, j + 1) * (1 - u) + m(i + 1, j + 1) * u) * v }
  const steps = Float32Array.from({ length: N }, (_, n) => { if (!free[n]) return 0
    for (let t = 0; t < reach * 1.2; t += .75) { const X = n % w - dx * t, Y = ((n / w) | 0) - dy * t; if (X < -1 || Y < -1) break; if (near(X, Y) > .5) return t / reach }
    return 1.2 })
  const away = blur(steps).map((v, i) => weight[i] > 1e-4 ? v / weight[i] : 0)

  // Shade to light: nothing, ember, orange, amber, nearly white
  const ramp = [[0, 0, 0, 0], [.1, .1, .012, .008], [.3, .5, .08, .014], [.55, 1, .3, .04], [.8, 1, .64, .2], [1, 1, .92, .7]]
  const heat = s => { let i = 0; while (i < ramp.length - 2 && s > ramp[i + 1][0]) i++; const a = ramp[i], b = ramp[i + 1], t = clamp((s - a[0]) / (b[0] - a[0])); return [1, 2, 3].map(k => a[k] + (b[k] - a[k]) * t) }

  const save = async night => {
    const [c, o] = canvas(), px = o.createImageData(w, h), p = px.data
    for (let i = 0; i < N; i++) {
      const v = lit.map(l => clamp(l[i] * 1.05)); let out, a
      if (night) {
        const shade = 1 - enc(.2126 * v[0] + .7152 * v[1] + .0722 * v[2]), t = clamp(away[i])
        out = heat(clamp(shade * 1.5 * (1 - .72 * t ** .8))).map(enc); a = Math.max(...out); out = out.map(u => a > 0 ? u / a : 0)
      } else { out = v.map(enc); a = 1 - Math.min(...out); out = out.map(u => a > 0 ? (u - 1 + a) / a : 0) }
      for (let k = 0; k < 3; k++) p[i * 4 + k] = Math.round(255 * clamp(out[k]))
      p[i * 4 + 3] = Math.round(255 * a * (1 - letters[i]))
    }
    o.putImageData(px, 0, 0)
    const buf = new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality: .86 })).arrayBuffer())
    let s = ''; for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode(...buf.subarray(i, i + 32768))
    return btoa(s)
  }
  return { day: await save(false), night: await save(true) }
}"""


def main():
    out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else HERE
    out.mkdir(parents=True, exist_ok=True)
    scene, raw = (HERE / "title.js").read_text(encoding="utf-8"), out / "title-raw.png"
    with Browser() as browser:
        tab = Tab(browser, None, 400, 300)
        tab.js(f"(() => {{ {(SCRIPTS / 'draw.js').read_text(encoding='utf-8')}\n window.draw = draw }})()")
        for shape, scale in (("wide", 2), ("phone", 3)):
            subprocess.run([sys.executable, SCRIPTS / "relief.py", HERE / "title.js", "--out", raw, "--scale", str(scale),
                            "--samples", "512", "--set", f"shape={shape}"], check=True, stdout=subprocess.DEVNULL)
            src = "data:image/png;base64," + base64.b64encode(raw.read_bytes()).decode()
            got = tab.js(f"({CUT})({json.dumps(src)}, {json.dumps(scene)}, {json.dumps(shape)}, {scale})")
            for mode, data in got.items():
                path = out / f"title-{mode}{'-phone' if shape == 'phone' else ''}.webp"
                path.write_bytes(base64.b64decode(data))
                print(f"{path.name}  {path.stat().st_size / 1000:.0f} KB")
    raw.unlink()


if __name__ == "__main__":
    main()
