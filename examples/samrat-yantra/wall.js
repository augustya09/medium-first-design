// The navigation: a low wall along the south edge of the window, where the sun is. relief.py parts.js wall.js --set hour=9
// Its shade falls 0.508 of its height into the page at every hour of the day, so it never gets in the way.
const hour = Number(r.set.hour ?? 7.5)
stone(r.size(1440, 160), [[0, 0, 1440, 160]]); r.margin = 300
r.hour(hour, JAIPUR); r.spill = 1; r.grade({ ...lookAt(hour), bright: lookAt(hour).bright * (hour > 16.5 && hour < 17.9 ? .84 : 1) })
r.raise(draw.rect(-300, -300, 2040, 396), 64, { color: LIME })
