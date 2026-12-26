/* laws.js: what subjects do, as shapes. Growth, sound, gravity, territory, wind, weaving, the moon.
   Paste it after draw.js in a use_figma script or a page, give it to relief.py before your scene, or require it in Node.
     v.vectorPaths = [{ windingRule: 'NONZERO', data: laws.contours(height, 40, [0, 0, 1440, 900]) }]
     r.raise(laws.ribbon(laws.groove(sound), 1.6), -4)          // in a relief.py scene: a record, lit
   Points are [x, y] with y pointing down. Paths use M, L, C and Z only. The same numbers always give the same picture. */
const laws = (draw => {
  const RAD = Math.PI / 180, TAU = 2 * Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v))
  const n = v => { const r = Math.round(v * 1000) / 1000; return String(r === 0 ? 0 : r) }
  const at = (x, y) => `${n(x)} ${n(y)}`
  const signed = p => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y }, 0) / 2

  // Chance that repeats: random(7) always deals the same numbers.
  const random = seed => () => {
    seed = (seed + 0x6D2B79F5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  // ---- lines
  // A smooth line through the points. Leave it open and give it a stroke, or close it.
  const line = (points, closed = false) => {
    const k = points.length, p = i => points[closed ? (i + k) % k : clamp(i, 0, k - 1)]
    let d = 'M' + at(...p(0))
    for (let i = 0; i < (closed ? k : k - 1); i++) {
      const [a, b, c, e] = [p(i - 1), p(i), p(i + 1), p(i + 2)]
      d += ` C${at(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6)} ${at(c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6)} ${at(c[0], c[1])}`
    }
    return closed ? d + ' Z' : d
  }
  // The same line as a filled shape, so relief.py can raise it. width can be a function of how far along you are, 0 to 1.
  const ribbon = (points, width) => {
    const run = [0]
    for (let i = 1; i < points.length; i++) run.push(run[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]))
    const total = run[run.length - 1] || 1, wide = typeof width === 'function' ? width : () => width, one = [], two = []
    points.forEach(([x, y], i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)]
      const u = b[0] - a[0], v = b[1] - a[1], l = Math.hypot(u, v) || 1, w = wide(run[i] / total) / 2
      one.push([x - v / l * w, y + u / l * w]); two.push([x + v / l * w, y - u / l * w])
    })
    return draw.poly([...one, ...two.reverse()])
  }

  // ---- growth
  // How a sunflower packs: each seed turns 137.5 degrees from the last. Returns [x, y, turn], oldest in the middle, about `gap` apart.
  const seeds = (count, gap = 10) => Array.from({ length: count }, (_, i) => {
    const r = gap / 1.702 * Math.sqrt(i), a = i * 137.50776405
    return [r * Math.cos(a * RAD), r * Math.sin(a * RAD), a]
  })
  // Trees, rivers, roots, cracks. At a fork the two limbs carry together what the one below carried, and the thinner one turns more.
  // Returns limbs { path, x, y, u, v, width, level } from (x, y) to (u, v). 7 forks make 255 limbs, each fork after that doubles them.
  const branch = ({ x = 0, y = 0, turn = -90, length = 120, width = 18, forks = 7, spread = 46, shrink = .8, seed = 1 } = {}) => {
    const next = random(seed), out = []
    const grow = (x, y, turn, length, width, level) => {
      const u = x + Math.cos(turn * RAD) * length, v = y + Math.sin(turn * RAD) * length, share = .32 + .36 * next()
      const one = width * Math.sqrt(share), two = width * Math.sqrt(1 - share), end = Math.max(one, two)
      const a = -Math.sin(turn * RAD) / 2, b = Math.cos(turn * RAD) / 2
      let side = [[x + a * width, y + b * width], [u + a * end, v + b * end], [u - a * end, v - b * end], [x - a * width, y - b * width]]
      if (signed(side) < 0) side = side.reverse()
      out.push({ path: draw.poly(side) + ' ' + draw.circle(u, v, end / 2), x, y, u, v, width, level })
      if (level === forks) return
      const flip = next() < .5 ? 1 : -1, far = () => length * shrink * (.8 + .4 * next())
      grow(u, v, turn - flip * spread * (1 - share), far(), one, level + 1)
      grow(u, v, turn + flip * spread * share, far(), two, level + 1)
    }
    grow(x, y, turn, length, width, 0)
    return out
  }

  // ---- fields
  // Everywhere f(x, y) is above the level, as a filled shape: map contours, tree rings, ripples, heat, puddles that join.
  const contours = (f, level, [x0, y0, w, h], step = 3) => {
    const across = Math.max(1, Math.ceil(w / step)), down = Math.max(1, Math.ceil(h / step)), cols = across + 3, rows = down + 3
    const X = i => x0 + w * clamp((i - 1) / across, 0, 1), Y = j => y0 + h * clamp((j - 1) / down, 0, 1)
    const z = new Float64Array(cols * rows).fill(-1)               // a rim that is always outside, so every shape closes
    for (let j = 1; j < rows - 1; j++) for (let i = 1; i < cols - 1; i++) { const v = f(X(i), Y(j)) - level; z[j * cols + i] = v === v ? v : -1 }
    const next = new Map()
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
      const k = j * cols + i, v = [z[k], z[k + 1], z[k + cols + 1], z[k + cols]], edge = [2 * k, 2 * (k + 1) + 1, 2 * (k + cols), 2 * k + 1]
      const out = [], back = []
      for (let s = 0; s < 4; s++) { const a = v[s] > 0, b = v[(s + 1) % 4] > 0; if (a && !b) out.push(s); else if (!a && b) back.push(s) }
      if (!out.length) continue
      if (out.length === 1) next.set(edge[out[0]], edge[back[0]])
      else {
        const joined = f((X(i) + X(i + 1)) / 2, (Y(j) + Y(j + 1)) / 2) > level
        for (const s of out) next.set(edge[s], edge[(s + (joined ? 1 : 3)) % 4])
      }
    }
    const spot = e => {
      const k = e >> 1, i = k % cols, j = (k - i) / cols, m = e & 1 ? k + cols : k + 1, a = z[k], b = z[m]
      const t = a / (a - b)
      return e & 1 ? [X(i), Y(j) + (Y(j + 1) - Y(j)) * t] : [X(i) + (X(i + 1) - X(i)) * t, Y(j)]
    }
    const loops = []
    for (const start of next.keys()) {
      if (next.get(start) === undefined) continue
      const loop = []
      for (let e = start; next.get(e) !== undefined;) { const to = next.get(e); loop.push(spot(e)); next.set(e, undefined); e = to }
      let tidy = loop.filter((p, i) => { const q = loop[(i + loop.length - 1) % loop.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-9 })
      tidy = tidy.filter((p, i) => {
        const a = tidy[(i + tidy.length - 1) % tidy.length], b = tidy[(i + 1) % tidy.length]
        return Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) > 1e-7
      })
      if (tidy.length > 2 && Math.abs(signed(tidy)) > 1e-6) loops.push(draw.poly(tidy))
    }
    return loops.join(' ')
  }
  // How a square plate shakes when it sings. Zero is where it stays still and sand gathers:
  // contours((x, y) => .1 - Math.abs(plate(3, 5, box)(x, y)), 0, box). n and m must differ.
  const plate = (n, m, [x0, y0, w, h]) => (x, y) => {
    const a = Math.PI * (x - x0) / w, b = Math.PI * (y - y0) / h
    return Math.cos(n * a) * Math.cos(m * b) - Math.cos(m * a) * Math.cos(n * b)
  }
  // Follow a field, (x, y) => [across, down], from one spot: wind, water, hair, wood grain, iron filings.
  const flow = (field, [x, y], { step = 3, steps = 400, until = () => false } = {}) => {
    const way = (x, y) => { const [u, v] = field(x, y), l = Math.hypot(u, v); return l > 1e-12 ? [u / l, v / l] : [0, 0] }
    const out = [[x, y]]
    for (let i = 0; i < steps; i++) {
      const a = way(x, y), b = way(x + a[0] * step / 2, y + a[1] * step / 2), c = way(x + b[0] * step / 2, y + b[1] * step / 2), d = way(x + c[0] * step, y + c[1] * step)
      const u = (a[0] + 2 * b[0] + 2 * c[0] + d[0]) / 6, v = (a[1] + 2 * b[1] + 2 * c[1] + d[1]) / 6
      if (Math.hypot(u, v) < .5) break      // the field points every way at once here: a pole, a drain, a ditch, or still air
      x += u * step; y += v * step
      if (until(x, y)) break
      out.push([x, y])
    }
    return out
  }
  // Magnets on a flat sheet: [x, y, strength], plus and minus. Several work together.
  const poles = list => (x, y) => list.reduce(([u, v], [px, py, q]) => {
    const dx = x - px, dy = y - py, r = dx * dx + dy * dy || 1e-12
    return [u + q * dx / r, v + q * dy / r]
  }, [0, 0])

  // ---- territory
  // Give every spot to its nearest point: cracked mud, giraffes, who-serves-whom, a layout where place decides size.
  // A third number on a point is a radius that buys it more room. relax evens the cells out. Returns { x, y, area, points, path }, in order.
  const cells = (points, [x0, y0, w, h], { relax = 0 } = {}) => {
    let sites = points.map(([x, y, r = 0]) => [x, y, r])
    for (let round = 0; ; round++) {
      const done = sites.map((p, i) => {
        let cell = [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]]
        for (let j = 0; j < sites.length && cell.length; j++) {
          if (i === j) continue
          const q = sites[j], a = 2 * (q[0] - p[0]), b = 2 * (q[1] - p[1]), c = q[0] ** 2 - p[0] ** 2 + q[1] ** 2 - p[1] ** 2 + p[2] ** 2 - q[2] ** 2
          const over = cell.map(([x, y]) => a * x + b * y - c), cut = []
          cell.forEach((s, k) => {
            const m = (k + 1) % cell.length, t = cell[m]
            if (over[k] <= 0) cut.push(s)
            if (over[k] <= 0 !== over[m] <= 0) { const f = over[k] / (over[k] - over[m]); cut.push([s[0] + (t[0] - s[0]) * f, s[1] + (t[1] - s[1]) * f]) }
          })
          cell = cut
        }
        const size = cell.length > 2 ? signed(cell) : 0
        let x = 0, y = 0
        if (size) cell.forEach(([u, v], k) => { const [s, t] = cell[(k + 1) % cell.length], m = (u * t - s * v) / (6 * size); x += (u + s) * m; y += (v + t) * m })
        return { x: size ? x : p[0], y: size ? y : p[1], area: Math.abs(size), points: cell, path: cell.length > 2 ? draw.poly(cell) : '' }
      })
      if (round >= relax) return done
      sites = done.map((c, i) => [c.x, c.y, sites[i][2]])
    }
  }

  // ---- gravity
  // A chain of this length hung from two nails: flags, cables, necklaces, a line of type that sags. Returns [x, y, turn], evenly spaced along it.
  const chain = ([x1, y1], [x2, y2], length, count = 60) => {
    const w = Math.abs(x2 - x1), v = y2 - y1, straight = Math.hypot(w, v), way = x2 < x1 ? -1 : 1
    if (length < straight) throw new Error(`laws.chain: a chain ${length} long can't reach ${n(straight)}`)
    const along = i => count > 1 ? i / (count - 1) : 0
    if (length - straight < 1e-9) return Array.from({ length: count }, (_, i) => [x1 + (x2 - x1) * along(i), y1 + v * along(i), Math.atan2(v, x2 - x1) / RAD])
    if (w < 1e-6) {                         // both nails in one line: straight down, and back up
      const low = (length + v) / 2
      return Array.from({ length: count }, (_, i) => { const s = along(i) * length; return s <= low ? [x1, y1 + s, 90] : [x2, y1 + 2 * low - s, -90] })
    }
    const goal = Math.sqrt(length * length - v * v) / w
    let lo = 0, hi = 60
    for (let i = 0; i < 100; i++) { const u = (lo + hi) / 2; if (Math.sinh(u) / u < goal) lo = u; else hi = u }
    const u = (lo + hi) / 2, a = w / (2 * u), low = w / 2 + a * Math.asinh(v / (2 * a * Math.sinh(u))), from = a * Math.sinh(-low / a)
    return Array.from({ length: count }, (_, i) => {
      const s = from + along(i) * length, x = low + a * Math.asinh(s / a)
      return [x1 + way * x, y1 + a * (Math.cosh(low / a) - Math.cosh((x - low) / a)), Math.atan2(-s / a, way) / RAD]
    })
  }

  // ---- sound
  // A record's groove. sound(t) runs from -1 to 1 as t goes from 0, at the edge, to 1, by the label. More points for higher notes.
  const groove = (sound = () => 0, { inner = 60, outer = 290, turns = 20, depth = 2, points = Math.round(turns * 360) } = {}) =>
    Array.from({ length: points + 1 }, (_, i) => {
      const t = i / points, r = outer + (inner - outer) * t + depth * sound(t), a = -t * turns * TAU - Math.PI / 2
      return [r * Math.cos(a), r * Math.sin(a)]
    })

  // ---- the moon
  // lit: how much of the disc, 0 to 1. side: which side, seen from the north unless you say south. age: days since new. (Meeus, chapter 48)
  const moon = (date = new Date(), { south = false } = {}) => {
    const T = (date.getTime() / 864e5 + 2440587.5 - 2451545) / 36525, sin = d => Math.sin(d * RAD)
    const D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T, L = 134.9633964 + 477198.8675055 * T
    const from = (D + 6.289 * sin(L) - 2.1 * sin(M) + 1.274 * sin(2 * D - L) + .658 * sin(2 * D) + .214 * sin(2 * L) + .11 * sin(D)) % 360, turn = (from + 360) % 360
    return { lit: (1 - Math.cos(turn * RAD)) / 2, side: turn < 180 !== south ? 'right' : 'left', age: turn / 360 * 29.530589 }
  }
  // The lit part of a disc, as a shape: crescent(400, 300, 120, moon(new Date('2027-02-14')))
  const crescent = (cx, cy, r, { lit, side = 'right' }) => {
    const s = side === 'right' ? 1 : -1, k = .5522847498, c = (a, b, e, f, g, h) => `C${at(cx + s * a, cy + b)} ${at(cx + s * e, cy + f)} ${at(cx + s * g, cy + h)}`
    const e = r * (1 - 2 * lit), q = k * r
    return `M${at(cx, cy - r)} ${c(q, -r, r, -q, r, 0)} ${c(r, q, q, r, 0, r)} ${c(k * e, r, e, q, e, 0)} ${c(e, -q, k * e, -r, 0, -r)} Z`
  }

  // ---- cloth
  // A weaver's draft, numbered from 1 like the real ones. threading: the shaft that holds each upright thread.
  // tieup: the shafts each pedal lifts. treadling: the pedal pressed for each row. Returns rows of true (upright thread on top) and false.
  const weave = ({ threading, tieup, treadling }, rows, cols) => Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => tieup[treadling[r % treadling.length] - 1].includes(threading[c % threading.length])))

  return { random, line, ribbon, seeds, branch, contours, plate, flow, poles, cells, chain, groove, moon, crescent, weave }
})(typeof draw !== 'undefined' ? draw : require('./draw.js'))
if (typeof module !== 'undefined') module.exports = laws
