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

**claude.ai.** [Download the ZIP](https://github.com/augustya09/medium-first-design/raw/main/dist/medium-first-design.zip). In Settings, under Capabilities, turn on **Code execution and file creation**. Then open [Plugins](https://claude.ai/plugins), choose **Add**, then **Upload plugin**, and pick the ZIP. If your sidebar says Customize instead, [Claude's help page](https://support.claude.com/en/articles/12512180-use-skills-in-claude) has the steps.

Claude checks its own work by taking pictures of it. For that it needs Python 3.8 or newer, and Chrome, Edge, Brave or Chromium. Nothing else gets installed. Without them the skill still works, but the results are weaker. For Figma files, connect Figma to Claude first.

## Ask for something

| Say | And Claude |
|---|---|
| "Make a website for our night market" | asks for pictures you love, then designs and builds it |
| "Enhance this site, but don't move anything" | fixes what's hard to read, and checks that nothing went missing |
| "Turn this page into a poster and an email" | keeps the idea, and rebuilds it for each one |
| "Make it in Figma, and make it wild" | builds a file with a phone version and a prototype you can click |
| "Just go" | skips the questions |

It covers websites, apps and dashboards, phone screens, print, social posts, slides, email, and anything else people look at.

## It asks first, then gets on with it

Before anything bigger than a tidy-up, Claude stops twice.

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

### One idea in four media

The poster shows the strings at actual size. The carousel sends you looking for the flat one. The slides show the wobble you'd hear. The email is a yearly reminder that you can just reply to.

![A tall golden poster headed Actual size, three carousel cards with piano strings running across them, two slides with sound waves, and a short email](examples/one-idea.webp)

### Something nobody's seen before

Ask for wild, and Claude works from [a harder brief](skill/medium-first-design/references/wild.md). It turns on one sentence:

> **On this page, \_\_\_\_ decides \_\_\_\_.**

A bakery's oven decides what's big. A river decides which way you can go. Here, the sun decides where the words go, and scrolling is one day:

![Six screens and a phone from one website, from half past seven in the morning until night. Stone letters are seen from above, and the text sits in their shadows](examples/samrat-yantra/one-day.jpg)

That's a Figma file, with a phone version, a prototype and notes for the developer. There are no stock photos in it, and nothing came from an image generator. The skill carries tools that work out how things grow, crack, sag and swing, and then light them with a real sun:

![Ten square pictures under one low sun: sunflower seeds, an island in layers, sand on a singing plate, cracked mud, iron filings round a magnet, a branching river, sagging flags, a record, the moon through a month, and denim](examples/laws/sheet.jpg)

The piano workshop is made up. The sundial page is an unofficial concept, and has no connection to the monument.

## What's inside

<details>
<summary>Every file, and what it's for</summary>
<br>

Everything is in [`skill/medium-first-design`](skill/medium-first-design). Claude opens each guide only when a job needs it.

| File | What it's for |
|---|---|
| [`SKILL.md`](skill/medium-first-design/SKILL.md) | The method: your taste, then seven steps from reading the medium to handing over |
| [`references/taste.md`](skill/medium-first-design/references/taste.md) | The opening: what to ask for, how to read a picture, what makes a question worth asking |
| [`references/enhance.md`](skill/medium-first-design/references/enhance.md) | Improving something people already use, and proving nothing was lost |
| [`references/media/`](skill/medium-first-design/references/media) | One guide for each medium: how it's met, what only it can do, sizes, how to test it |
| [`references/craft.md`](skill/medium-first-design/references/craft.md) | Type, colour, space, pictures, motion, words, and the default looks to avoid |
| [`references/wild.md`](skill/medium-first-design/references/wild.md) | The harder brief: twelve lines, how to follow each one, and how to score the result honestly |
| [`references/figma.md`](skill/medium-first-design/references/figma.md) | Figma as a studio: how to lay out the file, seven tricks, prototypes, checking |
| [`scripts/eye.py`](skill/medium-first-design/scripts/eye.py) | Takes pictures of a page, measures it, compares before with after, and checks that nothing went missing |
| [`scripts/laws.js`](skill/medium-first-design/scripts/laws.js) and [`draw.js`](skill/medium-first-design/scripts/draw.js) | Growth, sound, gravity, wind, weaving, the moon and more, as exact shapes |
| [`scripts/relief.py`](skill/medium-first-design/scripts/relief.py) | Gives those shapes a height and photographs them under a real sun. It lit the title of this page |
| [`scripts/figma-check.js`](skill/medium-first-design/scripts/figma-check.js) | Measures a Figma design: contrast over pictures, cut-off text, small buttons |

</details>

## What hasn't been tried

- The opening, with the pictures and questions, is new. Nobody has sent it real pictures yet.
- The Figma and wild guides have made one piece, the sundial, in the same session that wrote them.
- The guides for phone apps, signs and packaging haven't been used on a real job.
- The skill hasn't been run on claude.ai.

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

The title is set in Big Shoulders Display by Patric King, under the SIL Open Font License.

## Licence

[MIT](LICENSE)
