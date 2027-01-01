# Figma

For any job that ends in a Figma file: a mock-up, a prototype, a design system, something for a developer to build.

A Figma file is met twice. Someone presses play and decides whether they love it. The next morning someone else opens the layers and has to build it. Design for both.

## Before you start

1. **Load Figma's own skills.** Its server requires `figma-use` before any `use_figma` call, `figma-generate-design` for visible work, `figma-use-motion` for keyframes and `figma-add-prototyping` for links. They hold the current rules of the API. This guide holds what they don't.
2. **Make the file** with `create_new_file` unless they gave you one, then `create_session`, and pass its id every time. Say whose drafts it went into.
3. **Look first.** If the file or the team already has components, variables or styles, use those. If somebody is working in the file, `rounds.md` says how to work beside them.
4. If there's no Figma connection, say so before you ask for their pictures (`taste.md`), and offer the same design as a page.

Keep a list of the ids you create. Every call starts again on the first page and remembers nothing.

## Lay the file out like a studio

| Page | What it's for |
|---|---|
| Cover | The idea in one line, one picture, how to play it, what isn't finished |
| Taste | Their pictures, small, if the app gave you the files, with a line under each on what you took from it. Their answers, and the note. Leave out anything personal |
| Three first screens | The ones you killed too, with what each was worth |
| Desktop | The whole page, live text over pictures |
| Phone | A real design at 390 wide, not a narrower copy |
| Motion and prototype | The states, the film, the starting point |
| System | Variables, styles, components, with a line on each |
| For the developer | The rule, the numbers, what's measured, what isn't done |

**Build in this order:** variables, text styles, pictures, desktop, phone, navigation, prototype, motion, system, notes. The first screen comes first in each.

## Make the idea a variable

The strongest thing in a Figma file is a collection whose **modes are the states of your idea**: hours, seasons, tides, how full the room is. Give it colours, positions, sizes and strengths. Then one switch changes everything at once, and a developer can read the whole rule in one table.

- Set `scopes` on each variable, and a description that says what it's for.
- Give a section its own state with `section.setExplicitVariableModeForCollection(collection, modeId)`.
- Words people read are live text in a named text style, even over a picture.

## Tricks that work

Each has been run in a real file.

**1. A position can be a variable.** Nothing in Figma binds `x`, but padding can be bound, so put the thing in a lane:

```js
const lane = figma.createAutoLayout('HORIZONTAL', { name: 'Where the sun is' })
lane.appendChild(sun)
lane.resize(1344, 20)                              // a fixed length, or it shrinks to fit
lane.setBoundVariable('paddingLeft', position)     // a FLOAT variable, scope GAP, one value for each mode
```

**2. A fixed layer that follows the scroll.** Sections change the mode as they pass under the pointer, and anything fixed above them changes with it:

```js
desktop.appendChild(nav)
desktop.overflowDirection = 'VERTICAL'             // before the next line, or a frame inside another ignores it
desktop.numberOfFixedChildren = 1                  // the top layer stays put while the page scrolls
nav.clearExplicitVariableModeForCollection(hour)   // it has no hour of its own, so it takes the current one
for (const [section, mode] of stops) {
  section.setExplicitVariableModeForCollection(hour, mode)      // each section keeps its own hour
  await section.createInteractionAsync({ trigger: { type: 'MOUSE_ENTER', delay: 0 },
    actions: [{ type: 'SET_VARIABLE_MODE', variableCollectionId: hour.id, variableModeId: mode }] })
}
```

It fires while the page scrolls under a resting pointer, too. Give the navigation's own links two actions, `SCROLL_TO` and `SET_VARIABLE_MODE`.

**3. Shade you can see through.** A dark rectangle at 40% darkens what was already in shade a second time, which light never does. Use two layers with the same small blur, on top of the page:

| Layer | Colour | Blend mode |
|---|---|---|
| Under | the sunlit colour × 0.85, so paving and people still show | `LIGHTEN` |
| Over | the shaded colour ÷ the sunlit colour, for each of r, g and b | `MULTIPLY` |

Make both colours variables. At night set the first to black and the second to white, and the shade is gone.

**4. One grain for every colour.** A grey texture, slightly brighter than middle grey on average, on `HARD_LIGHT`, with its opacity bound to a variable (scope `OPACITY`, 0 to 100). The colour underneath stays a variable. A coloured texture would tint every mode.

**5. A film from pictures.** Stack them in order. Each fades in over the one below and never fades out, so nothing flickers:

```js
const key = (t, value) => ({ timelinePosition: t, value: { type: 'FLOAT', value }, easing: { type: 'LINEAR' } })
frame.setTimelineDuration(frame.timelines[0].id, 10)
pictures.forEach((p, i) => { if (i) p.applyManualKeyframeTrack({ type: 'PROPERTY', name: 'OPACITY' },
  { keyframes: [key((i - 1) * step, 0), key(i * step, 1)] }) })
```

Eighty-three full-screen pictures over nine seconds played smoothly on a laptop. Leave the frame with `AFTER_DELAY`, a little before the timeline ends.

**6. Any headline, as raw material.** Flatten a copy and you have its outlines, ready for `scripts/relief.py`:

```js
const shape = figma.flatten([headline.clone()])
const letters = shape.vectorPaths.map(p => p.data)
shape.remove()
return letters                                     // save as: const WORD = [...]
```

In the scene: `for (const d of WORD) r.raise(draw.move(d, 90, 120), 60)`. A height of -14 presses them into paper instead.

**7. Live type on a line that obeys something.** Paste `scripts/draw.js` and `scripts/laws.js` first:

```js
const line = figma.createVector()
line.vectorPaths = [{ windingRule: 'NONE', data: laws.line(laws.chain([0, 0], [880, 60], 1060, 12)) }]
const text = figma.createTextPath(line, 0, 0)
text.fontName = font
text.characters = 'This line hangs from two nails'
frame.appendChild(text)                            // it lands on the page, not in your frame
text.x = 560; text.y = 330
```

**8. Versions made of parts that mix.** Sooner or later they'll want the sky from one version with the button from another. So give everything you varied its own switch: colours are modes of a collection, shapes are variants, and extras are a boolean. Each shape of button carries its own cable, pipe or shadow, so any of them fits any screen. Then a version is a few choices, not a redrawing:

```js
const version = screen.clone()
version.x = screen.x + screen.width + 120
version.setExplicitVariableModeForCollection(sky, dusk)
version.findOne(n => n.name === 'Button').setProperties({ Shape: 'Ticket' })
```

**9. Something solid.** Load Figma's `figma-3d-transforms` skill first. A box is a stack of thin layers, 2 pixels apart. At 5 or 6 it looks like a pile of paper:

```js
const at = (z, x = 0, y = 0) => ({ type: 'FIXED_ORDER', translateZ: z, rotateX: x, rotateY: y, rotateZ: 0 })
view.scene3d = { perspective: 2200, preserve3d: false }        // the frame you look through
const box = figma.createFrame(); view.appendChild(box)
box.resize(320, 200); box.x = 240; box.y = 140; box.fills = []; box.clipsContent = false
box.scene3d = { perspective: -1, preserve3d: true }            // and the solid thing in it
box.transform3d = at(0, -14, -24)
for (let z = 0; z <= 24; z += 2) {
  const slice = figma.createRectangle(); box.appendChild(slice)
  slice.resize(320, 200); slice.cornerRadius = 14
  slice.fills = [z < 24 ? side : front]; slice.transform3d = at(z)
}
```

If there's a hole in it (a screen, a window), make the slices rings, with `windingRule: 'EVENODD'` and two outlines. A solid front hides what's behind it.

**10. A screen inside the picture.** `const small = frame.clone(); small.rescale(1 / 3)` puts a whole design on a phone or a monitor you've drawn. It's still layers, so it can still be changed.

**11. Ink.** Strokes can be painted with a brush:

```js
await figma.loadBrushesAsync('STRETCH')
line.strokeWeight = 40
line.complexStrokeProperties = { type: 'BRUSH', brushType: 'STRETCH', brushName: 'BLOCKBUSTER', direction: 'FORWARD' }
```

`BLOCKBUSTER` is bold ink with torn ends, `MELODRAMA` a pen line, `NEW_WAVE` a dry wash. Short thick strokes come out like bow ties. Use it when the subject is painted. It isn't a way to make something look less like AI (`rounds.md`).

**12. Pixel art, as shapes** and not as a picture: `pixels.md`.

**13. One phone, any screen.** For boards that show an app, each screen is a component, and so is the phone, with a property that says which screen it shows:

```js
const phone = figma.createComponent(); phone.name = 'Phone'        // the body, the rim and the buttons are drawn in here too
const screen = screens[0].createInstance(); screen.name = 'screen'; phone.appendChild(screen)
const which = phone.addComponentProperty('Screen', 'INSTANCE_SWAP', screens[0].id,
  { preferredValues: screens.map(s => ({ type: 'COMPONENT', key: s.key })) })
screen.componentPropertyReferences = { mainComponent: which }
const one = phone.createInstance(); board.appendChild(one)
one.setProperties({ [which]: screens[3].id })
one.rescale(0.6)                                   // not resize: the corners and lines have to shrink with it
```

When a screen changes, you change it once, and every board has it.

## Pictures

- Send them with `upload_assets`: ask for the addresses, post each file's bytes to its own one, straight away. They work once and expire in minutes. Eight at a time is fine.
- **Figma shrinks anything longer than 4,096 pixels.** Cut long pages into slices that meet exactly, and export at twice the size they're shown.
- Name each layer after what's in the picture, in words that would do as alt text.
- No faded edges with masks. Bake the fade into the picture.
- **A printed object** (`printed.md`) is one see-through picture layer. The ground, the phones and the words are layers of their own. Never send a whole board as one flat picture, because nobody can change that.
- **If an upload hangs,** the picture is too heavy, and coloured grain is the usual reason. Ask for a new address, and send it smaller or in grey.

## A prototype people want to play

- **Start with something moving.** The first frame leaves by itself (`AFTER_DELAY`) into the first real screen.
- **Three ways round:** click the thing itself, use the navigation, use the arrow keys (`ON_KEY_DOWN`, `keyCodes: [37]` and `[39]`). Say so on the cover.
- **Anything you can press is at least 44 pixels** each way. Make the hit area an invisible frame round it.
- **`SMART_ANIMATE` matches layers by name.** Same name, and it moves. For words that differ from screen to screen, use different names, and they cross-fade.
- **`SCROLL_TO` ignores the fixed layer.** Leave its height free above each target, or it hides the heading.
- **No dead ends,** and no link to something that doesn't exist.

Put the link that plays it in your hand-over. Figma writes the `:` in an id as `-` in `node-id` and as `%3A` in the other two:

```
https://www.figma.com/proto/<file key>/<any name>?page-id=2%3A5&node-id=56-260&starting-point-node-id=56%3A260&scaling=scale-down-width&hide-ui=1
```

## Look, measure, play

1. **Look at every frame at full size** with `get_screenshot`, `maxDimension` set to the frame's longer side. The default hides everything smaller than a heading.
2. **Measure.** Paste `scripts/figma-check.js` into one `use_figma` call and change its last line. It reads the pixels behind every piece of text, so it works over pictures, and lists low contrast, small or cut-off text, words on top of words, one-word last lines, small targets, missing fonts, layers nobody named, and text or colour without a style or variable.
3. **Play it** in a browser, at desktop and phone size. Scroll it slowly, scroll it fast, click everything twice, use the keys. Most of what's wrong with a prototype can't be seen in a still.
4. **Test the navigation in every mode.** Put temporary copies side by side, one for each, look, and delete them.
5. **Look closely at the parts people will point at.** Put a slice over one, `await slice.screenshot({ scale: 2, contentsOnly: false })`, and remove it in the same call. Five a call at most, each with its own name: two with the same name, size and place come back as one.
6. **Type something longer into every label,** and three figures where there are two.

`eye.py` can't open a Figma file. In step 6 of `SKILL.md`, these take its place. It can compare two pictures, though: if the same design was also exported from code, put Figma's picture of the frame beside it with `eye.py same`. Specks along the edges are only two programs drawing an edge. A whole patch is something missing.

## What goes wrong

| What you see | Why, and what to do |
|---|---|
| You set `x` or `y` and nothing moves | The parent is auto layout. Change its gap or padding |
| Text shrinks to a thread | Set the width with `resize`, then `textAutoResize = 'HEIGHT'` |
| A component set isn't the size you asked for | It doesn't always take the exact number. Read the size back and use that |
| Something is there but you can't see it | It's on the page, not in your frame. Check `parent` |
| The fixed layer won't change with the scroll | It has a mode of its own. Clear it |
| The film stops on the wrong picture | The timeline is shorter than the delay. Read both back |
| A see-through colour comes out solid | Opacity on a colour that's tied to a variable gets lost, straight away or in the copies. Set it on the layer |
| A drawing isn't where you put it | Setting `vectorPaths` moves the layer by the path's own corner. Set `x` and `y` afterwards |
| A sign stops growing with its words | `resize` turned that off. Set `layoutSizingHorizontal = 'HUG'` after it |
| Something is cut off at the edge of an auto layout | `createAutoLayout` clips. Set `clipsContent = false` |
| You can't move or resize a part inside a copy | Nobody can. Make a variant with the part where you need it |
| "Node does not exist", halfway through changing a copy | You hid a part of it, and hidden parts drop out of `children`. Start the script with `figma.skipInvisibleInstanceChildren = false` |
| A variant is missing from the list | There's a comma in its name. Commas separate the properties |
| Dashes are squeezed at the ends | Make the line a whole number of dashes and gaps long. A pattern takes eight numbers at most |
| A picture you asked for isn't in the answer | It was over a million characters, or there were more than five. Ask for a smaller scale, or fewer |
| "Exceeds the 64000-byte limit" | Send the answer back in slices of 60,000 characters |
| An SVG you brought in looks different | Blend modes on pictures got lost, and lines drawn inside a shape became masks. Set `blendMode` and `strokeAlign = 'INSIDE'` again |
| A change half worked, then failed | The answer says whether it's safe to repeat. If not, look at the file first |

Take out every test frame you made. Save a version (`save_file_version`) at each point you'd want back.

## Hand it over

- The link, whose drafts it's in, and the link that plays it.
- The rule in one sentence, and which variables hold it.
- What was measured and what you got. What nobody has tried.
- The notes on the last page cover what a file can't show: what moves and for how long, what happens with motion off, headings that are pictures, facts and where they came from, rights to fonts and photos.
