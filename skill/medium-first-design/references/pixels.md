# Dot art

For pictures made of dots you can see: pixel art, game screens, LED signs, cross-stitch, tiles, knitting. Use it when the subject already has dots in it. "Retro" on its own is a costume.

It has one big advantage: people, crowds and whole streets come out well when code draws them. Twelve dots tall, a person is hair, a shirt and a way of standing.

`scripts/dots.js` does the counting. It works in a page, in Figma and in Node.

## One grid

The drawing, the letters, the labels and everything that moves sit on the same dots. Two sizes of dot in one picture, or an edge halfway across one, is the first thing people notice.

**In a page,** keep the dot a whole number of pixels and change how many there are. A bigger window shows more of the scene, and a phone gets an arrangement of its own:

```js
const ways = [[288, 160], [144, 230]]                         // six stalls in a row, or two rows of three: the least each has to show, in dots
const dot = Math.max(1, ...ways.map(([w, h]) => Math.floor(Math.min(innerWidth / w, innerHeight / h))))
canvas.width = Math.ceil(innerWidth / dot); canvas.height = Math.ceil(innerHeight / dot)
canvas.style.width = canvas.width * dot + 'px'                // and in the CSS, image-rendering: pixelated
```

**In a fixed frame,** pick a dot that divides it exactly. At 1920 × 1080, 3 px gives 640 × 360 dots, enough for a street with a crowd in it. 4 px gives 480 × 270, and 6 px gives 320 × 180, for one or two big things.

- **Round every position before you draw,** and move things in whole dots.
- **A copy at another size** has to come out whole too. Six-pixel dots at five sixths are five pixels. Three-pixel dots aren't.
- **Quarter turns are exact.** Any other angle breaks the grid, so pass through it quickly.
- **Words centred by auto layout land on half dots.** Make the label a whole number of dots wide, and an even number wider than its words.
- **A bigger dot is right in one place:** on a small screen that's part of the picture.

## Letters you can type

A pixel font has a grid of its own. There's one size where its dots match yours: **dots in one em × the size of your dot.**

| Font | Dots in one em | Capitals | At 3 px a dot |
|---|---|---|---|
| Tiny5 | 8 | 5 dots tall | 24 px |
| Silkscreen | 8 | 5, and it has no small letters | 24 px |
| Press Start 2P | 8 | 7 | 24 px |
| Micro 5 | 11 | 5 | 33 px |
| Jersey 10, 15, 20, 25 | 18⅔, 27, 34, 41 | 10, 15, 20, 25 | 56, 81, 102, 123 px |
| Jacquarda Bastarda 9 | 13 | 10 | 39 px |
| Jacquard 12, 24 | 21, 43 | 12, 25 | 63, 129 px |

All of them are on Google Fonts. **Pixelify Sans, VT323, DotGothic16, Doto and Handjet don't fit a whole grid at any size.** Beside drawn dots they always look slightly off, so use them alone or not at all.

Dots are for titles and signs. Anything longer than a line goes in an ordinary font.

## Letters you build

A title made of parts that join up (pipes, wires, rails, roads) needs only eleven of them. Type the word, and `dots.joints` says which part goes where and which ends need closing:

```js
const word = dots.joints(`
  ║   ╔═╗ ═╦═ ╔══
  ║   ║ ║  ║  ║
  ║   ╠═╣  ║  ╠══
  ║   ║ ║  ║  ║
  ╚══ ║ ║  ║  ╚══`)
word[0]                             // { x: 0, y: 0, open: 'UD', loose: 'U' }. The sides are U, R, D and L
```

- **Draw each part once,** all lit from the same side. A finished corner turned round has its light in the wrong place.
- **Cut the outside corners at 45°.** With square ones an A is an arch and an O is a box. A G needs its bar level with the middle. An E whose lowest arm turns up is an S.
- **Close the loose ends** short of the edge, or some letters come out taller than others.
- **For a tall window, repeat the straight rows.** The word grows, and nothing gets stretched.
- **To put it together in front of people,** start each part one to three quarter turns off, finish one letter at a time, and light a letter when it joins up. All of it in three seconds, and a press on the word plays it again. `dots.turn` says which sides are open after a turn.

## Colour and light

- **16 to 32 named colours** for the whole picture, four or five steps for each material. In Figma they're one collection, and day and night are its modes.
- **One light.** Every bright edge faces it.
- **Shading in dots is for light running out,** round a lamp or below a window. As a band across every surface it's one of the things that says "AI":

```js
const near = 1 - Math.hypot(x - lamp.x, y - lamp.y) / lamp.reach       // 1 at the lamp, 0 where its light ends
if (near > dots.dither(x, y)) dots.dot(wall, x, y, 'o')
```

- **At night a dark outline disappears,** and whoever wore it floats. Stand people on the lit edge of the pavement, and give hair and dark clothes a night colour of their own.
- **Look at it in grey.** Red and mid-teal can be the same grey, and then the word sinks into the wall.

## People and things

- **Draw three or four ways of standing,** 8 to 16 dots tall. `dots.put` makes the crowd: it turns people round and changes their clothes.

```js
const person = dots.art(`
  .hhh.
  .hss.
  .hss.
  ..s..
  .ttt.
  ttttt
  t.tts
  s.tt.
  ..bb.
  .bbb.
  .b.b.
  .k.k.`)
dots.put(street, person, 40, 121, { swap: { t: 'm' } })
dots.put(street, person, 52, 120, { flip: true, swap: { h: 'n', t: 'l' } })
```

- **Vary the height first.** Four dots shorter is a child.
- **One big shape for each thing:** a tower of steamers, a wall of record sleeves, a striped tent. If you can't name it at the size of a stamp, more detail won't help.
- **Steps, not curves.** Big round things turn into balls and boulders. A cloud is a few flat layers with a scalloped edge.
- **An outline** (`dots.outline`) goes round what should stand out, and nothing else.
- **A lit window straight behind somebody** looks like a box they're carrying. Move one of them.

Draw the big parts by code with `dots.blank`, `dots.rect` and `dots.dot`, and type only what's small.

## Into Figma

```js
// scripts/dots.js goes above this
for (const s of dots.shapes(picture, { size: 3, under: 'k' })) {
  const v = figma.createVector()
  frame.appendChild(v)
  v.vectorPaths = [{ windingRule: 'NONZERO', data: s.d }]
  v.x = s.x; v.y = s.y                                  // after the path, which moves it to the corner
  v.strokes = []; v.fills = [paint[s.ink]]; v.name = name[s.ink]
}
```

That's one layer for each colour, so a stall is ten layers and not a thousand squares, and every colour can be a variable. Each layer carries on under the ones above it, so no hairlines show when somebody zooms in. `under` is the ink that goes to the bottom, usually the outline.

For a page, use a canvas, or `dots.svg(picture, palette, { size: 4 })`.

## Check it

1. **At 400%.** Every dot is the same size, and nothing is soft.
2. **In grey.** The word still stands out.
3. **At the size of a stamp.** You can read the title and name the main thing.
4. **On a phone.** The dot is still a whole number of pixels, and the signs can still be read.
