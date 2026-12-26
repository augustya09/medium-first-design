// The two first screens that lost: relief.py parts.js rivals.js --set screen=stay (or year)
if (r.set.screen === 'year') {
  // A wall along the left at noon, every day of a year: January at the top, December at the bottom. Its shade draws the curve.
  stone(r.size(1440, 900), [[320, 0, 672, 224], [320, 784, 784, 112]]); r.margin = 240
  const day = y => Math.max(0, Math.min(1, y / 900)) * 365, tilt = y => -23.44 * Math.cos(2 * Math.PI * (day(y) + 10) / 365.25)
  r.sun(y => ({ altitude: 90 - JAIPUR.latitude + tilt(y), azimuth: 270 }))
  r.grade({ ...lookAt(12) })
  r.raise(draw.rect(-240, -400, 400, 1700), 840, { color: LIME })
  for (let m = 0; m < 12; m++) r.tint(draw.rect(136, (m * 365.25 / 12) / 365 * 900 - 1, m % 3 ? 14 : 24, 2), INK, { rough: .5 })
  r.person({ at: [420, 452], tall: 34, face: 60, skirt: true, wear: CLOTH[0], umbrella: CLOTH[4] }); r.person({ at: [980, 300], tall: 34, face: 200, wear: CLOTH[2], turban: CLOTH[1] }); r.person({ at: [1120, 610], tall: 34, face: 20, skirt: true, wear: CLOTH[3] })
} else {
  // The marble of the dial at life size: 3.78 px is a millimetre, and the shadow crosses a millimetre a second. The edge is 3 cm of blur, as it is in Jaipur.
  r.size(1440, 900).ground({ color: '#efe4d2', fine: .05, coarse: .2, mottle: .07, rough: .6 }); r.margin = 330
  r.sun({ altitude: 30, azimuth: 262 }); r.sunSize = 1.6; r.grade({ ...lookAt(9), bright: .84, fill: 1.1 })
  r.raise(draw.rect(-90, -400, 70, 1700), 508)
  const mm = 3.7795, mark = (x, y, w, h, deep) => r.raise(draw.rect(x - w / 2, y, w, h), -deep, { color: '#a4583f' })
  for (let s = -240; s <= 160; s += 2) { const x = 858 + s * mm; if (x < 0 || x > 1440) continue; const long = s % 60 === 0 ? 96 : s % 10 === 0 ? 52 : 26; mark(x, 0, s % 60 ? 1.4 : 2.4, long, 1.6) }
  for (const l of word('STAY', 48, 236, 470, 46).letters) r.raise(l.path, -7, { color: '#c98a6c' })
}
