// Checks a Figma design the way a careful reviewer would, and measures the things a reviewer would guess at.
// Paste the whole file into one use_figma call and change the last line: the page's id, then the ids of up to three top-level frames.
//
//   return await check('2:3', ['4:320'])
//   return await check('2:4', ['4:326'], { smallest: 14 })
//
// It reads the pixels behind every piece of text, so it works on photographs, gradients and drawings, where colour variables can't tell you anything.
// It changes nothing: it measures a copy of the frame and deletes the copy.

const luminance = c => c.reduce((sum, v, i) => { v /= 255; return sum + [.2126, .7152, .0722][i] * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4) }, 0)
const contrast = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05) }
const unnamed = name => /^(frame|rectangle|ellipse|group|vector|line|text|image|polygon|star|component|union|subtract|intersect|exclude|slice)( \d+)?$/i.test(name.trim())

// Inflate, for PNG data: https://www.rfc-editor.org/rfc/rfc1951
const inflate = (z, size) => {
  const out = new Uint8Array(size), FAST = 10
  let p = 2, o = 0, hold = 0, have = 0
  const need = n => { while (have < n) { hold |= (z[p++] ?? 0) << have; have += 8 } }
  const bits = n => { need(n); const v = hold & ((1 << n) - 1); hold >>>= n; have -= n; return v }
  const tree = lengths => {
    const count = new Uint16Array(16), next = new Uint16Array(16), start = new Uint16Array(17), symbol = new Uint16Array(lengths.length), fast = new Int32Array(1 << FAST).fill(-1)
    for (const l of lengths) count[l]++
    count[0] = 0
    for (let l = 1; l < 16; l++) { next[l] = (next[l - 1] + count[l - 1]) << 1; start[l + 1] = start[l] + count[l] }
    const place = start.slice()
    lengths.forEach((l, s) => {
      if (!l) return
      symbol[place[l]++] = s
      let code = next[l]++, back = 0
      if (l > FAST) return
      for (let i = 0; i < l; i++) { back = back << 1 | code & 1; code >>= 1 }
      for (let i = back; i < 1 << FAST; i += 1 << l) fast[i] = s << 4 | l
    })
    return { count, symbol, fast }
  }
  const read = t => {
    need(15)
    const hit = t.fast[hold & (1 << FAST) - 1]
    if (hit >= 0) { hold >>>= hit & 15; have -= hit & 15; return hit >> 4 }
    let code = 0, first = 0, index = 0
    for (let l = 1; l < 16; l++) {
      code |= bits(1)
      const n = t.count[l]
      if (code - n < first) return t.symbol[index + code - first]
      index += n; first = (first + n) << 1; code <<= 1
    }
    throw new Error('This PNG is damaged.')
  }
  const LEN = [], DIST = [], ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]
  for (let i = 0, base = 3; i < 28; i++) { const extra = i < 8 ? 0 : (i >> 2) - 1; LEN.push([base, extra]); base += 1 << extra }
  LEN.push([258, 0])
  for (let i = 0, base = 1; i < 30; i++) { const extra = i < 4 ? 0 : (i >> 1) - 1; DIST.push([base, extra]); base += 1 << extra }
  for (let last = 0; !last;) {
    last = bits(1)
    const kind = bits(2)
    if (kind === 0) {
      bits(have & 7)
      const n = bits(16); bits(16)
      for (let i = 0; i < n; i++) out[o++] = have ? bits(8) : z[p++]
      continue
    }
    let words, far
    if (kind === 1) { words = tree(Array.from({ length: 288 }, (_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)); far = tree(Array(30).fill(5)) }
    else {
      const n = bits(5) + 257, m = bits(5) + 1, k = bits(4) + 4, small = Array(19).fill(0), all = []
      for (let i = 0; i < k; i++) small[ORDER[i]] = bits(3)
      const t = tree(small)
      while (all.length < n + m) { const s = read(t); if (s < 16) all.push(s); else { const v = s === 16 ? all[all.length - 1] : 0; for (let i = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); i--;) all.push(v) } }
      words = tree(all.slice(0, n)); far = tree(all.slice(n))
    }
    for (let s; (s = read(words)) !== 256;) {
      if (s < 256) { out[o++] = s; continue }
      const [len, more] = LEN[s - 257], n = len + bits(more), [dist, extra] = DIST[read(far)], d = dist + bits(extra)
      for (let i = 0; i < n; i++, o++) out[o] = out[o - d]
    }
  }
  return out
}

const readPng = b => {
  if (b[0] !== 137 || b[1] !== 80 || b[2] !== 78 || b[3] !== 71) throw new Error('This is not a PNG.')
  const u32 = i => (b[i] << 24 | b[i + 1] << 16 | b[i + 2] << 8 | b[i + 3]) >>> 0, parts = []
  let width, height, n
  for (let i = 8; i < b.length;) {
    const len = u32(i), type = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]), d = i + 8
    if (type === 'IHDR') { width = u32(d); height = u32(d + 4); n = { 2: 3, 6: 4 }[b[d + 9]]; if (b[d + 8] !== 8 || !n || b[d + 12]) throw new Error('This is not a PNG this script can read: it needs plain colour, 8 bits a channel.') }
    if (type === 'IDAT') parts.push(b.subarray(d, d + len))
    i = d + len + 4
  }
  const z = new Uint8Array(parts.reduce((s, p) => s + p.length, 0)); let q = 0
  for (const p of parts) { z.set(p, q); q += p.length }
  const row = width * n, raw = inflate(z, height * (row + 1)), px = new Uint8Array(height * row)
  for (let y = 0; y < height; y++) {
    const f = raw[y * (row + 1)], from = y * (row + 1) + 1, to = y * row
    for (let x = 0; x < row; x++) {
      const a = x >= n ? px[to + x - n] : 0, up = y ? px[to + x - row] : 0, c = x >= n && y ? px[to + x - row - n] : 0
      let guess = 0
      if (f === 1) guess = a; else if (f === 2) guess = up; else if (f === 3) guess = a + up >> 1
      else if (f === 4) { const e = a + up - c, ea = Math.abs(e - a), eb = Math.abs(e - up), ec = Math.abs(e - c); guess = ea <= eb && ea <= ec ? a : eb <= ec ? up : c }
      px[to + x] = raw[from + x] + guess
    }
  }
  return { width, height, at: (x, y) => { const i = y * row + x * n; return [px[i], px[i + 1], px[i + 2]] } }
}

// How well ink reads over one part of a picture. The worst twentieth decides, so a bright corner counts and a speck does not.
const behind = (picture, box, scale, ink, alpha = 1) => {
  const x0 = Math.max(0, Math.floor(box.x * scale)), y0 = Math.max(0, Math.floor(box.y * scale))
  const x1 = Math.min(picture.width, Math.ceil((box.x + box.width) * scale)), y1 = Math.min(picture.height, Math.ceil((box.y + box.height) * scale))
  if (x1 <= x0 || y1 <= y0) return null
  const step = Math.max(1, Math.floor(Math.sqrt((x1 - x0) * (y1 - y0) / 1600))), seen = []
  for (let y = y0; y < y1; y += step) for (let x = x0; x < x1; x += step) { const back = picture.at(x, y); seen.push(contrast(alpha < 1 ? ink.map((v, i) => v * alpha + back[i] * (1 - alpha)) : ink, back)) }
  seen.sort((a, b) => a - b)
  return { worst: seen[Math.floor(seen.length / 20)], typical: seen[seen.length >> 1] }
}

// Whether the words change the picture at all. If they don't, nobody can see them.
const shows = (written, clear, box, scale) => {
  const x1 = Math.min(clear.width, Math.ceil((box.x + box.width) * scale)), y1 = Math.min(clear.height, Math.ceil((box.y + box.height) * scale))
  for (let y = Math.max(0, Math.floor(box.y * scale)); y < y1; y++) for (let x = Math.max(0, Math.floor(box.x * scale)); x < x1; x++) {
    const a = written.at(x, y), b = clear.at(x, y)
    if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 12) return true
  }
  return false
}

// ---- In Figma ----
const check = async (page, frames, { smallest = 12, scale = .25, show = 12 } = {}) => {
  await figma.setCurrentPageAsync(await figma.getNodeByIdAsync(page))
  await figma.listAvailableFontsAsync()     // until this has loaded, Figma calls good fonts missing
  const report = []
  for (const id of frames) {
    const frame = await figma.getNodeByIdAsync(id), found = {}, phone = frame.width <= 480
    const say = (kind, node, detail) => (found[kind] ??= []).push(`${node.name.slice(0, 48)} (${node.id})${detail ? ': ' + detail : ''}`)
    const shown = n => { for (; n && n !== frame.parent; n = n.parent) if (!n.visible || n.opacity === 0) return false; return true }
    const opacity = n => { let o = 1; for (; n && n !== frame.parent; n = n.parent) o *= n.opacity ?? 1; return o }
    const inside = n => { for (let p = n.parent; p && p !== frame.parent; p = p.parent) if (p.type === 'INSTANCE') return true; return false }
    const everything = frame.findAll(() => true)
    const texts = everything.filter(n => n.type === 'TEXT' && n.characters.trim() && shown(n) && n.absoluteRenderBounds)
    const missing = texts.filter(t => t.hasMissingFont); missing.forEach(t => say('font missing', t))
    await Promise.all([...new Set(texts.filter(t => !t.hasMissingFont).flatMap(t => t.getStyledTextSegments(['fontName']).map(s => JSON.stringify(s.fontName))))].map(f => figma.loadFontAsync(JSON.parse(f))))

    // A copy with the words made clear shows what is really behind them; the same copy tells us which lines end in a word on its own.
    const copy = frame.clone(); copy.x = frame.x; copy.y = frame.y - frame.height * 3 - 20000
    const look = async () => readPng(await copy.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: scale } }))
    let written, picture
    try {
      written = await look()
      const twinOf = n => { if (n.id === frame.id) return copy; const up = twinOf(n.parent); return up?.children?.[n.parent.children.findIndex(c => c.id === n.id)] }
      for (const t of texts) {
        const twin = twinOf(t), words = t.characters.trim().split(/\s+/)
        if (!t.hasMissingFont && twin?.type === 'TEXT' && twin.characters === t.characters && words.length > 3) {
          const tall = twin.height, end = twin.characters.trimEnd(), cut = end.slice(0, end.lastIndexOf(words[words.length - 1])).trimEnd()
          twin.deleteCharacters(cut.length, twin.characters.length); if (twin.height < tall && words[words.length - 1].length < 14) say('last line is one word', t, `“${words[words.length - 1]}”`)
          twin.insertCharacters(cut.length, t.characters.slice(cut.length))
        }
      }
      for (const n of copy.findAll(n => n.type === 'TEXT')) n.opacity = 0
      picture = await look()
    } finally { copy.remove() }

    const at = frame.absoluteBoundingBox, boxes = []
    let least = null
    for (const t of texts) {
      const r = t.absoluteRenderBounds, box = { x: r.x - at.x, y: r.y - at.y, width: r.width, height: r.height }
      boxes.push([t, box])
      if (!shows(written, picture, box, scale)) say('nobody can see it', t, 'another layer covers it, or it’s the colour of what’s behind it')
      for (const s of t.getStyledTextSegments(['fills', 'fontSize', 'fontWeight', 'textStyleId'])) {
        const paint = s.fills.find(f => f.type === 'SOLID' && f.visible !== false)
        if (paint && s.characters.trim()) {
          const alias = paint.boundVariables?.color, colour = alias ? (await figma.variables.getVariableByIdAsync(alias.id)).resolveForConsumer(t).value : paint.color
          const seen = behind(picture, box, scale, [colour.r, colour.g, colour.b].map(v => v * 255), (paint.opacity ?? 1) * (colour.a ?? 1) * opacity(t)), large = s.fontSize >= 24 || s.fontSize >= 18.66 && s.fontWeight >= 700
          if (seen && (!least || seen.worst < least.worst)) least = { worst: +seen.worst.toFixed(1), text: t.characters.slice(0, 40), id: t.id }
          if (seen && seen.worst < (large ? 3 : 4.5)) say('hard to read', t, `${seen.worst.toFixed(1)} to 1 where it's worst, ${seen.typical.toFixed(1)} mostly, needs ${large ? 3 : 4.5}`)
          if (!alias) say('colour not from a variable', t)
        }
        if (s.fontSize < smallest) say('small text', t, `${s.fontSize} px`)
        if (!s.textStyleId) say('no text style', t)
      }
      const whole = t.absoluteBoundingBox, slack = .2 * (typeof t.fontSize === 'number' ? t.fontSize : 16)
      for (let p = t.parent; p && p !== frame.parent; p = p.parent) {
        const b = p.absoluteBoundingBox
        if (p.clipsContent && (whole.x < b.x - slack || whole.y < b.y - slack || whole.x + whole.width > b.x + b.width + slack || whole.y + whole.height > b.y + b.height + slack)) { say('cut off', t, `by ${p.name}`); break }
      }
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const [[s, a], [t, b]] = [boxes[i], boxes[j]], w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x), h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
      if (w > 2 && h > 2 && s.characters !== t.characters) say('text on text', s, `with ${t.name.slice(0, 40)}`)
    }
    for (const n of everything) {
      if (inside(n)) continue
      if (unnamed(n.name)) say('name nobody chose', n)
    }
    for (const n of everything) {
      if (!('getInteractionsAsync' in n) || !shown(n) || !n.absoluteBoundingBox) continue
      if ((await n.getInteractionsAsync()).some(i => /CLICK|PRESS|DRAG/.test(i.trigger.type)) && Math.min(n.width, n.height) < (phone ? 44 : 24)) say('small to tap', n, `${Math.round(n.width)} by ${Math.round(n.height)}`)
    }
    report.push({ frame: frame.name, size: `${Math.round(frame.width)} by ${Math.round(frame.height)}`, texts: texts.length, leastContrast: least, problems: Object.fromEntries(Object.entries(found).map(([k, v]) => [`${k}: ${v.length}`, v.slice(0, show)])) })
  }
  return report
}
return await check('PAGE_ID', ['FRAME_ID'])
