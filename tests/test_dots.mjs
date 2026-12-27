// Tests for scripts/dots.js. Run: node --test tests/test_dots.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const need = createRequire(import.meta.url), at = f => need(`../skill/medium-first-design/scripts/${f}`)
const dots = at('dots.js'), draw = at('draw.js'), laws = at('laws.js')

const rows = pic => Array.from({ length: pic.h }, (_, y) => pic.d.slice(y * pic.w, (y + 1) * pic.w).map(c => c || '.').join(''))
const inside = (d, x, y) => {           // non-zero winding, like Figma and SVG
  let w = 0
  for (const p of draw.flatten(d)) for (let i = 0; i < p.length; i++) {
    const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length]
    if ((ay <= y) !== (by <= y) && ax + (y - ay) / (by - ay) * (bx - ax) > x) w += by > ay ? 1 : -1
  }
  return w !== 0
}
const LAMP = dots.art(`
  .kkk.
  kyywk
  kyyyk
  .kkk.
  ..k..`)
const chance = laws.random(4), noise = (w, h, inks) => { const p = dots.blank(w, h); p.d = p.d.map(() => inks[Math.floor(chance() * inks.length)]); return p }

test('a picture is typed, with the margin of the code around it left out', () => {
  assert.deepEqual([LAMP.w, LAMP.h], [5, 5])
  assert.deepEqual(rows(LAMP), ['.kkk.', 'kyywk', 'kyyyk', '.kkk.', '..k..'])
  assert.deepEqual(rows(dots.art('k\nkk k')), ['k...', 'kk.k'], 'short rows are filled up, and a space is empty too')
})

test('painted in order, the shapes give back the picture dot for dot', () => {
  // noise has everything that goes wrong: holes, dots inside holes, dots that touch only at a corner
  for (let n = 0; n < 60; n++) {
    const pic = noise(7, 6, [null, null, 'a', 'b', 'c']), shapes = dots.shapes(pic)
    for (let y = 0; y < pic.h; y++) for (let x = 0; x < pic.w; x++) {
      const seen = shapes.filter(s => inside(s.d, x + .5, y + .5)).pop()
      assert.equal(seen ? seen.ink : null, pic.d[y * pic.w + x], `${rows(pic).join('/')} at ${x},${y}`)
    }
  }
})

test('one shape a colour, the biggest at the bottom, and each runs on under those above it', () => {
  // two colours that only meet edge to edge show a hairline between them at most zoom levels
  const shapes = dots.shapes(LAMP)
  assert.deepEqual(shapes.map(s => s.ink), ['k', 'y', 'w'])
  shapes.forEach((s, i) => shapes.slice(i).forEach(above => LAMP.d.forEach((c, n) => {
    if (c === above.ink) assert.ok(inside(s.d, n % 5 + .5, Math.floor(n / 5) + .5), `${above.ink} has nothing under it`)
  })))
})

test('the outline can be sent to the bottom, however small it is', () => {
  const pic = dots.outline(dots.rect(dots.blank(9, 9), 0, 0, 9, 9, 'y'), 'k')
  assert.equal(dots.shapes(pic)[0].ink, 'y')
  assert.equal(dots.shapes(pic, { under: 'k' })[0].ink, 'k')
})

test('paths use only what Figma accepts, and have no points along a straight edge', () => {
  for (const s of dots.shapes(noise(9, 9, [null, 'a', 'b']), { size: 2.5, x: -4 })) assert.match(s.d, /^(?:[MLZ](?: ?-?\d+(?:\.\d+)?)* ?)+$/)
  assert.equal(dots.shapes(dots.rect(dots.blank(40, 30), 3, 4, 20, 10, 'a'))[0].d, 'M3 4 L23 4 L23 14 L3 14 Z')
})

test('each shape says where it goes', () => {
  for (const s of dots.shapes(LAMP, { size: 3, x: 30, y: 9 })) assert.deepEqual({ x: s.x, y: s.y, w: s.w, h: s.h }, draw.bounds(s.d))
  const [k] = dots.shapes(LAMP, { size: 3, x: 30, y: 9 })
  assert.deepEqual([k.x, k.y, k.w, k.h], [30, 9, 15, 15])
})

test('one picture goes into another: turned round, in other colours, cut at the edge', () => {
  const flag = dots.art('kr\nk.'), wall = () => dots.rect(dots.blank(4, 3), 0, 0, 4, 3, 'w')
  assert.deepEqual(rows(dots.put(wall(), flag, 1, 1)), ['wwww', 'wkrw', 'wkww'], 'an empty dot leaves the wall')
  assert.deepEqual(rows(dots.put(wall(), flag, 1, 1, { flip: true, swap: { r: 'g' } })), ['wwww', 'wgkw', 'wwkw'])
  assert.deepEqual(rows(dots.put(wall(), flag, 3, 2)), ['wwww', 'wwww', 'wwwk'])
  assert.deepEqual(rows(dots.put(wall(), flag, -1, -1)), ['wwww', 'wwww', 'wwww'])
})

test('an outline is one dot thick, and corners stay open', () => {
  assert.deepEqual(rows(dots.outline(dots.art('yy'), 'k')), ['.kk.', 'kyyk', '.kk.'])
})

test('sixteen even steps of dither, wherever the drawing is', () => {
  for (const [ox, oy] of [[0, 0], [5, 2], [-7, -9]]) for (let step = 0; step <= 16; step++) {
    let on = 0
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (step / 16 > dots.dither(ox + x, oy + y)) on++
    assert.equal(on, step)
  }
})

test('a picture to look at: every colour named, or it says which one is missing', () => {
  const svg = dots.svg(LAMP, { k: '#120c1c', y: '#ffce1f', w: '#fff8e0' }, { size: 4 })
  assert.match(svg, /^<svg [^>]*width="20" height="20"/)
  assert.deepEqual([...svg.matchAll(/fill="([^"]+)"/g)].map(m => m[1]), ['#120c1c', '#ffce1f', '#fff8e0'])
  assert.throws(() => dots.svg(LAMP, { k: '#120c1c', y: '#ffce1f' }), /"w"/)
})

test('letters typed as joined-up pieces know their open sides, and which ends need a cap', () => {
  const A = dots.joints(`
    ╔═╗
    ║ ║
    ╠═╣
    ║ ║`)
  assert.equal(A.length, 10)
  const cell = (x, y) => A.find(c => c.x === x && c.y === y)
  assert.equal(cell(0, 0).open, 'RD'); assert.equal(cell(0, 2).open, 'URD'); assert.equal(cell(1, 1), undefined)
  assert.deepEqual(A.filter(c => c.loose).map(c => [c.x, c.y, c.loose]), [[0, 3, 'D'], [2, 3, 'D']], 'the feet, and nothing else')
  assert.deepEqual(dots.joints('═╗').map(c => c.loose), ['L', 'D'])
  assert.throws(() => dots.joints('╔═x'), /"x"/)
})

test('a quarter turn of a piece is another piece', () => {
  const eleven = new Set(dots.joints('═║╔╗╚╝╠╣╦╩╬').map(c => c.open))
  assert.equal(eleven.size, 11)
  for (const open of eleven) for (const n of [1, 2, 3]) assert.ok(eleven.has(dots.turn(open, n)), `${open} turned ${n}`)
  assert.equal(dots.turn('RD', 1), 'DL'); assert.equal(dots.turn('URD', 2), 'UDL'); assert.equal(dots.turn('UD', -1), 'RL')
})
