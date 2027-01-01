# Craft

How to set type, colour, space, pictures, motion and words, once you have the idea. Each choice should trace back to how the piece is met, or what the subject is made of. Sizes for each medium are in its own file.

## Default looks

These turn up on generated designs whatever the subject. `eye.py measure` names them. Any of them is fine when the subject asks for it. The question is always: **what in this subject called for that?**

| Default | What it's hiding | Do this |
|---|---|---|
| Centred hero, slogan, two buttons | You haven't decided what the page does | Open with the signature, or with the answer people came for |
| Rows of identical rounded cards | Content of different kinds forced into one shape | Give each part its own form (see `media/website.md`) |
| Small spaced label above every heading | The heading doesn't say enough | Write a better heading, drop the label |
| A row of big numbers | Proof nobody asked for | Put each number in the sentence or picture it explains |
| 01 / 02 / 03 | A list dressed up as a sequence | Number only real steps. Draw the sequence if it matters |
| Blue-to-violet gradient, gradient text | No colour was chosen | Take colours from the subject (below) |
| Cream, a tall serif and clay orange | "Tasteful" in general | The same: which paper, which ink, whose? |
| Near-black with one neon accent | "Technical" in general | Use dark when it's met in the dark, or the subject is |
| Hairlines, tiny type, newspaper columns | Editorial costume | Only where there's enough to read |
| Emoji as icons | No drawing was made | Draw it, or let the word stand alone |
| Monospace for small labels | A coding look, borrowed | Use it for code, or for figures that must line up |
| "A · B · C", "Label — text", "Link →" | Filler punctuation | Commas, sentences, plain links |
| One corner radius and one soft shadow everywhere | Nothing is more important than anything else | Radius and depth come from the material. Many things need neither |
| Everything fades up on scroll, everything lifts on hover | Motion as proof of effort | One moment that explains something |

**Removing defaults isn't a design.** It gives you a tidy blank. Every default you take out should be replaced by a choice from the subject.

These are looks for a whole page. When somebody says a **drawing** looks AI, the causes are smaller, and `rounds.md` lists them.

## Type

Type carries most of the character, so choose it first.

- **Choose by where the subject already uses type.** What's printed on its tools, tickets, packaging, forms, street signs, sheet music? What era, what trade, set by hand or by machine? Look for a font with that history or that construction, not one that "feels premium".
- **One family is enough.** Two if they do different jobs and look clearly different. Three only for a second script.
- **Get contrast from size and weight, not from more fonts.** Make the largest text at least three times the body on a page, more on a poster. A timid scale (16, 18, 22, 28) reads as no decision.
- **Few sizes.** Five to seven for a whole site. If two sizes are within 15% of each other, use one.
- **Weights:** two, sometimes three.

**Setting it well:**

| Detail | Do |
|---|---|
| Line length | 45 to 75 characters. Set `max-width` in `ch` |
| Line height | 1.4 to 1.6 for reading; 0.95 to 1.15 for large headings; more on dark backgrounds |
| Large type | Tighten letter spacing slightly (-0.01 to -0.03em). Never tighten small text |
| All capitals | Rare and short. Open the spacing (0.04 to 0.08em) |
| Headings | `text-wrap: balance`. Paragraphs: `text-wrap: pretty` |
| Figures | `font-variant-numeric: tabular-nums` in tables and prices, `oldstyle-nums` in running text if the font has them. Look at the result: some fonts draw these figures badly |
| Marks | Real quotes “ ”, apostrophes ’, ranges with an en dash 8:00–17:00, a true × and ° |
| Alignment | Left for reading. Centre only something short that stands alone |

**A starting shelf.** All are on Google Fonts. Check that the font has the weights, figures and scripts you need. This shelf will wear out as well, so go past it when the subject points somewhere.

| Voice | Try |
|---|---|
| Workshop, trade, transport | Familjen Grotesk, Barlow Condensed, Saira Extra Condensed, Overpass, Zilla Slab |
| Old printed matter | Old Standard TT, Goudy Bookletter 1911, Sorts Mill Goudy, Libre Caslon Text, Rufina |
| Long reading | Literata, Newsreader, Source Serif 4, Vollkorn, Alegreya, Brygada 1918 |
| Loud, seen from far off | League Gothic, Anton, Six Caps, Bowlby One, Dela Gothic One, Alfa Slab One |
| Warm, playful, for children | Gabarito, Fredoka, Grandstander, Caprasimo, Chango, Baloo 2 |
| Public service, instruments, forms | Public Sans, IBM Plex Sans, B612, Atkinson Hyperlegible Next, Schibsted Grotesk |
| Stage, fashion, night | Bodoni Moda, Gloock, Limelight, Italiana, Imbue |
| Odd on purpose | Climate Crisis, Handjet, Doto, Jacquard 24, Texturina, Tilt Neon |
| Hindi and Marathi | Anek Devanagari, Mukta, Hind, Tiro Devanagari Hindi, Rozha One, Yatra One |

Inter, Roboto, Poppins, Montserrat, Space Grotesk, Playfair Display and Instrument Serif are on so many pages that they say nothing. Keep one only if it's already the brand's.

## Colour

- **Take it from the subject.** Name each colour after a real thing: "felt red", "iron frame", "soundboard spruce". If you can't name it, you've picked a default.
- **Decide the amounts, not just the colours.** Roughly 70% ground, 20% structure, 10% or less accent. Or break that on purpose: one colour flooding everything is a strong, simple choice that generated pages rarely make.
- **The ground doesn't have to be white, cream or near-black.** A mid-tone ground (a real green, a dusty blue, a brown paper) is distinctive straight away. Check contrast.
- **One accent, with one job.** If it marks what you can press, it doesn't also decorate.
- **Neutrals lean** slightly toward the ground's hue. Pure grey beside a warm colour looks dirty.
- **Build steps in OKLCH,** so lightness is even: hold hue and chroma, move `L`. `color-mix(in oklch, …)` gives you tints.
- **Contrast:** 4.5:1 for text, 3:1 for large text, icons and field borders. Never rely on colour alone to carry meaning.
- **Dark mode** isn't inversion. Dark grounds need lighter weights, softer accents and more line height. Lift surfaces by lightness, not by shadow.

## Space and layout

- **Space groups things.** The gap inside a group is clearly smaller than the gap around it, at least 1:2. If that's right, most boxes and lines can go.
- **Use one scale:** 4, 8, 12, 16, 24, 32, 48, 72, 112. Section spacing should vary with how big a change of subject it is.
- **Pick a structure from the content,** then keep to it:
  - *Off-centre:* a narrow column for labels and a wide one for content. Good for lists, services, long pages.
  - *Edge:* one thing bleeds off the edge and everything else hangs from a line. Good for objects and photos.
  - *Field:* small items spread over a large plain ground. Good for few words and high confidence.
  - *Table:* rows and columns with no boxes. Good for prices, schedules, specs. Badly underused.
  - *Drawing:* the content sits on a picture of the thing itself, at the place it belongs. The strongest, when it fits.
- **Vary the density.** A tight, full part next to an empty one makes both work. Even spacing all the way down is why pages feel flat.
- **Break the grid once,** with the signature.

## Pictures when there are none

Generated pages fail here most often. In order of preference:

1. **Ask what they have:** photos, scans, a logo, old print, screenshots.
2. **Draw the subject's own diagram in SVG:** a cross-section, a plan, a pattern, a tool's outline, a chart of real numbers. Geometry from the real thing (88 keys, true proportions, actual tide times) beats an illustration of a mood.
   - Keep to one line weight, or one flat fill style, and to the palette.
   - Work out coordinates in code when there's repetition. Don't place forty things by hand.
   - Don't draw people, hands, faces or animals in SVG unless they're very simple. They come out badly. Two ways round it: dot art (`pixels.md`), or somebody's open drawing, sculpted and printed (`printed.md`).
3. **Make type the picture:** one letter, word or number, huge and cropped.
4. **Use the material:** a real texture made in CSS or SVG (ruled paper, weave, halftone, wood end-grain), used in one place.
5. **Leave a marked space** with a brief for the photo: subject, framing, light. Do this when only a photo will do, such as a team or a dish.

## Motion

- **It has to say something:** where a thing came from, what changed, what's connected, how it works.
- **One staged moment** beats twenty small ones.
- **Answers to a press** start at once and finish in 120 to 250 ms. A larger change takes 300 to 500 ms. Ease out for arriving, ease in for leaving.
- **Move `transform` and `opacity`.** Name the properties; don't write `transition: all`.
- **Respect `prefers-reduced-motion`.** Show the finished state, not nothing.
- **Content is never hidden waiting for a script.** If the script fails, the page is still all there.

## Words

- Use the subject's own words, in sentence case. Say what a thing is or does.
- Buttons name the action: "Book a tuning", not "Submit" or "Learn more". The same action keeps the same name throughout.
- Headings carry information. Reading only the headings should tell the story.
- Errors say what happened and what to do next. Empty screens say what goes there and how to start.
- Cut "seamless", "elevate", "unleash", "crafted", "solutions", "journey". Cut any sentence a competitor could use unchanged.
- In an enhance job the words belong to the owner. Suggest; don't rewrite.

## Finish

Check these on the slices, zoomed in:

- Edges line up, including text with the visible edge of pictures.
- No heading ends with one short word on its own line. No label wraps in a button.
- Gaps between similar things are the same.
- Icons share one weight and sit on the text's centre line.
- Long names, three-figure numbers, missing pictures and zero items don't break it.
- Nothing covers a letter or touches one. Half a letter hidden is a different word.
- In grey, the main thing still stands out from what's behind it.
- Everything you can press looks pressable, and shows hover, focus and pressed.
- One accessory could come off. Take it off.
