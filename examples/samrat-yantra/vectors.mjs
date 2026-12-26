// The drawings that stay editable: letters, a year of noons, the marble's millimetres, and one night of stars.
// node vectors.mjs OUT_FOLDER
import { createRequire } from 'node:module'
import { writeFileSync, mkdirSync } from 'node:fs'
const need = createRequire(import.meta.url)
globalThis.draw = need('../../skill/medium-first-design/scripts/draw.js')
const { LEAN, JAIPUR, DAY, letter, instrument } = need('./parts.js')
const out = process.argv[2] || '.', RAD = Math.PI / 180, n = v => +v.toFixed(2)
mkdirSync(out, { recursive: true })
const save = (name, w, h, body) => writeFileSync(`${out}/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none">${body}</svg>\n`)

// Nine letters, 200 high
const step = 200 * LEAN + 40
save('letters', n(9 * step), 200, [...'SAMRTYNOG'].map((ch, i) => `<path id="Wall ${ch}" transform="translate(${n(i * step)} 0)" d="${letter(ch, 200)}" fill="#dc9672"/>`).join(''))

// A year of noons: one line a day, as long as a one-metre stick's shadow at noon in Jaipur
const tilt = 23.44, days = []
for (let d = 0; d < 365; d++) {
  const dec = Math.asin(Math.sin(tilt * RAD) * Math.sin((d - 80) / 365.2422 * 360 * RAD)) / RAD
  days.push(Math.tan(Math.abs(JAIPUR.latitude - dec) * RAD))
}
save('noons', 1344, 400, days.map((l, d) => `<rect id="${new Date(Date.UTC(2025, 0, 1 + d)).toISOString().slice(5, 10)}" x="${n(d * 1344 / 365)}" y="0" width="2.4" height="${n(l * 320)}" fill="#3a0f1c"/>`).join(''))

// Marble at life size: one mark every two seconds, two millimetres apart (96 px to the inch)
const mm = 96 / 25.4, marks = []
for (let i = 0; i * 2 * mm <= 1440; i++) { const x = 1440 - i * 2 * mm, tall = i % 30 === 17 ? 40 : i % 5 === 2 ? 20 : 10; marks.push(`<rect x="${n(x - .5)}" y="0" width="1" height="${tall}" fill="#6d2f27"/>`) }
save('millimetres', 1440, 40, marks.join(''))

// One equinox night over Jaipur, six in the evening to six in the morning: half a turn for every star.
const STARS = `Polaris 2.530 89.264 2;Yildun 17.537 86.586 4.4;Epsilon UMi 16.766 82.037 4.2;Zeta UMi 15.734 77.794 4.3;Kochab 14.845 74.156 2.1;Pherkad 15.345 71.834 3;Errai 23.656 77.632 3.2;Alfirk 21.478 70.561 3.2;Alderamin 21.310 62.586 2.5;Iota Cep 22.828 66.2 3.5;Zeta Cep 22.181 58.201 3.4
Eta Cep 20.755 61.839 3.4;Caph .153 59.15 2.3;Schedar .675 56.537 2.2;Gamma Cas .945 60.717 2.2;Ruchbah 1.43 60.235 2.7;Segin 1.907 63.67 3.4;Dubhe 11.062 61.751 1.8;Merak 11.031 56.382 2.3;Phecda 11.897 53.695 2.4;Megrez 12.257 57.033 3.3;Alioth 12.9 55.96 1.8;Mizar 13.399 54.925 2.2;Alkaid 13.792 49.313 1.9
Thuban 14.073 64.376 3.7;Edasich 15.415 58.966 3.3;Athebyne 16.4 61.514 2.7;Aldhibah 17.146 65.715 3.2;Rastaban 17.507 52.301 2.8;Eltanin 17.943 51.489 2.2;Altais 19.209 67.662 3.1;Chi Dra 18.351 72.733 3.6;Epsilon Dra 19.803 70.268 3.8;Giausar 11.523 69.331 3.8;Kappa Dra 12.558 69.788 3.9;Alpha Cam 4.901 66.343 4.3;Beta Cam 5.057 60.442 4
Muscida 8.504 60.718 3.4;Upsilon UMa 9.85 59.039 3.8;Talitha 8.987 48.042 3.1;Theta UMa 9.548 51.677 3.2;Capella 5.278 45.998 .1;Menkalinan 5.992 44.947 1.9;Mirfak 3.405 49.861 1.8;Gamma Per 3.08 53.506 2.9;Deneb 20.69 45.28 1.3;Vega 18.616 38.784 0;Fawaris 19.749 45.131 2.9;Algol 3.136 40.956 2.1;Almach 2.065 42.33 2.1;Castor 7.577 31.888 1.6`
  .split(/[;\n]/).map(l => { const p = l.trim().split(' '), [ra, dec, mag] = p.slice(-3).map(Number); return { name: p.slice(0, -3).join(' '), ra, dec, mag } })
const sky = (name, w, h, x0, y0, s, tints = ['#fff1e2', '#ffd9b8', '#dfe3ff']) => {
  const up = (H, dec) => Math.sin(JAIPUR.latitude * RAD) * Math.sin(dec * RAD) + Math.cos(JAIPUR.latitude * RAD) * Math.cos(dec * RAD) * Math.cos(H)
  const at = (H, dec) => [x0 - (90 - dec) * s * Math.sin(H), y0 - (90 - dec) * s * Math.cos(H)]
  const trails = STARS.map((star, i) => {
    let d = '', on = false
    for (let t = 6; t <= 18.001; t += .1) {
      const H = (t - star.ra) * 15 * RAD, [x, y] = at(H, star.dec), seen = up(H, star.dec) > 0 && x > -20 && x < w + 20 && y > -20
      if (seen) d += `${on ? 'L' : 'M'}${n(x)} ${n(y)}`; on = seen
    }
    return d && `<path id="${star.name}" d="${d}" stroke="${tints[i % 3]}" stroke-width="${n(Math.max(.7, 2.9 - star.mag * .5))}" stroke-opacity="${n(Math.max(.28, .95 - star.mag * .15))}" stroke-linecap="round"/>`
  }).filter(Boolean)
  let ground = []                             // the horizon, as this picture bends it
  for (let a = 100; a <= 260; a += 2) { const dec = Math.atan(-Math.cos(a * RAD) / Math.tan(JAIPUR.latitude * RAD)) / RAD; ground.push(at(a * RAD, dec)) }
  ground = ground.filter(([x]) => x > -400 && x < w + 400).sort((a, b) => a[0] - b[0])
  save(name, w, h, `<g id="Star trails">${trails.join('')}</g><path id="Horizon" d="M${ground.map(p => p.map(n).join(' ')).join('L')}L${w + 400} ${h}L-400 ${h}Z" fill="#1b0d20"/>`)
}
sky('stars', 1440, 1010, 960, 180, 15.5)
sky('stars-phone', 390, 760, 195, 200, 10)

// Where numbers sit on the big dial, for the design file
const d = instrument(DAY.dial), marksAt = {}
for (const way of [1, -1]) for (let q = 15; q <= 90; q += 15) { const [x, y] = d.spot(way, Math.min(q, 88), d.B + d.side + 17); if (x > 10) marksAt[way > 0 ? 12 - q / 15 : q / 15] = [n(x), n(y)] }
console.log(JSON.stringify({ letters: n(step), noons: { longest: n(Math.max(...days)), shortest: n(Math.min(...days)) }, dial: marksAt, wallRight: n(DAY.dial.x + d.half), top: n(d.top), inner: [0, 20, 40, 55].map(a => d.spot(1, a, -(d.B + d.side)).slice(0, 2).map(n)), stars: STARS.length }))
