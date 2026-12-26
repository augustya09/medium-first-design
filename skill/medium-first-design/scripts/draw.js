/* draw.js: exact shapes, shade and sun, as plain functions.
   Paste it at the top of a use_figma script, load it in a page, or require it in Node.
   Every path it returns uses absolute M, L, C and Z only, so Figma's vectorPaths accepts it:
     const v = figma.createVector()
     v.vectorPaths = [{ windingRule: 'NONZERO', data: draw.shade(outline, 120, 40) }]
   Units are pixels, y points down, angles are degrees clockwise from the right. */
const draw = (() => {
  const RAD = Math.PI / 180
  const n = v => { const r = Math.round(v * 1000) / 1000; return String(r === 0 ? 0 : r) }
  const at = (x, y) => `${n(x)} ${n(y)}`

  const poly = pts => pts.map((p, i) => (i ? 'L' : 'M') + at(...p)).join(' ') + ' Z'
  const rect = (x, y, w, h) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]])

  // An arc as curves of 45 degrees or less, continuing from the current point.
  const arc = (cx, cy, r, from, to) => {
    const steps = Math.max(1, Math.ceil(Math.abs(to - from) / 45)), step = (to - from) / steps * RAD
    const k = 4 / 3 * Math.tan(step / 4) * r, out = []
    for (let i = 0, a = from * RAD; i < steps; i++, a += step) {
      const b = a + step
      out.push('C' + at(cx + r * Math.cos(a) - k * Math.sin(a), cy + r * Math.sin(a) + k * Math.cos(a)) + ' ' +
        at(cx + r * Math.cos(b) + k * Math.sin(b), cy + r * Math.sin(b) - k * Math.cos(b)) + ' ' +
        at(cx + r * Math.cos(b), cy + r * Math.sin(b)))
    }
    return out.join(' ')
  }
  const on = (cx, cy, r, a) => [cx + r * Math.cos(a * RAD), cy + r * Math.sin(a * RAD)]
  const circle = (cx, cy, r) => `M${at(cx + r, cy)} ${arc(cx, cy, r, 0, 360)} Z`
  const ring = (cx, cy, r0, r1) => `${circle(cx, cy, r1)} M${at(cx + r0, cy)} ${arc(cx, cy, r0, 360, 0)} Z`
  const wedge = (cx, cy, r0, r1, from, to) =>
    `M${at(...on(cx, cy, r1, from))} ${arc(cx, cy, r1, from, to)} L${at(...on(cx, cy, r0, to))}` +
    (r0 ? ' ' + arc(cx, cy, r0, to, from) : '') + ' Z'
  const bar = (x1, y1, x2, y2, w) => {      // a straight wall w wide between two points
    const l = Math.hypot(x2 - x1, y2 - y1), u = -(y2 - y1) / l * w / 2, v = (x2 - x1) / l * w / 2
    return poly([[x1 + u, y1 + v], [x2 + u, y2 + v], [x2 - u, y2 - v], [x1 - u, y1 - v]])
  }

  // Any SVG path, as closed lists of points. tol is the largest error allowed, in pixels.
  const flatten = (d, tol = .05) => {
    const tokens = d.match(/[a-zA-Z]|-?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/g) || [], out = []
    let i = 0, x = 0, y = 0, sx = 0, sy = 0, px = 0, py = 0, cmd = '', last = '', cur = []
    const num = () => parseFloat(tokens[i++]), more = () => i < tokens.length && !/[a-zA-Z]/.test(tokens[i])
    const flag = () => {                    // arc flags may be glued to the next number: "a5 5 0 01 9 9"
      const t = tokens[i], f = t[0]
      if (t.length > 1) tokens[i] = t.slice(1); else i++
      return +f
    }
    const end = () => { if (cur.length > 1) out.push(cur); cur = [] }
    const line = (a, b) => { x = a; y = b; cur.push([x, y]) }
    const cubic = (a, b, c, e, f, g) => {
      const x0 = x, y0 = y, bend = Math.max(Math.hypot(x0 - 2 * a + c, y0 - 2 * b + e), Math.hypot(a - 2 * c + f, b - 2 * e + g))
      const steps = Math.max(1, Math.min(200, Math.ceil(Math.sqrt(bend * .75 / tol))))
      for (let s = 1; s <= steps; s++) {
        const t = s / steps, m = 1 - t
        line(m * m * m * x0 + 3 * m * m * t * a + 3 * m * t * t * c + t * t * t * f,
          m * m * m * y0 + 3 * m * m * t * b + 3 * m * t * t * e + t * t * t * g)
      }
      px = c; py = e
    }
    const ellipse = (rx, ry, turn, large, sweep, ex, ey) => {
      if (!rx || !ry) return line(ex, ey)
      const c = Math.cos(turn * RAD), s = Math.sin(turn * RAD), dx = (x - ex) / 2, dy = (y - ey) / 2
      const u = c * dx + s * dy, v = -s * dx + c * dy, over = Math.hypot(u / rx, v / ry)
      rx = Math.abs(rx); ry = Math.abs(ry)
      if (over > 1) { rx *= over; ry *= over }
      const q = Math.sqrt(Math.max(0, (rx * rx * ry * ry) / (rx * rx * v * v + ry * ry * u * u) - 1)) * (large === sweep ? -1 : 1)
      const cu = q * rx * v / ry, cv = -q * ry * u / rx, ox = c * cu - s * cv + (x + ex) / 2, oy = s * cu + c * cv + (y + ey) / 2
      const a = Math.atan2((v - cv) / ry, (u - cu) / rx)
      let sweepBy = Math.atan2((-v - cv) / ry, (-u - cu) / rx) - a
      if (sweep && sweepBy < 0) sweepBy += 2 * Math.PI
      if (!sweep && sweepBy > 0) sweepBy -= 2 * Math.PI
      const steps = Math.max(2, Math.ceil(Math.abs(sweepBy) / Math.acos(Math.max(.5, 1 - tol / Math.max(rx, ry))) / 2))
      for (let k = 1; k <= steps; k++) {
        const t = a + sweepBy * k / steps, p = rx * Math.cos(t), r = ry * Math.sin(t)
        line(c * p - s * r + ox, s * p + c * r + oy)
      }
    }
    while (i < tokens.length) {
      if (/[a-zA-Z]/.test(tokens[i])) cmd = tokens[i++]
      else if (cmd === 'M') cmd = 'L'; else if (cmd === 'm') cmd = 'l'
      const up = cmd.toUpperCase(), rel = cmd !== up, X = rel ? x : 0, Y = rel ? y : 0
      if (up === 'Z') { x = sx; y = sy; end() }
      else if (up === 'M') { end(); line(X + num(), Y + num()); sx = x; sy = y }
      else {
        if (!cur.length) cur.push([x, y])
        if (up === 'L') line(X + num(), Y + num())
        else if (up === 'H') line(X + num(), y)
        else if (up === 'V') line(x, Y + num())
        else if (up === 'C') cubic(X + num(), Y + num(), X + num(), Y + num(), X + num(), Y + num())
        else if (up === 'S') {
          const a = /[CS]/.test(last) ? 2 * x - px : x, b = /[CS]/.test(last) ? 2 * y - py : y
          cubic(a, b, X + num(), Y + num(), X + num(), Y + num())
        } else if (up === 'Q' || up === 'T') {
          const a = up === 'Q' ? X + num() : /[QT]/.test(last) ? 2 * x - px : x, b = up === 'Q' ? Y + num() : /[QT]/.test(last) ? 2 * y - py : y
          const e = X + num(), f = Y + num()
          cubic(x + 2 / 3 * (a - x), y + 2 / 3 * (b - y), e + 2 / 3 * (a - e), f + 2 / 3 * (b - f), e, f); px = a; py = b
        } else if (up === 'A') ellipse(num(), num(), num(), flag(), flag(), X + num(), Y + num())
        else throw new Error(`draw.flatten: "${cmd}" isn't a path command`)
      }
      last = up
      if (up === 'Z' && more()) throw new Error('draw.flatten: numbers after Z')
    }
    end()
    for (const p of out) {                  // the last point repeats the first; Z already closes it
      const a = p[0], b = p[p.length - 1]
      if (p.length > 2 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6) p.pop()
    }
    return out
  }

  const map = (d, f, tol) => flatten(d, tol).map(p => poly(p.map(q => f(...q)))).join(' ')
  const move = (d, dx, dy) => map(d, (x, y) => [x + dx, y + dy])
  const scale = (d, k, kY = k) => map(d, (x, y) => [x * k, y * kY], .05 / Math.max(Math.abs(k), Math.abs(kY)))
  // Bend a shape with any function. Long straight edges are cut every `every` pixels first, so they bend too.
  const warp = (d, f, every = 4) => flatten(d).map(p => {
    const fine = []
    p.forEach(([x, y], i) => {
      const [u, v] = p[(i + 1) % p.length], steps = Math.max(1, Math.ceil(Math.hypot(u - x, v - y) / every))
      for (let s = 0; s < steps; s++) fine.push([x + (u - x) * s / steps, y + (v - y) * s / steps])
    })
    return poly(fine.map(q => f(...q)))
  }).join(' ')

  const bounds = d => {
    let a = Infinity, b = Infinity, c = -Infinity, e = -Infinity
    for (const p of flatten(d)) for (const [x, y] of p) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); e = Math.max(e, y) }
    const r = v => Math.round(v * 1000) / 1000
    return { x: r(a), y: r(b), w: r(c - a), h: r(e - b) }
  }

  // The shade of a flat-topped wall with this outline: the outline swept from its foot along (dx, dy).
  // Fill it NONZERO and put it under the wall.
  const shade = (d, dx, dy) => {
    let loops = flatten(d)
    const signed = p => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y }, 0)
    if (loops.reduce((s, p) => s + signed(p), 0) < 0) loops = loops.map(p => p.slice().reverse())
    const out = [...loops.map(poly), ...loops.map(p => poly(p.map(([x, y]) => [x + dx, y + dy])))]
    for (const p of loops) p.forEach(([x, y], i) => {
      const [u, v] = p[(i + 1) % p.length], quad = [[x, y], [u, v], [u + dx, v + dy], [x + dx, y + dy]], s = signed(quad)
      if (Math.abs(s) > 1e-9) out.push(poly(s < 0 ? quad.reverse() : quad))
    })
    return out.join(' ')
  }

  // Where the sun is. hour is solar time (12 is noon); declination is 0 on the equinoxes, 23.44 on
  // 21 June and -23.44 on 21 December. azimuth is a compass bearing. shadow is per unit of height.
  const sunAt = ({ latitude, hour, declination = 0 }) => {
    const p = latitude * RAD, s = declination * RAD, h = (hour - 12) * 15 * RAD
    const east = -Math.cos(s) * Math.sin(h), north = Math.sin(s) * Math.cos(p) - Math.cos(s) * Math.cos(h) * Math.sin(p)
    const up = Math.sin(s) * Math.sin(p) + Math.cos(s) * Math.cos(h) * Math.cos(p)
    return { altitude: Math.asin(up) / RAD, azimuth: (Math.atan2(east, north) / RAD + 360) % 360, east, north, up,
      shadow: up > 0 ? { east: -east / up, north: -north / up } : null }
  }

  // Points in space, seen from far away. z is up; tilt 0 looks straight down, 90 looks from the side;
  // turn spins the ground first. Returns [x, y, depth]: draw the smallest depth first.
  const project = (points, { tilt = 35, turn = 30, scale: k = 1, x: ox = 0, y: oy = 0 } = {}) => points.map(([x, y, z = 0]) => {
    const c = Math.cos(turn * RAD), s = Math.sin(turn * RAD), u = x * c - y * s, v = x * s + y * c
    const ct = Math.cos(tilt * RAD), st = Math.sin(tilt * RAD)
    return [ox + u * k, oy + (v * ct - z * st) * k, v * st + z * ct]
  })

  return { rect, poly, circle, ring, wedge, bar, flatten, map, move, scale, warp, bounds, shade, sunAt, project }
})()
if (typeof module !== 'undefined') module.exports = draw
