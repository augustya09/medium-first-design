// Tests for the parts of scripts/poster.js that need no browser. Run: node --test tests/test_poster.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const skill = '../skill/medium-first-design/', poster = createRequire(import.meta.url)(skill + 'scripts/poster.js')
const GUIDE = readFileSync(new URL(skill + 'references/quick.md', import.meta.url), 'utf8'), RECIPES = GUIDE.match(/\n## 2\. [^\n]+\n([^]+?)\n## 3\./)[1]
const shown = text => poster.read(text).map(r => r.picture.emoji || r.picture), mended = r => poster.mend(r, 1)

test('recipes come out of whatever an AI wraps round them', () => {
  for (const [what, text, want] of [
    ['talk, a code block and a comma too many', 'Sure! Here you go:\n```json\n{"posters":[{"idea":"a","picture":"🐙"},{"picture":{"emoji":"🦷"}},]}\n```\nEnjoy!', ['🐙', '🦷']],
    ['curly quotes', '{“posters”: [{“idea”: “it’s loud”, “picture”: “🐙”}]}', ['🐙']],
    ['no quotes, or single ones', "[{idea: 'x', picture: '🐙', inks: {paper: '#f00'}}, {picture: '🦂'}]", ['🐙', '🦂']],
    ['three answers, one after another', 'Poster 1:\n{"idea":"one","picture":"🐙"}\n\nPoster 2:\n{"idea":"two","picture":"🦂"}\n{"idea":"three","picture":"🍌"}', ['🐙', '🦂', '🍌']],
    ['comments', '```\n{ // first\n "picture": "🐙", // the hero\n "draw": "pop",\n}\n```', ['🐙']],
    ['a comma missing', '{"posters":[{"picture":"🐙"} {"picture":"🦂"}]}', ['🐙', '🦂']],
    ['blanks it never filled in', '{"posters": [\n  {"picture": {"emoji": "🐙"}},\n  {second poster},\n  {third poster}\n]}', ['🐙']],
    ['nothing at all', 'I’d love to help! What is it called?', []], ['silence', '', []]
  ]) assert.deepEqual(shown(text), want, what)
  assert.deepEqual(shown('I started from {"emoji": "🌵", "with": "🎈"}.\n{"picture": "🐙", "draw": "pop"}'), ['🐙'], 'a bit of recipe quoted on the way')
  assert.deepEqual(poster.read('I think {this} is nice [really]. {"posters":[{"picture":{"pixels":["#..#","{..}"]}}]}')[0].picture.pixels, ['#..#', '{..}'], 'brackets inside a drawing stay in it')
})

test('any recipe ends up as one that can be drawn', () => {
  for (const r of [{}, null, 'hello', [], { picture: '' }, { picture: { letters: '' } }, { picture: ['🐙', '✏️'], inks: ['#ff0000', '#111111', '#fafafa', '#00ff00'] }, { picture: { pixels: '..#/###' } }, { draw: 7, words: {}, ground: [], inks: 'red' }]) {
    const m = mended(r), said = JSON.stringify(r)
    assert.ok(poster.DRAW.includes(m.draw) && poster.WORDS.includes(m.words) && poster.GROUND.includes(m.ground) && m.font, said)
    for (const ink of ['paper', 'dark', 'light', 'spot']) assert.match(m.inks[ink], /^#[0-9a-f]{6}$/, said)
  }
})

test('it understands what was meant', () => {
  const m = mended({ picture: 'A cactus 🌵 with a balloon 🎈', draw: '3D carved stone', words: 'behind the title', ground: 'a sun disc', font: 'Bowlby One, cursive', inks: { paper: '#ff7a45 (coral)', spot: '0a8' } })
  assert.deepEqual([m.picture.emoji, m.picture.with, m.draw, m.words, m.ground, m.font, m.inks.paper, m.inks.spot], ['🌵', '🎈', 'carved', 'behind', 'sun', 'Bowlby One', '#ff7a45', '#00aa88'])
  assert.equal(mended({ picture: '🐙', draw: 'comic-book ink' }).draw, 'pop')
  assert.equal(mended({ picture: '🗿', draw: 'engraved, like the head on a banknote' }).draw, 'banknote')
  assert.equal(mended({ picture: { letters: ' 5K ' } }).picture.letters, '5K')
  assert.match(mended({ picture: 'A cactus holding balloons' }).wrong.join(), /came as words/, 'a picture nobody can draw is said out loud')
})

test('the second colour always shows on the paper', () => {
  const { paper, spot } = mended({ picture: '🐙', inks: { paper: '#00a86b', spot: '#00a56a' } }).inks, [a, b] = [paper, spot].map(poster.hex)
  assert.ok(Math.hypot(...a.map((v, i) => v - b[i])) > 80, `${paper} and ${spot}`)
})

test('three posters for one event share nothing', () => {
  const twin = { picture: '🐙', draw: 'pop', words: 'behind', ground: 'rays', font: 'Bebas Neue', inks: { paper: '#1a1a2e', dark: '#0f0f1a', light: '#ffffff', spot: '#e94560' } }
  const { recipes, notes } = poster.vary([twin, { ...twin, picture: '🔥' }, { ...twin, picture: '🎯' }])
  for (const part of ['draw', 'words', 'font']) assert.equal(new Set(recipes.map(r => r[part])).size, 3, part)
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) { const [p, q] = [a, b].map(i => poster.hex(recipes[i].inks.paper)); assert.ok(Math.hypot(...p.map((v, i) => v - q[i])) > 80, `papers ${a} and ${b}`) }
  assert.deepEqual(notes[0], [], 'the first one stays as it was asked for')
  assert.match(notes[1][0], /too close to another one/, 'and the page says what it changed')
})

test('a new event doesn’t get last week’s look', () => {
  const fresh = [{ picture: '🐙', draw: 'pop', words: 'grip' }, { picture: '🦂', draw: 'carved', words: 'behind' }, { picture: '🍌', draw: 'lines', words: 'beside' }], past = poster.vary(fresh).recipes.map(poster.mark)
  const { recipes, notes } = poster.vary(fresh, past), look = r => r.draw + ' ' + r.words
  assert.ok(recipes.every(r => !past.some(p => look(p) === look(r))), recipes.map(look).join(', '))
  assert.equal(new Set(recipes.map(r => r.words)).size, 3)
  assert.match(notes[0][0], /made one like this lately/)
})

test('the guide and the drawing agree on every word', () => {
  for (const name of [...poster.DRAW, ...poster.WORDS]) assert.ok(RECIPES.includes(`- "${name}": `), name)
  for (const name of poster.GROUND) assert.ok(RECIPES.includes(`"${name}"`), name)
  const [example] = poster.read(RECIPES)
  assert.deepEqual(poster.mend(example, 0).wrong, [], 'its example is a good recipe')
  for (const part of ['draw', 'words', 'ground', 'font']) assert.equal(poster.mend(example, 0)[part], example[part], part)
  assert.doesNotMatch(RECIPES, /\.md|scripts\//, 'it goes to AIs that have none of these files')
})

test('a drawing of your own can be the picture', () => {
  const svg = '<svg viewBox="0 0 10 10"><path d="M1 1H9V9H1Z"/></svg>'
  assert.equal(mended({ picture: { drawing: svg } }).picture.drawing, svg)
  assert.equal(mended({ picture: svg }).picture.drawing, svg)
  assert.equal(mended({ picture: 'kettle.svg' }).picture.drawing, 'kettle.svg', 'a file, not a photo')
  assert.equal(mended({ picture: 'kettle.png' }).picture.photo, 'kettle.png')
})

test('narrow gaps close before a shape gets its sides, and it grows nowhere else', () => {
  const W = 130, H = 60, bars = gap => Uint8Array.from({ length: W * H }, (_, i) => { const x = i % W, y = i / W | 0; return y > 15 && y < 45 && (x >= 20 && x < 50 || x >= 50 + gap && x < 80 + gap) ? 1 : 0 })
  const middle = gap => poster.closed(bars(gap), W, H, 9)[30 * W + 50 + (gap >> 1)]
  assert.equal(middle(10), 1, 'the sliver between two letters'); assert.equal(middle(30), 0, 'a real space')
  const before = bars(10), after = poster.closed(before, W, H, 9)
  after.forEach((v, i) => { const x = i % W, y = i / W | 0; if (y <= 15 || y >= 45 || x < 20 || x >= 90) assert.equal(v, 0, `${x}, ${y}`); if (before[i]) assert.equal(v, 1) })
})
