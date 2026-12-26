// Ten laws from scripts/laws.js under one low sun. From this folder:
//   python3 ../../skill/medium-first-design/scripts/relief.py ../../skill/medium-first-design/scripts/laws.js sheet.js --out sheet.jpg
const T = 400, tile = i => [(i % 5) * T, Math.floor(i / 5) * T]
r.size(5 * T, 2 * T).ground({ color: '#d9d2c5', fine: .1, coarse: .1, mottle: .02 })
r.sun({ altitude: 27, azimuth: 318 }); r.spill = 1; r.margin = 60
const floor = (i, color, o) => { const [x, y] = tile(i); r.raise(draw.rect(x, y, T, T), 0, { color, ...o }); return [x + T / 2, y + T / 2] }
const dome = (cx, cy, rad, h) => (x, y) => h * Math.sqrt(Math.max(0, 1 - ((x - cx) ** 2 + (y - cy) ** 2) / rad ** 2))

{ // 1. Growth: a sunflower's seeds
  const [cx, cy] = floor(0, '#2b1d14')
  laws.seeds(460, 14.6).forEach(([x, y], i) => { const k = 5.2 + 1.6 * i / 460; r.raise(draw.circle(cx + x, cy + y, k), dome(cx + x, cy + y, k, 9 - 3 * i / 460), { color: i % 13 && i % 21 ? '#c98a2b' : '#7a4a1d' }) })
}
{ // 2. Height: an island, cut into sheets
  const [cx, cy] = floor(1, '#5f8f95', { rough: .3 })
  const land = (x, y) => { const u = (x - cx + 22) / 150, v = (y - cy - 4) / 150; return 1.15 * Math.exp(-((u + .3) ** 2 + (v + .25) ** 2) * 2.6) + .85 * Math.exp(-((u - .5) ** 2 * 3 + (v - .45) ** 2 * 5)) + .1 * Math.sin(5 * u + 2 * v) + .07 * Math.sin(9 * v - 4 * u) - .16 }
  for (let k = 0; k < 9; k++) r.raise(laws.contours(land, .04 + k * .105, [cx - 190, cy - 190, 380, 380], 2), 8 + k * 8, { color: k ? '#efe6d2' : '#dcc9a3' })
}
{ // 3. Sound, seen: sand on a singing plate
  const [cx, cy] = floor(2, '#3a3d42', { rough: .2 }), box = [cx - 155, cy - 155, 310, 310], f = laws.plate(3, 7, box)
  r.raise(draw.rect(...box), 12, { color: '#23262b', rough: .1 })
  r.raise(laws.contours((x, y) => .16 - Math.abs(f(x, y)), 0, box, 1.5), (x, y) => 12 + 7 * Math.max(0, 1 - Math.abs(f(x, y)) / .16), { color: '#e9cf98', rough: 3 })
}
{ // 4. Territory: mud drying into plates
  const [cx, cy] = floor(3, '#4a3021'), next = laws.random(11), points = Array.from({ length: 46 }, () => [cx - 200 + next() * 400, cy - 200 + next() * 400])
  for (const c of laws.cells(points, [cx - 200, cy - 200, 400, 400], { relax: 2 })) {
    const k = 1 - 7 / Math.sqrt(c.area)
    r.raise(draw.poly(c.points.map(([x, y]) => [c.x + (x - c.x) * k, c.y + (y - c.y) * k])), (x, y) => 11 + 3.5 * ((x - c.x) ** 2 + (y - c.y) ** 2) / c.area * 1.6, { color: '#b58560', rough: 1.6 })
  }
}
{ // 5. Force: iron filings around a magnet
  const [cx, cy] = floor(4, '#f1ede4'), field = laws.poles([[cx - 62, cy, 1], [cx + 62, cy, -1]]), next = laws.random(3)
  for (let i = 0; i < 2600; i++) {
    const x = cx - 190 + next() * 380, y = cy - 190 + next() * 380, near = Math.min(Math.hypot(x - cx + 62, y - cy), Math.hypot(x - cx - 62, y - cy))
    if (next() < 1.35 - near / 130) r.raise(laws.ribbon(laws.flow(field, [x, y], { step: 2, steps: 4 + Math.floor(next() * 6) }), t => .5 + 1.1 * Math.sin(Math.PI * t)), 1.5, { color: '#2c2c30', rough: .2 })
  }
}
{ // 6. Branching: a river finding the sea
  const [cx, cy] = floor(5, '#c9ab7d', { rough: 2 })
  for (const limb of laws.branch({ x: cx + 10, y: cy - 200, turn: 92, length: 84, width: 24, forks: 7, spread: 50, shrink: .8, seed: 19 })) r.raise(limb.path, -3 - limb.width * .45, { color: '#2f6f7a', rough: .1, join: 'min' })
}
{ // 7. Gravity: flags on a sagging line
  const [cx, cy] = floor(6, '#e7e1d6'), paint = ['#d8412f', '#f0b429', '#2f7f79', '#f4efe6', '#2b4a8b']
  ;[[-90, 40, 430], [-10, -34, 470], [70, 30, 440]].forEach(([y, tip, length], row) => {
    const line = laws.chain([cx - 200, cy + y - 60], [cx + 200, cy + y - 60 + tip], length, 121)
    r.raise(laws.ribbon(line, 1.8), 14, { color: '#4a4038' })
    for (let k = 7; k < 118; k += 12) {
      const [x, y, turn] = line[k], c = Math.cos(turn * Math.PI / 180), s = Math.sin(turn * Math.PI / 180), p = (u, v) => [x + u * c - v * s * .35, y + u * s + v]
      r.raise(draw.poly([p(-14, 1), p(14, 1), p(14, 34), p(0, 25), p(-14, 34)]), (a, b) => 9 + 3 * Math.sin((b - y) / 7 + k), { color: paint[(k + row * 2) % 5] })
    }
  })
}
{ // 8. Sound, kept: a record
  const [cx, cy] = floor(7, '#c84b31')
  r.raise(draw.circle(cx, cy, 176), 7, { color: '#17171b', rough: .1 })
  const tune = t => Math.sin(t * 2600) * .55 * (.4 + .6 * Math.abs(Math.sin(t * 19))) + Math.sin(t * 7100) * .3 * Math.abs(Math.sin(t * 7 + 1))
  r.raise(draw.move(laws.ribbon(laws.groove(tune, { inner: 66, outer: 170, turns: 26, depth: 1.3, points: 24000 }), 1.7), cx, cy), 3.6, { color: '#0e0e11', rough: .1, join: 'min' })
  r.raise(draw.circle(cx, cy, 56), 8, { color: '#f0e3c4' }); r.raise(draw.circle(cx, cy, 6), 0, { color: '#c84b31' })
}
{ // 9. The moon: one month, from new to new
  const [cx, cy] = floor(8, '#1c2540')
  for (let k = 0; k < 16; k++) {
    const x = cx - 129 + (k % 4) * 86, y = cy - 129 + Math.floor(k / 4) * 86, m = laws.moon(new Date(Date.UTC(2027, 0, 8, 6) + k * 1.97 * 864e5))
    r.raise(draw.circle(x, y, 32), -5, { color: '#141b31' })
    if (m.lit > .01) r.raise(laws.crescent(x, y, 32, m), dome(x, y, 33, 15), { color: '#efe7d3', rough: 1.4 })
  }
}
{ // 10. Cloth: denim, thread by thread
  const [cx, cy] = floor(9, '#26364f'), k = 20, cloth = laws.weave({ threading: [1, 2, 3, 4], tieup: [[1, 2, 3], [2, 3, 4], [3, 4, 1], [4, 1, 2]], treadling: [1, 2, 3, 4] }, 20, 20)
  cloth.forEach((row, j) => row.forEach((up, i) => {
    const x = cx - 200 + i * k, y = cy - 200 + j * k, at = (u, v, w, h) => draw.rect(x + u, y + v, w, h), hump = (t, across) => 5.5 * Math.sin(Math.PI * clampTo(t)) + 5 * Math.sqrt(Math.max(0, 1 - (2 * clampTo(across) - 1) ** 2))
    if (up) r.raise(at(1, -1, k - 2, k + 2), (a, b) => 3 + hump((b - y) / k, (a - x - 1) / (k - 2)), { color: (i * 7 + j) % 5 ? '#2f4f7f' : '#3a5d90', rough: 1.6 })
    else r.raise(at(-1, 1, k + 2, k - 2), (a, b) => 3 + hump((a - x) / k, (b - y - 1) / (k - 2)), { color: '#e6e1d4', rough: 1.6 })
  }))
}
function clampTo(v) { return Math.min(1, Math.max(0, v)) }
