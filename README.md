<picture>
  <source media="(min-width: 641px) and (prefers-color-scheme: dark)" srcset="examples/title/title-night.webp">
  <source media="(prefers-color-scheme: dark)" srcset="examples/title/title-night-phone.webp">
  <source media="(max-width: 640px)" srcset="examples/title/title-day-phone.webp">
  <img src="examples/title/title-day.webp" alt="medium-first">
</picture>

# A design skill that starts with where people will see it

A poster gets two seconds, from three metres away. A dashboard gets six hours, at arm's length. Ask an AI for either one and you tend to get the same web page.

This skill makes Claude work out the medium first, then the subject, and only then the style. It makes new pieces, and it improves ones you already have without losing a fact, a link or a form field. You can have the result as a page, as pictures or as a Figma file.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="examples/samrat-yantra/film-still.webp">
  <source media="(max-width: 640px)" srcset="examples/samrat-yantra/film-phone.webp">
  <img src="examples/samrat-yantra/film.webp" alt="The words Samrat Yantra in letters of pink stone, seen from above. In five seconds the sun crosses the sky: the shadows swing round the letters, stretch out at sunset, disappear at night and come back at dawn.">
</picture>

*The opening of a site designed with it in Figma, for the great stone sundial in Jaipur. The letters are the same stone as the ground, so what you're reading is their shadows.*

## Install

**Claude Code.** Paste this into a terminal:

```bash
git clone https://github.com/augustya09/medium-first-design.git
mkdir -p ~/.claude/skills
cp -R medium-first-design/skill/medium-first-design ~/.claude/skills/
```

To update it later, run `git -C medium-first-design pull`, then the last line again.

**Codex or Antigravity.** Both also look for skills in `~/.agents/skills` ([Codex](https://developers.openai.com/codex/skills), [Antigravity](https://antigravity.google/docs/skills)). Run the first line above, then:

```bash
mkdir -p ~/.agents/skills
cp -R medium-first-design/skill/medium-first-design ~/.agents/skills/
```

**Any other AI chat, free ones included.** You can still make quick posters, with nothing to install. See "Three posters in a few minutes", further down.

**claude.ai.** [Download the ZIP](https://github.com/augustya09/medium-first-design/raw/main/dist/medium-first-design.zip). In Settings, under Capabilities, turn on **Code execution and file creation**. Then open [Plugins](https://claude.ai/plugins), choose **Add**, then **Upload plugin**, and pick the ZIP. If your sidebar says Customize instead, [Claude's help page](https://support.claude.com/en/articles/12512180-use-skills-in-claude) has the steps.

Claude checks its own work by taking pictures of it. For that it needs Python 3.8 or newer, and Chrome, Edge, Brave or Chromium. Nothing else gets installed. Without them the skill still works, but the results are weaker. For Figma files, connect Figma to Claude first.

## Ask for something

| Say | And Claude |
|---|---|
| "Make a website for our night market" | asks for pictures you love, then designs and builds it |
| "Enhance this site, but don't move anything" | fixes what's hard to read, and checks that nothing went missing |
| "Turn this page into a poster and an email" | keeps the idea, and rebuilds it for each one |
| "Make it in Figma, and make it wild" | builds a file with a phone version and a prototype you can click |
| "It still looks AI" | finds the few things that give it away, and leaves the rest alone |
| "Keep that one, but play around with the button" | makes three or four versions where only the button changes |
| "Put our app on Behance" | shows all of it in one window, then makes a few loud boards from its best parts |
| "Quick posters for our bread swap" | asks everything in one message, then draws three different ones in a few minutes |
| "Just go" | skips the questions |

It covers websites, apps and dashboards, phone screens, portfolio pages, print, social posts, slides, email, and anything else people look at.

## It asks first, then gets on with it

For a quick poster it asks once. Before anything bigger, except a tidy-up, Claude stops twice.

**First it asks for pictures.** Three to five of anything you love: a record sleeve, a shop front, a film still. One you can't stand helps too.

**Then it asks three or four questions about them.** Say most of your pictures are nearly empty and one is packed. It'll ask which one this is:

| A. Nearly empty | B. Packed | C. It fills up |
|---|---|---|
| ![One market stall, lit up in the dark, beside the words Night market](examples/taste/a.webp) | ![Rows of stalls from edge to edge, with the words Night market in the middle](examples/taste/b.webp) | ![One stall at the top of the page, five below it, and a crowd of them at the bottom](examples/taste/c.webp) |
| One stall at a time, lit up in the dark | Every stall at once, and you point at what you want | One stall when you arrive, a crowd by the end |

After that it tells you in five lines what it understood, and works through to the end. Your pictures decide how the design feels. Nothing in them gets copied.

## How it thinks

Three questions, always in this order. Here they are for the page you're reading:

| Question | This page |
|---|---|
| **How is it met?** | Someone followed a link, and will give it one screen |
| **What can only this medium do?** | GitHub tells a README whether you read in light or dark |
| **What is the subject made of?** | Whatever a design sits on. Here, that's your page |

So the title at the top has no background, and no letters in it either. The letters are your own page showing through. In light mode the picture holds only their shade. In dark mode it holds only their light. Switch your theme and look again.

Then come five tests. They work on any design, with or without the skill:

| Test | Try this | It fails if |
|---|---|---|
| **Squint** | Blur it, or shrink it to the size of a stamp | The first thing you see isn't the most important thing |
| **Swap** | Put a competitor's name on it | It still works |
| **Medium** | Imagine it moved to another medium | Nothing would be lost |
| **Stranger** | Look at it for five seconds | You can't say what it is and what to do next |
| **Craft** | Measure it, up close | Anything is crooked, cramped, clipped or hard to read |

## What it makes

### A better version of what you have

| Before | After |
|---|---|
| ![A piano workshop's website with a purple gradient, a centred headline and three statistics](examples/website/before.webp) | ![The same website: piano strings run across a golden page, one of them red, beside a lever marked 434.8 Hz](examples/website/after.webp) |

The page now opens on a string that has slipped out of tune, and you turn the lever until it's right. Every fact, link and form field is still there, and the skill's own checker says so. What went is filler, like "Our Simple Process".

### Three posters in a few minutes

Not everything deserves half an hour. Say "quick", answer one message, and three posters come back. Each has its own idea, its own way of being printed, and its own way of setting the words:

![Three posters for a bread swap. A red duck squeezed between fat black letters on yellow. A glass jar with one huge staring eye, black and acid green. A striped snail on pale blue, with the title leaning against its shell](examples/quick/posters.webp)

There's no template behind them. Claude writes only the idea and a few lines about it, like "The starter is alive, and it's looking at you". [A drawing tool](skill/medium-first-design/scripts/poster.js) then sculpts the picture, prints it, and bends every line of type round whatever shape it turns out to be. You get a story, a feed post or an A3 for print, and a page where you can change the words and colours yourself.

**It works without Claude, too.** Download [the poster page](skill/medium-first-design/scripts/poster.html) and open it in a browser. It asks the same questions, writes a message for whichever AI chat you use, and draws the answer on your own computer.

### One idea in four media

The poster shows the strings at actual size. The carousel sends you looking for the flat one. The slides show the wobble you'd hear. The email is a yearly reminder that you can just reply to.

![A tall golden poster headed Actual size, three carousel cards with piano strings running across them, two slides with sound waves, and a short email](examples/one-idea.webp)

### An app, ready for your portfolio

A portfolio page is met one window at a time, by someone who's already scrolling. So the first board holds the whole app at once, with nothing to zoom into. Each board after that takes one good part and turns it up: one object, one colour, one short line.

![A cover and four boards for an app that shares tools. The cover is a brass padlock with the name Shedful pressed into it. Then come all five screens between the rungs of a yellow ladder, a phone held in a clamp, three phones on a giant magnet, and a phone beside an orange hammer](examples/shed/boards.webp)

Your screens go in exactly as they are, and the skill's own checker proves that they didn't change from one version to the next. Everything round them comes from the poster tool. It can also [print one object at a time](skill/medium-first-design/scripts/piece.py), for a slide or a page that you lay out yourself.

### A page that opens, moves and fills up

That night market again, built, with C as the answer. You arrive to one lit stall, and scrolling is the evening:

![Two views of a pixel-art night market under railway arches, and one on a phone. In the first, one stall is lit and the name Late is still being wired together. In the others every stall is lit, crowds have come, and Late stands in red bulbs on the roof](examples/late/late.webp)

The name puts itself together out of a kit of parts, and a taller window gets taller letters. The stalls are real buttons, and the way to put it in your calendar never leaves the screen. Ask for less motion and it's all there from the start. [The whole page is one file](examples/late/index.html): download it and open it.

A picture can't tell you whether a page like this works, so Claude uses it too. It watches the opening, stops ten times on the way down, goes round with the Tab key, refreshes halfway, and tries it in seven window shapes and without scripts.

### Something nobody's seen before

Ask for wild, and Claude works from [a harder brief](skill/medium-first-design/references/wild.md). It turns on one sentence:

> **On this page, \_\_\_\_ decides \_\_\_\_.**

A bakery's oven decides what's big. A river decides which way you can go. Here, the sun decides where the words go, and scrolling is one day:

![Six screens and a phone from one website, from half past seven in the morning until night. Stone letters are seen from above, and the text sits in their shadows](examples/samrat-yantra/one-day.jpg)

That's a Figma file, with a phone version, a prototype and notes for the developer. There are no stock photos in it, and nothing came from an image generator. The skill carries tools that work out how things grow, crack, sag and swing, and then light them with a real sun:

![Ten square pictures under one low sun: sunflower seeds, an island in layers, sand on a singing plate, cracked mud, iron filings round a magnet, a branching river, sagging flags, a record, the moon through a month, and denim](examples/laws/sheet.jpg)

The piano workshop, the bread swap, the tool shed and the night market are made up. The sundial page is an unofficial concept, and has no connection to the monument.

## What's inside

<details>
<summary>Every file, and what it's for</summary>
<br>

Everything is in [`skill/medium-first-design`](skill/medium-first-design). Claude opens each guide only when a job needs it.

| File | What it's for |
|---|---|
| [`SKILL.md`](skill/medium-first-design/SKILL.md) | The method: your taste, then seven steps from reading the medium to handing over |
| [`references/taste.md`](skill/medium-first-design/references/taste.md) | The opening: what to ask for, how to read a picture, what makes a question worth asking |
| [`references/quick.md`](skill/medium-first-design/references/quick.md) | Three posters in a few minutes: one message, three ideas, and how to write them down |
| [`references/rounds.md`](skill/medium-first-design/references/rounds.md) | What to do when you come back with changes: how to read them, what gives AI work away, how to make versions |
| [`references/enhance.md`](skill/medium-first-design/references/enhance.md) | Improving something people already use, and proving nothing was lost |
| [`references/media/`](skill/medium-first-design/references/media) | One guide for each medium: how it's met, what only it can do, sizes, how to test it |
| [`references/craft.md`](skill/medium-first-design/references/craft.md) | Type, colour, space, pictures, motion, words, and the default looks to avoid |
| [`references/wild.md`](skill/medium-first-design/references/wild.md) | The harder brief: twelve lines, how to follow each one, and how to score the result honestly |
| [`references/printed.md`](skill/medium-first-design/references/printed.md) | One giant printed object round something that mustn't change: how to choose it, print it, and set words on it |
| [`references/figma.md`](skill/medium-first-design/references/figma.md) | Figma as a studio: how to lay out the file, tricks that have been run, prototypes, checking |
| [`references/pixels.md`](skill/medium-first-design/references/pixels.md) | Pixel art and anything else made of dots: one grid, the fonts that fit it, crowds, letters from a kit |
| [`references/play.md`](skill/medium-first-design/references/play.md) | Pages with an opening, a camera or a game in them, and how the show stays out of the way |
| [`scripts/eye.py`](skill/medium-first-design/scripts/eye.py) | Takes pictures of a page, measures it, uses it like a visitor, shows a portfolio page one window at a time, compares before with after, and checks that nothing went missing |
| [`scripts/poster.html`](skill/medium-first-design/scripts/poster.html) | The poster page. One file that asks, draws and saves, with any AI chat |
| [`scripts/poster.py`](skill/medium-first-design/scripts/poster.py) and [`poster.js`](skill/medium-first-design/scripts/poster.js) | What draws the quick posters: eight ways to print a picture, and five ways to fit words round it |
| [`scripts/piece.py`](skill/medium-first-design/scripts/piece.py) | Prints one object at a time with nothing behind it, or the shadow under a phone, for a board you lay out yourself |
| [`scripts/dots.js`](skill/medium-first-design/scripts/dots.js) | Turns typed-in dots into clean shapes, for a page or for Figma |
| [`scripts/laws.js`](skill/medium-first-design/scripts/laws.js) and [`draw.js`](skill/medium-first-design/scripts/draw.js) | Growth, sound, gravity, wind, weaving, the moon and more, as exact shapes |
| [`scripts/relief.py`](skill/medium-first-design/scripts/relief.py) | Gives those shapes a height and photographs them under a real sun. It lit the title of this page |
| [`scripts/figma-check.js`](skill/medium-first-design/scripts/figma-check.js) | Measures a Figma design: contrast over pictures, cut-off text, small buttons |

</details>

## What hasn't been tried

- The opening, with the pictures and questions, has been run once with somebody's real pictures.
- The Figma and wild guides have made two pieces: the sundial, and a college festival's landing page. Claude made both in the session that wrote the guides.
- The guides on rounds of changes, dot art and pages that move come from that landing page. The two on portfolio pages and big printed objects come from one real app's page, made over three rounds. No fresh session has worked from any of them yet.
- The guides for phone apps, signs and packaging haven't been used on a real job.
- The skill hasn't been run on claude.ai, in Codex or in Antigravity.
- Quick posters have only been drawn from what Claude's larger models wrote. No free AI chat has been tried yet.

If you try one of these, please [open an issue](https://github.com/augustya09/medium-first-design/issues/new) and say how it went.

## Change it

```bash
python3 -m unittest discover -s tests   # opens Chrome, takes a few minutes
node --test tests/*.mjs                 # needs Node 18 or newer
bash tools/package.sh                   # builds the ZIP in dist/
```

The scenes, pages and commands behind these pictures are in [`examples/`](examples/README.md).

## Credits

These shaped the ideas. No text or code was copied.

- [Owl-Listener/designer-skills](https://github.com/Owl-Listener/designer-skills): judge a design one aspect at a time, and compare concepts that really differ.
- [INSANE0777/Awwwards-mcp](https://github.com/INSANE0777/Awwwards-mcp): work from pictures and measurements, at more than one screen size.
- [Composio's list of design skills](https://composio.dev/content/top-design-skills), and through it [Impeccable](https://github.com/pbakaus/impeccable): keep "refine" apart from "redesign".
- [Clearleft](https://clearleft.com/posts/20-second-gut-tests) and [Brad Frost](https://bradfrost.com/blog/post/establishing-design-direction/) on the 20-second gut test: show people things, then talk about the best and the worst.
- [Chan and others, 2011](https://edrl.engr.wisc.edu/wp-content/uploads/sites/142/2022/02/2011-jmd-distancecommonness.pdf): examples from far-off fields lead to more original ideas. That's why the skill asks for record sleeves and rooms, and not only websites.

The title is set in Big Shoulders Display by Patric King, under the SIL Open Font License. The quick posters and the big printed objects start from the drawings in [Noto Emoji](https://fonts.google.com/noto/specimen/Noto+Emoji) by Google, under the same licence, and load their typefaces from Google Fonts.

## Licence

[MIT](LICENSE)
