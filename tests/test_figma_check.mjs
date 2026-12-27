// The parts of figma-check.js that don't need Figma: reading a PNG, measuring contrast, spotting names nobody chose.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { deflateSync, crc32 } from 'node:zlib'
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../skill/medium-first-design/scripts/figma-check.js', import.meta.url), 'utf8')
const { readPng, contrast, behind, unnamed, luminance, shows } = new Function(`${source.split('// ---- In Figma ----')[0]}; return { readPng, contrast, behind, unnamed, luminance, shows }`)()

// A PNG written the way other programs write them: every row with a different filter, data cut into several pieces
const png = (w, h, at, { alpha = true, level = 9, pieces = 3 } = {}) => {
  const n = alpha ? 4 : 3, rows = [], raw = (x, y) => at(x, y).slice(0, n)
  for (let y = 0; y < h; y++) {
    const f = y % 5, row = [f]
    for (let x = 0; x < w; x++) for (let c = 0; c < n; c++) {
      const v = raw(x, y)[c], a = x ? raw(x - 1, y)[c] : 0, b = y ? raw(x, y - 1)[c] : 0, d = x && y ? raw(x - 1, y - 1)[c] : 0
      const p = a + b - d, pa = Math.abs(p - a), pb = Math.abs(p - b), pd = Math.abs(p - d)
      const guess = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pd ? a : pb <= pd ? b : d][f]
      row.push((v - guess) & 255)
    }
    rows.push(Buffer.from(row))
  }
  const chunk = (type, data) => { const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4); return out }
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = alpha ? 6 : 2
  const z = deflateSync(Buffer.concat(rows), { level }), cut = Math.ceil(z.length / pieces), idat = []
  for (let i = 0; i < z.length; i += cut) idat.push(chunk('IDAT', z.subarray(i, i + cut)))
  return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('tEXt', Buffer.from('a\0b')), ...idat, chunk('IEND', Buffer.alloc(0))]))
}
const scene = (x, y) => [(x * 7 + y * 3) & 255, (x * y) & 255, x > 20 ? 240 : 12, 255]

test('reads every pixel of a PNG, whatever the filter and however it was packed', () => {
  for (const opts of [{}, { alpha: false }, { level: 0 }, { level: 1, pieces: 1 }]) {
    const p = readPng(png(61, 47, scene, opts))
    assert.deepEqual([p.width, p.height], [61, 47])
    for (let y = 0; y < 47; y++) for (let x = 0; x < 61; x++) assert.deepEqual([...p.at(x, y)], scene(x, y).slice(0, 3), `${JSON.stringify(opts)} ${x},${y}`)
  }
})

test('says so when the bytes are not a PNG it can read', () => {
  assert.throws(() => readPng(new Uint8Array([1, 2, 3, 4])), /not a PNG/i)
})

test('contrast agrees with the known values', () => {
  assert.equal(contrast([0, 0, 0], [255, 255, 255]).toFixed(1), '21.0')
  assert.equal(contrast([118, 118, 118], [255, 255, 255]).toFixed(2), '4.54')      // the lightest grey that passes on white
  assert.equal(contrast([255, 255, 255], [118, 118, 118]).toFixed(2), '4.54')
  assert.ok(luminance([255, 0, 0]) < luminance([0, 255, 0]))
})

test('text is judged by the worst part of the picture behind it, not by the average', () => {
  // cream text on a dark picture with a bright corner: the average passes, the corner does not
  const half = readPng(png(40, 40, x => x < 30 ? [20, 10, 30, 255] : [250, 220, 200, 255])), cream = [255, 241, 226]
  const all = behind(half, { x: 0, y: 0, width: 40, height: 40 }, 1, cream), dark = behind(half, { x: 0, y: 0, width: 28, height: 40 }, 1, cream)
  assert.ok(all.worst < 1.5, `worst ${all.worst}`); assert.ok(dark.worst > 12, `dark ${dark.worst}`)
})

test('one stray speck does not fail a line of text', () => {
  const speck = readPng(png(60, 40, (x, y) => x === 30 && y === 20 ? [255, 255, 255, 255] : [20, 10, 30, 255]))
  assert.ok(behind(speck, { x: 0, y: 0, width: 60, height: 40 }, 1, [255, 241, 226]).worst > 12)
})

test('the measuring box follows the scale of the picture and stays inside it', () => {
  const p = readPng(png(50, 50, x => x < 25 ? [0, 0, 0, 255] : [255, 255, 255, 255]))
  assert.ok(behind(p, { x: 0, y: 0, width: 96, height: 100 }, .25, [255, 255, 255]).worst > 20)
  assert.ok(behind(p, { x: 120, y: -20, width: 400, height: 100 }, .25, [255, 255, 255]).worst < 1.1)
  assert.equal(behind(p, { x: 900, y: 900, width: 10, height: 10 }, 1, [0, 0, 0]), null)
})

test('names nobody chose are found, and real names are left alone', () => {
  for (const n of ['Frame 12', 'Rectangle', 'Group 4', 'Ellipse 1', 'Vector', 'Text', 'image 3', 'Frame 1000004', 'Component 2']) assert.ok(unnamed(n), n)
  for (const n of ['Sun path', 'Frame of the door', 'Hour on the marble, 9', 'Group photo', 'Vector field']) assert.ok(!unnamed(n), n)
})

test('words that change nothing in the picture are covered up', () => {
  const plain = { width: 40, height: 40, at: () => [200, 120, 90] }
  const inked = { width: 40, height: 40, at: (x, y) => x === 12 && y > 8 && y < 14 ? [30, 10, 10] : [200, 120, 90] }
  const grain = { width: 40, height: 40, at: (x, y) => [200 + (x + y) % 3, 120, 90] }
  const box = { x: 32, y: 32, width: 64, height: 32 }
  assert.equal(shows(inked, plain, box, .25), true)
  assert.equal(shows(plain, plain, box, .25), false)
  assert.equal(shows(grain, plain, box, .25), false, 'tiny differences in how a picture is drawn are not words')
  assert.equal(shows(inked, plain, { x: 100, y: 100, width: 40, height: 40 }, .25), false, 'ink somewhere else does not count')
})

test('the font list is read first: until then Figma calls good fonts missing', async () => {
  let listed = false
  const box = { x: 0, y: 0, width: 40, height: 20 }, look = {
    text: { id: '1:2', name: 'Title', type: 'TEXT', characters: 'Hello', visible: true, opacity: 1, fontSize: 24, absoluteRenderBounds: box, absoluteBoundingBox: box,
      get hasMissingFont() { return !listed }, getInteractionsAsync: async () => [], getStyledTextSegments: () => [{ characters: 'Hello', fontName: { family: 'Tiny5', style: 'Regular' },
        fontSize: 24, fontWeight: 400, textStyleId: 'S:1', fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, boundVariables: { color: { id: 'V:1' } } }] }] } }
  const page = () => { const words = { ...look.text }, me = { id: '1:1', name: 'Page', visible: true, opacity: 1, x: 0, y: 0, width: 40, height: 20, absoluteBoundingBox: box, children: [words],
    findAll: f => [words].filter(f), clone: page, remove() {}, exportAsync: async () => png(40, 20, x => words.opacity && x < 20 ? [0, 0, 0, 255] : [255, 255, 255, 255]) }; words.parent = me; return me }
  const frame = page(); look.text.parent = frame; frame.children = [look.text]; frame.findAll = f => [look.text].filter(f)
  const figma = { setCurrentPageAsync: async () => {}, getNodeByIdAsync: async () => frame, listAvailableFontsAsync: async () => { listed = true; return [] }, loadFontAsync: async () => {},
    variables: { getVariableByIdAsync: async () => ({ resolveForConsumer: () => ({ value: { r: 0, g: 0, b: 0 } }) }) } }
  const check = new Function('figma', source.replace(/return await check\(.*\)\s*$/, 'return check'))(figma)
  const [report] = await check('0:1', ['1:1'], { scale: 1 })
  assert.deepEqual(report.problems, {})
})
