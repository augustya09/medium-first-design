// The first screen at any hour: relief.py parts.js now.js --set hour=9
// Morning shade falls to the right, so the name stands on the left. After noon it changes sides. --set x=282 pins it in one place.
const hour = Number(r.set.hour ?? 7.5), { y, c, h, gap, row } = DAY.hero, wide = 6 * (c * LEAN + gap) - gap
const x = r.set.x !== undefined ? Number(r.set.x) : hour > 12.4 ? 1440 - MARGIN - wide : MARGIN
const SAID = r.set.x !== undefined ? [] : hour < 8.5 ? [[944, 224, 448, 224], [944, 560, 448, 224]] : hour < 11 ? [[924, 560, 188, 224]] : hour < 13 ? [[48, 672, 896, 112]] : hour < 16 ? [[328, 224, 188, 224], [376, 560, 188, 224]] : [[-8, 224, 504, 448]]
stone(r.size(1440, 900), [...LONG, ...SAID]); r.margin = 300
r.hour(hour, JAIPUR); r.spill = Number(r.set.spill ?? 1); r.grade({ ...lookAt(hour), bright: lookAt(hour).bright * (hour > 16.5 && hour < 17.9 ? .84 : 1) })   // walls that face a low sun light up the ground beside them, so expose for that
const a = word('SAMRAT', x, y, c, gap), b = word('YANTRA', x, y + row, c, gap)
for (const l of [...a.letters, ...b.letters]) r.raise(l.path, h, { color: LIME })
if (r.set.ledge) r.raise(draw.rect(x, b.bottom + 10, wide, 7), h, { color: LIME })      // at noon the letters alone don't throw one whole line of shade
const base = b.bottom + (r.set.ledge ? 17 : 0) + h * LEAN
r.tint(draw.rect(0, base, 1440, 2.4), MARBLE, { rough: .4 }); titleHours(r, b.right, base, h)
const who = (px, py, o = {}) => r.person({ at: [px, py], tall: 34, face: hour > 12 ? 270 : 90, ...o }), [pink, gold, white, teal, red] = CLOTH
// at noon the shade line sits lower, so two people move out of the caption's way
const by = hour > 11 && hour < 13 && r.set.x === undefined ? 1090 : 1196
who(300, 862, { wear: white }); who(332, 870, { skirt: true, wear: pink }); who(700, 868, { wear: white, turban: red })
who(by, 864, { skirt: true, wear: teal }); who(by + 20, 876, { tall: 20, wear: white }); who(960, 128, { skirt: true, wear: gold, umbrella: red })
