# One giant printed thing

For when a piece has to shout, and what's in the middle of it mustn't change: a board in a showcase, a cover, an opening slide, a box, the top of a page. One huge object, printed one way, in one loud colour, round the thing you're showing.

It's the picture half of a quick poster (`quick.md`), at any size and with nothing behind it, so it goes under, over or beside whatever you have. `scripts/piece.py` draws it.

## 1. Lock what stays

First write down what isn't allowed to change, in pixels: where each screen or photo sits, how big it is, the words and their size. Put the last version in a folder of its own. At the end, prove it: `eye.py same before.png after.png --box 240,420,560,1160`, with a box for each part, kept inside a phone's rounded corners.

## 2. Choose the object

- **It comes from what that part does,** not from the subject in general. "Keeps your place in the queue" is a thumb on a page. It isn't "something medical".
- **It does something to the thing you're showing:** holds it, carries it, weighs it down, pours it out. If you could take the object away and lose nothing, it's wallpaper.
- **One each.** In a set, every board has its own object, its own style and its own colour. They share the typeface, the dark and light inks, and the size of the screens.

The second part of `quick.md` says how to get past the first thing that comes to mind.

## 3. Try them small

Put a picture in the file for each idea. This prints each one in all eight styles, on one sheet:

```bash
python3 <skill folder>/scripts/piece.py pieces.json --out <folder> --try
```

It takes a few seconds for each, and one look at the sheet saves three big pictures nobody wanted. Try it in the board's real colours, in the place it will have.

## 4. Print them

```json
{"size": [2800, 1575],
 "inks": {"paper": "#f6c63c", "dark": "#0b0a08", "light": "#fff1ce", "spot": "#4a5bc9"},
 "pieces": [
  {"name": "snail", "picture": "🐌", "draw": "carved", "at": {"x": 0.7, "y": 0.55, "wide": 0.5}, "ground": "rays"},
  {"name": "title", "picture": {"letters": "SLOW"}, "draw": "chrome", "at": {"x": 0.3, "y": 0.3, "wide": 0.5}, "sides": true}]}
```

```bash
python3 <skill folder>/scripts/piece.py pieces.json --out <folder>
```

Every piece is saved as a see-through picture the size of the board, so it goes on at 0, 0. What the pieces share is written once at the top, and any piece can have its own.

| | |
|---|---|
| `picture`, `draw`, `inks` | As in `quick.md`. `draw` can also be `"shadow"`: nothing but the shadow it throws, to lay over something else. For a set, share the dark and light inks at the top, and give each piece its own `paper` and `spot` |
| `at` | `x` and `y` say where its middle goes, and `wide` or `tall` how big it is before it's turned, as shares of the board. 0.5 is halfway. It may run off the edge. Also `turn`, in degrees, and `"flip": true` |
| `ground` | What's behind it, by the names in `quick.md`, as a second picture: `snail-ground.png`. With "dots" and "lines" it's more of the same, out to the edges. `tint` is its second colour |
| `shadow` | `false`, or right, down, softness and strength: `[32, 38, 15, 0.84]` |
| `sides` | Turns it into a solid block. `true`, or two colours: one for the tops and undersides, one for the left and right. `deep` is how far it goes back (0.26), and `towards` the point it goes back to: `[0.5, 0.9]` |
| Letters | `{"letters": "SLOW"}`, with any `font` on Google Fonts. `top` and `bottom` say how much of the height is cut away, along the word: `"bottom": [0, 0.4, 0]` makes room for something under the middle |
| `clear` | A picture of the words that will go on top, as big as the board. Dots and lines stop at the letters |
| `coarse` | Bigger dots, for something that will be seen small. Try 2 for a cover |
| `least` | For "dots": the smallest a dot may get, such as 0.3, when a thin part fades away |
| Fine control | `focus` is where rays, rings and the sun start from. `angle` tilts the lines, `cell` is the width of a block as a share of the board, `say` is the text for "words", and `seed` deals again |

`--trim` cuts each picture down to what's there and prints where to place it.

## 5. Put it together

From the back: the ground, the object, the thing you're showing, the words.

- **Over it or under it, never woven through.** A phone lying on a hand is clear at once, and both can still be moved. Fingers cut to fit round a phone never quite do. If something has to come in front, like the front of a box with phones standing in it, make that a second piece.
- **Throw a shadow from one onto the other,** in the same dots. For a phone, that's a piece with `"draw": "shadow"` and `{"drawing": "<svg …>"}` with one rounded box in it, given the phone's own size, place and turn. This is what puts the two in one world.
- **Grain belongs to the print.** Keep it off screens and photos.
- **Words on top of a print** need a dark outline, an eighth as thick as the capitals are high, and a hard shadow, a twelfth to the right and a tenth down. A light colour alone swims. On the bare ground, plain dark ink is enough, and it looks more printed than an outline does.

In Figma, each piece is a picture layer of its own (`figma.md`). Don't send a whole board as one picture.

## Hands, faces, animals

Don't draw them from nothing. When the picture is an emoji, the drawing comes from **Noto Emoji by Google**, under the SIL Open Font License: free to use, change and sell with. It has hands, animals, food and tools. The tool sculpts it, lights it, and stops if the one you asked for isn't theirs. Say "after Noto Emoji by Google" in the credits. The coloured emoji on a phone belong to the company that made it, so never trace those.

A hand stays one colour. Two fingers in a second colour look like a mistake.

For anything without an emoji, draw it flat, as an SVG: black lines, white inside, and one other colour for the second ink. Then `"picture": "kettle.svg"`. Letters, tools, boxes and signs come out well that way.

## Look for these, at full size

| You see | Do this |
|---|---|
| A sliver of ground between the object and a word, round a phone, or between two fingers | Close it with the dark ink, or open it up. A gap that small looks like an accident |
| Dots that stop at a box round the words | Give it the words with `clear`, so that they stop at the letters |
| Pale words that swim | The outline and the shadow, as above |
| A letter that reads as another one: a stencil L that looks like "I." | That one letter, from the plain version of the same typeface |
| A black phone that disappears into its own shadow | A thin, paler edge round it |
| A shadow or a finger on a price, a date or a button | Move the object or its light. Never the screen |
| An outline that ends just inside the edge of the board | Push the object well over the edge, or pull it clear |
| A thin part that fades out | `least`, or a style with an outline: "pop", "chrome" |
| One grey cloud, from far off | Too much middle tone. "chrome" and "pop" have the most black and white |
| It looks like a sticker | It has no shadow, or a soft grey one. Print the shadow in dots |
| Everything shouts | One object, one colour. Take the ground back to "plain" |
