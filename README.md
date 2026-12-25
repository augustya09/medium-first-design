# medium-first-design

A design skill for Claude that starts from the **medium**, then the subject, and only then the style. It makes new pieces, and it improves ones that already exist without losing a word, a link or a form field.

![Before and after: the same website, same facts](examples/website-before-after.png)

## Use it

Just ask:

- "Enhance this website" (in the site's folder, or with a link)
- "Design a poster for our open day"
- "This dashboard looks generic. Make it better, but don't move things"
- "Turn this page into a carousel and an email"

It covers websites, products and dashboards, phone apps, print, social, slides, email, and a worksheet for anything else.

## Install

**Claude Code**

```bash
git clone https://github.com/augustya09/medium-first-design.git
mkdir -p ~/.claude/skills
cp -R medium-first-design/skill/medium-first-design ~/.claude/skills/
```

**claude.ai:** download [`dist/medium-first-design.zip`](dist/medium-first-design.zip) and upload it in Settings, under Skills.

The checking tool needs Python 3.8+ and Chrome, Chromium, Edge or Brave. It installs nothing. Without a browser the skill still works, but Claude can't see its own work, so the results are weaker.

## What's inside

| | |
|---|---|
| `SKILL.md` | Seven steps: read the medium, read the subject, find one idea, set the system, build, look and fix, hand over |
| `references/enhance.md` | How to improve something people already use: protect, diagnose, choose how far to go, prove nothing was lost |
| `references/media/` | One guide for each medium: how it's met, what only it can do, numbers, how to prove it |
| `references/craft.md` | Type, colour, space, pictures, motion, words, and the default looks to avoid |
| `scripts/eye.py` | Takes the pictures, measures, compares before with after, and checks that nothing went missing |

## Examples

One idea, carried into a poster, a carousel, slides and an email:

![A poster, a three-part carousel, two slides and an email for the same piano workshop](examples/one-idea-four-media.png)

The pages behind the pictures are in `tests/sites/`. Halden & Daughter is a made-up piano workshop.

## Not tried yet

The phone app guide and the one for signs and packaging haven't been used on a real piece, and the skill hasn't been run on claude.ai. If you try either, please open an issue and say how it went.

## Test it

```bash
python3 -m unittest discover -s tests
```

About four minutes. It drives a real Chrome.

## Package it

```bash
bash tools/package.sh
```

## Credits

Three things were studied before writing this. The ideas below shaped it; no text or code was copied.

- [Owl-Listener/designer-skills](https://github.com/Owl-Listener/designer-skills) (MIT): judging a design one aspect at a time, and comparing concepts that really differ.
- [INSANE0777/Awwwards-mcp](https://github.com/INSANE0777/Awwwards-mcp) (MIT): working from pictures and measurements, at more than one screen size.
- [Composio's list of design skills](https://composio.dev/content/top-design-skills), and through it [Impeccable](https://github.com/pbakaus/impeccable) (Apache-2.0): keeping "refine" apart from "redesign".

## Licence

[MIT](LICENSE)
