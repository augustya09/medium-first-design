// One day at the Samrat Yantra, 1440 wide. Dawn is at the top, night at the bottom. South is up, so shade falls down the page.
const SAID = [[944, 224, 448, 224], [944, 560, 448, 224], [-8, 1344, 336, 224], [776, 1344, 616, 336], [424, 1792, 240, 336], [888, 1904, 336, 112], [-8, 2576, 336, 112], [776, 3136, 616, 112], [-8, 4256, 616, 112], [776, 4256, 616, 112], [1000, 4816, 336, 1232], [328, 7056, 504, 336]]
stone(r.size(1440, 8960), [...LONG, ...SAID])
r.spill = 1; r.margin = 340                              // the great wall throws its shade a long way: slices must overlap that much
r.hour(r.set.hour ? r.set.hour : hourAt, JAIPUR)
r.grade(r.set.hour ? lookAt(r.set.hour) : y => lookAt(hourAt(y)))
const line = (y, x0 = 0, x1 = 1440) => r.tint(draw.rect(x0, y, x1 - x0, 2.4), MARBLE, { rough: .4 })
const who = (x, y, o = {}) => r.person({ at: [x, y], tall: 34, face: 90, ...o })
const [pink, gold, white, teal, red, blue, , wine] = CLOTH

// 7.30: the name. The line underneath is where the last corner's shadow travels all day, so the title tells the time too.
{
  const { x, y, c, h, gap, row } = DAY.hero, a = word('SAMRAT', x, y, c, gap), b = word('YANTRA', x, y + row, c, gap), base = b.bottom + h * LEAN
  for (const l of [...a.letters, ...b.letters]) r.raise(l.path, h, { color: LIME })
  line(base)
  titleHours(r, b.right, base, h)
  who(300, 858, { wear: white }); who(332, 866, { skirt: true, wear: pink }); who(646, 870, { wear: white, turban: red }); who(1022, 128, { skirt: true, wear: gold, umbrella: red })
  who(1196, 862, { skirt: true, wear: teal }); who(1216, 874, { tall: 20, wear: white }); who(24, 640, { face: 100, turban: gold })
  flock(r, 1180, 96, 8, 41, 60, 60)
}
queue(r, 1010, 900, 1250, 11, 77, 60)

// 9.00: the great sundial, and a strip of its marble at life size
{
  const { x, foot, strip } = DAY.dial, d = instrument(DAY.dial), z = y => (y - foot) * LEAN - 18
  d.build(r)
  who(x + 2, foot + 270, { z: z(foot + 270), wear: white }); who(x - 4, foot + 322, { z: z(foot + 322), skirt: true, wear: pink }); who(x + 4, foot + 672, { z: z(foot + 672), wear: gold, turban: white }); who(x, foot + 1040, { z: z(foot + 1040), skirt: true, wear: teal })
  who(x - 66, foot - 26, { face: 40, turban: red }); who(x + 180, foot + 6, { wear: white }); who(1316, foot + 660, { skirt: true, wear: red }); who(1338, foot + 672, { wear: white, tall: 33 }); who(236, foot + 1130, { face: 80, skirt: true, wear: gold, umbrella: pink })
  who(1230, foot + 1240, { wear: blue }); who(700, foot + 1560, { skirt: true, wear: pink }); who(686, foot + 1570, { tall: 21, wear: gold }); who(190, foot + 410, { wear: white, stick: true, turban: pink })
  flock(r, 1290, foot + 1420, 9, 13, 60, 90)
  r.raise(draw.rect(-400, strip, 2240, SLAB), 0, { color: MARBLE, rough: .5, wear: false })
}
queue(r, 640, 3216, 3540, 11, 5, -70)

// 12.00: noon
{
  const { x, y, c, h, gap } = DAY.noon
  for (const l of word('NOON', x, y, c, gap).letters) r.raise(l.path, h, { color: LIME })
  line(y + c + h * LEAN)
  who(366, y + 330, { wear: white, umbrella: gold }); who(1073, y + 210, { skirt: true, wear: pink, umbrella: teal })
}
queue(r, 980, 4470, 4790, 12, 29, -90)

// 15.00: the rest of the yard, beside a wall long enough to read in the shade of
{
  const { top, wall, h } = DAY.yard
  YARD.jaiPrakash(r, 182, top + 200, 122, 0); YARD.jaiPrakash(r, 474, top + 200, 122, 30); YARD.rama(r, 780, top + 212, 124)
  YARD.digamsha(r, 194, top + 660, 132); YARD.rashiValaya(r, 440, top + 520, 132, 124, 2.7)
  instrument({ x: 200, foot: top + 930, k: 9.4, metres: 38 }).build(r, { minutes: false })   // Laghu Samrat: the small one
  YARD.nadiValaya(r, 676, top + 1120, 118)
  rampart(r, wall, top - 60, 1560, 44, h)
  who(328, top + 40, { skirt: true, wear: pink }); who(628, top + 60, { wear: white, turban: gold }); who(642, top + 372, { skirt: true, wear: gold }); who(662, top + 380, { wear: white }); who(392, top + 862, { skirt: true, wear: red, umbrella: teal }); who(886, top + 486, { wear: blue })
  who(474, top + 214, { z: -122, wear: white }); who(194, top + 618, { wear: pink, skirt: true }); who(430, top + 1300, { wear: white, turban: pink }); who(452, top + 1312, { tall: 21, wear: gold }); who(866, top + 996, { skirt: true, wear: wine }); who(330, top + 1450, { wear: teal })
  flock(r, 780, top + 1420, 12, 99, 90, 80)
}
queue(r, 560, 6530, 6870, 11, 63, 120)

// 17.15: go
{
  const { x, y, c, h, gap } = DAY.go
  for (const l of word('GO', x, y, c, gap).letters) r.raise(l.path, h, { color: LIME })
  line(y + c + h * LEAN)
  who(640, 7510, { wear: white }); who(670, 7520, { skirt: true, wear: pink }); who(1180, 7530, { wear: gold, skirt: true })
}
queue(r, 1120, 7580, 7840, 7, 17, -220)
