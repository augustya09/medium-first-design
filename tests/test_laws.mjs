// Tests for scripts/laws.js. Run: node --test tests/test_laws.mjs
// "The picture is a fact" only holds if the maths is right, so every law is checked against something known.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const draw = require('../skill/medium-first-design/scripts/draw.js')
const laws = require('../skill/medium-first-design/scripts/laws.js')

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} is not within ${tol} of ${b}`)
const signed = p => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y }, 0) / 2
const area = d => Math.abs(draw.flatten(d, .002).reduce((s, p) => s + signed(p), 0))
const inside = (d, x, y) => {           // non-zero winding, like Figma and SVG
  let w = 0
  for (const p of draw.flatten(d)) for (let i = 0; i < p.length; i++) {
    const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length]
    if ((ay <= y) !== (by <= y) && ax + (y - ay) / (by - ay) * (bx - ax) > x) w += by > ay ? 1 : -1
  }
  return w !== 0
}
const far = ([a, b], [c, d]) => Math.hypot(a - c, b - d)
const long = p => p.slice(1).reduce((s, q, i) => s + far(p[i], q), 0)
const LEGAL = /^(?:[MLCZ](?: ?-?\d+(?:\.\d+)?)* ?)+$/

test('seeds: each one turns 137.5 degrees from the last, and they all get the same room', () => {
  const s = laws.seeds(1500, 10)
  assert.equal(s.length, 1500)
  near(((s[901][2] - s[900][2]) % 360 + 360) % 360, 137.508, .001, 'turn')
  const gaps = s.slice(20, 1000).map((p, i) => Math.min(...s.filter((_, j) => j !== i + 20).map(q => far(p, q))))
  near(gaps.reduce((a, b) => a + b) / gaps.length, 10, .3, 'average distance to the nearest neighbour')
  assert.ok(Math.min(...gaps) > 8.5 && Math.max(...gaps) < 11.5, `nobody is squeezed: ${Math.min(...gaps)} to ${Math.max(...gaps)}`)
})

test("branch: at every fork the two thinner limbs carry as much as the one below (Leonardo's rule)", () => {
  const tree = laws.branch({ x: 100, y: 400, forks: 6, seed: 7 })
  assert.equal(tree.length, 2 ** 7 - 1)
  assert.deepEqual([tree[0].x, tree[0].y], [100, 400])
  const forks = tree.filter(limb => limb.level < 6)
  for (const limb of forks) {
    const next = tree.filter(t => t.level === limb.level + 1 && far([t.x, t.y], [limb.u, limb.v]) < 1e-9)
    assert.equal(next.length, 2)
    near(next[0].width ** 2 + next[1].width ** 2, limb.width ** 2, 1e-6, 'cross-section')
  }
  for (const t of tree) { assert.match(t.path, LEGAL); assert.ok(inside(t.path, (t.x + t.u) / 2, (t.y + t.v) / 2), 'filled') }
  assert.deepEqual(laws.branch({ seed: 3 }), laws.branch({ seed: 3 }), 'same seed, same tree')
  assert.notDeepEqual(laws.branch({ seed: 3 }), laws.branch({ seed: 4 }))
})

test('contours: a hill cut at a height gives the right shape', () => {
  const hill = laws.contours((x, y) => 100 - Math.hypot(x - 200, y - 150), 0, [0, 0, 400, 300], 4)
  assert.match(hill, LEGAL)
  near(area(hill), Math.PI * 100 ** 2, 60, 'disc')
  const ring = laws.contours((x, y) => 20 - Math.abs(Math.hypot(x - 200, y - 150) - 60), 0, [0, 0, 400, 300], 3)
  near(area(ring), Math.PI * (80 ** 2 - 40 ** 2), 60, 'ring')
  assert.ok(!inside(ring, 200, 150) && inside(ring, 260, 150), 'the hole is a hole')
})

test('contours: a shape that runs off the box is closed along its edge', () => {
  const half = laws.contours(x => x - 50, 0, [0, 0, 100, 100], 4)
  assert.deepEqual(draw.bounds(half), { x: 50, y: 0, w: 50, h: 100 })
  near(area(half), 5000, .5, 'half the box')
  assert.equal(draw.flatten(half)[0].length, 4, 'straight sides need no extra points')
  assert.deepEqual(draw.bounds(laws.contours(() => 1, 0, [10, 20, 30, 40])), { x: 10, y: 20, w: 30, h: 40 })
  assert.equal(laws.contours(() => -1, 0, [0, 0, 50, 50]), '')
})

test('contours: two hills that nearly meet stay two, and join when the saddle between them is high enough', () => {
  const pair = c => draw.flatten(laws.contours((x, y) => (x - 5) * (y - 5) + c, 0, [0, 0, 10, 10], 10)).length
  assert.deepEqual([pair(5), pair(-5)], [1, 2])
})

test('contours and plate: the sand lies where the plate is still, and nowhere else', () => {
  const box = [50, 30, 300, 300], f = laws.plate(3, 5, box), sand = (x, y) => .12 - Math.abs(f(x, y)), shape = laws.contours(sand, 0, box, 2)
  let checked = 0
  for (let x = 51; x < 350; x += 7) for (let y = 31; y < 330; y += 7) if (Math.abs(sand(x, y)) > .03) { checked++; assert.equal(inside(shape, x, y), sand(x, y) > 0, `${x}, ${y}`) }
  assert.ok(checked > 1000)
  for (const k of [20, 111, 260]) near(f(50 + k, 30 + k), 0, 1e-9, 'the diagonal never moves')
  near(f(50 + 40, 30 + 90), -f(50 + 90, 30 + 40), 1e-9, 'turn the plate over and it swings the other way')
  near(f(50.01, 100) - f(50, 100), 0, 1e-6, 'the edge is free, so it is level there')
})

test('cells: every spot belongs to the nearest point', () => {
  const next = laws.random(5), box = [10, 20, 400, 300], points = Array.from({ length: 30 }, () => [10 + next() * 400, 20 + next() * 300])
  const cells = laws.cells(points, box)
  near(cells.reduce((s, c) => s + c.area, 0), 400 * 300, .01, 'nothing left over')
  for (let i = 0; i < 400; i++) {
    const p = [10 + next() * 400, 20 + next() * 300], order = points.map((q, k) => [far(p, q), k]).sort((a, b) => a[0] - b[0])
    if (order[1][0] - order[0][0] > .1) assert.ok(inside(cells[order[0][1]].path, ...p), `${p}`)
  }
  const uneven = c => { const m = 400 * 300 / 30; return Math.sqrt(c.reduce((s, q) => s + (q.area - m) ** 2, 0) / 30) / m }
  assert.ok(uneven(laws.cells(points, box, { relax: 12 })) < uneven(cells) / 2, 'relax evens them out')
  const [big, small] = laws.cells([[100, 100, 60], [300, 100, 0]], [0, 0, 400, 200])
  near(big.area - small.area, 60 ** 2 / 200 * 200, .01, 'a radius buys room: the border moves by r squared over twice the distance')
})

test('flow: a line follows the field, and stops where it is swallowed', () => {
  const round = laws.flow((x, y) => [-y, x], [80, 0], { step: 4, steps: 500 })
  assert.equal(round.length, 501)
  for (const p of round) near(Math.hypot(...p), 80, .001, 'a whirlpool keeps its distance')
  near(far(round[0], round[1]), 4, .01, 'even steps')
  // On a flat sheet, field lines from one pole to the other are arcs of circles, so both poles are seen under one angle all the way.
  const line = laws.flow(laws.poles([[-100, 0, 1], [100, 0, -1]]), [-97, 5], { step: 2, steps: 5000 })
  const seen = ([x, y]) => { const a = Math.atan2(-y, -100 - x) - Math.atan2(-y, 100 - x); return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) }
  for (const p of line.slice(0, -3)) near(seen(p), seen(line[0]), .01, 'angle')
  assert.ok(line.length < 1000 && far(line.at(-1), [100, 0]) < 4, `it ends in the other pole, not at ${line.at(-1)}`)
  const water = laws.flow(x => [x > 0 ? -1 : 1, 0], [50.2, 0], { step: 3, steps: 1000 })
  assert.ok(water.length < 30 && Math.abs(water.at(-1)[0]) < 3, 'water that reaches the ditch stays there')
})

test('chain: right length, right ends, and the true hanging curve', () => {
  const c = laws.chain([100, 50], [400, 120], 420, 200)
  assert.equal(c.length, 200)
  near(far(c[0], [100, 50]), 0, 1e-6, 'start'); near(far(c.at(-1), [400, 120]), 0, 1e-6, 'end'); near(long(c), 420, .05, 'length')
  assert.ok(Math.max(...c.map(p => p[1])) > 180, 'it hangs down')
  near(far(c[10], c[11]), far(c[150], c[151]), .01, 'evenly spaced along the chain, so beads and letters sit evenly')
  // Only a hanging chain has this: the slope grows as sinh, so its inverse grows in step with x.
  const s = c.slice(1, -1).map((p, i) => [p[0], Math.asinh((c[i + 2][1] - c[i][1]) / (c[i + 2][0] - c[i][0]))])
  const rate = (a, b) => (b[1] - a[1]) / (b[0] - a[0])
  near(rate(s[20], s[60]) / rate(s[120], s[170]), 1, .002, 'hanging curve, not a parabola')
  near(c[60][2], Math.atan2(c[61][1] - c[59][1], c[61][0] - c[59][0]) * 180 / Math.PI, .05, 'which way it runs')
  assert.throws(() => laws.chain([0, 0], [300, 0], 299), /can't reach/)
  near(laws.chain([400, 0], [100, 0], 420, 9)[0][0], 400, 1e-6, 'works from right to left')
  near(Math.max(...laws.chain([50, 0], [50, 0], 100, 5).map(p => p[1])), 50, .01, 'hung from one nail')
})

test('groove: in from the edge, the way a needle runs, moved sideways by the sound', () => {
  const quiet = laws.groove(() => 0, { inner: 60, outer: 160, turns: 10 })
  near(Math.hypot(...quiet[0]), 160, 1e-6, 'starts at the edge'); near(Math.hypot(...quiet.at(-1)), 60, 1e-6, 'ends by the label')
  let turned = 0
  quiet.slice(1).forEach((p, i) => { const q = quiet[i]; turned += Math.atan2(q[0] * p[1] - q[1] * p[0], q[0] * p[0] + q[1] * p[1]) })
  near(turned / (2 * Math.PI), -10, 1e-6, 'the record turns clockwise, so the needle travels the other way')
  const loud = laws.groove(t => Math.sin(t * 900), { inner: 60, outer: 160, turns: 10, depth: 3 }), swing = loud.map((p, i) => Math.hypot(...p) - Math.hypot(...quiet[i]))
  near(Math.max(...swing), 3, .02, 'out'); near(Math.min(...swing), -3, .02, 'in')
})

test('moon: right on days everybody saw', () => {
  const eclipse = laws.moon(new Date('2024-04-08T18:21Z')), red = laws.moon(new Date('2018-07-27T20:21Z'))
  assert.ok(eclipse.lit < .002, `new moon during a solar eclipse, not ${eclipse.lit}`)
  assert.ok(red.lit > .998, `full moon during a lunar eclipse, not ${red.lit}`)
  const first = laws.moon(new Date('2024-04-15T19:13Z')), last = laws.moon(new Date('2024-05-01T11:27Z'))
  near(first.lit, .5, .01, 'first quarter'); near(last.lit, .5, .01, 'last quarter')
  assert.deepEqual([first.side, last.side], ['right', 'left'])
  assert.equal(laws.moon(new Date('2024-04-15T19:13Z'), { south: true }).side, 'left')
  near(first.age, 7.4, .6, 'days since new')
})

test('crescent: as much of the disc is lit as the moon says', () => {
  for (const lit of [.02, .25, .5, .8, 1]) for (const side of ['left', 'right']) {
    const d = laws.crescent(200, 200, 100, { lit, side })
    assert.match(d, LEGAL)
    near(area(d) / (Math.PI * 1e4), lit, .003, `${lit} ${side}`)
  }
  assert.ok(inside(laws.crescent(0, 0, 10, { lit: .2, side: 'right' }), 9, 0) && !inside(laws.crescent(0, 0, 10, { lit: .2, side: 'right' }), -9, 0))
})

test('weave: a real draft gives the real cloth', () => {
  const plain = laws.weave({ threading: [1, 2], tieup: [[1], [2]], treadling: [1, 2] }, 4, 4)
  assert.deepEqual(plain.map(r => r.map(Number).join('')), ['1010', '0101', '1010', '0101'])
  const twill = laws.weave({ threading: [1, 2, 3, 4], tieup: [[1, 2], [2, 3], [3, 4], [4, 1]], treadling: [1, 2, 3, 4] }, 4, 8)
  assert.deepEqual(twill.map(r => r.map(Number).join('')), ['11001100', '01100110', '00110011', '10011001'], 'the diagonal of denim')
})

test('line and ribbon: through every point, and as wide as asked', () => {
  const pts = [[0, 0], [50, 40], [100, 0], [150, 40]], d = laws.line(pts)
  assert.match(d, /^M[^Z]*$/); assert.match(d, LEGAL)
  const flat = draw.flatten(d, .001)[0]
  for (const p of pts) assert.ok(Math.min(...flat.map(q => far(p, q))) < 1e-6, `${p}`)
  assert.match(laws.line(pts, true), /Z$/)
  near(area(laws.ribbon([[0, 0], [60, 80]], 6)), 600, .1, 'straight')
  near(area(laws.ribbon([[0, 0], [30, 0], [100, 0]], t => 10 * (1 - t))), 500, .1, 'tapered, by distance and not by point')
  near(area(laws.ribbon(laws.groove(() => 0, { inner: 60, outer: 160, turns: 10 }), 2)), long(laws.groove(() => 0, { inner: 60, outer: 160, turns: 10 })) * 2, 20, 'a long spiral')
})
