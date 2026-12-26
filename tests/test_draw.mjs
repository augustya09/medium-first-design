// Tests for scripts/draw.js. Run: node --test tests/test_draw.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const draw = createRequire(import.meta.url)('../skill/medium-first-design/scripts/draw.js')

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} is not within ${tol} of ${b}`)
const signed = p => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y }, 0) / 2
const area = d => Math.abs(draw.flatten(d, .002).reduce((s, p) => s + signed(p), 0))
const inside = (d, x, y) => {           // non-zero winding, like Figma and SVG
  let w = 0
  for (const p of draw.flatten(d)) for (let i = 0; i < p.length; i++) {
    const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length]
    if ((ay <= y) !== (by <= y)) {
      const at = ax + (y - ay) / (by - ay) * (bx - ax)
      if (at > x) w += by > ay ? 1 : -1
    }
  }
  return w !== 0
}

test('paths use only the commands Figma accepts', () => {
  const all = [draw.rect(0, 0, 4, 5), draw.circle(5, 5, 3), draw.ring(0, 0, 2, 4), draw.wedge(0, 0, 2, 4, 10, 200),
    draw.bar(0, 0, 9, 9, 2), draw.poly([[0, 0], [1, 0], [1, 1]]), draw.shade(draw.rect(0, 0, 4, 4), 3, 2)]
  for (const d of all) assert.match(d, /^(?:[MLCZ](?: ?-?\d+(?:\.\d+)?)* ?)+$/, d)
})

test('a circle, a ring and a wedge have the right area', () => {
  near(area(draw.circle(9, 9, 10)), Math.PI * 100, .4, 'circle')
  near(area(draw.ring(0, 0, 6, 10)), Math.PI * 64, .4, 'ring')
  near(area(draw.wedge(3, 4, 6, 10, 30, 120)), Math.PI * 64 / 4, .1, 'wedge')
})

test('a bar is as wide as asked, whichever way it points', () => {
  near(area(draw.bar(0, 0, 30, 40, 6)), 300, .01, 'bar')
})

test('move and scale put a path where they say', () => {
  assert.deepEqual(draw.bounds(draw.move(draw.rect(0, 0, 10, 20), 5, -3)), { x: 5, y: -3, w: 10, h: 20 })
  assert.deepEqual(draw.bounds(draw.scale(draw.rect(1, 1, 10, 20), 2)), { x: 2, y: 2, w: 20, h: 40 })
})

test('relative commands and shorthand from other tools are read correctly', () => {
  assert.deepEqual(draw.bounds('m10 10 h20 v30 h-20 z'), { x: 10, y: 10, w: 20, h: 30 })
  assert.deepEqual(draw.bounds('M0,0L10,0L10,10ZM20-5l5 5-5 5z'), { x: 0, y: -5, w: 25, h: 15 })
  const b = draw.bounds('M0 0 A10 10 0 0 1 20 0 Z')       // a half circle, bulging up
  near(b.y, -10, .02, 'arc top'); near(b.w, 20, .02, 'arc width')
})

test('the shade of a square is the square swept along the light', () => {
  near(draw.flatten(draw.shade(draw.rect(0, 0, 10, 10), 30, 5)).length > 0, true, 0, 'made')
  let hits = 0
  for (let x = -9.5; x < 60; x++) for (let y = -9.5; y < 40; y++) if (inside(draw.shade(draw.rect(0, 0, 10, 10), 30, 5), x, y)) hits++
  near(hits, 100 + 10 * 35, 8, 'swept area')
})

test('the shade of a letter with a hole matches brute force everywhere', () => {
  const o = draw.ring(50, 50, 14, 30), v = [47, 19], d = draw.shade(o, ...v)
  let wrong = 0, n = 0
  for (let x = 10.3; x < 140; x += 3) for (let y = 10.3; y < 110; y += 3) {
    let want = false
    for (let s = 0; s <= 1 && !want; s += .004) want = inside(o, x - v[0] * s, y - v[1] * s)
    n++; if (want !== inside(d, x, y)) wrong++
  }
  assert.ok(wrong <= n * .004, `${wrong} of ${n} points differ`)
})

test('the shade is the same whichever way the letter was drawn', () => {
  const cw = 'M0 0L10 0L10 10L0 10Z', ccw = 'M0 0L0 10L10 10L10 0Z'
  for (const [x, y] of [[5, 5], [20, 9], [31, 12], [3, 14], [45, 5]])
    assert.equal(inside(draw.shade(cw, 30, 5), x, y), inside(draw.shade(ccw, 30, 5), x, y), `${x},${y}`)
})

test('the sun is where an almanac puts it', () => {
  const noon = draw.sunAt({ latitude: 26.92, hour: 12, declination: 0 })
  near(noon.altitude, 63.08, .01, 'equinox noon'); near(noon.azimuth, 180, .01, 'due south')
  const rise = draw.sunAt({ latitude: 26.92, hour: 6, declination: 0 })
  near(rise.altitude, 0, .01, 'equinox sunrise'); near(rise.azimuth, 90, .01, 'due east')
  near(draw.sunAt({ latitude: 26.92, hour: 12, declination: 23.44 }).altitude, 86.52, .01, 'midsummer noon')
  near(draw.sunAt({ latitude: -33.9, hour: 12, declination: 0 }).azimuth % 360, 0, .01, 'due north in the south')
  assert.ok(draw.sunAt({ latitude: 26.92, hour: 17, declination: 0 }).azimuth > 180, 'afternoon sun is in the west')
})

test('shadow tips move in a straight line on the equinox', () => {
  const north = [7, 8, 10, 12, 15, 17].map(hour => draw.sunAt({ latitude: 26.92, hour, declination: 0 }).shadow.north)
  for (const n of north) near(n, Math.tan(26.92 * Math.PI / 180), 1e-6, 'northward length')
  near(draw.sunAt({ latitude: 26.92, hour: 9, declination: 0 }).shadow.east, -1.1215, .001, 'nine in the morning points west')
})

test('project turns a cube into the outline a camera would see', () => {
  const top = draw.project([[0, 0, 0], [10, 0, 0], [0, 10, 0], [0, 0, 10]], { tilt: 0, turn: 0 })
  assert.deepEqual(top.map(p => p.slice(0, 2).map(Math.round)), [[0, 0], [10, 0], [0, 10], [0, 0]])   // straight down
  const side = draw.project([[0, 0, 0], [0, 10, 0], [0, 0, 10]], { tilt: 90, turn: 0 })
  assert.deepEqual(side.map(p => p.slice(0, 2).map(Math.round)), [[0, 0], [0, 0], [0, -10]])          // from the side
})

test('warp bends straight edges, not only their corners', () => {
  const d = draw.warp(draw.rect(0, 0, 100, 10), (x, y) => [x, y + 10 * Math.sin(x / 100 * Math.PI)], 5)
  near(Math.max(...draw.flatten(d).flat().map(p => p[1])), 20, .1, 'middle of the bottom edge')
})
