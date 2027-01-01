/* poster.js: draws a whole poster from a short recipe, in any browser, with nothing to install.

     const facts = { title: 'BICYCLE NIGHT', lines: ['SAT 28 FEB', '8 PM', 'OLD MILL'], link: 'example.com/ride', from: 'WHEEL CLUB' }
     const recipe = { picture: '🐙', draw: 'carved', words: 'grip', ground: 'rays', font: 'Anybody', inks: { paper: '#ff4a1c', dark: '#120b0a', light: '#ffffff', spot: '#0d99ff' } }
     const { canvas, notes } = await poster.draw(recipe, facts, { sheet: 'story', k: 2 })
     const { canvas, ground, box } = await poster.piece({ size: [2800, 1575], picture: '🐌', draw: 'carved', at: { x: .7, y: .5, wide: .5 }, inks: recipe.inks })     // one thing on its own, with nothing behind it

   A picture is an emoji (Google's line drawings, which this blows up, inflates and lights), a line drawing of your own, letters, dots typed as rows of text, or a photo.
   There are no layouts in here. Each way of setting the words looks at the outline of the picture first, tries it in many positions, and fits every line to the space that's left.
   Sizes are in units: every sheet is 1080 units wide. k is pixels per unit. */
const poster = (() => {
  const RAD = Math.PI / 180, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t
  const soft = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v) }
  const dice = seed => { let s = (Math.abs(seed | 0) * 48271 + 11) % 2147483647 || 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; r(); r(); return r }
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c }
  const pen = c => c.getContext('2d', { willReadFrequently: true })

  // text stays between top and bottom, and side units in. Instagram covers the rest of a story; the profile grid cuts the sides of a post
  const SHEETS = {
    story: { w: 1080, h: 1920, top: 268, bottom: 1536, side: 65, small: 30 },
    post: { w: 1080, h: 1350, top: 72, bottom: 1278, side: 80, small: 30 },
    a3: { w: 1080, h: 1528, top: 58, bottom: 1470, side: 58, small: 24 }
  }
  const DRAW = ['carved', 'banknote', 'chrome', 'dots', 'lines', 'blocks', 'pop', 'words'], WORDS = ['beside', 'grip', 'behind', 'inside', 'burst'], GROUND = ['plain', 'rays', 'echo', 'fade', 'stripes', 'sun', 'giant']

  // ---------------------------------------------------------------- colour
  const hex = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255] }
  const css = v => `rgb(${v.map(x => Math.round(clamp(x, 0, 255))).join()})`
  const light = v => { const f = c => (c /= 255) <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; return .2126 * f(v[0]) + .7152 * f(v[1]) + .0722 * f(v[2]) }
  const contrast = (a, b) => { const x = light(a) + .05, y = light(b) + .05; return x > y ? x / y : y / x }
  const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t))

  // ---------------------------------------------------------------- grids of numbers
  const distance = (on, w, h) => {          // how far each cell is from the nearest cell that is on (Felzenszwalb and Huttenlocher's way)
    const FAR = 1e10, n = Math.max(w, h), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1), out = new Float32Array(w * h)
    const pass = (start, step, len) => {
      for (let q = 0; q < len; q++) f[q] = out[start + q * step]
      let k = 0; v[0] = 0; z[0] = -FAR; z[1] = FAR
      for (let q = 1; q < len; q++) {
        let s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k])
        while (s <= z[k]) { k--; s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]) }
        k++; v[k] = q; z[k] = s; z[k + 1] = FAR
      }
      k = 0
      for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; const r = q - v[k]; out[start + q * step] = r * r + f[v[k]] }
    }
    for (let i = 0; i < out.length; i++) out[i] = on[i] ? 0 : 1e9
    for (let x = 0; x < w; x++) pass(x, w, h)
    for (let y = 0; y < h; y++) pass(y * w, 1, w)
    for (let i = 0; i < out.length; i++) out[i] = Math.sqrt(out[i])
    return out
  }
  const blur = (a, w, h, r) => {            // a box blur, twice, so it's close to a round one
    if (r < 1) return a
    r = Math.round(r); const n = 2 * r + 1; let from = a
    for (let turn = 0; turn < 2; turn++) {
      const t = new Float32Array(a.length), o = new Float32Array(a.length)
      for (let y = 0; y < h; y++) { let s = 0; const b = y * w; for (let x = -r; x <= r; x++) s += from[b + clamp(x, 0, w - 1)]; for (let x = 0; x < w; x++) { t[b + x] = s / n; s += from[b + Math.min(w - 1, x + r + 1)] - from[b + Math.max(0, x - r)] } }
      for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[clamp(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { o[y * w + x] = s / n; s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x] } }
      from = o
    }
    return from
  }
  const closed = (on, w, h, r) => {         // gaps too narrow to be anything but a crack, filled in. A real space stays open, and nothing grows outwards
    const q = Math.ceil(r) + 2, W = w + 2 * q, H = h + 2 * q, a = new Uint8Array(W * H), out = Float32Array.from(on); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on[y * w + x] > .5) a[(y + q) * W + x + q] = 1
    const back = distance(distance(a, W, H).map(v => v > r ? 1 : 0), W, H); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (back[(y + q) * W + x + q] > r) out[y * w + x] = 1
    return out
  }
  const smooth1 = (a, r) => a.map((_, i) => { let s = 0, n = 0; for (let d = -r; d <= r; d++) { const j = i + d; if (j >= 0 && j < a.length) { s += a[j]; n++ } } return s / n })
  const sampler = (a, w, h, f) => (x, y) => {   // the value between cells. f is cells per unit
    x = clamp(x * f - .5, 0, w - 1.001); y = clamp(y * f - .5, 0, h - 1.001)
    const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * w + i
    return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + w] * (1 - u) + a[k + w + 1] * u) * v
  }

  // ---------------------------------------------------------------- a picture becomes a sprite: red is light, green is height, blue is how much of it is the spot colour, and what isn't there is see-through
  const N = 1280
  const glyph = (ch, font) => {
    const c = canvas(N, N), g = pen(c); g.font = font.replace('$', 400)
    const m = g.measureText(ch), w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, z = (N - 40) / Math.max(w, h, 1)
    g.font = font.replace('$', 400 * z); g.fillStyle = '#fff'; g.fillText(ch, (N - w * z) / 2 + m.actualBoundingBoxLeft * z, (N - h * z) / 2 + m.actualBoundingBoxAscent * z)
    const d = g.getImageData(0, 0, N, N).data, a = new Uint8Array(N * N), tone = new Float32Array(N * N); let coloured = false
    for (let i = 0; i < a.length; i++) { a[i] = d[i * 4 + 3] > 127 ? 1 : 0; if (a[i]) { tone[i] = light([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]); if (tone[i] < .97) coloured = true } }
    return { on: a, tone: coloured ? tone : null, em: 400 * z }
  }
  const outside = walls => {                // everything you can walk to from the edge without crossing a line
    const out = new Uint8Array(N * N), todo = new Int32Array(N * N); let n = 1; out[0] = 1
    while (n) {
      const i = todo[--n], x = i % N
      for (const j of [x < N - 1 ? i + 1 : -1, x ? i - 1 : -1, i + N < N * N ? i + N : -1, i - N]) if (j >= 0 && !out[j] && !walls[j]) { out[j] = 1; todo[n++] = j }
    }
    return out
  }
  const inflate = open => {                 // a skin fixed at the edges and blown up from below: strips become tubes, discs become domes
    let last = null, lastN = 0
    for (const n of [80, 160, 320, 640]) {
      const m = new Uint8Array(n * n), u = new Float32Array(n * n), k = N / n
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; m[i] = open[((y + .5) * k | 0) * N + ((x + .5) * k | 0)]; if (last && m[i]) u[i] = last[(y >> 1) * lastN + (x >> 1)] * 4 }
      for (let t = 0; t < (n < 200 ? 160 : 80); t++) for (let r = 0; r < 2; r++) for (let y = 1; y < n - 1; y++) for (let x = 1 + ((y + r) & 1); x < n - 1; x += 2) { const i = y * n + x; if (m[i]) u[i] += 1.86 * ((u[i - 1] + u[i + 1] + u[i - n] + u[i + n] + 1) / 4 - u[i]) }
      last = u; lastN = n
    }
    for (let i = 0; i < last.length; i++) last[i] = Math.sqrt(Math.max(0, 2 * last[i])) * 2
    return sampler(last, 640, 640, .5)
  }
  const parts = (free, whole) => {          // the areas a line drawing encloses, biggest first, as a number for every cell
    const n = 320, k = N / n, id = new Int16Array(n * n), sizes = [0], todo = []
    const open = (x, y) => free[((y + .5) * k | 0) * N + ((x + .5) * k | 0)]
    for (let s = 0; s < n * n; s++) if (!id[s] && open(s % n, s / n | 0)) {
      const me = sizes.length; let size = 0; id[s] = me; todo.push(s)
      while (todo.length) { const i = todo.pop(), x = i % n, y = i / n | 0; size++; for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (a >= 0 && b >= 0 && a < n && b < n && !id[b * n + a] && open(a, b)) { id[b * n + a] = me; todo.push(b * n + a) } }
      sizes.push(size)
    }
    const order = sizes.map((s, i) => [s / whole * k * k, i]).slice(1).sort((a, b) => b[0] - a[0]), rank = new Map(order.map(([share, i], r) => [i, { r, share }]))
    return (x, y) => rank.get(id[clamp(y / k | 0, 0, n - 1) * n + clamp(x / k | 0, 0, n - 1)])
  }
  const shine = (nx, ny, nz, finish) => {   // the light arrives from the upper left
    const sheer = Math.pow(1 - nz, 2.5) * Math.max(0, nx * .7 + ny * .5), face = Math.max(0, nx * -.52 + ny * -.62 + nz * .58)
    if (finish !== 'chrome') return .04 + .9 * Math.pow(face, 1.4) + .55 * sheer
    const rx = 2 * nz * nx, ry = 2 * nz * ny, up = -ry * .8 - rx * .45   // polished: it mirrors a long window, the floor and a bit of sky
    return .03 + soft(.30, .42, up) * soft(.98, .80, up) + soft(.55, .8, ry * .7 + rx * .5) * .55 + soft(.2, -.6, ry) * .22 + .18 * face
  }
  const body = g => {                       // which cells belong to the thing itself. Small gaps in its outline are closed; a drawing that's only lines is made thick instead
    if (g.out) return g
    let on = g.on, out = outside(on), size = 0, bare = 0; for (let i = 0; i < on.length; i++) { size += 1 - out[i]; bare += on[i] }
    if (size < bare * 1.3 && bare < N * N * .16) {
      const near = distance(on, N, N); let closed = false
      for (const r of [13, 34, 70]) {
        const out2 = outside(on.map((v, i) => near[i] < r ? 1 : 0)), back = distance(out2, N, N); let more = 0; for (let i = 0; i < on.length; i++) more += back[i] > r || on[i] ? 1 : 0
        if (more > size * 1.7) { out = out.map((v, i) => back[i] > r || on[i] ? 0 : 1); closed = true; break }
      }
      if (!closed) { on = on.map((v, i) => near[i] < N * .017 ? 1 : 0); out = on.map(v => 1 - v) }
    }
    g.on = on; g.out = out; g.size = out.reduce((t, v) => t + 1 - v, 0); return g
  }
  const sculpt = (g, finish, turn, flip, paint) => {        // a line drawing, lit as if it were a thing
    body(g); const { on, tone, out, size } = g, gap = N * (g.thick || .0135)
    const deep = distance(on.map(v => 1 - v), N, N), core = distance(deep.map(v => v > gap ? 1 : 0), N, N)      // parts drawn solid black, not as lines
    const solid = on.map((v, i) => v && core[i] <= gap * 1.05 ? 1 : 0), plain = new Uint8Array(N * N), rise = new Uint8Array(N * N)
    for (let i = 0; i < on.length; i++) { plain[i] = !out[i] && !on[i] ? 1 : 0; rise[i] = plain[i] || solid[i] ? 1 : 0 }
    for (let y = 2; y < N - 2; y++) for (let x = 2; x < N - 2; x++) { const i = y * N + x; if (solid[i] && (plain[i + 2] || plain[i - 2] || plain[i + 2 * N] || plain[i - 2 * N])) rise[i] = 0 }
    const whole = inflate(out.map(v => 1 - v)), panel = inflate(rise), which = parts(plain, size), solids = parts(solid, size)
    let h = new Float32Array(N * N), top = 1; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (!out[i]) { h[i] = whole(x + .5, y + .5) * .55 + panel(x + .5, y + .5) * .75; if (h[i] > top) top = h[i] } }
    h = blur(h, N, N, 3)
    const c = canvas(N, N), p = pen(c), im = p.createImageData(N, N), d = im.data, cs = Math.cos(turn * RAD), sn = Math.sin(turn * RAD), side = flip ? -1 : 1
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      const i = y * N + x; if (out[i]) continue
      const dx = (h[i + 1] - h[i - 1]) / 2, dy = (h[i + N] - h[i - N]) / 2, l = Math.hypot(dx, dy, 1), ax = -dx / l * side, ay = -dy / l
      let v = Math.pow(clamp(shine(ax * cs - ay * sn, ax * sn + ay * cs, 1 / l, finish)), .75), spot = 0
      if (tone) v = clamp(v * (.35 + .9 * tone[i])); v = Math.max(v, .1)
      if (solid[i]) { const s = solids(x, y); if (s && s.share > .035 && paint) spot = 1; else v = Math.min(v * .4, .06) } else if (on[i]) v *= .03
      else if (paint) { const s = which(x, y); if (s && s.r > 0 && s.r < 5 && s.share > .012 && s.share < .3 && s.r % 2) spot = 1 }
      d[i * 4] = v * 255; d[i * 4 + 1] = h[i] / top * 255; d[i * 4 + 2] = spot * 255; d[i * 4 + 3] = 255
    }
    p.putImageData(im, 0, 0); return c
  }
  const typed = (rows, finish) => {         // dots typed as text: # dark, o light, * spot, + between, . nothing
    const w = Math.max(...rows.map(r => [...r].length)), h = rows.length, s = Math.floor((N - 40) / Math.max(w, h)), c = canvas(N, N), g = pen(c), x0 = (N - w * s) / 2 | 0, y0 = (N - h * s) / 2 | 0
    rows.forEach((r, j) => [...r].forEach((ch, i) => { const v = { '#': [14, 40, 0], o: [250, 200, 0], O: [250, 200, 0], '+': [150, 120, 0], '*': [170, 200, 255], '@': [170, 200, 255] }[ch]; if (v) { g.fillStyle = css(v); g.fillRect(x0 + i * s, y0 + j * s, s, s) } }))
    return Object.assign(c, { cells: { w, h, s, x0, y0 } })
  }
  const developed = (img, cut) => {         // a photo: straightened tones, the background taken off if it's plain or already see-through
    const z = (N - 8) / Math.max(img.width, img.height), w = Math.round(img.width * z), h = Math.round(img.height * z), c = canvas(N, N), g = pen(c), x0 = (N - w) >> 1, y0 = (N - h) >> 1
    g.imageSmoothingQuality = 'high'; g.drawImage(img, x0, y0, w, h)
    const im = g.getImageData(0, 0, N, N), d = im.data, L = new Float32Array(N * N), M = new Uint8Array(N * N); let clear = 0
    for (let i = 0; i < L.length; i++) { L[i] = (.3 * d[i * 4] + .59 * d[i * 4 + 1] + .11 * d[i * 4 + 2]) / 255; M[i] = d[i * 4 + 3] > 127 ? 1 : 0; if (!M[i]) clear++ }
    const seeThrough = clear > (N * N - w * h) + w * h * .03
    if (cut && !seeThrough) {               // walk in from the edge while the colour hardly changes
      const rim = []; for (let x = 0; x < w; x += 4) rim.push((y0 + 2) * N + x0 + x); for (let y = 0; y < h * .8; y += 4) rim.push((y0 + y) * N + x0 + 2, (y0 + y) * N + x0 + w - 3)
      const mean = [0, 1, 2].map(k => rim.map(i => d[i * 4 + k]).sort((a, b) => a - b)[rim.length >> 1]), off = i => Math.hypot(d[i * 4] - mean[0], d[i * 4 + 1] - mean[1], d[i * 4 + 2] - mean[2])
      if (rim.filter(i => off(i) < 46).length > rim.length * .8) {
        const gone = new Uint8Array(N * N), todo = rim.filter(i => off(i) < 46); todo.forEach(i => gone[i] = 1); let n = todo.length
        while (todo.length) { const i = todo.pop(); for (const j of [i + 1, i - 1, i + N, i - N]) if (j > 0 && j < N * N && !gone[j] && M[j] && off(j) < 46) { gone[j] = 1; todo.push(j); n++ } }
        if (n < w * h * .9) { const near = blur(Float32Array.from(gone), N, N, 2); for (let i = 0; i < M.length; i++) if (near[i] > .35) M[i] = 0 }
      }
    }
    const seen = []; for (let i = 0; i < L.length; i += 37) if (M[i]) seen.push(L[i]); seen.sort((a, b) => a - b)
    const lo = seen[seen.length * .02 | 0] || 0, hi = seen[seen.length * .98 | 0] || 1; for (let i = 0; i < L.length; i++) L[i] = clamp((L[i] - lo) / Math.max(.05, hi - lo))
    const wide = blur(L.map((v, i) => M[i] ? v : .5), N, N, 46), some = blur(L, N, N, 9)
    for (let i = 0; i < L.length; i++) { const v = clamp(.5 + (L[i] - wide[i]) * 1.35 + (wide[i] - .5) * .95); d[i * 4] = v * 255; d[i * 4 + 1] = some[i] * 255; d[i * 4 + 2] = 0; d[i * 4 + 3] = M[i] ? 255 : 0 }
    g.putImageData(im, 0, 0); let off = 0; for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) if (!M[(y0 + y) * N + x0 + x]) off++
    let feet = 0; for (let x = 0; x < w; x++) if (M[(y0 + h - 4) * N + x0 + x]) feet++
    return Object.assign(c, { plain: off > w * h / 64 * .08, short: Math.min(w, h), floor: feet > w * .06 ? (y0 + h) / N - .5 : null })
  }

  // ---------------------------------------------------------------- type
  const JOINS = /[\u0600-\u0dff]/, FACES = {                           // the ones with an axis to ask for. Any other name on Google Fonts works too
    Anybody: 'wdth,wght@50..150,900', Archivo: 'wdth,wght@62..125,900', 'Mona Sans': 'wdth,wght@75..125,900', 'Encode Sans': 'wdth,wght@75..125,900', Saira: 'wdth,wght@50..125,900', 'Roboto Flex': 'wdth,wght@25..151,1000',
    'Bricolage Grotesque': 'wdth,wght@75..100,800', 'Noto Serif': 'wdth,wght@75..100,900', 'League Gothic': 'wdth@75..100', 'Big Shoulders': 'wght@900', Unbounded: 'wght@900', 'Pixelify Sans': 'wght@700', Silkscreen: 'wght@700', 'Grenze Gotisch': 'wght@900', Rubik: 'wght@900', 'Baloo 2': 'wght@800', Syne: 'wght@800', 'Passion One': 'wght@900', Fraunces: 'wght@900'
  }
  const asked = new Map(), sheets = [], net = { wait: 9000, missed: 0 }          // nobody waits longer than this for one file
  const soon = p => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(null), net.wait) })]).finally(() => clearTimeout(t)) }
  const fetched = url => soon(fetch(url).then(r => r.ok ? r.text() : '')).catch(e => e && '')         // css, or '' if it was refused, or null if nothing came
  const styled = css => {
    const s = document.createElement('style'); s.textContent = css; document.head.append(s); sheets.push(s)
    for (const m of css.matchAll(/@font-face\s*{[^}]*['"]Noto Emoji['"][^}]*}/g)) { const of = m[0].match(/unicode-range:([^;}]+)/); if (!of) google.push([0, 0x10ffff]); else for (const t of of[1].split(',')) { const [a, b] = t.trim().replace(/^U\+/i, '').split('-').map(v => parseInt(v, 16)); google.push([a, b || a]) } }
  }
  const google = [], borrowed = text => [...text].some(ch => { const n = ch.codePointAt(0); return n !== 0xfe0f && n !== 0x200d && !google.some(([a, b]) => n >= a && n <= b) })      // an emoji Google hasn't drawn. The computer's own would be used instead, and those belong to whoever made the computer
  const inked = (font, text) => soon(document.fonts.load(font, text)).catch(() => { net.missed++ })
  const forget = () => { sheets.splice(0).forEach(s => s.remove()); google.length = 0; asked.clear(); sized.clear(); plain = null; net.missed = 0 }           // so the next try starts from nothing, and not from half a typeface
  const face = async (name, text) => {      // the first version of a typeface that Google Fonts has, or null
    if (net.missed) return null
    if (!asked.has(name)) asked.set(name, (async () => {
      for (const axes of FACES[name] ? [FACES[name]] : ['wght@900', 'wght@800', 'wght@700', '']) {
        const url = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(name).replace(/%20/g, '+')}${axes ? ':' + axes : ''}&display=block`
        const css = await fetched(url); if (css === null) { net.missed++; return null } if (!css) continue
        styled(css); return { name, weight: +(axes.match(/(\d+)$/) || [0, 400])[1] < 200 ? 400 : +(axes.match(/(\d+)$/) || [0, 400])[1], wide: /wdth/.test(axes) }
      }
      await soon(fetch('https://fonts.googleapis.com/css2?family=Archivo', { mode: 'no-cors' })).catch(() => { net.missed++ }); return null      // a name it doesn't know and a dead line look the same from here, so ask it something easy
    })())
    const f = await asked.get(name); if (f) await inked(`${f.weight} 40px "${name}"`, text); return f
  }
  const STRETCH = { 'ultra-condensed': 50, 'extra-condensed': 62.5, condensed: 75, 'semi-condensed': 87.5, normal: 100, 'semi-expanded': 112.5, expanded: 125, 'extra-expanded': 150 }
  const tight = (t, f) => { if (f.gap === undefined) { ruler.font = `${f.weight} 400px "${f.name}"`; f.gap = ruler.measureText(' ').width / Math.max(1, ruler.measureText('H').actualBoundingBoxAscent) } return f.gap > .55 ? t.replace(/ /g, '\u2005') : t }
  const ruler = typeof document === 'undefined' ? null : pen(canvas(8, 8)), sized = new Map()
  const CAPS = /^[\dA-Z\u2005 .:'’!?&+\/|°·–-]+$/, TUCK = .7
  const write = (p, text, x, base, m, px, w) => {       // the letters of a line. An accent is flattened a little and sits close, or CAFÉ would leave a hole under the line above it
    if (!m.cap) { p.fillText(text, x, base); return }
    const top = Math.round(base - m.cap * px); for (const [y, h, k] of [[top, 1e5, 1], [0, top, TUCK]]) { p.save(); p.beginPath(); p.rect(0, y, w, h); p.clip(); p.translate(0, top); p.scale(1, k); p.fillText(text, x, base - top); p.restore() }
  }
  const measured = (line, f) => {           // for every width the typeface has: how wide a line is when its capitals are 1 high
    const text = tight(line, f), key = f.name + '|' + text; if (sized.has(key)) return sized.get(key)
    const caps = CAPS.test(text), hats = !caps && CAPS.test(text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')), all = []
    for (const s of f.wide ? Object.keys(STRETCH) : ['normal']) {
      ruler.font = `${f.weight} 400px "${f.name}", Impact, "Arial Black", sans-serif`; ruler.fontStretch = s
      const m = ruler.measureText(text), cap = ruler.measureText('H').actualBoundingBoxAscent, up = caps ? cap : hats ? cap + Math.max(0, m.actualBoundingBoxAscent - cap) * TUCK * .94 : m.actualBoundingBoxAscent, down = caps ? 0 : hats ? Math.max(0, m.actualBoundingBoxDescent - cap * .04) * .75 : m.actualBoundingBoxDescent, w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight
      if (!all.length || Math.abs(w / (up + down) - all[all.length - 1].r) > .01) all.push({ s, r: w / (up + down), up: up / 400, down: down / 400, left: m.actualBoundingBoxLeft / 400, w: w / 400, cap: hats ? cap / 400 : 0 })
    }
    all.sort((a, b) => a.r - b.r); sized.set(key, all); return all
  }
  const range = (text, f) => { const m = measured(text, f); return [m[0].r, m[m.length - 1].r] }
  const nearest = (text, f, want) => measured(text, f).reduce((a, b) => Math.abs(Math.log(b.r / want)) < Math.abs(Math.log(a.r / want)) ? b : a)
  const mixedUp = f => {                    // does it draw 2 and 8, or C and O, almost alike? Then it can't be trusted with a date
    if (f.mixed !== undefined) return f.mixed
    const c = canvas(300, 300), g = pen(c), s = canvas(36, 48), p = pen(s), shot = ch => {
      g.clearRect(0, 0, 300, 300); g.font = `${f.weight} 200px "${f.name}"`; g.fillText(ch, 60, 230); const d = g.getImageData(0, 0, 300, 300).data; let x0 = 300, x1 = 0, y0 = 300, y1 = 0
      for (let i = 0; i < 90000; i++) if (d[i * 4 + 3] > 127) { const x = i % 300, y = i / 300 | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
      p.clearRect(0, 0, 36, 48); p.drawImage(c, x0, y0, Math.max(1, x1 - x0 + 1), Math.max(1, y1 - y0 + 1), 0, 0, 36, 48); return p.getImageData(0, 0, 36, 48).data.filter((_, i) => i % 4 === 3)
    }
    const apart = ([a, b]) => { const p = shot(a), q = shot(b); let off = 0, all = 1; p.forEach((v, i) => { off += Math.abs(v - q[i]); all += Math.max(v, q[i]) }); return off / all }
    return f.mixed = apart('CO') < .05 || ['28', '38', '58', '68', '08', '23', '56', '17', '35'].some(t => apart(t) < .085)
  }
  const letters = (text, f, tall, want, ink) => {       // a line of type `tall` pixels high, in the real width nearest to what's wanted. There's a little room above and below for round letters
    const m = nearest(text, f, want), px = tall / (m.up + m.down), over = Math.ceil(tall * (m.cap ? .09 : .03)), c = canvas(Math.ceil(m.w * px), tall + 2 * over), g = pen(c)
    g.font = `${f.weight} ${px}px "${f.name}", Impact, "Arial Black", sans-serif`; g.fontStretch = m.s; g.fillStyle = ink; write(g, tight(text, f), m.left * px, over + m.up * px, m, px, c.width)
    return { c, over, squeeze: want / m.r }
  }

  // ---------------------------------------------------------------- the picture on the sheet
  const tips = (alpha, count) => {          // the ends of its arms, as seen from the middle: fingertips, tentacles, points of a star
    const n = 256, c = canvas(n, n), g = pen(c); g.drawImage(alpha, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data; let sx = 0, sy = 0, k = 0
    for (let i = 0; i < n * n; i++) if (d[i * 4 + 3] > 127) { sx += i % n; sy += i / n | 0; k++ }
    const cx = sx / k, cy = sy / k, far = new Float32Array(360)
    for (let i = 0; i < n * n; i++) if (d[i * 4 + 3] > 127) { const x = i % n - cx, y = (i / n | 0) - cy, a = (Math.round(Math.atan2(y, x) / RAD) + 360) % 360, r = Math.hypot(x, y); if (r > far[a]) far[a] = r }
    const all = []; for (let a = 0; a < 360; a++) { let top = true; for (let e = -11; e <= 11; e++) if (far[(a + e + 360) % 360] > far[a]) top = false; if (!top || far[a] < 20) continue
      const dip = way => { let v = 1e9; for (let e = 0; e < 70; e++) v = Math.min(v, far[(a + way * e + 360) % 360]); return v / far[a] }; if (Math.max(dip(1), dip(-1)) < .84) all.push(a) }
    all.sort((a, b) => far[b] - far[a]); const kept = []; for (const a of all) if (kept.length < count && kept.every(b => Math.abs((a - b + 540) % 360 - 180) > 16)) kept.push(a)
    if (!kept.length) for (let i = 0; i < count; i++) kept.push(Math.round(270 + i * 360 / count) % 360)      // something round: all the way round it
    return kept.map(a => ({ x: (cx + far[a] * Math.cos(a * RAD)) / n - .5, y: (cy + far[a] * Math.sin(a * RAD)) / n - .5, a }))
  }
  const seats = alpha => {                  // where something else can sit on it: against each side, and in the roomiest place inside
    const n = 256, c = canvas(n, n), g = pen(c); g.drawImage(alpha, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data, on = (x, y) => x >= 0 && y >= 0 && x < n && y < n && d[(y * n + x) * 4 + 3] > 127, off = new Uint8Array(n * n); let sx = 0, sy = 0, k = 0
    for (let i = 0; i < n * n; i++) if (on(i % n, i / n | 0)) { sx += i % n; sy += i / n | 0; k++ } else off[i] = 1
    const cx = sx / k, cy = sy / k, deep = distance(off, n, n), most = deep.reduce((a, v) => Math.max(a, v), 0); let mid = [cx, cy], near = 1e9; deep.forEach((v, i) => { const x = i % n, y = i / n | 0, q = Math.hypot(x - cx, y - cy); if (v > most * .92 && q < near) { near = q; mid = [x, y] } })
    const reach = (at, way) => { const all = []; for (let o = -14; o <= 14; o += 2) { let v = way > 0 ? n - 1 : 0; while (v >= 0 && v < n && !at(v, o)) v -= way; if (v >= 0 && v < n) all.push(v) } all.sort((a, b) => a - b); return all.length ? all[all.length >> 1] : n / 2 }, u = v => v / n - .5
    return { top: { x: u(cx), y: u(reach((v, o) => on(cx + o | 0, v), -1)), way: [0, -1] }, bottom: { x: u(cx), y: u(reach((v, o) => on(cx + o | 0, v), 1)), way: [0, 1] }, left: { x: u(reach((v, o) => on(v, cy + o | 0), -1)), y: u(cy), way: [-1, 0] }, right: { x: u(reach((v, o) => on(v, cy + o | 0), 1)), y: u(cy), way: [1, 0] }, middle: { x: u(mid[0]), y: u(mid[1]), way: [0, 0], room: most / n } }
  }
  const load = src => new Promise((yes, no) => { const i = new Image(); i.onload = () => yes(i); i.onerror = () => no(new Error('That picture won\'t open')); i.src = src })
  const alphaOf = (g, out) => { const c = canvas(N, N), p = pen(c), im = p.createImageData(N, N); for (let i = 0; i < out.length; i++) if (!out[i]) im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = im.data[i * 4 + 3] = 255; p.putImageData(im, 0, 0); return c }
  const EMOJI = (weight = 300) => weight + ' $px "Noto Emoji", "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'
  const HANDS = /[\u261d\u270a-\u270d\u{1f446}-\u{1f450}\u{1f4aa}\u{1f58e}-\u{1f590}\u{1f595}\u{1f596}\u{1f64c}\u{1f64f}\u{1f90c}-\u{1f91f}\u{1f932}\u{1f933}\u{1f9b5}\u{1f9b6}\u{1faf0}-\u{1faf8}]/u      // two fingers in another colour look like a mistake
  const lined = async (src, thick) => {     // somebody's own line drawing: black is line, white is the thing itself, and any colour is the second colour
    const img = await load(/^\s*</.test(src) ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src) : src), c = canvas(N, N), g = pen(c), z = (N - 40) / Math.max(img.width, img.height), w = img.width * z, h = img.height * z; g.imageSmoothingQuality = 'high'; g.drawImage(img, (N - w) / 2, (N - h) / 2, w, h)
    const d = g.getImageData(0, 0, N, N).data, on = new Uint8Array(N * N), out = new Uint8Array(N * N), tint = new Uint8Array(N * N); let size = 0, bare = 0, dyed = 0
    for (let i = 0; i < on.length; i++) { const a = d[i * 4 + 3] > 127, hi = Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]), lo = Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); out[i] = a ? 0 : 1; if (!a) continue; size++; if (hi < 96) { on[i] = 1; bare++ } else if (hi - lo > 60) { tint[i] = 1; dyed++ } }
    if (!size) throw new Error('There\'s nothing in that drawing')
    const x0 = Math.ceil((N - w) / 2) + 2, y0 = Math.ceil((N - h) / 2) + 2, sheet = [[x0, y0], [N - x0, y0], [x0, N - y0], [N - x0, N - y0]].every(([x, y]) => !out[y * N + x] && !on[y * N + x]), deep = distance(on.map(v => 1 - v), N, N), ridge = []       // how thick its lines are, so that they aren't taken for parts of it
    for (let y = 2; y < N - 2; y += 2) for (let x = 2; x < N - 2; x++) { const i = y * N + x; if (deep[i] > 1.5 && deep[i] >= deep[i - 1] && deep[i] >= deep[i + 1] && deep[i] >= deep[i - N] && deep[i] >= deep[i + N]) ridge.push(deep[i]) } ridge.sort((a, b) => a - b)
    const q = { on, tone: null, thick: thick || clamp((ridge[ridge.length * .8 | 0] || 0) * 1.35 / N, .0135, .05) }; if (sheet || size < bare * 1.3 && bare < N * N * .3) body(q); else Object.assign(q, { out, size })       // drawn on a white sheet, or only lines: what's inside them is the thing
    return { x: 0, y: 0, s: 1, turn: 0, alpha: alphaOf(null, q.out), lines: q.on, make: (finish, turn, flip) => { const c = sculpt(q, finish, turn, flip, false); if (dyed) { const p = pen(c), im = p.getImageData(0, 0, N, N); for (let i = 0; i < tint.length; i++) if (tint[i] && im.data[i * 4 + 3]) im.data[i * 4 + 2] = 255; p.putImageData(im, 0, 0) } return c } }
  }
  const picture = async (p, f, weight, whole) => {         // each piece knows its outline at once. The light is worked out later, when it's known which way up it stands
    const one = async (q, where = { x: 0, y: 0, s: 1, turn: 0 }) => {
      if (q.photo) {
        const img = await load(q.photo); let c = developed(img, q.cut !== false); const shape = q.shape || (c.plain && !(whole && c.floor !== null) ? 'none' : 'disc'), asItIs = shape === 'none' || shape === 'square'
        if (!asItIs) {                      // the picture fills the outline, background and all, with what it's of in the middle
          const d = pen(c).getImageData(0, 0, N, N).data, z = Math.min(img.width, img.height), big = Math.max(img.width, img.height) / (N - 8), box = [N, N, 0, 0]; for (let i = 0; i < N * N; i++) if (d[i * 4 + 3]) { const x = i % N, y = i / N | 0; box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y) }
          const from = (a, b, size) => clamp(((a + b) / 2 - N / 2) * big + size / 2 - z / 2, 0, size - z), s = canvas(z, z); pen(s).drawImage(img, from(box[0], box[2], img.width), c.plain ? from(box[1], box[3], img.height) : (img.height - z) * .4, z, z, 0, 0, z, z); c = developed(s, false)
        }
        const p = pen(c)
        if (!asItIs) { p.globalCompositeOperation = 'destination-in'; if (shape === 'disc' || shape === 'circle') { p.beginPath(); p.arc(N / 2, N / 2, c.short / 2 - 6, 0, 7); p.fill() } else { await inked('300 40px "Noto Emoji"', shape); p.drawImage(alphaOf(null, body(glyph(shape.replace(/\uFE0F/g, ''), EMOJI())).out), 0, 0) } p.globalCompositeOperation = 'source-over' }
        return { ...where, alpha: c, make: () => c, photo: true, floor: asItIs ? c.floor : null } }
      if (q.drawing) return { ...await lined(q.drawing, q.thick), ...where }
      if (q.pixels) { const c = typed(q.pixels); return { ...where, alpha: c, make: () => c, cells: c.cells } }
      const text = q.letters || String(q.emoji).replace(/\uFE0F/g, ''); if (!q.letters) await inked(`${weight} 40px "Noto Emoji"`, text)
      const g = Object.assign(glyph(text, q.letters ? `${f.weight} $px "${f.name}", Impact, sans-serif` : EMOJI(weight)), { thick: weight > 600 ? .033 : weight > 400 ? .022 : .0135 }), a = alphaOf(g, body(g).out)
      return { ...where, alpha: a, lines: g.on, make: (finish, turn, flip, paint) => sculpt(g, finish, turn, flip, paint && !HANDS.test(text)) }
    }
    const main = await one(p), list = [main], w = p.with && (typeof p.with === 'string' ? { emoji: p.with } : p.with)
    if (w) {
      const at = Array.isArray(p.where) ? p.where : pick(p.where, ['tips', 'middle', 'top', 'bottom', 'left', 'right'], 'tips'), count = clamp(+p.count || 5, 1, 8), seat = seats(main.alpha), size = clamp(+p.size || (at === 'tips' ? .3 : at === 'middle' ? clamp(seat.middle.room * 2.1, .28, .6) : .45), .08, 1)
      const spots = at === 'tips' ? tips(main.alpha, count).map(t => ({ x: t.x + Math.cos(t.a * RAD) * size * .28, y: t.y + Math.sin(t.a * RAD) * size * .28, turn: t.a + 90 })) : Array.isArray(at) ? [{ x: at[0] - .5, y: at[1] - .5, turn: 0 }] : [{ x: seat[at].x + seat[at].way[0] * size * .24, y: seat[at].y + seat[at].way[1] * size * .24, turn: 0 }]
      for (const t of spots) list.push(await one(w, { x: t.x, y: t.y, s: size, turn: (t.turn || 0) + (p.withTurn || 0) }))
    }
    return list
  }
  const place = (g, list, pose, f, which) => { // draw every piece, with f pixels to a unit
    for (const q of list) { g.save(); g.translate(pose.x * f, pose.y * f); g.rotate(pose.turn * RAD); g.scale(pose.s * f * (pose.flip ? -1 : 1), pose.s * f); g.translate(q.x, q.y); g.rotate(q.turn * RAD); g.scale(q.s / N, q.s / N); g.imageSmoothingQuality = 'high'; g.drawImage(which(q), -N / 2, -N / 2); g.restore() }
  }

  const lit = (list, pose, w, h, K, draw, paint, loose) => {        // all of it, lit for the way it stands
    const FC = canvas(w, h), fp = pen(FC), made = new Map(list.map(q => [q, q.make(draw === 'chrome' ? 'chrome' : 'carved', pose.turn + q.turn, pose.flip, paint)]))
    list.forEach((q, i) => {                // what's joined on gets a dark edge where it crosses the rest, or the two run together
      if (i && !loose) { const dim = canvas(N, N), p = pen(dim), gap = (draw === 'blocks' ? 15 : 9) * K; p.drawImage(q.alpha, 0, 0); p.globalCompositeOperation = 'source-in'; p.fillStyle = '#000'; p.fillRect(0, 0, N, N); fp.globalCompositeOperation = 'source-atop'; for (let a = 0; a < 12; a++) { fp.save(); fp.translate(gap * Math.cos(a * 30 * RAD), gap * Math.sin(a * 30 * RAD)); place(fp, [q], pose, K, () => dim); fp.restore() } fp.globalCompositeOperation = 'source-over' }
      place(fp, [q], pose, K, () => made.get(q))
    })
    return { FC, fp, made }
  }

  // ---------------------------------------------------------------- trying it in many positions, on a small copy of the sheet
  const C = 4                               // units to a cell
  const trial = (list, W, H) => {
    const w = W / C, h = Math.round(H / C), c = canvas(w, h), g = pen(c), b = canvas(400, 400), bg = pen(b); place(bg, list, { x: 200, y: 200, s: 200, turn: 0 }, 1, q => q.alpha)
    const bd = bg.getImageData(0, 0, 400, 400).data; let full = 0; for (let i = 3; i < bd.length; i += 4) if (bd[i] > 127) full++; full /= 200 * 200
    return pose => {
      g.clearRect(0, 0, w, h); place(g, list, pose, 1 / C, q => q.alpha); const d = g.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h); let n = 0, x0 = w, x1 = 0, y0 = h, y1 = 0
      for (let i = 0; i < m.length; i++) if (d[i * 4 + 3] > 127) { m[i] = 1; n++; const x = i % w, y = i / w | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
      return { m, w, h, W, H, pose, area: n / m.length, seen: n / Math.max(1, full * (pose.s / C) ** 2), x0: x0 * C, x1: (x1 + 1) * C, y0: y0 * C, y1: (y1 + 1) * C }
    }
  }
  const rim = (t, way, gap, far) => {       // its outline from one side, as a soft line that never touches it
    const across = way === 'left' || way === 'right', len = across ? t.h : t.w, a = new Float32Array(len).fill(far), first = way === 'left' || way === 'top', pick = first ? Math.min : Math.max
    for (let j = 0; j < len; j++) { const n = across ? t.w : t.h; for (let q = 0; q < n; q++) { const i = first ? q : n - 1 - q; if (t.m[across ? j * t.w + i : i * t.w + j]) { a[j] = (first ? i : i + 1) * C; break } } }
    const near = a.map((_, i) => { let v = a[i]; for (let d = -4; d <= 4; d++) v = pick(v, a[clamp(i + d, 0, len - 1)]); return v }), even = smooth1(near, 11), s = first ? -1 : 1
    const line = even.map((v, i) => pick(v + s * gap, near[i] + s * gap * .55))
    return u => { const x = clamp(u / C - .5, 0, len - 1.001), i = x | 0; return mix(line[i], line[i + 1], x - i) }
  }
  const best = (poses, judge) => { let top = null; for (const p of poses) { const r = judge(p); if (r && (!top || r.score > top.score)) top = r } return top }
  const few = (poses, judge, n) => { const all = []; for (const p of poses) { const r = judge(p); if (r) all.push(r) } return all.sort((a, b) => b.score - a.score).slice(0, n) }     // the best n
  const every = (...lists) => lists.reduce((all, l) => all.flatMap(a => l.map(b => [...a, b])), [[]])
  const stack = (lines, y0, y1, room, gap) => {         // how high each line should be, so that every one fills the space beside the picture and none is stretched much
    let hs = lines.map(() => (y1 - y0) / lines.length), left = 0, tight = 1
    for (let turn = 0; turn < 10; turn++) {
      let y = y0; const lim = lines.map((l, i) => { const w = room(y, y + hs[i]), [lo, hi] = range(l.text, l.f); y += hs[i] + gap; return [w / (hi * 1.15), w / (lo * .88)] }), all = y1 - y0 - gap * (lines.length - 1)
      let a = 0, b = 3000; for (let i = 0; i < 30; i++) { const s = (a + b) / 2; lines.reduce((t, l, i) => t + clamp(l.weight * s, ...lim[i]), 0) > all ? b = s : a = s }
      let next = lines.map((l, i) => clamp(l.weight * a, ...lim[i])); const sum = next.reduce((t, v) => t + v, 0); if (sum > all) next = next.map(v => v * all / sum); left = Math.max(0, all - sum); tight = Math.max(1, sum / all)
      hs = hs.map((v, i) => (v + next[i]) / 2)
    }
    let y = y0; return { rows: lines.map((l, i) => { const r = { ...l, y0: y, y1: y + hs[i] }; y += hs[i] + gap; return r }), end: y - gap, left, tight }
  }

  // ---------------------------------------------------------------- setting type
  const straight = (limit, a, b, most) => { // the straight edge that gets furthest between a and b without crossing the limit, no steeper than `most`
    const mid = (a + b) / 2, xs = Array.from({ length: 13 }, (_, i) => mix(a, b, i / 12)), vs = xs.map(limit); let win = null
    for (let i = -12; i <= 12; i++) { const s = i / 12 * most, h = Math.min(...vs.map((v, j) => v - s * (xs[j] - mid))); if (!win || h - Math.abs(i) * .4 > win.score) win = { score: h - Math.abs(i) * .4, s, h } }
    return x => win.h + win.s * (x - mid)
  }
  const lean = (y0, y1, L, R) => {          // the two edges of a line of type: they lean with the picture, but a line never flares by more than a quarter
    const ys = [0, .25, .5, .75, 1].map(t => mix(y0, y1, t)), wide = Math.min(...ys.map(R)) - Math.max(...ys.map(L)), most = Math.min(.55, Math.max(0, wide) * .24 / (y1 - y0)), l = straight(y => -L(y), y0, y1, most), r = straight(R, y0, y1, most)
    return [y => -l(y), r]
  }
  const along = (g, K, l, L1, R1, ink) => {   // a line that runs from one edge to another, whatever shape the edges are
    const [L, R] = lean(l.y0, l.y1, L1, R1), tall = (l.y1 - l.y0) * K, ys = [0, .25, .5, .75, 1].map(t => mix(l.y0, l.y1, t)), wide = ys.reduce((s, y) => s + R(y) - L(y), 0) / 5, { c, over } = letters(l.text, l.f, tall, wide * K / tall, ink), y = l.y0 * K - over
    g.imageSmoothingQuality = 'high'
    const flat = Math.max(...ys.map(R)) - Math.min(...ys.map(R)) < 2 && Math.max(...ys.map(L)) - Math.min(...ys.map(L)) < 2
    if (flat) g.drawImage(c, L(ys[2]) * K, y, wide * K, c.height)
    else for (let i = 0; i < c.height; i++) { const u = (y + i) / K, a = L(u) * K, b = R(u) * K; g.drawImage(c, 0, i, c.width, 1, a, Math.round(y) + i, b - a, 1.6) }
  }
  const across = (g, K, text, f, x0, x1, T, B, ink) => {        // a word whose letters reach from one curve to another
    const hs = []; for (let x = x0; x <= x1; x += 20) hs.push(B(x) - T(x)); hs.sort((a, b) => a - b)
    const mid = hs[hs.length >> 1], want = (x1 - x0) / mid, slice = (c, X0, wide, over, top, end) => { const n = Math.max(1, Math.round(wide * K)), cut = c.width / n; for (let i = 0; i < n; i++) { const x = X0 + i / K, a = top(x), b = end(x), o = over / (c.height - 2 * over) * (b - a); g.drawImage(c, i * cut, 0, Math.max(1, cut), c.height, Math.round(X0 * K) + i, (a - o) * K, 1.35, (b - a + 2 * o) * K) } }
    g.imageSmoothingQuality = 'high'
    if (JOINS.test(text)) { const { c, over } = letters(text, f, Math.max(...hs) * K, want, ink); slice(c, x0, x1 - x0, over, T, B); return }      // these scripts join up, so the whole word bends together
    const m = nearest(text, f, want), t = tight(text, f), font = z => { ruler.font = `${f.weight} ${z}px "${f.name}", Impact, "Arial Black", sans-serif`; ruler.fontStretch = m.s }, all = [...new Intl.Segmenter().segment(t)].map(e => e.segment); font(400); let before = ''
    const z = (x1 - x0) / (m.w * 400), sits = all.map(ch => { before += ch; const e = ruler.measureText(ch), at = ruler.measureText(before).width - e.width; return { ch, a: x0 + (at - e.actualBoundingBoxLeft + m.left * 400) * z, w: (e.actualBoundingBoxLeft + e.actualBoundingBoxRight) * z, left: e.actualBoundingBoxLeft } })
    const flat = Math.abs(T(x0) - T(x1)) + Math.abs(T(x0) - T((x0 + x1) / 2)) < .01, base = flat ? T(x0) : B(x0)
    for (const { ch, a, w, left } of sits) if (ch.trim() && w > 1) {
      const edge = flat ? straight(B, a, a + w, .75) : straight(x => -T(x), a, a + w, .75), top = flat ? () => base : x => Math.min(-edge(x), base - 40), end = flat ? x => Math.max(edge(x), base + 40) : () => base, tall = Math.max(end(a) - top(a), end(a + w) - top(a + w)) * K, px = tall / (m.up + m.down), over = Math.ceil(tall * (m.cap ? .09 : .03)), c = canvas(Math.ceil(w / z / 400 * px) + 2, tall + 2 * over), p = pen(c)
      p.font = `${f.weight} ${px}px "${f.name}", Impact, "Arial Black", sans-serif`; p.fontStretch = m.s; p.fillStyle = ink; write(p, ch, 1 + left / 400 * px, over + m.up * px, m, px, c.width); slice(c, a, w, over, top, end)
    }
  }
  const fan = (g, K, w, h, text, f, cx, cy, a0, a1, inner, outer, ink) => {     // a word that bursts out of the picture, letter by letter, as far as the edge of the sheet
    const mid = (a0 + a1) / 2, tall = (outer(mid) - inner(mid)) * K * .9, wide = (a1 - a0) * RAD * (inner(mid) + outer(mid)) / 2 * K, { c, over } = letters(text, f, tall, wide / tall, '#fff'), d = pen(c).getImageData(0, 0, c.width, c.height).data, o = canvas(w, h), p = pen(o), im = p.createImageData(w, h), col = hex(ink)
    for (let y = 0; y < Math.min(h, cy * K + 200 * K); y++) for (let x = 0; x < w; x++) {
      const dx = x / K - cx, dy = y / K - cy; let a = Math.atan2(dy, dx) / RAD; if (a > 90) a -= 360; if (a < a0 || a > a1) continue
      const r = Math.hypot(dx, dy), i = inner(a), e = outer(a); if (r < i - 6 || r > e + 30) continue
      const u = clamp((a - a0) / (a1 - a0) * c.width - .5, 0, c.width - 1.01), v = over + (1 - (r - i) / (e - i)) * (c.height - 2 * over) - .5; if (v < 0 || v > c.height - 1.01) continue
      const q = u | 0, k = v | 0, s = u - q, t = v - k, at = (k * c.width + q) * 4 + 3, m = (d[at] * (1 - s) + d[at + 4] * s) * (1 - t) + (d[at + c.width * 4] * (1 - s) + d[at + c.width * 4 + 4] * s) * t
      if (m > 1) { const j = (y * w + x) * 4; im.data[j] = col[0]; im.data[j + 1] = col[1]; im.data[j + 2] = col[2]; im.data[j + 3] = clamp((m - 128) * 1.7 + 128, 0, 255) }
    }
    p.putImageData(im, 0, 0); g.drawImage(o, 0, 0)
  }
  const SMALL = 'Archivo, "Noto Sans Devanagari", Arial, sans-serif'
  const note = (g, K, text, x, y, size, ink, { max = 1e9, track = 0, right = false, dry = false } = {}) => {    // small, plain text. y is the baseline
    const run = z => { g.font = `700 ${z * K}px ${SMALL}`; return track ? [...text].reduce((s, c) => s + g.measureText(c).width + track * z * K, 0) - track * z * K : g.measureText(text).width }
    let w = run(size) / K; if (w > max) { size *= max / w; w = run(size) / K }
    if (dry) return { w, size }
    g.fillStyle = ink; let u = (right ? x - w : x) * K; if (track) for (const c of text) { g.fillText(c, u, y * K); u += g.measureText(c).width + track * size * K } else g.fillText(text, u, y * K)
    return { w, size }
  }
  const split = (title, most = 9) => {      // a title in lines of about the same length
    if (Array.isArray(title)) return title.map(String)
    const w = String(title).trim().split(/\s+/); let win = null
    const go = (i, lines) => { if (i === w.length) { const cost = lines.reduce((t, l) => t + (l.length - most) ** 2 + (l.length < 3 && lines.length > 1 ? 40 : 0) + (/^(a|an|the|of|to|in|on|and|for|with|&|at|by)$/i.test(l.split(' ').pop()) && l !== lines[lines.length - 1] ? 6 : 0), 0) + lines.length * 2; if (!win || cost < win.cost) win = { all: lines, cost }; return } if (lines.length < 4) for (let j = i + 1; j <= w.length; j++) go(j, [...lines, w.slice(i, j).join(' ')]) }
    go(0, []); return win.all
  }

  // ---------------------------------------------------------------- printing. x carries the sheet: K, W, H, w, h (pixels), F (the picture's pixels), T (its outline), and the inks as numbers
  let speck = null
  const grain = (x, y) => { if (!speck) { const r = dice(7); speck = new Float32Array(1 << 18).map(() => (r() + r() + r()) / 3 - .5) } return speck[(y & 511) << 9 | (x & 511)] }
  const fleck = (x, y) => { grain(0, 0); x = x * .92 + 1e4; y = y * .92 + 1e4; const i = x | 0, j = y | 0, u = x - i, v = y - j, a = (p, q) => speck[(q & 511) << 9 | (p & 511)]; return 1.32 * ((a(i, j) * (1 - u) + a(i + 1, j) * u) * (1 - v) + (a(i, j + 1) * (1 - u) + a(i + 1, j + 1) * u) * v) }        // the same grain, with values between its points: at print size it would be little squares
  const screen = (pitch, deg, K) => { const a = 2 * Math.PI / (pitch * K), c = Math.cos(deg * RAD) * a, s = Math.sin(deg * RAD) * a; return (x, y) => .5 - .25 * (Math.cos(x * c + y * s) + Math.cos(y * c - x * s)) }     // how much ink a spot needs before it prints: round dots that swell and join
  const halftone = (g, x, amount, ink, pitch = 9.5, deg = 45) => {
    const im = g.getImageData(0, 0, x.w, x.h), d = im.data, f = screen(pitch, deg, x.K)
    for (let y = 0; y < x.h; y++) for (let u = 0; u < x.w; u++) { const a = amount((u + .5) / x.K, (y + .5) / x.K); if (a < .015) continue; const on = soft(-.05, .05, a - f(u, y) * .94 - .02); if (on > 0) { const i = (y * x.w + u) * 4; for (let k = 0; k < 3; k++) d[i + k] += (ink[k] - d[i + k]) * on } }
    g.putImageData(im, 0, 0)
  }
  const fallen = (x, dx, dy, r, much) => {  // the shadow it throws, moved and softened, as a value from 0 to 1 anywhere on the sheet
    const { m, w, h } = x.T, a = new Float32Array(w * h), ox = Math.round(dx / C), oy = Math.round(dy / C)
    for (let y = 0; y < h; y++) for (let u = 0; u < w; u++) { if (m[clamp(y - oy, 0, h - 1) * w + clamp(u - ox, 0, w - 1)]) a[y * w + u] = much }        // a thing that runs off the sheet throws one from out there too
    return sampler(blur(a, w, h, r / C), w, h, 1 / C)
  }
  const push = (g, x, raw, vp, back, inks, close = 9, line = 0) => {     // the sides of a shape that sticks out of one far point, with a dark line round it all if you want one. `raw` has a value for every pixel; back is how far away the far end is
    const { K, w, h } = x, on = closed(raw, w, h, close * K), D = distance(on.map(v => v > .5 ? 1 : 0), w, h), vx = vp[0] * K, vy = vp[1] * K, e = 3.6 * K, far1 = 2 * close * K + 2 | 0, gap = new Uint8Array(w * h)
    const run = (i, step, most) => { let n = 1; for (const s of [step, -step]) for (let j = i + s, k = 0; k < most && j >= 0 && j < raw.length && raw[j] <= .5; j += s, k++) n++; return n }        // in a gap that was filled in, you'd see the walls on its two long sides
    for (let i = 0; i < gap.length; i++) if (on[i] > .5 && raw[i] <= .5) gap[i] = run(i, 1, far1) <= run(i, w, far1) ? 2 : 1
    const cast = (near, back, inks, gap) => {
      const im = g.getImageData(0, 0, w, h), d = im.data, f = screen(8.6, 45, K), at = sampler(blur(near, w, h, 3 * K), w, h, 1), far = sampler(near === on ? D : distance(near, w, h), w, h, 1), dark = x.dark, side = new Uint8Array(w * h), deep = new Float32Array(w * h), reach = Math.ceil(close * K)
      const ink = (i, px, py) => { const c = inks[side[i] - 1], k = soft(-.05, .05, deep[i] - f(px, py) * .94 - .02); for (let q = 0; q < 3; q++) d[i * 4 + q] = mix(c[q], dark[q], k); d[i * 4 + 3] = 255 }
      for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
        const X = px + .5, Y = py + .5, rx = X - vx, ry = Y - vy, R = Math.hypot(rx, ry) || 1, most = R * (1 / back - 1); let t = far(X, Y); if (t > most) continue
        const ux = rx / R, uy = ry / R; let hit = t < .5
        while (!hit && t < most) { const a = X + ux * t, b = Y + uy * t; if (a < 0 || b < 0 || a >= w || b >= h) break; const q = far(a, b); if (q < .55) hit = true; else t += Math.max(.5, q * .97) }
        if (!hit) continue
        const a = X + ux * t, b = Y + uy * t, j = clamp(b | 0, 0, h - 1) * w + clamp(a | 0, 0, w - 1), i = py * w + px
        side[i] = gap && gap[j] ? gap[j] : Math.abs(at(a, b + e) - at(a, b - e)) > Math.abs(at(a + e, b) - at(a - e, b)) ? 1 : 2; deep[i] = .05 + .8 * t / most; ink(i, px, py)
      }
      const all = Float32Array.from(side, v => v ? 1 : 0), full = closed(all, w, h, close * K / 2)      // the crack that's left between one letter's side and the next letter: the side carries on across it
      for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
        const i = py * w + px; if (all[i] || full[i] <= .5) continue; let from = -1
        for (const wall of [1, 0]) { for (let n = 1; n <= reach && from < 0; n++) for (const [u, v] of [[-n, 0], [n, 0], [0, -n], [0, n]]) { const a = px + u, b = py + v, j = b * w + a; if (a >= 0 && b >= 0 && a < w && b < h && all[j] && !(wall && near[j] > .5)) { from = j; break } } if (from >= 0) break }
        if (from >= 0) { side[i] = side[from]; deep[i] = deep[from]; ink(i, px, py) }
      }
      g.putImageData(im, 0, 0)
    }
    if (line) cast(D.map(v => v <= line * K ? 1 : 0), back * .992, [x.dark, x.dark])
    cast(on, back, inks, gap)
  }
  const PRINT = {
    carved(g, x) {
      const im = g.getImageData(0, 0, x.w, x.h), d = im.data, F = x.F, K = x.K, { dark, lite, spot } = x
      for (let y = 0; y < x.h; y++) for (let u = 0; u < x.w; u++) {
        const i = (y * x.w + u) * 4; if (F[i + 3] < 60) continue
        const a = soft(.3, .7, F[i + 3] / 255), L = F[i] / 255, n = (K > 1 ? fleck((u + .5) / K, (y + .5) / K) : grain(u, y)) * 1.1, lit = soft(.32, .68, L + n), two = F[i + 2] > 127, mid = two ? soft(.3, .7, L * 1.5 + .14 + n) : 0, hot = two ? soft(.32, .68, L * 1.3 - .44 + n) : 0
        for (let k = 0; k < 3; k++) { const v = two ? mix(mix(dark[k], spot[k], mid), lite[k], hot) : mix(dark[k], lite[k], lit); d[i + k] += (v - d[i + k]) * a }
      }
      g.putImageData(im, 0, 0)
    },
    banknote(g, x) {                        // engraved, like the head on a banknote: lines that bend over the form and swell where it's darker
      const { W, H, K, w, h, F, F1, dark } = x, im = g.getImageData(0, 0, w, h), d = im.data, p = 8.5, tall = 60, a = clamp(x.angle, -28, 28) * RAD, c = Math.cos(a), s = Math.sin(a), of = (k, r) => sampler(blur(Float32Array.from({ length: W * H }, (_, i) => F1[i * 4 + k] / 255), W, H, r), W, H, 1), high = of(1, 3), lit = of(0, 1.2)
      for (let y = 0; y < h; y++) for (let u = 0; u < w; u++) {
        const i = (y * w + u) * 4; if (F[i + 3] < 60) continue
        const X = (u + .5) / K, Y = (y + .5) / K, z = (X, Y) => (Y * c - X * s + high(X, Y) * tall) / p, q = z(X, Y), soften = Math.min(.5, Math.hypot(z(X + 1, Y) - q, z(X, Y + 1) - q) / K * 1.1), off = Math.abs(q - Math.floor(q) - .5) * 2, t = clamp(1.02 - lit(X, Y) * 1.12), on = Math.max(t < .06 ? 0 : t > .9 ? 1 : soft(-soften, soften, t - off), soft(30, 14, F[i])), body = F[i + 2] > 127 ? x.spot : x.lite, e = soft(.3, .7, F[i + 3] / 255)
        for (let k = 0; k < 3; k++) d[i + k] += (mix(body[k], dark[k], on) - d[i + k]) * e
      }
      g.putImageData(im, 0, 0)
    },
    dots(g, x) {                            // rings of dots round the middle of the picture. On dark paper they're light, on pale paper they're ink, and in between they glow out of a dark shape
      const p = 11.4, { at, focus, W, H, K, night } = x, glow = night || light(x.paper) < .72, [fx, fy] = focus, reach = Math.max(...[[0, 0], [W, 0], [0, H], [W, H]].map(([a, b]) => Math.hypot(a - fx, b - fy))), near = sampler(distance(x.T.m, x.T.w, x.T.h), x.T.w, x.T.h, 1 / C), quiet = css(blend(x.paper, night ? x.spot : x.dark, night ? .62 : .5)), lite = css(glow ? x.lite : x.dark), spot = css(glow ? x.spot : blend(x.spot, x.dark, .25))
      if (glow && !night && x.part !== 'out') { const im = g.getImageData(0, 0, x.w, x.h), d = im.data; for (let i = 0; i < d.length; i += 4) { const a = soft(.3, .7, x.F[i + 3] / 255); if (a) for (let e = 0; e < 3; e++) d[i + e] += (x.dark[e] - d[i + e]) * a } g.putImageData(im, 0, 0) }
      for (let k = 1, r = p * .5; r < reach + p; r += p, k++) { const n = Math.max(1, Math.round(2 * Math.PI * r / p)); for (let j = 0; j < n; j++) {
        const a = (j + (k % 2) * .5) / n * 2 * Math.PI, X = fx + r * Math.cos(a), Y = fy + r * Math.sin(a); if (X < -p || Y < -p || X > W + p || Y > H + p) continue
        const on = at(X, Y); let v, c
        if (x.part && (x.part === 'in') !== on.a > .5 || (x.part || on.a <= .5) && x.keep(X, Y) < p * 1.05) continue      // in a piece the words can lie on the thing itself
        if (on.a > .5) { v = glow ? .05 + .98 * on.l : .10 + .95 * (1 - on.l); if (x.least) v = on.l < .05 ? .16 : x.least + (1 - x.least) * clamp((v - .25) / .8); c = on.s > .5 ? spot : lite } else { const e = near(X, Y) * C; v = .035 + .16 * Math.exp(-e / 95) + .05 * (.5 + .5 * Math.cos(e / 34)); if (e < 9) v = 0; c = quiet }
        const z = p * .56 * Math.sqrt(clamp(v)); if (z < .5) continue; g.fillStyle = c; g.beginPath(); g.arc(X * K, Y * K, z * K, 0, 7); g.fill()
      } }
    },
    lines(g, x) {                           // straight lines that ride over the picture as if it were under a sheet
      const { W, H, K, w, h, at, night } = x, im = g.getImageData(0, 0, w, h), d = im.data, p = 17, a = x.angle * RAD, c = Math.cos(a), s = Math.sin(a), tall = 105, field = new Float32Array(W * H), T = new Float32Array(W * H), S = new Uint8Array(W * H)
      const high = blur(Float32Array.from({ length: W * H }, (_, i) => x.F1[i * 4 + 1] / 255 * (x.F1[i * 4 + 3] / 255)), W, H, 7)
      for (let y = 0; y < H; y++) for (let u = 0; u < W; u++) { const i = y * W + u, j = i * 4, on = x.F1[j + 3] > 127; field[i] = (y * c - u * s + high[i] * tall) / p; const l = x.F1[j] / 255; T[i] = on ? (night ? .10 + .86 * l : .14 + .84 * (1 - l)) : .13; S[i] = on ? x.F1[j + 2] > 127 ? 2 : 1 : 0 }
      const v = sampler(field, W, H, 1), t = sampler(T, W, H, 1), inks = [blend(x.paper, night ? x.spot : x.dark, .55), night ? x.lite : x.dark, night ? x.spot : blend(x.spot, x.dark, .2)]
      for (let y = 0; y < h; y++) for (let u = 0; u < w; u++) {
        const X = (u + .5) / K, Y = (y + .5) / K, k = S[Math.min(H - 1, Y | 0) * W + Math.min(W - 1, X | 0)]; if ((!k || x.part) && x.keep(X, Y) < 15 || x.part && (x.part === 'in') !== k > 0) continue
        const q = v(X, Y), gx = v(X + 1, Y) - q, gy = v(X, Y + 1) - q, soften = Math.min(.5, Math.hypot(gx, gy) / K * 1.1), off = Math.abs(q - Math.floor(q) - .5) * 2, on = soft(-soften, soften, t(X, Y) - off); if (on <= 0) continue
        const i = (y * w + u) * 4; for (let e = 0; e < 3; e++) d[i + e] += (inks[k][e] - d[i + e]) * on
      }
      g.putImageData(im, 0, 0)
    },
    blocks(g, x) {                          // big square dots, pushed out of a far point
      const { W, H, K, cell: c, x0, y0, cols, rows, F1 } = x, kind = new Uint8Array(cols * rows)
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        let a = 0, l = 0, s = 0, n = 0; for (let v = .1; v < 1; v += .2) for (let u = .1; u < 1; u += .2) { const X = x0 + (i + u) * c | 0, Y = y0 + (j + v) * c | 0; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; n++; const q = (Y * W + X) * 4; if (F1[q + 3] > 127) { a++; l += F1[q]; s += F1[q + 2] > 127 ? 1 : 0 } }
        if (a > n * .5) kind[j * cols + i] = x.typed ? (l / a < 60 ? 1 : s / a > .5 ? 4 : l / a < 200 ? 3 : 2) : s / a > .5 ? 4 : l / a < 62 ? 1 : l / a < 118 ? 3 : 2
      }
      const k = (i, j) => i >= 0 && j >= 0 && i < cols && j < rows ? kind[j * cols + i] : 0
      const { T } = x, on1 = (i, j) => k(i < 0 && T.x0 < C ? 0 : i >= cols && T.x1 > W - C ? cols - 1 : i, j < 0 && T.y0 < C ? 0 : j >= rows && T.y1 > H - C ? rows - 1 : j)       // where it runs off the sheet there's no outline
      if (!x.typed) { const edge = []; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (k(i, j) && !(on1(i - 1, j) && on1(i + 1, j) && on1(i, j - 1) && on1(i, j + 1))) edge.push(j * cols + i); edge.forEach(i => kind[i] = 1) }
      const { w, h } = x, on = new Float32Array(w * h), px = v => Math.round(v * K); for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (k(i, j)) for (let y = Math.max(0, px(y0 + j * c)); y < Math.min(h, px(y0 + (j + 1) * c)); y++) on.fill(1, y * w + clamp(px(x0 + i * c), 0, w), y * w + clamp(px(x0 + (i + 1) * c), 0, w))
      push(g, x, on, x.vp, .72, x.sides, Math.min(9, c * .4))
      const inks = [null, css(x.dark), css(x.lite), css(blend(x.lite, x.spot, .24)), css(x.spot)]
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (k(i, j)) { g.fillStyle = inks[k(i, j)]; g.fillRect((x0 + i * c) * K - .3, (y0 + j * c) * K - .3, c * K + .6, c * K + .6) }
    },
    pop(g, x) {                             // flat inks, thick lines and printer's dots, with the colour a little out of place
      const im = g.getImageData(0, 0, x.w, x.h), d = im.data, F = x.F, K = x.K, { dark, lite, spot } = x, sx = Math.round(9 * K), sy = Math.round(7 * K), dx = Math.round(26 * K), dy = Math.round(30 * K), off = 4 * Math.ceil(2 * K), dot = screen(15, 30, K), fall = x.night ? blend(spot, dark, .35) : dark
      const at = (u, y) => (clamp(y, 0, x.h - 1) * x.w + clamp(u, 0, x.w - 1)) * 4        // past the edge there's more of what's at the edge, or the colour that's out of place would stop short of it
      for (let y = 0; y < x.h; y++) for (let u = 0; u < x.w; u++) {
        const i = (y * x.w + u) * 4, put = (c, a) => { for (let k = 0; k < 3; k++) d[i + k] += (c[k] - d[i + k]) * a }, s0 = at(u - dx, y - dy), p0 = at(u + sx, y + sy)
        if (F[s0 + 3] > 60) put(fall, soft(.3, .7, F[s0 + 3] / 255))
        if (F[p0 + 3] > 60) {
          const a = soft(.3, .7, F[p0 + 3] / 255), L = F[p0] / 255, spots = n => F[p0 - n + 2] > 127 && F[p0 + n + 2] > 127, two = F[p0 + 2] > 127 || spots(off) || spots(off * x.w), q = dot(u, y), line = L < .07 || F[p0 - off] < 17 || F[p0 + off] < 17 || F[p0 - off * x.w] < 17 || F[p0 + off * x.w] < 17
          if (!x.photo && line) put(spot, a)
          else if (x.photo) put(L < .52 ? spot : lite, a), L >= .52 && put(spot, a * soft(-.06, .06, clamp((.80 - L) * 2.6) - q * .94 - .02))
          else if (two && x.shone) put(lite, a), put(spot, a * soft(-.06, .06, 1.06 - 1.5 * x.shone((u + .5) / K, (y + .5) / K) - q * .94))
          else put(two ? spot : lite, a), put(two ? dark : spot, a * soft(-.06, .06, clamp((two ? .40 : .62) - L * (two ? .9 : 1.05)) * 1.25 - q * .94 - .02))
        }
        const e = F[i + 3]; if (e > 60 && F[i] < (x.photo ? 70 : 17)) put(dark, soft(.3, .7, e / 255) * (x.photo ? soft(74, 62, F[i]) : 1))
      }
      g.putImageData(im, 0, 0)
    },
    words(g, x) {                           // rows of its own title, heavier where the picture is lighter
      const { W, H, K, at, night } = x, text = x.say.toUpperCase() + '  ', high = 15.5, wide = 9.6, weights = [100, 200, 300, 400, 500, 600, 700, 800, 900], cache = new Map(), shades = [x.lite, x.spot].map(v => Array.from({ length: 9 }, (_, i) => css(blend(night ? blend(x.paper, x.spot, .3) : x.dark, v, .30 + .70 * (i / 8) ** .7))))
      const stamp = (ch, z, ink) => { const key = ch + z + ink; if (!cache.has(key)) { const c = canvas(wide * 1.7 * K, high * 1.3 * K), p = pen(c); p.font = `${weights[z]} ${high * 1.12 * K}px Anybody`; p.fillStyle = shades[ink][z]; const m = p.measureText(ch).width; p.save(); p.translate(c.width / 2, high * 1.02 * K); p.scale(Math.min(1.3, wide * 1.02 * K / m), 1); p.fillText(ch, -m / 2, 0); p.restore(); cache.set(key, c) } return cache.get(key) }
      const base = night ? blend(x.paper, x.spot, .24) : x.dark, im = g.getImageData(0, 0, x.w, x.h), d = im.data; for (let i = 0; i < d.length; i += 4) { const a = soft(.3, .7, x.F[i + 3] / 255); if (a) for (let e = 0; e < 3; e++) d[i + e] += (base[e] - d[i + e]) * a } g.putImageData(im, 0, 0)
      for (let j = 0; j * high < H + high; j++) for (let i = 0; i * wide < W + wide; i++) {
        const X = (i + .5) * wide, Y = (j + .5) * high, on = at(X, Y); if (on.a < .5) continue
        const v = soft(.05, .78, on.l), z = clamp(Math.round(v * 9 - .5), 0, 8), ch = text[(i + j * 5) % text.length]; if (ch !== ' ' && v > .1) g.drawImage(stamp(ch, z, on.s > .5 ? 1 : 0), Math.round((X - wide * .85) * K), Math.round((Y - high * .65) * K))
      }
    }
  }
  PRINT.chrome = PRINT.carved
  const WEIGHT = { pop: 600, blocks: 500, banknote: 400 }       // how heavy an emoji's lines are drawn

  const BEHIND = {
    plain() {},
    rays(g, x) { const r = dice(x.seed + 3), n = 22 + (r() * 7 | 0), [a, b] = x.focus; g.fillStyle = css(x.tint); for (let i = 0; i < n; i++) { const s = (i + .12) / n * 2 * Math.PI, e = s + Math.PI / n * (.65 + .7 * r()); g.beginPath(); g.moveTo(a * x.K, b * x.K); g.lineTo((a + 2600 * Math.cos(s)) * x.K, (b + 2600 * Math.sin(s)) * x.K); g.lineTo((a + 2600 * Math.cos(e)) * x.K, (b + 2600 * Math.sin(e)) * x.K); g.fill() } },
    echo(g, x) {                            // its outline, again and again, wider each time
      const { w, h, K } = x, D = sampler(blur(distance(x.T.m, x.T.w, x.T.h), x.T.w, x.T.h, 2), x.T.w, x.T.h, 1 / C), im = g.getImageData(0, 0, w, h), d = im.data
      for (let y = 0; y < h; y++) for (let u = 0; u < w; u++) { const e = D((u + .5) / K, (y + .5) / K) * C, t = Math.pow(e / 46, .92), f = t % 2, on = f < 1 ? soft(0, .05 / K, f) : 1 - soft(1, 1 + .05 / K, f); if (on <= 0) continue; const i = (y * w + u) * 4; for (let k = 0; k < 3; k++) d[i + k] += (x.tint[k] - d[i + k]) * on }
      g.putImageData(im, 0, 0)
    },
    fade(g, x) { const { H, S } = x, lo = S.bottom + 30, hi = S.top - 40, deep = H - lo > 200; halftone(g, x, (u, y) => deep ? Math.max(.92 * soft(lo - 40, H + 60, y), .8 * soft(hi, -120, y)) : .62 * soft(H * .80, H * 1.12, y), x.night ? x.spot : x.dark, 25, 45) },
    stripes(g, x) { const { K } = x, r = dice(x.seed + 5), a = (r() > .5 ? 1 : -1) * (24 + 20 * r()); g.save(); g.translate(x.W / 2 * K, x.H / 2 * K); g.rotate(a * RAD); g.fillStyle = css(x.tint); for (let i = -20; i < 20; i++) g.fillRect(-2000 * K, i * 128 * K, 4000 * K, 64 * K); g.restore() },
    sun(g, x) { const { K } = x, [a, b] = x.focus, r = clamp(Math.max(x.T.x1 - x.T.x0, x.T.y1 - x.T.y0) * .54, 330, 640); g.fillStyle = css(x.tint2); g.beginPath(); g.arc(a * K, b * K, r * K, 0, 7); g.fill() },
    giant(g, x) { const c = canvas(x.w, x.h), p = pen(c), t = x.T.pose; place(p, [x.list[0]], { x: x.W * (t.x > x.W / 2 ? .3 : .7), y: x.H * .52, s: x.H * 1.25, turn: t.turn + 38, flip: t.flip }, x.K, q => q.alpha); p.globalCompositeOperation = 'source-in'; p.fillStyle = css(x.tint); p.fillRect(0, 0, x.w, x.h); g.drawImage(c, 0, 0) }
  }
  const FOOT = [                            // what grows out of the bottom edge of a story, where no words may go
    (g, x, lo, ink) => halftone(g, x, (u, y) => .86 * soft(lo, x.H + 90, y), ink, 25),
    (g, x, lo, ink) => halftone(g, x, (u, y) => .9 * soft(lo - 20, x.H + 60, y), ink, 54),
    (g, x, lo, ink) => { g.fillStyle = css(ink); for (let i = 0; i < 9; i++) { const t = (i + 1) / 9, s = (x.H - lo) / 9; g.fillRect(0, (lo + 40 + s * i) * x.K, x.w, s * (.10 + .74 * t) * x.K) } },
    (g, x, lo, ink) => {                    // a row of small ones, whole, along the bottom
      const c = canvas(x.w, x.h), p = pen(c), t = canvas(400, 400), q = pen(t); place(q, x.list, { x: 200, y: 200, s: 200, turn: 0, flip: x.T.pose.flip }, 1, l => l.alpha); const td = q.getImageData(0, 0, 400, 400).data; let x0 = 400, x1 = 0, y1 = 0, y2 = 400; for (let i = 0; i < 160000; i++) if (td[i * 4 + 3] > 127) { x0 = Math.min(x0, i % 400); x1 = Math.max(x1, i % 400); y1 = Math.max(y1, i / 400 | 0); y2 = Math.min(y2, i / 400 | 0) }
      const room = x.H - lo - 78, s = 200 * Math.min(room / (y1 - y2), 300 / (x1 - x0)), wide = (x1 - x0) / 200 * s + 30, n = Math.ceil(x.W / wide) + 1; for (let i = 0; i < n; i++) place(p, x.list, { x: x.W / 2 + (i - (n - 1) / 2) * wide - ((x0 + x1) / 2 - 200) / 200 * s, y: lo + 34 + room / 2 - ((y1 + y2) / 2 - 200) / 200 * s, s, turn: 0, flip: x.T.pose.flip }, x.K, l => x.made.get(l))
      const y0 = (x.H - 420) * x.K | 0, im = p.getImageData(0, y0, x.w, x.h - y0), d = im.data; for (let i = 0; i < d.length; i += 4) { if (d[i + 3]) d[i + 3] *= soft(14, 26, d[i]); d[i] = ink[0]; d[i + 1] = ink[1]; d[i + 2] = ink[2] } p.putImageData(im, 0, y0); g.drawImage(c, 0, 0)
    },
    (g, x, lo, ink) => { const r = dice(x.seed), s = 90; g.fillStyle = css(ink); for (let j = 0; j < 4; j++) for (let i = 0; i < 12; i++) if ((i + j) % 2 && r() > [0, .12, .45, .75][j]) g.fillRect(i * s * x.K, (x.H - (j + 1) * s) * x.K, s * x.K + .5, s * x.K + .5) },
    (g, x, lo, ink) => { g.fillStyle = css(ink); for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) { const s = 120, h = s * [1, .62, .3][j], X = i * s, Y = x.H - j * s; g.beginPath(); g.moveTo(X * x.K, Y * x.K); g.lineTo((X + s / 2) * x.K, (Y - h) * x.K); g.lineTo((X + s) * x.K, Y * x.K); g.fill() } },
    () => {}
  ]
  const paper = (g, x) => {                 // uneven ink, and a few specks where the paper shows
    const r = dice(99), sw = 68, sh = Math.round(68 * x.H / x.W), c = canvas(sw, sh), p = pen(c), m = p.createImageData(sw, sh); for (let i = 0; i < m.data.length; i += 4) { m.data[i] = r() * 255; m.data[i + 3] = 255 } p.putImageData(m, 0, 0)
    const b = canvas(x.W, x.H), q = pen(b); q.imageSmoothingQuality = 'high'; q.drawImage(c, -16, -16, x.W + 32, x.H + 32); const cloud = q.getImageData(0, 0, x.W, x.H).data, im = g.getImageData(0, 0, x.w, x.h), d = im.data
    for (let y = 0; y < x.h; y++) for (let u = 0; u < x.w; u++) { const a = u / x.K | 0, e = y / x.K | 0, n = (cloud[(e * x.W + a) * 4] / 255 - .5) * 11 + grain(a + 77, e + 31) * 9 + (grain(a + 13, e + 200) > .462 ? 46 : 0), i = (y * x.w + u) * 4; d[i] += n; d[i + 1] += n; d[i + 2] += n }
    g.putImageData(im, 0, 0)
  }

  // ---------------------------------------------------------------- a recipe, tidied up
  const SAME = { '3d': 'carved', sculpted: 'carved', engraved: 'banknote', engraving: 'banknote', etched: 'banknote', etching: 'banknote', money: 'banknote', currency: 'banknote', grain: 'carved', metal: 'chrome', polished: 'chrome', halftone: ['dots', 'fade'], halftones: ['dots', 'fade'], dots: 'fade', dotted: ['dots', 'fade'], glowing: 'dots', rings: 'dots', wave: 'lines', op: 'lines', pixel: 'blocks', pixels: 'blocks', voxel: 'blocks', flat: 'pop', comic: 'pop', stencil: 'pop', 'pop-art': 'pop', popart: 'pop', screenprint: 'pop', text: 'words', type: 'words', ascii: 'words', side: 'beside', hug: 'beside', left: 'beside', right: 'beside', around: 'grip', wrap: 'grip', between: 'grip', front: 'behind', over: 'behind', back: 'behind', in: 'inside', within: 'inside', radial: 'burst', explode: 'burst', none: 'plain', solid: 'plain', burst: 'rays', sunburst: 'rays', contour: 'echo', outline: 'echo', gradient: 'fade', shadow: 'giant', diagonal: 'stripes', circle: 'sun', big: 'giant' }
  const pick = (v, list, else_) => {        // the word meant, wherever it stands in what the AI wrote
    const words = String(v || '').toLowerCase().split(/[^a-z\d]+/).filter(Boolean), known = t => list.includes(t) ? t : [].concat(SAME[t] || []).find(s => list.includes(s)) || list.find(l => t.startsWith(l))
    return known(words.join('-')) || words.map(known).find(Boolean) || else_
  }
  const ink = (v, else_) => {               // "#ff7a45", "ff7a45", "#f74", "#ff7a45 (coral)", "tomato", "rgb(255, 122, 69)"
    const t = String(v || '').trim(), m = t.match(/#([\da-f]{6}|[\da-f]{3})\b/i) || t.match(/^([\da-f]{6}|[\da-f]{3})$/i); if (m) return '#' + (m[1].length === 3 ? [...m[1]].map(c => c + c).join('') : m[1]).toLowerCase()
    if (t && ruler) { ruler.fillStyle = '#010203'; ruler.fillStyle = t; const named = ruler.fillStyle; if (/^#[\da-f]{6}$/.test(named) && named !== '#010203') return named } return else_
  }
  const SPARE = [['#ff4a1c', '#120b0a', '#ffffff', '#1f6bff'], ['#0f2a5c', '#050b1c', '#f4f1e6', '#ff5a3c'], ['#f2c61d', '#17120a', '#ffffff', '#d3216b'], ['#1fa36b', '#07190f', '#fff8e8', '#ff8fc0'], ['#e9dfc8', '#15110c', '#ffffff', '#e0391f'], ['#6a3df0', '#0c0624', '#ffffff', '#ffd21f']]
  const EMOJIS = /(?:\p{RI}\p{RI}|[#*\d]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:\uFE0F|\p{EMod})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{EMod})?)*)/gu
  const mend = (raw, i = 0) => {
    const r = typeof raw === 'object' && raw ? { ...raw } : {}, p = r.picture ?? r.emoji ?? r.photo, given = r.inks || r.colours || r.colors || {}, spare = SPARE[i % SPARE.length], wrong = []
    let q = typeof p === 'string' ? (/^\s*<svg|\.svg$/i.test(p) ? { drawing: p } : /^(data:|https?:|\.|\/)|\.(png|jpe?g|webp|heic)$/i.test(p) ? { photo: p } : { emoji: p }) : Array.isArray(p) ? { emoji: p.join(' ') } : { ...(p || {}) }
    if (q.emoji !== undefined) {            // one emoji, or two that get joined, even with words round them
      const all = String(q.emoji).match(EMOJIS) || []; if (all.length) { q.emoji = all[0]; if (all[1] && all[1] !== all[0] && !q.with) { q.with = all[1]; q.where ??= 'middle' } } else { if (String(q.emoji).trim()) wrong.push(`The picture came as words ("${String(q.emoji).trim().slice(0, 40)}"), not as an emoji. Pick one yourself, or ask your AI for one.`); delete q.emoji }
    }
    if (typeof q.with === 'string' && !(q.with.match(EMOJIS) || [])[0]) delete q.with; else if (typeof q.with === 'string') q.with = q.with.match(EMOJIS)[0]
    if (q.letters !== undefined) { q.letters = [...String(q.letters).trim()].slice(0, 4).join(''); if (!q.letters) delete q.letters }
    if (typeof q.pixels === 'string') q.pixels = q.pixels.trim().split(/\n|\//); if (q.pixels && !(Array.isArray(q.pixels) && q.pixels.some(l => /[#oO+*@]/.test(l)))) delete q.pixels
    const inks = Array.isArray(given) ? Object.fromEntries((all => { const lit = [...all].sort((a, b) => light(hex(a)) - light(hex(b))), rest = all.filter(c => c !== lit[0] && c !== lit[lit.length - 1]); return [['paper', rest[0]], ['dark', lit[0]], ['light', lit[lit.length - 1]], ['spot', rest[1]]] })(given.map(c => ink(typeof c === 'object' && c ? c.hex || Object.values(c)[0] : c)).filter(Boolean))) : given
    const side = /left/i.test(r.side || r.words) ? 'left' : 'right', turn = Number.isFinite(+q.turn) && q.turn !== undefined && q.turn !== null ? +q.turn : null
    const made = { paper: ink(inks.paper || inks.background, spare[0]), dark: ink(inks.dark || inks.ink, spare[1]), light: ink(inks.light, spare[2]), spot: ink(inks.spot || inks.accent, spare[3]), title: inks.title }, off = c => Math.hypot(...hex(c).map((v, k) => v - hex(made.paper)[k])); if (off(made.spot) < 80) made.spot = SPARE.map(s => s[3]).sort((a, b) => off(b) - off(a))[0]      // a second colour nobody would see
    return { idea: String(r.idea || ''), picture: q, draw: pick(r.draw, DRAW, DRAW[i % DRAW.length]), words: pick(r.words, WORDS, WORDS[i % WORDS.length]), ground: pick(r.ground, GROUND, 'plain'), font: String(r.font || ['Anybody', 'Dela Gothic One', 'Rubik'][i % 3]).split(/[,(]/)[0].replace(/["']/g, '').trim(), turn, flip: !!q.flip, side, title: r.title, seed: +r.seed || i * 31 + 7, lift: r.lift, firm: !!r.firm, wrong, inks: made }
  }
  const read = text => {                    // the recipes in whatever a chat answered: with words round them, curly quotes, comments or commas too many
    const t = String(text || '').replace(/[\u201c\u201d\u201e\u2033]/g, '"').replace(/[\u2018\u2019]/g, "'").replace(/\u00a0/g, ' '), found = []
    const loose = s => { for (const f of [s => s, s => s.replace(/^\s*\/\/.*$/gm, '').replace(/([{[,])[ \t]*\/\/.*$/gm, '$1').replace(/,(\s*[}\]])/g, '$1'), s => s.replace(/([{,]\s*)([A-Za-z_]\w*)\s*:/g, '$1"$2":').replace(/'([^'\n]*)'(\s*[,:}\]])/g, '"$1"$2').replace(/,(\s*[}\]])/g, '$1'), s => s.replace(/}(\s*){/g, '},$1{').replace(/,(\s*[}\]])/g, '$1')]) try { return JSON.parse(s = f(s)) } catch { } }
    const good = r => r && typeof r === 'object' && !Array.isArray(r) && (r.picture ?? r.emoji ?? r.photo) !== undefined, take = v => { if (good(v)) found.push(v); else if (Array.isArray(v)) v.forEach(take); else if (v && typeof v === 'object') Object.values(v).forEach(take) }
    for (let i = 0; i < t.length; i++) if (t[i] === '{' || t[i] === '[') {        // every whole { } or [ ] that turns out to be data
      let deep = 0, quoted = false, end = -1; for (let j = i; j < t.length; j++) { const c = t[j]; if (c === '\\') j++; else if (c === '"') quoted = !quoted; else if (!quoted && (c === '{' || c === '[')) deep++; else if (!quoted && (c === '}' || c === ']') && !--deep) { end = j; break } }
      if (end < 0) continue; const v = loose(t.slice(i, end + 1)), n = found.length; if (v !== undefined) take(v); if (found.length > n) i = end
    }
    const whole = found.filter(r => r.picture !== undefined); return whole.length ? whole : found         // not the bits of recipe that people quote while they talk
  }
  const face1 = p => typeof p === 'string' ? p : p && (p.emoji || p.letters || (p.photo ? 'photo' : p.drawing ? 'drawing' : 'pixels')) || ''
  const vary = (recipes, past = []) => {    // three posters for one job share nothing, and none of them repeats one of the last nine
    const list = recipes.map((r, i) => mend(r, i)), used = past.slice(-9).map(p => p.draw + ' ' + p.words), same = (a, b) => Math.hypot(...hex(a).map((v, k) => v - hex(b)[k])) < 90
    const next = (all, bad, from) => { for (let i = 1; i < all.length; i++) { const v = all[(all.indexOf(from) + i) % all.length]; if (!bad(v)) return v } return from }
    const notes = list.map((r, i) => {
      const before = list.slice(0, i), was = { ...r }, changed = []
      if (before.some(b => b.draw === r.draw)) r.draw = next(DRAW, v => list.some((b, j) => j !== i && b.draw === v), r.draw); if (r.draw !== was.draw) changed.push(`how it's drawn, to "${r.draw}"`)
      if (before.some(b => b.words === r.words) || used.includes(r.draw + ' ' + r.words)) r.words = ['grip', 'beside', 'behind', 'burst', 'inside'].find(v => !before.some(b => b.words === v) && !used.includes(r.draw + ' ' + v)) || r.words; if (r.words !== was.words) changed.push(`how its words are set, to "${r.words}"`)
      const clash = c => before.some(b => same(b.inks.paper, c)); if (clash(r.inks.paper)) { const paper = [r.inks.spot, ...SPARE.map(p => p[0])].find(c => !clash(c) && c !== r.inks.paper); if (paper) { r.inks = { ...r.inks, paper, spot: paper === r.inks.spot ? r.inks.paper : r.inks.spot }; changed.push('its colours') } }
      if (before.some(b => b.font === r.font)) { r.font = ['Dela Gothic One', 'Bowlby One', 'Rubik', 'Anton', 'Titan One', 'Archivo'].find(f => !list.some(b => b.font === f)) || r.font; changed.push('its typeface') }
      const lately = changed.length === 1 && r.words !== was.words && !before.some(b => b.words === was.words)      // nothing here is like it, so it was an older one
      return changed.length ? [`${lately ? 'You made one like this lately' : 'It was too close to another one'}, so I changed ${changed.join(', and ')}.`] : []
    })
    return { recipes: list, notes }
  }
  const lately = (r, past = []) => past.slice(-9).filter(p => p.draw === r.draw).map(p => p.words)      // the ways of setting words it shouldn't fall back on
  const mark = r => ({ picture: face1(r.picture), draw: r.draw, words: r.words, paper: r.inks.paper })     // what's worth remembering about a poster

  // ---------------------------------------------------------------- the whole sheet
  let plain = null
  const basics = () => plain ||= fetched('https://fonts.googleapis.com/css2?family=Archivo:wght@700&family=Noto+Sans+Devanagari:wght@700&family=Noto+Emoji:wght@300..700&family=Anybody:wght@100..900&display=block').then(css => css ? styled(css) : net.missed++)
  const theirs = p => [p.emoji, p.with && (p.with.emoji || p.with)].find(t => typeof t === 'string' && borrowed(t))
  const tuned = inks => {                   // dark enough to be a line, and light enough to shine
    const c = Object.fromEntries(['paper', 'dark', 'light', 'spot'].map(n => [n, hex(inks[n])])); for (let i = 0; i < 12 && light(c.dark) > .06; i++) c.dark = blend(c.dark, [0, 0, 0], .3); for (let i = 0; i < 12 && light(c.light) < .62; i++) c.light = blend(c.light, [255, 255, 255], .3); return c
  }
  const draw = async (raw, facts, { sheet = 'story', k = 1, index = 0, avoid = [] } = {}) => {
    facts = { ...facts, title: Array.isArray(facts.title) ? facts.title.map(t => String(t).trim().toUpperCase()) : String(facts.title || '').trim().toUpperCase() }
    const S = SHEETS[sheet] || SHEETS.story, { w: W, h: H } = S, K = k, w = W * K, h = H * K, r = mend(raw, index), notes = [...r.wrong], said = []; if (!['photo', 'drawing', 'pixels', 'letters', 'emoji'].some(k => r.picture[k])) r.picture = { letters: [...(Array.isArray(facts.title) ? facts.title.join('') : facts.title) || '?'][0] }
    const same = t => String(Array.isArray(t) ? t.join(' ') : t || '').toLowerCase().replace(/\s+/g, ' ').trim(); if (r.title && same(r.title) !== same(facts.title)) { if (facts.title) r.title = undefined }
    if (Array.isArray(facts.title)) { r.title = facts.title; facts = { ...facts, title: facts.title.join(' ') } }
    if (!facts.title) facts = { ...facts, title: same(r.title) || 'UNTITLED' }; if (!raw?.seed) r.seed = [...same(facts.title) + JSON.stringify(r.picture.emoji || r.picture.letters || '') + index].reduce((h, ch) => (h * 31 + ch.codePointAt(0)) % 99991, 7)
    if (r.title) r.title = [].concat(r.title).map(t => String(t).trim().toUpperCase())
    if (r.picture.photo && !/[:.\/]/.test(r.picture.photo)) { if (facts.photo) r.picture.photo = facts.photo; else { notes.push('This recipe asks for a photo, but there isn\'t one. It shows the first letter instead.'); r.picture = { letters: [...facts.title][0] } } }
    const title = split(r.title || facts.title), lines = (facts.lines || []).map(l => String(l).trim().toUpperCase()).filter(Boolean), link = String(facts.link || '').trim().replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''), from = String(facts.from || '').trim().toUpperCase(), allText = [title.join(' '), ...lines, link, from].join(' ')
    await basics(); const foreign = net.missed ? undefined : theirs(r.picture); if (foreign) notes.push(`${foreign} isn't among Google's drawings, so this is this computer's own, and that may not be free to publish. Pick another one.`)
    if (!net.missed) await Promise.all([inked('700 30px Archivo', allText), JOINS.test(allText) && inked('700 30px "Noto Sans Devanagari"', allText), ...(r.draw === 'words' ? [1, 3, 5, 7, 9].map(n => inked(`${n}00 30px Anybody`, allText)) : [])])
    if (/script|lobster|pacifico|vibes|satisfy|caveat|sacramento|cursive|handwrit|allura|parisienne|courgette|yellowtail|cookie|tangerine|shadows into/i.test(r.font)) { notes.push(`${r.font} is handwriting, and it falls apart in capitals, so I used Bowlby One.`); r.font = 'Bowlby One' }
    let f = await face(r.font, allText.toUpperCase() + allText); if (!f) { if (!net.missed) notes.push(`There's no typeface called ${r.font} on Google Fonts, so I used Anybody.`); f = await face('Anybody', allText) || { name: 'Impact', weight: 400, wide: false } }
    const e = !JOINS.test(lines.join('')) && mixedUp(f) && await face('Archivo', allText) || f        // the typeface for the facts

    // inks
    const c = tuned(r.inks), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const night = light(c.paper) < .09, fair = [c.light, c.dark].sort((a, b) => contrast(b, c.paper) - contrast(a, c.paper)), wish = { spot: c.spot, dark: c.dark, light: c.light }[r.inks.title]
    const big = wish && contrast(wish, c.paper) >= 3 ? wish : contrast(c.light, c.paper) >= 3 ? c.light : c.dark, fine = contrast(big, c.paper) >= 4.5 ? big : fair[0], away = big === c.dark ? c.light : c.dark
    let tint = blend(c.paper, night ? c.spot : away, night ? .16 : away === c.light ? .30 : .11); while (contrast(big, tint) < 2.6 && contrast(big, c.paper) >= 3) tint = blend(tint, c.paper, .3)

    const list = await picture(r.picture, f, WEIGHT[r.draw] || 300, ['grip', 'burst', 'inside'].includes(r.words)), floor = list[0].floor ?? null, put = trial(list, W, H), tryit = pose => { const T = put(floor === null ? pose : { ...pose, y: Math.max(pose.y, H + 6 - floor * pose.s) }), more = list.slice(1); if (more.length) { const p = T.pose, cs = Math.cos(p.turn * RAD) * p.s, sn = Math.sin(p.turn * RAD) * p.s, in_ = more.filter(q => { const u = q.x * (p.flip ? -1 : 1), x = p.x + u * cs - q.y * sn, y = p.y + u * sn + q.y * cs, m = q.s * p.s * .33; return x > m && y > m && x < W - m && y < H - m }).length; if (in_ < more.length * .6) T.seen = 0 } return T }, turns = r.turn !== null ? [r.turn, r.turn - 7, r.turn + 7] : r.picture.photo || r.picture.pixels || r.draw === 'blocks' ? [0] : [0, -13, 13, -26, 26], poses = (ss, xs, ys, ts = turns) => every(ss, xs, ys, ts).map(([s, x, y, turn]) => ({ s, x, y, turn, flip: r.flip }))
    const full = r.draw === 'dots' || r.draw === 'lines', L0 = () => S.side, R0 = () => W - S.side, room = (L1, R1) => (a, b) => { const [L, R] = lean(a, b, L1, R1); let t = 0; for (let i = 0; i <= 6; i++) { const y = mix(a, b, i / 6); t += Math.max(60, R(y) - L(y)) } return t / 7 }
    const natural = (l, t = f) => { const m = measured(l, t); return (m.find(e => e.s === 'condensed') || m.find(e => e.s === 'normal') || m[m.length >> 1]).r }
    const row = (items, x0, x1, y1, most) => {          // the facts side by side, as big as they'll go
      if (!items.length) return { set: [], top: y1 }
      const wide = x1 - x0, size = get => Math.min(most, wide / (items.reduce((t, l) => t + get(l), 0) + 1.15 * (items.length - 1))), slim = l => range(l, e)[0], usual = l => natural(l, e), a = size(usual), use = a >= 40 ? usual : slim, z = a >= 40 ? a : size(slim)
      if (z < 34 && items.length > 1) { const low = row(items.slice(Math.ceil(items.length / 2)), x0, x1, y1, most), high = row(items.slice(0, Math.ceil(items.length / 2)), x0, x1, low.top - 18, most); return { set: [...high.set, ...low.set], top: high.top } }
      const ws = items.map(l => use(l) * z), gap = items.length > 1 ? (wide - ws.reduce((t, v) => t + v, 0)) / (items.length - 1) : 0; let u = x0
      const step = ws.reduce((t, v) => t + v, 0) > wide * .42 ? gap : Math.min(gap, z * 2.6), bars = step < z * 1.7, set = items.map((l, i) => { const a = u, b = u + ws[i]; u = b + step; return { kind: 'along', l: { text: l, f: e, y0: y1 - z, y1 }, L: () => a, R: () => b, ink: z < 44 ? fine : big, size: z, front: z < 44 } })
      if (bars) set.slice(1).forEach(e => { const m = e.L() - step / 2; set.push({ kind: 'bar', x: m - z * .055, y: y1 - z, w: z * .11, h: z, ink: big }) })
      return { set, top: y1 - z }
    }
    const size = (text, z, track) => note(ruler, 1, text, 0, 0, z, '#fff', { dry: true, track }).w
    const logo = facts.logoImage || null, small = (text, x, y, size, max, track) => ({ kind: 'note', text, x, y, size, max, track })
    const signed = (x0, x1, bottom, max = x1 - x0) => {  // who it's from and where to go, at the foot
      const set = [], lh = 84, lw = logo ? lh * logo.width / logo.height : 0; let y = bottom
      const slim = logo && max < 640, most = max - (lw && !slim ? lw + 24 : 0); if (logo && !slim) set.push({ kind: 'logo', x: x1 - lw, y: bottom - lh, w: lw, h: lh })
      if (from) { set.push(small(from, x0, y - 2, S.small * .95, most, .07)); y -= 50 }
      if (link) { const at = link.lastIndexOf('/', link.length - 2) + 1, parts = size(link, 34, 0) > most && at > 3 ? [link.slice(0, at), link.slice(at)] : [link], z = Math.min(42, ...parts.map(p => 42 * most / size(p, 42, 0))); for (const p of parts.reverse()) { set.push(small(p, x0, y - 3, z, most, 0)); y -= z * 1.2 } y -= 7 }
      if (slim) { const z = Math.min(1, max / lw); set.push({ kind: 'logo', x: x0, y: y - 22 - lh * z, w: lw * z, h: lh * z }); y -= 34 + lh * z }
      return { set, top: logo && !slim ? Math.min(y, bottom - lh - 14) : y }
    }
    const strip = y => {                    // the same on one line across the top, for when the picture fills the foot
      const set = [], lh = 66, lw = logo ? lh * logo.width / logo.height : 0, x1 = W - S.side - (lw ? lw + 26 : 0), wide = x1 - S.side; if (logo) set.push({ kind: 'logo', x: W - S.side - lw, y, w: lw, h: lh })
      const a = link ? size(link, 36, 0) : 0, b = from ? size(from, S.small * .95, .07) : 0, one = a + b + 60 <= wide, base = y + (logo ? 46 : 28)
      if (link) set.push(small(link, S.side, base, 36, wide, 0)); if (from) set.push(one ? small(from, link ? x1 - b : S.side, base, S.small * .95, wide, .07) : small(from, S.side, base + 42, S.small * .95, wide, .07))
      return { set, end: set.length ? Math.max(logo ? y + lh : 0, base + (one || !link || !from ? 6 : 48)) + 24 : y }
    }
    const groups = [], halves = t => { if (t.length < 21) return [t]; const at = [...t.matchAll(/ /g)].map(m => m.index).sort((a, b) => Math.abs(a - t.length / 2) - Math.abs(b - t.length / 2))[0]; return at ? [t.slice(0, at), t.slice(at + 1)] : [t] }, broken = lines.flatMap(halves)
    if (broken.length > lines.length) groups.push(broken); for (let b = 0; b < 1 << Math.max(0, lines.length - 1); b++) { const g = []; lines.forEach((l, i) => { if (i && b >> (i - 1) & 1) g[g.length - 1] += ' | ' + l; else g.push(l) }); groups.push(g) }
    const fill = (y0, y1, room) => {  // the title in as many lines as looks best, the facts together under it, and every line as wide as its space
      const titles = [...new Map((r.title ? [title] : [4, 6, 8, 11].map(n => split(facts.title, n))).map(t => [t.join('|'), t])).values()]
      let win = null; for (const t of titles) for (const g of lines.length ? groups : [[]]) {
        const s = stack([...t.map(x => ({ text: x, f, weight: 1.7, title: true })), ...g.map(x => ({ text: x, f: e, weight: 1 }))], y0, y1, room, 15), hs = s.rows.map(l => l.y1 - l.y0), th = hs.slice(0, t.length), fh = hs.slice(t.length), all = y1 - y0, least = Math.min(...hs)
        const score = Math.min(fh.length ? Math.min(...th) / Math.max(...fh) : 1.6, 1.6) + th.reduce((a, v) => a + v, 0) / all * 1.3 + Math.min(1, least / 58) * .8 - Math.max(0, 34 - least) * .2 - s.left / all * 1.4 - (s.tight - 1) * 5 - (g.length - 1) * .05; if (!win || score > win.score) win = { ...s, score, least }
      }
      return win
    }
    const foot = items => { const a = signed(S.side, W - S.side, S.bottom), b = row(items, S.side, W - S.side, a.top - 12, 92); return { set: [...b.set, ...a.set], top: items.length ? b.top : a.top } }

    const layouts = {
      beside() {
        const right = r.side !== 'left', gap = right || full || night ? 26 : 74, turned = !!r.picture.emoji
        const wins = few(poses([.5, .6, .7, .8, .92, 1.05].map(v => v * H), [.5, .6, .7, .8, .9, 1].map(v => (right ? v : 1 - v) * W), [.4, .5, .6].map(v => v * H)), pose => {
          const T = tryit(turned && !right ? { ...pose, flip: !pose.flip } : pose); if (T.seen < .8 || T.area < .1) return null
          const e = rim(T, right ? 'left' : 'right', gap, right ? W - S.side + gap : S.side - gap), L = right ? L0 : y => Math.max(S.side, e(y)), R = right ? y => Math.min(W - S.side, e(y)) : R0; let ok = 0, sum = 0, n = 0, low = 1e9
          for (let y = S.top; y <= S.bottom; y += 16) { const v = R(y) - L(y); n++; if (v > 370) ok++; sum += Math.min(v, 600); low = Math.min(low, v) } if (ok < n * .8 || low < 200) return null
          return { T, L, R, score: Math.min(T.area, .4) * 3 + ok / n + sum / n / 600 * .7 + T.seen * .8 }
        }, 12)
        const settled = win => { const ys = [-150, -110, -70, -30, 0].map(d => S.bottom + d), x0 = Math.max(...ys.map(win.L)), end = signed(x0, Math.min(...ys.map(win.R)), S.bottom), y1 = end.top - 24, get = room(win.L, win.R), s = fill(S.top, y1, get), names = s.rows.filter(l => l.title), free = y1 - names[names.length - 1].y1 - 60
        if (s.left > 110 && lines.length) {   // title at the top, facts at the foot, and the picture between them
          const most = names.reduce((t, l) => t + l.y1 - l.y0, 0) / names.length / 1.6; let top = null
          for (const g of groups) { let y = y1, small = 1e9, wild = 0; const set = [...g].reverse().map(t => { const [lo, hi] = range(t, e); let z = 90; for (let i = 0; i < 10; i++) { const v = get(y - z, y); z = (z + clamp(v / natural(t, e), v / hi / 1.12, v / lo / .92)) / 2 } const l = { text: t, f: e, y0: y - z, y1: y }; small = Math.min(small, z); wild = Math.max(wild, z); y -= z + 15; return l }), score = Math.min(small, 80) - Math.max(0, 34 - small) * 4 - Math.max(0, wild - most) * 1.5 - Math.max(0, y1 - y - free) * 3 - g.length; if (!top || score > top.score) top = { set, score } }
          s.rows = [...names, ...top.set]
        }
        return { T: win.T, score: win.score + Math.min(1, names.reduce((t, l) => t + l.y1 - l.y0, 0) / names.length / 200) * 1.5, set: [...s.rows.map(l => ({ kind: 'along', l, L: win.L, R: win.R, ink: big, size: l.y1 - l.y0, front: !names.includes(l) })), ...end.set] } }
        return best(wins, settled)
      },
      grip() {
        if (JOINS.test(facts.title)) return null
        const one = title.length === 1 && lines.length > 0, all = one ? [title[0], lines[0]] : title, ft = foot(one ? lines.slice(1) : lines), at = Math.ceil(all.length / 2), top = all.slice(0, at), low = all.slice(at), join = l => l.join(' ').length <= 10 ? [l.join(' ')] : l, over = join(top), under = join(low)
        const tall = l => Math.min(150, (W - 2 * S.side) / range(l, f)[1] / 1.05, (W - 2 * S.side) / natural(l)), extra = []; let y0 = S.top, y1 = ft.top - 36
        for (const l of over.slice(0, -1)) { const t = tall(l); extra.push({ kind: 'along', l: { text: l, f, y0, y1: y0 + t }, L: L0, R: R0, ink: big, size: t }); y0 += t + 16 }
        for (const l of under.slice(1).reverse()) { const t = tall(l); extra.push({ kind: 'along', l: { text: l, f, y0: y1 - t, y1 }, L: L0, R: R0, ink: big, size: t }); y1 -= t + 16 }
        const my = (y0 + y1) / 2, win = best(poses([.34, .42, .5, .58, .66, .76, .88, 1, 1.15].map(v => v * W), [.5, .44, .56].map(v => v * W), [my - 50, my, my + 50]), pose => {
          const T = tryit(pose); if (T.seen < .84) return null; const cy = (T.y0 + T.y1) / 2, tuck = full ? -17 : 9, a = rim(T, 'top', -tuck, 1e4), b = rim(T, 'bottom', full ? 17 : r.draw === 'pop' ? 46 : 24, -1e4), up = new Float32Array(T.w), dn = new Float32Array(T.w)
          for (let i = 0; i < T.w; i++) { const x = (i + .5) * C; up[i] = Math.min(a(x), cy - 9) - y0; dn[i] = y1 - Math.max(b(x), cy + 9) }
          const easy = l => { const e = smooth1(l, 20).map((v, i) => Math.min(v, l[i] + 12)); let lo = 1e9; for (let i = S.side / C | 0; i < (W - S.side) / C; i++) lo = Math.min(lo, e[i]); return { lo, at: x => { const u = clamp(x / C - .5, 0, T.w - 1.001), i = u | 0; return Math.min(mix(e[i], e[i + 1], u - i), lo * 2.1 + 50) } } }, p = easy(up), q = easy(dn), lo = Math.min(p.lo, q.lo); if (lo < 100) return null
          return { T, B: x => y0 + p.at(x), U: x => y1 - q.at(x), score: Math.min(T.area, .4) * 4 + T.seen * .6 + Math.min(lo, 150) / 150 * .3 - (r.turn === null ? Math.abs(pose.turn) / 26 * .22 : 0) }
        }); if (!win) return null
        return { T: win.T, set: [...extra, { kind: 'across', text: over[over.length - 1], f, x0: S.side, x1: W - S.side, T: () => y0, B: win.B, ink: big, size: 105 }, ...(under.length ? [{ kind: 'across', text: under[0], f: one ? e : f, x0: S.side, x1: W - S.side, T: win.U, B: () => y1, ink: big, size: 105 }] : []), ...ft.set] }
      },
      behind() {
        const top = strip(S.top), head = row(lines, S.side, W - S.side, top.end + 92, 92), drop = top.end - head.top, set = head.set.map(e => e.l ? { ...e, l: { ...e.l, y0: e.l.y0 + drop, y1: e.l.y1 + drop } } : { ...e, y: e.y + drop }), y0 = lines.length ? top.end + 92 + drop + 30 : top.end
        const cw = W / C, ch = Math.round(H / C); let top1 = null
        for (const t of [...new Map((r.title ? [title] : [5, 7, 10].map(n => split(facts.title, n))).map(t => [t.join('|'), t])).values()]) {
          const s = stack(t.map(t => ({ text: t, f, weight: 1 })), y0, y0 + (S.bottom - y0) * .62, room(L0, R0), 16), share = (s.end - y0) / (S.bottom - y0), who = new Int16Array(cw * ch), names = []; if (s.tight > 1.12) continue
          for (const l of s.rows) { const p = pen(canvas(cw, ch)); along(p, 1 / C, l, L0, R0, '#fff'); const d = p.getImageData(0, 0, cw, ch).data, wd = t => { ruler.font = `${f.weight} 100px "${f.name}"`; return ruler.measureText(t).width }, all = wd(l.text), ends = [...l.text].map((_, i) => wd([...l.text].slice(0, i + 1).join('')) / all), from = names.length; [...l.text].forEach(t => names.push(t)); for (let i = 0; i < who.length; i++) if (d[i * 4 + 3] > 127) { const u = ((i % cw) * C - S.side) / (W - 2 * S.side); who[i] = from + 1 + Math.max(0, ends.findIndex(e => u <= e)) } }
          const size = new Float32Array(names.length + 1), hid = new Float32Array(names.length + 1); for (const v of who) size[v]++
          const win = best(poses([.42, .5, .6, .7, .8].map(v => v * H), [.5, .38, .62, .3, .7].map(v => v * W), [.58, .66, .74, .82, .9].map(v => v * H)), pose => {
            const T = tryit(pose); if (T.seen < .66 || T.y0 < y0 + 20) return null; hid.fill(0); for (let i = 0; i < who.length; i++) if (T.m[i]) hid[who[i]]++
            let worst = 0, sum = 0, n = 0; for (let i = 1; i < size.length; i++) if (size[i]) { const v = hid[i] / size[i]; worst = Math.max(worst, v); sum += v; n++ } const mean = sum / n; if (worst > .34 || mean > .2) return null
            return { T, s, score: Math.min(T.area, .45) * 2.9 + T.seen * .8 + soft(0, .10, mean) * .7 - Math.max(0, T.y0 - s.end) / 400 + Math.min(share, .42) * 1.8 }
          }); if (win && (!top1 || win.score > top1.score)) top1 = win
        }
        const win = top1; if (!win) return null; const s = win.s
        return { T: win.T, set: [...set, ...s.rows.map(l => ({ kind: 'along', l, L: L0, R: R0, ink: big, size: l.y1 - l.y0 })), ...top.set] }
      },
      inside() {
        const busy = (p, L, R, y0, y1) => {  // how much of the space for the words is already drawn on
          const on = list[0].lines; if (!on) return list[0].photo ? 1 : 0; const cs = Math.cos(p.turn * RAD), sn = Math.sin(p.turn * RAD); let n = 0, all = 0
          for (let j = 0; j < 50; j++) { const Y = mix(y0, y1, (j + .5) / 50), a = L(Y), b = R(Y); for (let i = 0; i < 40; i++) { const dx = (mix(a, b, (i + .5) / 40) - p.x) / p.s, dy = (Y - p.y) / p.s, u = (dx * cs + dy * sn) * (p.flip ? -1 : 1) + .5, v = dy * cs - dx * sn + .5; all++; if (u > 0 && v > 0 && u < 1 && v < 1 && on[(v * N | 0) * N + (u * N | 0)]) n++ } } return n / all
        }
        const win = best(poses([.8, .95, 1.1, 1.3, 1.5, 1.75].map(v => v * W), [.5, .42, .58].map(v => v * W), [.4, .46, .52, .58].map(v => v * H), r.turn !== null ? [r.turn] : [0]), pose => {
          const T = tryit(pose), a = [], b = []; for (let j = Math.ceil(S.top / C); j < S.bottom / C - 28; j++) { let from = -1, bx = 0, by = 0; for (let i = 0; i <= T.w; i++) { const on = i < T.w && T.m[j * T.w + i]; if (on && from < 0) from = i; if (!on && from >= 0) { if (i - from > by - bx) { bx = from; by = i } from = -1 } } a.push(Math.max(S.side, bx * C + 56)); b.push(Math.min(W - S.side, by * C - 56)) }
          let run = null, s0 = -1; for (let j = 0; j <= a.length; j++) { const ok = j < a.length && b[j] - a[j] > 400; if (ok && s0 < 0) s0 = j; if (!ok && s0 >= 0) { if (!run || j - s0 > run[1] - run[0]) run = [s0, j]; s0 = -1 } } if (!run) return null
          const ws = []; for (let j = run[0]; j < run[1]; j++) ws.push(b[j] - a[j]); const usual = [...ws].sort((p, q) => p - q)[ws.length >> 1], jump = j => Math.abs(a[j + 3] - a[j]) > 26 || Math.abs(b[j + 3] - b[j]) > 26 || b[j] - a[j] < usual * .66, half = (run[0] + run[1]) >> 1
          for (let j = half; j < run[1] - 3; j++) if (jump(j)) { run = [run[0], j - 2]; break } for (let j = half; j > run[0]; j--) if (jump(j - 1)) { run = [j + 4, run[1]]; break }
          if ((run[1] - run[0]) * C < 470) return null
          const A = smooth1(Float32Array.from(a.slice(...run)), 9), B = smooth1(Float32Array.from(b.slice(...run)), 9), y0 = S.top + run[0] * C, at = l => y => l[clamp(Math.round((y - y0) / C), 0, l.length - 1)]; let area = 0; A.forEach((v, i) => area += (B[i] - v) * C); if (T.seen < .82 || area > T.area * W * H * .66 || busy(T.pose, at(A), at(B), y0 + 22, S.top + run[1] * C - 22) > .125) return null
          return { T, L: at(A), R: at(B), y0: y0 + 22, y1: S.top + run[1] * C - 22, score: Math.min(1, area / (W * 900)) * 2 + Math.min(T.area, .6) * .8 + T.seen * 1.6 }
        }); if (!win) return null
        const low = (link ? 56 : 0) + (from ? 44 : 0) + (link || from ? 12 : 0), s = fill(win.y0, win.y1 - low, room(win.L, win.R)); if (s.least < 32) return null; const shift = s.left / 2, y0 = win.y0 + shift, y1 = s.end + shift + low, ys = [.2, .5, .8, 1].map(t => y1 - low * t), x0 = Math.max(...ys.map(win.L)), wide = Math.min(...ys.map(win.R)) - x0, tail = []; let y = y1 - 4
        if (from) { tail.push(small(from, x0, y, S.small * .95, wide, .07)); y -= 46 } if (link) tail.push(small(link, x0, y, 40, wide, 0))
        return { T: win.T, room: { y0, y1, L: win.L, R: win.R }, set: [...s.rows.map(l => ({ kind: 'along', l: { ...l, y0: l.y0 + shift, y1: l.y1 + shift }, L: win.L, R: win.R, ink: l.title && contrast(c.spot, c.light) > 3.4 ? c.spot : c.dark, size: l.y1 - l.y0, on: true })), ...tail, ...(logo ? [{ kind: 'logo', x: W - S.side - 84 * logo.width / logo.height, y: S.bottom - 84, w: 84 * logo.width / logo.height, h: 84 }] : [])] }
      },
      burst() {
        const marks = [...title[0]].map((ch, i, all) => /[\u0300-\u036f]/.test(ch.normalize('NFD')) ? Math.abs((i + .5) / all.length - .5) : 0); if ([...title[0]].length > 11 || JOINS.test(facts.title) || Math.max(...marks) > .2) return null      // an accent near the ends would fly off into the corner
        const rest = title.slice(1), ft = foot(lines); let y1 = ft.top - 34; const set = []; for (const l of [...rest].reverse()) { const t = Math.min(170, (W - 2 * S.side) / natural(l)); set.push({ kind: 'along', l: { text: l, f, y0: y1 - t, y1 }, L: L0, R: R0, ink: big, size: t }); y1 -= t + 18 }
        const a0 = -147, a1 = -33, win = best(poses([.36, .44, .52, .6, .7, .8, .9, 1].map(v => v * W), [.5].map(v => v * W), [.5, .56, .62, .68, .74, .8].map(v => S.top + v * (y1 - S.top))), pose => {
          const T = tryit(pose); if (T.seen < .97 || T.y1 > y1 - 10) return null; const cx = pose.x, cy = pose.y + (T.y1 - T.y0) * .12, far = new Float32Array(181)
          for (let j = 0; j < T.h; j++) for (let i = 0; i < T.w; i++) if (T.m[j * T.w + i]) { const dx = (i + .5) * C - cx, dy = (j + .5) * C - cy; if (dy > 40) continue; const a = clamp(Math.round(-Math.atan2(dy, dx) / RAD), 0, 180), q = Math.hypot(dx, dy); if (q > far[a]) far[a] = q }
          const top = far.map((_, i) => { let v = 0; for (let d = -4; d <= 4; d++) v = Math.max(v, far[clamp(i + d, 0, 180)]); return v }), even = smooth1(top, 7), inner = a => { const q = clamp(-a, 0, 179.9), i = q | 0; return Math.max(mix(even[i], even[i + 1], q - i), mix(top[i], top[i + 1], q - i) - 10) + 16 }, outer = a => { const u = Math.cos(a * RAD), v = Math.sin(a * RAD); return Math.min(u > 0 ? (W - S.side - cx) / u : u < 0 ? (S.side - cx) / u : 1e9, v < 0 ? (S.top - cy) / v : 1e9) }
          let lo = 1e9, near = 1e9, far1 = 0; for (let a = a0; a <= a1; a += 4) { lo = Math.min(lo, outer(a) - inner(a)); near = Math.min(near, inner(a)); far1 = Math.max(far1, inner(a)) } if (lo < 120 || near < 130 || far1 > near * 1.9) return null
          return { T, cx, cy, inner, outer, score: T.area * 4 + Math.min(lo, 170) / 170 * .3 - (y1 - T.y1) / 700 }
        }); if (!win) return null
        return { T: win.T, set: [{ kind: 'fan', text: title[0], f, ...win, a0, a1, ink: big, size: 120 }, ...set, ...ft.set] }
      }
    }
    const tooSmall = t => { const m = `"${t}" had to be set small. Shorten it if you can.`; if (!notes.includes(m)) notes.push(m) }
    const asked = r.words, others = JOINS.test(facts.title) ? ['behind', 'beside', 'inside'] : ['grip', 'behind', 'beside', 'inside', 'burst'], taken = !r.firm && avoid.includes(asked), tried = []; let plan = null
    for (const way of [...(taken ? [] : [asked]), ...others.filter(o => !avoid.includes(o)), asked, ...others]) if (!plan && !tried.includes(way)) { tried.push(way); plan = layouts[way](); r.words = way }
    if (!plan) throw new Error('These words don\'t fit on this sheet. Try a shorter title.')

    if (r.words !== asked) notes.push(taken ? `Another poster already sets its words "${asked}", so I set these "${r.words}".` : `The words don't fit "${asked}" with this picture, so I set them "${r.words}".`)
    for (const e of plan.set) if (e.kind === 'along' && !e.l.title && e.size < 28) tooSmall(e.l.text)

    // the picture, lit for the way it stands
    const T = plan.T, { FC, fp, made } = lit(list, T.pose, w, h, K, r.draw, r.picture.paint !== false)
    let shone = null; if (plan.room) {     // the picture gets lighter towards the words, and keeps its dark edge
      const q = plan.room, deep = sampler(distance(T.m.map(v => 1 - v), T.w, T.h), T.w, T.h, 1 / C); shone = (X, Y) => { const d = Math.hypot(Math.max(0, q.L(Y) - X, X - q.R(Y)), Math.max(0, q.y0 - Y, Y - q.y1)); return d > 230 ? 0 : (1 - soft(.12, .85, d / (d + deep(X, Y) * C + 1))) * (1 - soft(70, 230, d)) }
      const im = fp.getImageData(0, 0, w, h), d = im.data; for (let y = 0; y < h; y++) for (let u = 0; u < w; u++) { const i = (y * w + u) * 4; if (!d[i + 3]) continue; const v = shone((u + .5) / K, (y + .5) / K); if (v > 0 && !(r.draw === 'pop' && d[i] < 17 && v < .35)) d[i] += (255 - d[i]) * v; if (v > .5 && r.draw !== 'pop') d[i + 2] = 0 } fp.putImageData(im, 0, 0)
    }
    const little = K === 1 ? FC : canvas(W, H); if (K !== 1) { const p = pen(little); p.imageSmoothingQuality = 'high'; p.drawImage(FC, 0, 0, W, H) }
    let sx = 0, sy = 0, n = 0; T.m.forEach((v, i) => { if (v) { sx += i % T.w; sy += i / T.w | 0; n++ } })
    const F = fp.getImageData(0, 0, w, h).data, F1 = K === 1 ? F : pen(little).getImageData(0, 0, W, H).data, x = { K, W, H, w, h, S, seed: r.seed, T, list, made, F, F1, night, ...c, lite: c.light, tint, tint2: blend(c.paper, tint, 1.9), focus: [sx / n * C, sy / n * C], angle: [0, 0, 28, -28, 90][r.seed % 5], say: title.join(' '), typed: !!r.picture.pixels, photo: !!list[0].photo, shone }
    x.at = (X, Y) => { const i = (clamp(Y | 0, 0, H - 1) * W + clamp(X | 0, 0, W - 1)) * 4; return { a: F1[i + 3] / 255, l: F1[i] / 255, s: F1[i + 2] / 255 } }
    x.vp = [x.focus[0] * .5 + W * .25, x.focus[1] * .8 + H * .08]; const side = [c.spot, c.light, c.dark, blend(c.paper, c.dark, .5)].find(q => far(q, c.paper) > 110 && contrast(q, big) > 2.2) || blend(c.paper, away, .5); x.sides = [side, blend(side, big === c.dark ? c.paper : c.dark, .3)]
    if (list[0].cells) { const e = list[0].cells; x.cell = T.pose.s * e.s / N; x.cols = e.w; x.rows = e.h; x.x0 = T.pose.x - T.pose.s / 2 + e.x0 * T.pose.s / N; x.y0 = T.pose.y - T.pose.s / 2 + e.y0 * T.pose.s / N } else { x.cell = clamp(Math.max(T.x1 - T.x0, T.y1 - T.y0) / 36, 20, 38); x.x0 = T.x0; x.y0 = T.y0; x.cols = Math.ceil((T.x1 - T.x0) / x.cell); x.rows = Math.ceil((T.y1 - T.y0) / x.cell) }

    // the words that stand on the wall behind it, so its shadow falls on them, and the ones in front
    const set = (g, e, k = K) => { const q = css(e.ink); if (e.kind === 'along') along(g, k, e.l, e.L, e.R, q); else if (e.kind === 'across') across(g, k, e.text, e.f, e.x0, e.x1, e.T, e.B, q); else if (e.kind === 'fan') fan(g, k, W * k | 0, H * k | 0, e.text, e.f, e.cx, e.cy, e.a0, e.a1, e.inner, e.outer, '#' + e.ink.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')) }
    const boxes = new Map(), boxOf = e => {   // where a line of type really is: not every one is as long as its place
      if (!boxes.has(e)) { const c = canvas(W / C, H / C), p = pen(c); set(p, e, 1 / C); const d = p.getImageData(0, 0, c.width, c.height).data, b = [W, H, 0, 0]; for (let i = 3; i < d.length; i += 4) if (d[i] > 60) { const x = (i >> 2) % c.width * C, y = ((i >> 2) / c.width | 0) * C; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x + C); b[3] = Math.max(b[3], y + C) } boxes.set(e, b) }
      return boxes.get(e)
    }
    const wall = canvas(w, h), wg = pen(wall)
    for (const e of plan.set) if (e.kind === 'bar') { wg.fillStyle = css(e.ink); wg.fillRect(e.x * K, e.y * K, e.w * K, e.h * K) } else if (e.kind !== 'note' && e.kind !== 'logo' && !e.on && !e.front) set(wg, e)
    const over = canvas(W / C, Math.round(H / C)), og = pen(over); og.drawImage(wall, 0, 0, over.width, over.height); og.fillStyle = '#fff'; const quiet = []; for (const e of plan.set) if (e.kind === 'note' || e.front) { const y0 = e.l ? e.l.y0 : e.y - e.size, y1 = e.l ? e.l.y1 : e.y + 6, x0 = e.l ? boxOf(e)[0] : e.x, x1 = e.l ? boxOf(e)[2] : e.x + note(og, 1 / C, e.text, 0, 0, e.size, '#fff', { max: e.max, track: e.track, dry: true }).w; quiet.push([x0, y0, x1, y1]) }
    for (const a of quiet) { og.fillRect(a[0] / C, a[1] / C, (a[2] - a[0]) / C, (a[3] - a[1]) / C); for (const b of quiet) if (b[1] > a[1] && b[1] - a[3] < 70 && Math.min(a[2], b[2]) > Math.max(a[0], b[0])) og.fillRect(Math.max(a[0], b[0]) / C, a[3] / C, (Math.min(a[2], b[2]) - Math.max(a[0], b[0])) / C, Math.max(0, b[1] - a[3]) / C) }     // and nothing shows in the gaps between them
    const od = og.getImageData(0, 0, over.width, over.height).data, spare = distance(Uint8Array.from({ length: over.width * over.height }, (_, i) => od[i * 4 + 3] > 100 ? 1 : 0), over.width, over.height); x.keep = (X, Y) => spare[clamp(Y / C | 0, 0, over.height - 1) * over.width + clamp(X / C | 0, 0, over.width - 1)] * C

    const out = canvas(w, h), g = pen(out); g.fillStyle = css(c.paper); g.fillRect(0, 0, w, h)
    if (!full) BEHIND[r.ground](g, x)
    if (S.h - S.bottom > 200 && !full && r.ground !== 'fade') { let n = 0; const at = Math.round((S.bottom + 40) / C); for (let i = at * T.w; i < T.m.length; i++) n += T.m[i]; if (n < (T.m.length - at * T.w) * .22) { const lo = S.bottom + 20; FOOT[r.seed % (FOOT.length - (r.ground === 'plain' ? 1 : 0))](g, x, lo, night ? c.spot : c.dark) } }
    const lift = r.words !== 'burst' && (r.lift ?? r.draw === 'blocks'); if (lift) { const tg = pen(canvas(w, h)); for (const q of plan.set) if (q.size >= 84 && ['along', 'across'].includes(q.kind) && !q.on && !q.front) set(tg, q); const d = tg.getImageData(0, 0, w, h).data; push(g, x, Float32Array.from({ length: w * h }, (_, i) => d[i * 4 + 3] / 255), x.vp, r.draw === 'blocks' ? .74 : .82, x.sides) }
    if (full) { PRINT[r.draw](g, x); g.drawImage(wall, 0, 0) }
    else {
      g.drawImage(wall, 0, 0)
      if (r.draw !== 'blocks' && r.draw !== 'pop') night && r.draw === 'words' ? 0 : night ? halftone(g, x, fallen(x, 0, 0, 46, .9), c.spot, 10.5) : halftone(g, x, fallen(x, 32, 38, 15, .84), c.dark)
      PRINT[r.draw](g, x)
    }
    if (plan.room && !['carved', 'chrome', 'pop'].includes(r.draw)) {      // dots, lines and letters stop where the words begin
      const q = plan.room, im = g.getImageData(0, 0, w, h), d = im.data; for (let y = 0; y < h; y++) for (let u = 0; u < w; u++) { const X = (u + .5) / K, Y = (y + .5) / K; if (T.m[(Y / C | 0) * T.w + (X / C | 0)] && shone(X, Y) > .97) { const i = (y * w + u) * 4; for (let t = 0; t < 3; t++) d[i + t] = c.light[t] } } g.putImageData(im, 0, 0)
    }
    for (const e of plan.set) if (e.on) set(g, e)

    // small print: on a plate if what's underneath would make it hard to read
    const sample = (x0, y0, x1, y1, col) => { const X = clamp(x0 * K | 0, 0, w - 2), Y = clamp(y0 * K | 0, 0, h - 2), a = Math.max(1, Math.min(w - X, (x1 - x0) * K | 0)), b = Math.max(1, Math.min(h - Y, (y1 - y0) * K | 0)), d = g.getImageData(X, Y, a, b).data, v = []; for (let i = 0; i < d.length; i += 4 * Math.max(1, d.length / 4 / 900 | 0)) v.push(contrast([d[i], d[i + 1], d[i + 2]], col)); v.sort((p, q) => p - q); return v[v.length * .08 | 0] }
    const tiny = plan.set.filter(q => q.kind === 'note' || q.front && !q.on).map(e => { const m = e.kind === 'note' ? note(g, K, e.text, 0, 0, e.size, '#fff', { max: e.max, track: e.track, dry: true }) : null; return { e, m, box: m ? [e.x, e.y - m.size * .78, e.x + m.w, e.y + m.size * .22] : [boxOf(e)[0], e.l.y0, boxOf(e)[2], e.l.y1] } })
    for (const group of [tiny.filter(t => t.m), tiny.filter(t => !t.m)]) if (group.length) {
      const clear = col => Math.min(...group.map(t => sample(...t.box, col))); let col = [fine, c.light, c.dark].find(q => clear(q) >= 4.2)
      if (!col) { const u = [0, 1, 2, 3].map(i => (i < 2 ? Math.min : Math.max)(...group.map(t => t.box[i]))); g.fillStyle = css(night ? c.light : c.dark); g.fillRect((u[0] - 18) * K, (u[1] - 16) * K, (u[2] - u[0] + 36) * K, (u[3] - u[1] + 30) * K); col = night ? c.dark : c.light }
      for (const { e, m, box } of group) { if (m) { note(g, K, e.text, e.x, e.y, e.size, css(col), { max: e.max, track: e.track }); if (m.size < S.small * .75) tooSmall(e.text) } else set(g, { ...e, ink: col }); said.push({ text: e.text || e.l.text, box, size: m ? m.size : e.l.y1 - e.l.y0, font: m ? 'Archivo' : e.l.f.name, ink: css(col) }) }
    }
    for (const e of plan.set) if (e.kind === 'logo') {    // a logo keeps its own colours. If they get lost on what's behind it, it gets a plate
      const t = canvas(60, 60), p = pen(t); p.drawImage(logo, 0, 0, 60, 60); const d = p.getImageData(0, 0, 60, 60).data, sum = [0, 0, 0]; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 127) { n++; for (let k = 0; k < 3; k++) sum[k] += d[i + k] } const mean = sum.map(v => v / Math.max(1, n))
      if (n < 3500 && sample(e.x, e.y, e.x + e.w, e.y + e.h, mean) < 2.6) { g.fillStyle = css(contrast(mean, c.light) > contrast(mean, c.dark) ? c.light : c.dark); g.fillRect((e.x - 14) * K, (e.y - 14) * K, (e.w + 28) * K, (e.h + 28) * K) }
      g.drawImage(logo, e.x * K, e.y * K, e.w * K, e.h * K)
    }
    const rough = net.missed > 0; paper(g, x); if (rough) { notes.unshift('Google Fonts didn\'t answer, so this is only a rough copy. Check the internet, open this in an ordinary browser tab and draw it again.'); forget() }
    for (const e of plan.set) if (['along', 'across', 'fan'].includes(e.kind) && !(e.front && !e.on)) { const b = boxOf(e); said.push({ text: e.text || e.l.text, box: b, size: b[3] - b[1], font: (e.f || e.l.f).name, ink: css(e.ink) }) }
    return { canvas: out, notes, recipe: r, plan, mix: [r.draw, r.words, r.ground], area: T.area, seen: T.seen, words: said, rough }
  }

  // ---------------------------------------------------------------- one thing on its own, with nothing behind it, for a board that somebody else lays out
  const LONG = 1400                         // units along the longer side of a board, so that dots, lines and grain are as fine as on a poster
  const curve = (a, u) => {                 // one number, or several along the way, joined by a smooth line that's level at both ends
    if (!Array.isArray(a)) return +a || 0; const n = a.length - 1; if (n < 1) return +a[0] || 0
    const q = clamp(u) * n, i = Math.min(n - 1, q | 0), t = q - i, v = t * t, z = v * t, lean = j => j <= 0 || j >= n ? 0 : (a[j + 1] - a[j - 1]) / 2
    return (2 * z - 3 * v + 1) * a[i] + (z - 2 * v + t) * lean(i) + (3 * v - 2 * z) * a[i + 1] + (z - v) * lean(i + 1)
  }
  const word = (text, f, wide, tall, top, bottom) => {      // big letters, each one a thing of its own: they stay sharp, and each of them catches the light. top and bottom say how much of the height is cut away along the word
    const line = 4, m = nearest(text, f, wide / tall), t = tight(text, f), z = wide / (m.w * 400), style = `"${f.name}", Impact, "Arial Black", sans-serif`; let before = ''; ruler.font = `${f.weight} 400px ${style}`; ruler.fontStretch = m.s
    const sits = (JOINS.test(text) ? [t] : [...new Intl.Segmenter().segment(t)].map(e => e.segment)).map(ch => { before += ch; const e = ruler.measureText(ch), at = ruler.measureText(before).width - e.width; return { ch, left: e.actualBoundingBoxLeft, x: (at - e.actualBoundingBoxLeft + m.left * 400) * z - wide / 2, w: (e.actualBoundingBoxLeft + e.actualBoundingBoxRight) * z } })
    return sits.filter(l => l.ch.trim() && l.w > 1).map(({ ch, left, x, w }) => {
      const L = Math.max(w, tall) + 2 * line + 6, q = N / L, high = tall * q, px = high / (m.up + m.down), over = Math.ceil(high * (m.cap ? .09 : .03)), c = canvas(w / z / 400 * px + 2, high + 2 * over), p = pen(c), o = pen(canvas(N, N)), n = Math.ceil(w * q)
      p.font = `${f.weight} ${px}px ${style}`; p.fontStretch = m.s; p.fillStyle = '#fff'; write(p, ch, 1 + left / 400 * px, over + m.up * px, m, px, c.width); o.imageSmoothingQuality = 'high'
      for (let i = 0; i < n; i++) { const u = (x + i / q) / wide + .5, a = high * (curve(top, u) - .5), b = high * (.5 - curve(bottom, u)), k = over / high * (b - a); if (b > a) o.drawImage(c, i * c.width / n, 0, Math.max(1, c.width / n), c.height, Math.round((N - w * q) / 2) + i, N / 2 + a - k, 1.35, b - a + 2 * k) }
      const d = o.getImageData(0, 0, N, N).data, far = distance(Uint8Array.from({ length: N * N }, (_, i) => d[i * 4 + 3] > 127 ? 1 : 0), N, N), g = { on: Uint8Array.from(far, v => v > 0 && v <= line * q ? 1 : 0), out: Uint8Array.from(far, v => v > line * q ? 1 : 0), tone: null, thick: line * q * .75 / N }; g.size = g.out.reduce((t, v) => t + 1 - v, 0)
      return { x: x + w / 2, y: 0, s: L, turn: 0, alpha: alphaOf(null, g.out), make: (finish, turn, flip) => sculpt(g, finish, turn, flip, false) }
    })
  }
  const piece = async (o = {}) => {
    const size = o.size === undefined ? [2800, 1575] : o.size; if (!Array.isArray(size) || size.length !== 2 || !size.every(v => v >= 40 && v <= 12000)) throw new Error('It needs a size like [2800, 1575]')
    const only = o.draw === 'shadow', draw = only ? 'carved' : pick(o.draw, DRAW, o.draw ? null : 'carved'); if (!draw) throw new Error(`There's no style called "${o.draw}". Use ${DRAW.join(', ')}`)
    const text = String(o.picture?.letters ?? '').trim(), r = mend({ picture: text ? { letters: 'A' } : o.picture, inks: o.inks, draw }), q = r.picture, notes = [], at = o.at || {}
    if (!['photo', 'drawing', 'pixels', 'letters', 'emoji'].some(k => q[k])) throw new Error(r.wrong[0] || 'It needs a picture: an emoji, {"drawing": "kettle.svg"}, {"letters": "HELLO"} or {"photo": "cat.png"}')
    const dead = () => { if (net.missed) { forget(); throw new Error('Google Fonts didn\'t answer. Check the internet and try again') } }, say = String(o.say || text || 'say what it says ').trim()
    let f = { name: 'Impact', weight: 900 }; if (q.emoji || q.with || text || draw === 'words') { await basics(); dead(); const foreign = theirs(q); if (foreign) throw new Error(`${foreign} isn't among Google's drawings. This computer's own may not be free to publish, so pick another one`) }
    if (text) { f = await face(o.font || 'Bowlby One', text.toUpperCase() + text); dead(); if (!f) { notes.push(`There's no typeface called ${o.font} on Google Fonts, so I used Bowlby One.`); f = await face('Bowlby One', text.toUpperCase() + text); dead() } }
    if (draw === 'words') await Promise.all([1, 3, 5, 7, 9].map(n => inked(`${n}00 30px Anybody`, say.toUpperCase())))

    // px is how many pixels of the board go to a unit. It's drawn larger than that and shrunk, which is what makes the edges clean
    const less = o.shrink || 1, long = Math.max(...size), px = Math.max(1, long / LONG) * clamp(+o.coarse || 1, .4, 5) * less, [pw, ph] = size.map(v => Math.round(v * less)), K = Math.ceil(px * 1.4), W = Math.ceil(pw / px / C) * C, H = Math.ceil(ph / px / C) * C, w = W * K, h = H * K, bw = pw / px, bh = ph / px
    const wide = at.wide && at.wide * bw, tall = at.tall && at.tall * bh, turn = +at.turn || 0, X = (at.x ?? .5) * bw, Y = (at.y ?? .5) * bh; let list, pose, seen
    if (text) {
      const t = JOINS.test(text) ? text : text.toUpperCase(), all = measured(t, f), usual = (all.find(e => e.s === 'normal') || all[all.length >> 1]).r, a = wide || (tall ? tall * usual : Math.min(.86 * bw, .7 * bh * usual)), b = tall || a / usual
      list = word(t, f, a, b, o.top, o.bottom); pose = { x: X, y: Y, s: 1, turn, flip: false }; seen = Math.max(0, Math.min(bw, X + a / 2) - Math.max(0, X - a / 2)) * Math.max(0, Math.min(bh, Y + b / 2) - Math.max(0, Y - b / 2)) / a / b
    } else {                                // as big as it was asked to be before it's turned, and with its middle in the right place after
      list = await picture(q, f, WEIGHT[draw] || 300, true); if (q.emoji || q.with) dead()
      const edges = turn => {
        const p = pen(canvas(1600, 1600)); place(p, list, { x: 800, y: 800, s: 640, turn, flip: at.flip }, 1, l => l.alpha); const d = p.getImageData(0, 0, 1600, 1600).data, b = [1600, 1600, 0, 0]
        for (let y = 0; y < 1600; y++) for (let x = 0; x < 1600; x++) if (d[(y * 1600 + x) * 4 + 3] > 127) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x + 1); b[3] = Math.max(b[3], y + 1) }
        return b
      }
      const u = edges(0), b = turn ? edges(turn) : u, a = (u[2] - u[0]) / 640, c = (u[3] - u[1]) / 640, s = Math.min(wide ? wide / a : 1e9, tall ? tall / c : 1e9, wide || tall ? 1e9 : Math.min(.8 * bw / a, .8 * bh / c)); pose = { x: X - ((b[0] + b[2]) / 2 - 800) / 640 * s, y: Y - ((b[1] + b[3]) / 2 - 800) / 640 * s, s, turn, flip: !!at.flip }
    }
    const T = trial(list, W, H)(pose); seen ??= T.seen; if (!T.area) throw new Error('All of it is off the board. x and y say where its middle goes, from 0 to 1'); if (seen < .5) notes.push(`More than half of it is off the board: only ${Math.round(seen * 100)}% shows.`)

    const c = tuned(r.inks), night = light(c.paper) < .09, away = contrast(c.light, c.paper) > 1.7 ? c.light : c.dark, tint = o.tint ? hex(ink(o.tint, '#ffffff')) : blend(c.paper, night ? c.spot : away, night ? .16 : away === c.light ? .3 : .11), full = draw === 'dots' || draw === 'lines'
    const { FC, fp, made } = lit(list, pose, w, h, K, draw, q.paint !== false, !!text), F = fp.getImageData(0, 0, w, h).data, few = pen(canvas(W, H)); few.imageSmoothingQuality = 'high'; few.drawImage(FC, 0, 0, W, H); const F1 = few.getImageData(0, 0, W, H).data
    let sx = 0, sy = 0, n = 0; T.m.forEach((v, i) => { if (v) { sx += i % T.w; sy += i / T.w | 0; n++ } }); const focus = o.focus ? [o.focus[0] * bw, o.focus[1] * bh] : [sx / n * C, sy / n * C]
    const x = { K, W, H, w, h, S: { top: 40, bottom: H - 40, side: 40 }, seed: +o.seed || 7, T, list, made, F, F1, night, ...c, lite: c.light, tint, tint2: o.tint ? tint : blend(c.paper, tint, 1.9), focus, angle: +o.angle || 0, say, typed: !!q.pixels, photo: !!list[0].photo, shone: null, least: clamp(+o.least || 0), keep: () => 1e9, part: full ? 'in' : undefined }
    x.at = (X, Y) => { const i = (clamp(Y | 0, 0, H - 1) * W + clamp(X | 0, 0, W - 1)) * 4; return { a: F1[i + 3] / 255, l: F1[i] / 255, s: F1[i + 2] / 255 } }
    x.vp = o.towards ? [o.towards[0] * bw, o.towards[1] * bh] : [(focus[0] + W / 2) / 2, text ? focus[1] + H * .36 : focus[1] * .8 + H * .08]
    const side = Array.isArray(o.sides) ? o.sides.map(v => hex(ink(v, r.inks.spot))) : [c.spot, blend(c.spot, c.dark, .3)]; x.sides = [side[0], side[1] || side[0]]
    if (list[0].cells) { const e = list[0].cells; x.cell = pose.s * e.s / N; x.cols = e.w; x.rows = e.h; x.x0 = pose.x - pose.s / 2 + e.x0 * pose.s / N; x.y0 = pose.y - pose.s / 2 + e.y0 * pose.s / N } else { x.cell = o.cell ? o.cell * bw : clamp(Math.max(T.x1 - T.x0, T.y1 - T.y0) / 36, 20, 38); x.x0 = T.x0; x.y0 = T.y0; x.cols = Math.ceil((T.x1 - T.x0) / x.cell); x.rows = Math.ceil((T.y1 - T.y0) / x.cell) }
    if (o.clear) {                          // the words that go on top: dots and lines stop at the letters, not at a box round them
      const i = await load(o.clear), a = canvas(W / C, H / C), p = pen(a); p.imageSmoothingQuality = 'high'; p.drawImage(i, 0, 0, bw / C, bh / C); const d = p.getImageData(0, 0, a.width, a.height).data, solid = d[3] > 250, there = i => solid ? Math.hypot(d[i] - d[0], d[i + 1] - d[1], d[i + 2] - d[2]) > 60 : d[i + 3] > 60, near = distance(Uint8Array.from({ length: a.width * a.height }, (_, i) => there(i * 4) ? 1 : 0), a.width, a.height)
      x.keep = (X, Y) => near[clamp(Y / C | 0, 0, a.height - 1) * a.width + clamp(X / C | 0, 0, a.width - 1)] * C
    }

    let sides = null; if (o.sides && draw !== 'blocks' && !only) {      // once, and then laid under the print
      sides = canvas(w, h); push(pen(sides), x, Float32Array.from({ length: w * h }, (_, i) => F[i * 4 + 3] / 255), x.vp, 1 - clamp(+o.deep || .26, .02, .9), x.sides, 9, 4)
    }
    const fall = o.shadow === undefined ? only || ['carved', 'chrome', 'banknote'].includes(draw) && !o.sides : o.shadow, [dx, dy, wideness, much] = Array.isArray(fall) ? fall : [32, 38, 15, .84], shade = fall && (night && !Array.isArray(fall) && !only ? fallen(x, 0, 0, 46, .9) : fallen(x, dx, dy, wideness, much))
    const print = under => {
      const out = canvas(w, h), g = pen(out); g.fillStyle = under; g.fillRect(0, 0, w, h); if (shade) night && !Array.isArray(fall) && !only ? halftone(g, x, shade, c.spot, 10.5) : halftone(g, x, shade, c.dark); if (sides) g.drawImage(sides, 0, 0); if (!only) PRINT[draw](g, x); return out
    }
    const small = from => { const e = canvas(pw, ph), g = pen(e); g.imageSmoothingQuality = 'high'; g.drawImage(from, 0, 0, W * px, H * px); paper(g, { W, H, K: px, w: pw, h: ph }); return e }
    const a = print('#ffffff'), ag = pen(a), A = ag.getImageData(0, 0, w, h), d = A.data, B = pen(print('#000000')).getImageData(0, 0, w, h).data      // on white and on black: where the two differ, there's nothing in front
    for (let i = 0; i < d.length; i += 4) { const solid = clamp(1 - (d[i] - B[i] + d[i + 1] - B[i + 1] + d[i + 2] - B[i + 2]) / 765); if (solid < .008) { d[i + 3] = 0; continue } for (let k = 0; k < 3; k++) d[i + k] = B[i + k] / solid; d[i + 3] = solid * 255 }
    ag.putImageData(A, 0, 0); const made1 = small(a), v = pen(made1).getImageData(0, 0, pw, ph).data, box = [pw, ph, 0, 0]
    for (let y = 0; y < ph; y++) for (let u = 0; u < pw; u++) if (v[(y * pw + u) * 4 + 3] > 8) { box[0] = Math.min(box[0], u); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], u + 1); box[3] = Math.max(box[3], y + 1) }
    let ground = null; if (o.ground) { const e = canvas(w, h), g = pen(e); g.fillStyle = css(c.paper); g.fillRect(0, 0, w, h); if (full) PRINT[draw](g, { ...x, part: 'out' }); else BEHIND[pick(o.ground, GROUND, 'plain')](g, x); ground = small(e) }
    return { canvas: made1, ground, box, notes, draw: only ? 'shadow' : draw }
  }

  return { piece, borrowed, closed, SHEETS, DRAW, WORDS, GROUND, N, clamp, mix, soft, dice, canvas, pen, hex, css, light, contrast, blend, distance, blur, smooth1, sampler, glyph, sculpt, typed, developed, face, measured, range, letters, split, mend, read, vary, lately, mark, draw, net }
})()
if (typeof module !== 'undefined') module.exports = poster
