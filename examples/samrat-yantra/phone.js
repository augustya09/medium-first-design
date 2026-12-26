// The same day on a phone, 390 wide. Here east is up: morning shade falls down the tall screen, noon's to the left, evening's upwards.
const EAST = { ...JAIPUR, top: 'east' }
const POCKET = {
  hero: { from: 0, to: 800, hour: 7.5, x: 20, y: 104, c: 92, h: 150, pitch: 54, row: 108 },
  dial: { from: 960, to: 1880, hour: 9, x: 352, y: 1200, k: 7.4, strip: 1700 },
  noon: { from: 2020, to: 2700, hour: 12, x: 72, y: 2090, c: 230, h: 98, gapX: 40, row: 250 },
  yard: { from: 2820, to: 4600, hour: 15, wall: 3250, h: 330, step: 196, first: 3450 },
  go: { from: 4740, to: 5470, hour: 17.25, x: 40, y: 5200, c: 250, h: 70, gap: 22 },
  night: { from: 5640, to: 6400, hour: 18.32 },
}
const turnedRelief = (r, x, y) => turned(r, x, y, 90)
const at = clock(POCKET), who = (x, y, o = {}) => r.person({ at: [x, y], tall: 22, face: 170, ...o }), [pink, gold, white, teal, red, blue, , wine] = CLOTH
const SAID = [[-50, 0, 490, 140], [-15, 280, 315, 350], [-15, 700, 315, 140], [-15, 840, 420, 210], [160, 1260, 280, 210], [-15, 1470, 280, 210], [-15, 1750, 420, 280], [20, 2100, 70, 210], [20, 2380, 70, 140], [-15, 2590, 350, 210], [125, 2940, 315, 210], [160, 3360, 280, 210], [160, 3570, 280, 140], [160, 3710, 280, 210], [160, 3990, 280, 140], [160, 4200, 280, 140], [160, 4340, 280, 140], [-15, 4900, 315, 210]]
r.size(390, 6400).ground({ color: STONE, fine: .11, coarse: .34, mottle: .05 }).slabs(70, { gap: .8, depth: .8, vary: .035, at: [20, 0], whole: SAID })
r.spill = 1; r.margin = 240
r.hour(r.set.hour ? r.set.hour : at, EAST)
r.grade(r.set.hour ? lookAt(r.set.hour) : y => lookAt(at(y)))
{
  const { x, y, c, h, pitch, row } = POCKET.hero, gap = pitch - c * LEAN
  for (const l of [...word('SAMRAT', x, y, c, gap).letters, ...word('YANTRA', x, y + row, c, gap).letters]) r.raise(l.path, h, { color: LIME })
  r.raise(draw.rect(x, y + row + c + 8, 6 * pitch - gap, 2), 116, { color: STONE })   // a ledge under the name, so the shade it throws has no gaps to read around. It's the ground's own stone, so it doesn't show
  who(312, 640, { wear: white, turban: red }); who(330, 652, { skirt: true, wear: gold }); who(300, 770, { skirt: true, wear: pink, umbrella: teal }); flock(r, 300, 72, 5, 8, 26, 34)
}
{
  const { x, y, k, strip } = POCKET.dial, t = turned(r, x, y, 90)
  instrument({ x, foot: y, k }).build(t)
  who(60, 1050, { skirt: true, wear: pink }); who(300, 1090, { wear: white }); who(286, 1500, { wear: gold, turban: white }); who(306, 1512, { skirt: true, wear: teal })
  r.raise(draw.rect(-300, strip, 990, 70), 0, { color: MARBLE, rough: .5, wear: false })
}
{
  const { x, y, c, h, gapX, row } = POCKET.noon
  for (const l of [...word('NO', x, y, c, gapX).letters, ...word('ON', x, y + row, c, gapX).letters]) r.raise(l.path, h, { color: LIME })
  who(326, 2040, { wear: white, umbrella: gold }); who(346, 2744, { skirt: true, wear: wine })
}
{
  const { wall, h } = POCKET.yard
  rampart(r, -120, wall, 270, 34, h, 'x', 36); rampart(r, 210, wall, 330, 34, h, 'x', 36)   // a gate in the wall, and the yard behind it
  who(178, 3300, { skirt: true, wear: pink }); who(190, 3340, { wear: white, turban: gold })
  const { first, step } = POCKET.yard, side = (x, y) => turned(r, x, y, 90)
  YARD.jaiPrakash(r, 92, first, 60, 90); YARD.rama(r, 92, first + step, 60); YARD.digamsha(r, 92, first + step * 2, 62)
  YARD.rashiValaya(side(92, first + step * 3), 48, first + step * 3 - 84, 46, 43, 1.08, 3)
  instrument({ x: 156, foot: first + step * 4, k: 3.7, metres: 36 }).build(side(156, first + step * 4), { minutes: false })
  YARD.nadiValaya(side(92, first + step * 5), 92, first + step * 5, 54)
  who(330, 3372, { wear: gold }); who(348, 3560, { skirt: true, wear: teal }); who(350, 4150, { wear: white, turban: red }); who(338, 4162, { skirt: true, wear: wine })
}
{
  const { x, y, c, h, gap } = POCKET.go
  for (const l of word('GO', x, y, c, gap).letters) r.raise(l.path, h, { color: LIME })
  r.raise(draw.rect(x, y - 14, 2 * c * LEAN + gap, 2), 50, { color: STONE })
  who(60, 5520, { wear: gold, skirt: true }); who(300, 5500, { wear: white })
}
