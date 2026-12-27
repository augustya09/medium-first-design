/* dots.js: pictures made of square dots, as exact shapes, and letters made of joined-up pieces.
   Paste it at the top of a use_figma script, load it in a page, or require it in Node.
   A picture is typed one letter a dot. A full stop or a space is empty.
     const lamp = dots.art(`
       .kkk.
       kyywk
       kyyyk
       .kkk.
       ..k..`)
     for (const s of dots.shapes(lamp, { size: 3 })) { ... }     // one path a colour, bottom one first
   It's kept as { w, h, d }, where d has a letter for every dot, row by row, or null. So a scene can be drawn
   by code, or sent somewhere as JSON. Paths use M, L and Z only. */
const dots = (() => {
  const round = v => Math.round(v * 1000) / 1000
  const trim = text => {                    // without the empty lines and the margin that come from the code around it
    const lines = text.replace(/^\s*\n|\n\s*$/g, '').split('\n'), used = lines.filter(l => l.trim())
    const margin = Math.min(...used.map(l => l.search(/\S/)))
    return lines.map(l => l.slice(margin).trimEnd())
  }

  const blank = (w, h) => ({ w, h, d: Array(w * h).fill(null) })
  const dot = (pic, x, y, ink) => { if (x >= 0 && y >= 0 && x < pic.w && y < pic.h) pic.d[y * pic.w + x] = ink; return pic }
  const rect = (pic, x, y, w, h, ink) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(pic, x + i, y + j, ink); return pic }
  const art = text => {
    const lines = trim(text), pic = blank(Math.max(...lines.map(l => l.length)), lines.length)
    lines.forEach((l, y) => [...l].forEach((c, x) => dot(pic, x, y, c === '.' || c === ' ' ? null : c)))
    return pic
  }
  // One picture into another. flip looks the other way, swap changes inks: a crowd needs both, or it's the same person six times.
  const put = (pic, other, x, y, { flip = false, swap = {} } = {}) => {
    for (let j = 0; j < other.h; j++) for (let i = 0; i < other.w; i++) {
      const ink = other.d[j * other.w + (flip ? other.w - 1 - i : i)]
      if (ink) dot(pic, x + i, y + j, swap[ink] ?? ink)
    }
    return pic
  }
  // The same picture with a line one dot thick round it, so one dot bigger on every side.
  const outline = (pic, ink) => {
    const out = put(blank(pic.w + 2, pic.h + 2), pic, 1, 1), full = (x, y) => x > 0 && y > 0 && x <= pic.w && y <= pic.h && pic.d[(y - 1) * pic.w + x - 1]
    for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++)
      if (!full(x, y) && (full(x - 1, y) || full(x + 1, y) || full(x, y - 1) || full(x, y + 1))) dot(out, x, y, ink)
    return out
  }
  // Light falling off with two inks: use the lighter one wherever the light, 0 to 1, is more than this.
  const dither = (x, y) => ([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][(y & 3) * 4 + (x & 3)] + .5) / 16

  // Round every edge with the filled side on the right. Holes come out the other way round, so a non-zero fill leaves them open.
  const loops = (on, w, h) => {
    const full = (x, y) => x >= 0 && y >= 0 && x < w && y < h && on[y * w + x], from = new Map(), out = []
    const edge = (x, y, ...way) => { const k = y * (w + 1) + x; if (!from.has(k)) from.set(k, []); from.get(k).push(way) }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (full(x, y)) {
      if (!full(x, y - 1)) edge(x, y, 1, 0)
      if (!full(x + 1, y)) edge(x + 1, y, 0, 1)
      if (!full(x, y + 1)) edge(x + 1, y + 1, -1, 0)
      if (!full(x - 1, y)) edge(x, y + 1, 0, -1)
    }
    while (from.size) {
      const start = from.keys().next().value, first = from.get(start)[0], points = []
      let k = start, x = start % (w + 1), y = Math.floor(start / (w + 1)), way = null
      do {
        const ways = from.get(k)            // two, where two dots touch only at a corner: turn right, and they stay apart
        const next = ways.splice(way ? Math.max(0, ways.findIndex(([dx, dy]) => way[0] * dy > way[1] * dx)) : 0, 1)[0]
        if (!ways.length) from.delete(k)
        if (!way || next[0] !== way[0] || next[1] !== way[1]) points.push([x, y])
        way = next; x += way[0]; y += way[1]; k = y * (w + 1) + x
      } while (k !== start)
      if (first[0] === way[0] && first[1] === way[1]) points.shift()     // it started halfway along an edge
      out.push(points)
    }
    return out
  }

  // One path a colour, in the order to paint them: the biggest first, and each runs on under those above it, so no
  // hairline shows between two colours at any size. under is the ink that goes to the bottom, usually the outline.
  // x and y are where the path starts: set them on the layer after its path.
  const shapes = (pic, { size = 1, x = 0, y = 0, under } = {}) => {
    const spots = {}
    pic.d.forEach((ink, i) => { if (ink) (spots[ink] ??= []).push(i) })
    const inks = Object.keys(spots).sort((a, b) => (b === under) - (a === under) || spots[b].length - spots[a].length)
    return inks.map((ink, i) => {
      const on = new Uint8Array(pic.w * pic.h)
      for (const above of inks.slice(i)) for (const n of spots[above]) on[n] = 1
      const paths = loops(on, pic.w, pic.h).map(p => p.map(q => [round(x + q[0] * size), round(y + q[1] * size)]))
      const xs = paths.flat().map(q => q[0]), ys = paths.flat().map(q => q[1]), left = Math.min(...xs), top = Math.min(...ys)
      return { ink, d: paths.map(p => p.map((q, j) => (j ? 'L' : 'M') + q.join(' ')).join(' ') + ' Z').join(' '),
        x: left, y: top, w: round(Math.max(...xs) - left), h: round(Math.max(...ys) - top) }
    })
  }
  const svg = (pic, palette, { size = 1, under } = {}) => {
    const w = pic.w * size, h = pic.h * size, paths = shapes(pic, { size, under }).map(s => {
      if (!palette[s.ink]) throw new Error(`dots.svg: the palette has no "${s.ink}"`)
      return `<path fill="${palette[s.ink]}" d="${s.d}"/>`
    })
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${paths.join('')}</svg>`
  }

  // ---- letters made of pieces that join: pipes, rails, roads, wires
  const OPEN = { '═': 'RL', '║': 'UD', '╔': 'RD', '╗': 'DL', '╚': 'UR', '╝': 'UL', '╠': 'URD', '╣': 'UDL', '╦': 'RDL', '╩': 'URL', '╬': 'URDL' }
  const WAYS = 'URDL'                       // up, right, down, left
  // Type the word with those characters. Each comes back as a piece: where it is, its open sides, and the ones that meet nothing and need a cap.
  const joints = text => {
    const lines = trim(text), open = (x, y) => OPEN[(lines[y] || '')[x]] || '', out = []
    lines.forEach((l, y) => [...l].forEach((c, x) => {
      if (c === ' ' || c === '.') return
      if (!OPEN[c]) throw new Error(`dots.joints: "${c}" isn't a piece. There are ${Object.keys(OPEN).join(' ')}`)
      const meets = { U: open(x, y - 1).includes('D'), R: open(x + 1, y).includes('L'), D: open(x, y + 1).includes('U'), L: open(x - 1, y).includes('R') }
      out.push({ x, y, open: OPEN[c], loose: [...OPEN[c]].filter(w => !meets[w]).join('') })
    }))
    return out
  }
  // The open sides of a piece after some quarter turns clockwise.
  const turn = (open, quarters = 1) => [...WAYS].filter((_, i) => open.includes(WAYS[((i - quarters) % 4 + 4) % 4])).join('')

  return { art, blank, dot, rect, put, outline, dither, shapes, svg, joints, turn }
})()
if (typeof module !== 'undefined') module.exports = dots
