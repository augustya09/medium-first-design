// Shared by every scene: the place, the letters and the people.
const JAIPUR = { latitude: 26.92, declination: 0, top: 'south' }   // the equinox: twelve hours of sun
const LEAN = Math.tan(JAIPUR.latitude * Math.PI / 180)             // the wall's slope

// Nine letters made from the instrument: straight walls, quarter circles, and slopes of exactly 27 degrees.
// Each one fills a box whose diagonal is the edge of the great wall. c is the letter height, s the wall thickness.
const letter = (ch, c, s = c * .137) => {
  const w = c * LEAN, r = w / 2, m = c / 2, hs = s / Math.cos(JAIPUR.latitude * Math.PI / 180), { rect, wedge } = draw
  const area = p => p.reduce((t, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return t + x * v - u * y }, 0)
  const poly = p => draw.poly(area(p) < 0 ? p.slice().reverse() : p)
  const bowl = (y0, y1, parts) => [                                // a rounded frame between y0 and y1, in quarters
    parts.includes('tl') && wedge(r, y0 + r, r - s, r, 180, 270), parts.includes('tr') && wedge(r, y0 + r, r - s, r, 270, 360),
    parts.includes('br') && wedge(r, y1 - r, r - s, r, 0, 90), parts.includes('bl') && wedge(r, y1 - r, r - s, r, 90, 180),
    parts.includes('l') && rect(0, y0 + r, s, y1 - y0 - w), parts.includes('R') && rect(w - s, y0 + r, s, y1 - y0 - w)]
  const vee = [poly([[0, 0], [hs, 0], [r + hs / 2, (r - hs / 2) / LEAN], [r - hs / 2, (r - hs / 2) / LEAN]]), poly([[w, 0], [w - hs, 0], [r - hs / 2, (r - hs / 2) / LEAN], [r + hs / 2, (r - hs / 2) / LEAN]])]
  const parts = {
    S: () => [...bowl(0, m + s / 2, 'tl tr bl l'), ...bowl(m - s / 2, c, 'tr br bl R')],
    A: () => [poly([[0, c], [w, 0], [w, hs / LEAN], [hs, c]]), rect(w - s, s / LEAN, s, c - s / LEAN), poly([[w * .27 + hs * .4, c * .73], [w - s / 2, c * .73], [w - s / 2, c * .73 + s * .8], [w * .27 + hs * .4 - s * .8 * LEAN, c * .73 + s * .8]])],
    M: () => [rect(0, 0, s, c), rect(w - s, 0, s, c), ...vee],
    R: () => [rect(0, 0, s, c), rect(0, 0, r, s), rect(0, m - s / 2, r, s), ...bowl(0, m + s / 2, 'tr br R'), poly([[w - hs - m * LEAN, m], [w - m * LEAN, m], [w, c], [w - hs, c]])],
    T: () => [rect(0, 0, w, s), rect(r - s / 2, 0, s, c)],
    Y: () => [poly([[0, 0], [hs, 0], [r, (r - hs) / LEAN], [w - hs, 0], [w, 0], [r + s / 2, (r - s / 2) / LEAN], [r + s / 2, c], [r - s / 2, c], [r - s / 2, (r - s / 2) / LEAN]])],
    N: () => [rect(0, 0, s, c), rect(w - s, 0, s, c), poly([[0, 0], [hs / 2, 0], [w, c - hs / 2 / LEAN], [w, c], [w - hs / 2, c], [0, hs / 2 / LEAN]])],
    O: () => bowl(0, c, 'tl tr br bl l R'),
    G: () => [...bowl(0, c, 'tl tr br bl l'), rect(w - s, m, s, m - r), rect(r, m, r, s)],
  }
  return parts[ch]().filter(Boolean).join(' ')
}
// A line of walls. Returns one path per letter, and how wide the line is.
const word = (text, x, y, c, gap = c * .09, s) => {
  const w = c * LEAN
  return { letters: [...text].map((ch, i) => ({ ch, x: x + i * (w + gap), y, w, c, path: draw.move(letter(ch, c, s), x + i * (w + gap), y) })), width: text.length * (w + gap) - gap, right: x + text.length * (w + gap) - gap, bottom: y + c }
}

// The page is twelve paving slabs wide, one for each hour of sun, and eighty long.
const SLAB = 112, MARGIN = 48
// The day, down the page: which hour it is at each y. Flat while there's something to read, turning in between.
const DAY = {
  hero: { from: 0, to: 884, hour: 7.5, x: 48, y: 158, c: 252, h: 170, gap: 448 / 3 - 252 * LEAN, row: 288 },
  dial: { from: 1230, to: 3190, hour: 9, x: 384, foot: 1344, k: 28, strip: 3024 },
  noon: { from: 3530, to: 4450, hour: 12, x: 48, y: 3584, c: 560, h: 112 / LEAN, gap: (1344 - 4 * 560 * LEAN) / 3 },
  yard: { from: 4780, to: 6500, hour: 15, wall: 1348, h: 330, top: 4816 },
  go: { from: 6850, to: 7550, hour: 17.25, x: 1392 - 2 * 448 * LEAN - 38, y: 6944, c: 448, h: 56 / LEAN, gap: 38 },
  night: { from: 7950, to: 8960, hour: 18.32 },
}
const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t) }
const between = (keys, x) => {               // keys: [[x, value or list], ...]
  let i = 0; while (i < keys.length - 2 && x > keys[i + 1][0]) i++
  const [a, A] = keys[i], [b, B] = keys[i + 1], t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return Array.isArray(A) ? A.map((v, k) => v + (B[k] - v) * t) : A + (B - A) * t
}
const clock = day => y => {                  // turn a plan like DAY into "what time is it at this y?"
  const s = Object.values(day)
  for (let i = 0; i < s.length; i++) {
    if (y <= s[i].to || i === s.length - 1) return y >= s[i].from || !i ? s[i].hour : s[i - 1].hour + (s[i].hour - s[i - 1].hour) * smooth((y - s[i - 1].to) / (s[i].from - s[i - 1].to))
  }
}
const hourAt = clock(DAY)
// How the camera is set through the day: brightness, sky in the shade, saturation, contrast, haze,
// the colour of the shade, and the colour of the whole picture. Rose, peach, white heat, gold, coral, night.
const lookAt = h => {
  const [bright, fill, saturation, contrast, dust, r, g, b, tr, tg, tb] = between([
    [5.68, [.011, 1, 1, 1, 2, .66, .76, 1.70, .82, .9, 1.7]], [5.95, [.075, 1, 1.3, 1.02, 2, .80, .72, 1.70, .9, .8, 1.15]],
    [6.3, [.26, .55, 1.25, 1.05, 2.4, .95, .80, 1.60, 1, .92, 1.04]],
    [7.5, [.52, .62, 1.10, 1.12, 1.9, .86, .84, 1.60, 1, .94, 1.02]],
    [9, [.66, .60, 1.05, 1.12, 1.5, .84, .88, 1.52, 1, 1.00, .90]],
    [12, [1.10, .52, .88, 1.10, 1.1, .84, .98, 1.40, 1, 1.05, 1.00]],
    [15, [.62, .60, 1.12, 1.12, 1.7, .88, .82, 1.62, 1, 1.06, .70]],
    [17.25, [.36, .66, 1.28, 1.10, 2.6, .92, .74, 1.66, 1, .90, .74]],
    [17.8, [.20, .8, 1.35, 1.05, 2.6, .92, .72, 1.70, 1, .84, .96]],
    [18.05, [.075, 1, 1.3, 1.02, 2, .80, .72, 1.70, .9, .8, 1.15]],
    [18.32, [.011, 1, 1, 1, 2, .66, .76, 1.70, .82, .9, 1.7]]], h)
  return { bright, fill, saturation, contrast, dust, sky: [r, g, b], tint: [tr, tg, tb] }
}

const STONE = '#d68c68', LIME = '#dc9672', MARBLE = '#f6efe2', INK = '#6d2f27', CLOTH = ['#c8125f', '#f0b429', '#f7f3ec', '#0f8f96', '#e2471e', '#3b3f9c', '#f7f3ec', '#8d1f4f']
// whole: uncut stones for the words to sit on, so no joint runs through a line of text
const stone = (r, whole = []) => r.ground({ color: STONE, fine: .11, coarse: .34, mottle: .05 }).slabs(SLAB, { gap: 1, depth: .9, vary: .035, at: [MARGIN, 0], whole })
const LONG = [[-200, 0, 1840, SLAB], [-200, 784, 1840, SLAB]]     // one under the sun path, one under the title's own hours
// The title is a sundial too: where its last corner's shadow falls at each hour
const titleHours = (r, right, base, h) => { for (let t = 8; t <= 17; t++) { const at = right + h * Math.tan((12 - t) * Math.PI / 12) / Math.cos(JAIPUR.latitude * Math.PI / 180); if (at > 0 && at < 1440) r.tint(draw.rect(at - .9, base + 2, 1.8, 12), MARBLE, { rough: .4 }) } }
const luck = s => () => (s = (s * 16807) % 2147483647) / 2147483647   // the same crowd every time

// A line of people crossing the hours between two sections: their shadows turn like the hand of a clock.
const queue = (r, x, from, to, count, seed, drift = 0) => {
  const u = luck(seed)
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1), skirt = u() < .4, c = CLOTH[Math.floor(u() * CLOTH.length)]
    r.person({ at: [x + drift * t + (u() - .5) * 16, from + (to - from) * t], tall: 31 + u() * 5, face: 90 + (u() - .5) * 26, wear: c, skirt, turban: !skirt && u() < .35 ? CLOTH[Math.floor(u() * CLOTH.length)] : null })
  }
}
const flock = (r, x, y, count, seed, spread = 90, z = 70) => {
  const u = luck(seed), face = u() * 360
  for (let i = 0; i < count; i++) r.bird({ at: [x + (u() - .5) * spread * 2, y + (u() - .5) * spread], z: z + (u() - .5) * 30, face: face + (u() - .5) * 40, span: 14 + u() * 3, lift: (u() - .35) * .8 })
}

// The great sundial itself, k pixels to the metre. South is up, so the stairs climb down the page.
// Sizes: a wall 44.5 m long that rises at 27 degrees, and two curves of 15.15 m radius set level with the equator.
const instrument = ({ x, foot, k, metres = 44.5, radius = 15.15, thick = 2.9, band = 3 }) => {
  const f = JAIPUR.latitude * Math.PI / 180, L = metres * k, R = radius * k, half = thick * k / 2, B = band * k / 2, side = 1.15 * k
  const zc = R * Math.cos(f) + .85 * k, yc = foot + zc / LEAN
  const spot = (way, a, t = 0) => {         // a: degrees from noon along the curve; t: across it
    const q = a * Math.PI / 180
    return [x + way * (half + R * Math.sin(q)), yc + R * Math.cos(q) * Math.sin(f) + t * Math.cos(f), zc - R * Math.cos(q) * Math.cos(f) + t * Math.sin(f)]
  }
  const strip = (way, t0, t1, a0 = 0, a1 = 90) => {
    const n = 90, p = []
    for (let i = 0; i <= n; i++) p.push(spot(way, a0 + (a1 - a0) * i / n, t0).slice(0, 2))
    for (let i = n; i >= 0; i--) p.push(spot(way, a0 + (a1 - a0) * i / n, t1).slice(0, 2))
    return draw.poly(p)
  }
  const angle = (way, px) => Math.asin(Math.min(1, Math.max(0, (way * (px - x) - half) / R))) * 180 / Math.PI
  return { L, R, half, B, side, zc, yc, top: foot + L, high: L * LEAN, spot, strip, angle,
    build(r, { minutes = true, dome = true } = {}) {
      for (const way of [1, -1]) {
        const lean = (px, py) => { const c = Math.cos(angle(way, px) * Math.PI / 180); return zc - R * c * Math.cos(f) + (py - yc - R * c * Math.sin(f)) * Math.tan(f) }
        for (const e of [1, -1]) r.raise(strip(way, e * B, e * (B + side)), (px, py) => {     // the steps people climb to read the time
          const a = Math.ceil(angle(way, px) / 2.2) * 2.2, c = Math.cos(a * Math.PI / 180)
          return Math.max(2, zc - R * c * Math.cos(f) + e * B * Math.sin(f) - .35 * k)
        })
        r.raise(strip(way, -B, B), lean, { color: MARBLE, rough: .5, wear: false })
        for (let q = 0; q <= 90; q += minutes ? 1.25 : 3.75) {
          const hour = q % 15 === 0, quarter = q % 3.75 === 0, a = Math.min(89.6, Math.max(.4, q)), [ax, ay] = spot(way, a, -B), [bx, by] = spot(way, a, hour ? B : quarter ? -B * .1 : -B * .55)
          r.tint(draw.bar(ax, ay, bx, by, hour ? .11 * k : quarter ? .065 * k : .035 * k), INK)
        }
      }
      r.raise(draw.rect(x - half, foot, half * 2, L), (px, py) => (py - foot) * LEAN)
      const inner = half * .56, run = .42 * k
      r.raise(draw.rect(x - inner, foot - .2 * k, inner * 2, L - 1.2 * k), (px, py) => Math.max(0, (Math.floor((py - foot) / run) + .5) * run * LEAN - .75 * k))
      if (dome) {
        const cy = foot + L - half, z = L * LEAN
        r.raise(draw.rect(x - half * 1.12, cy - half * 1.12, half * 2.24, half * 2.24), z + .1 * k)
        r.raise(draw.circle(x, cy, half * .92), (px, py) => z + 1.3 * k + Math.sqrt(Math.max(0, (half * .92) ** 2 - (px - x) ** 2 - (py - cy) ** 2)) * .9, { color: MARBLE, wear: false })
      }
    } }
}

// Draw something turned about a point: the same sundial serves a phone, where a different side is up.
const turned = (r, cx, cy, deg) => {
  const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180), go = (x, y) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c], back = (x, y) => [cx + (x - cx) * c + (y - cy) * s, cy - (x - cx) * s + (y - cy) * c]
  return { go, raise: (p, h, o) => r.raise(draw.map(p, go), typeof h === 'function' ? (x, y, z) => h(...back(x, y), z) : h, o), tint: (p, c, o) => r.tint(draw.map(p, go), c, o) }
}

// The rest of the yard. Each takes something that can raise and tint, a centre and a size.
const PALE = { color: MARBLE, rough: .5, wear: false }, polar = (x, y, r, a) => [x + r * Math.cos(a * Math.PI / 180), y + r * Math.sin(a * Math.PI / 180)]
const YARD = {
  jaiPrakash(r, x, y, R, flip = 0) {        // a bowl: half stone, half gaps to walk in
    r.raise(draw.ring(x, y, R, R * 1.1), R * .08); r.raise(draw.circle(x, y, R), -R - 6)
    for (let i = 0; i < 6; i++) {
      const a = i * 60 + flip
      r.raise(draw.wedge(x, y, R * .074, R - .5, a, a + 32), (px, py) => -Math.sqrt(Math.max(0, R * R - (px - x) ** 2 - (py - y) ** 2)), PALE)
      for (const q of [15, 30, 45, 60, 75]) r.tint(draw.wedge(x, y, R * Math.sin(q * Math.PI / 180) - R * .0045, R * Math.sin(q * Math.PI / 180) + R * .0045, a, a + 32), INK)
      for (const q of [8, 16, 24]) r.tint(draw.bar(...polar(x, y, R * .08, a + q), ...polar(x, y, R, a + q), R * .0066), INK)
    }
  },
  rama(r, x, y, R) {                        // a round building with twelve slabs and a post
    r.raise(draw.ring(x, y, R, R * 1.1), R * .6)
    for (let i = 0; i < 12; i++) {
      r.raise(draw.wedge(x, y, R * .27, R, i * 30, i * 30 + 15), R * .19, PALE)
      for (const q of [.44, .6, .76, .92]) r.tint(draw.wedge(x, y, R * q - R * .004, R * q + R * .004, i * 30, i * 30 + 15), INK)
      r.tint(draw.bar(...polar(x, y, R * .27, i * 30 + 7.5), ...polar(x, y, R, i * 30 + 7.5), R * .0066), INK)
    }
    r.raise(draw.circle(x, y, R * .065), R * .6)
  },
  digamsha(r, x, y, R) {                    // a post inside two round walls
    r.raise(draw.circle(x, y, R * .085), R * .34); r.raise(draw.ring(x, y, R * .42, R * .5), R * .34); r.raise(draw.ring(x, y, R * .89, R), R * .68)
    for (const a of [41, 131, 221, 311]) r.raise(draw.wedge(x, y, R * .88, R * 1.01, a, a + 8), 2)
    for (let a = 0; a < 360; a += 6) r.tint(draw.bar(...polar(x, y, R * .9, a), ...polar(x, y, R * (a % 30 ? .94 : .99), a), R * .008), INK)
  },
  rashiValaya(r, x, y, step, rowStep, k, across = 4) {     // twelve small sundials, one for each sign
    for (let i = 0; i < 12; i++) {
      const row = Math.floor(i / across), cx = x + (i % across) * step + (row % 2) * step * .2, cy = y + row * rowStep
      instrument({ x: cx, foot: cy, k, metres: 34, radius: 14 }).build(turned(r, cx, cy + k * 17, 23.4 * Math.sin(i * 30 * Math.PI / 180)), { minutes: false, dome: false })
    }
  },
  nadiValaya(r, x, y, R) {                  // a drum tipped over so its two faces look at the poles
    const t = R * .39, f = JAIPUR.latitude * Math.PI / 180, base = R * .5
    const lid = (px, py) => { const q = Math.sqrt(Math.max(0, R * R - (px - x) ** 2)), v = py - y, e = -q * Math.sin(f) + t * Math.cos(f); return base + (v <= e ? q * Math.cos(f) + (v + q * Math.sin(f)) * Math.tan(f) : (t * Math.cos(f) - v) / Math.sin(f) * Math.cos(f) + t * Math.sin(f)) }
    const oval = (q, off, a0 = 0, a1 = 360) => { const p = []; for (let a = a0; a <= a1; a += 4) p.push([x + R * q * Math.cos(a * Math.PI / 180), y + R * q * Math.sin(a * Math.PI / 180) * Math.sin(f) + off * t * Math.cos(f)]); return p }
    r.raise(draw.rect(x - R * 1.2, y - R * .62, R * 2.4, R * 1.48), R * .13)
    r.raise(draw.poly([...oval(1, 1, 0, 180), ...oval(1, -1, 180, 360)]), lid)
    r.tint(draw.poly(oval(.93, 1)), MARBLE, { rough: .5 })
    for (let a = 0; a < 360; a += 7.5) r.tint(draw.bar(...[.93, a % 15 ? .84 : .72].flatMap(q => [x + R * q * Math.cos(a * Math.PI / 180), y + R * q * Math.sin(a * Math.PI / 180) * Math.sin(f) + t * Math.cos(f)]), a % 15 ? R * .0085 : R * .015), INK)
    r.raise(draw.circle(x, y + t * Math.cos(f), Math.max(1.6, R * .025)), R * 1.6)
  },
}
// A wall with pointed battlements. along: 'y' runs down the page, 'x' runs across it.
const rampart = (r, x, y, len, thick, h, along = 'y', step = 46) => {
  const arch = q => { const v = Math.abs((((q % step) + step) % step) / step - .5) / .36; return v < 1 ? Math.pow(1 - Math.pow(v, 1.7), .62) : 0 }
  r.raise(along === 'y' ? draw.rect(x, y, thick, len) : draw.rect(x, y, len, thick), (px, py) => {
    const [across, down] = along === 'y' ? [px - x, py - y] : [py - y, px - x]
    return h - step * .87 + (across < thick * .23 || across > thick * .77 ? step * .87 * arch(down) : -step * .3)
  })
}
if (typeof module !== 'undefined') module.exports = { JAIPUR, LEAN, SLAB, MARGIN, DAY, STONE, MARBLE, INK, letter, word, clock, hourAt, lookAt, instrument, turned, between, smooth }
