# Quick posters

One event, three posters, about ten minutes. You find the ideas and write three short recipes. `scripts/poster.py` does the drawing: it sculpts the picture, prints it, and fits every line of type round whatever shape it turns out to be. There are no layouts to pick from, so what's new each time is the idea. That's your whole job.

It fits a story, a feed post or an A3 poster with a title, up to three facts, a link and a name. **Go full instead** for a carousel, more words than that, a Figma file, strict brand rules, or the piece everyone will judge them by.

## 1. One message

Ask for everything at once, in your own words, then don't ask again. Leave out what they've already told you. If they said "just go", or nobody's there to answer, skip this and guess.

> **Quick or full?** Quick is three different posters in about ten minutes. Full is one built by hand from your pictures, in half an hour or more. Say "full" if this is the one that matters most.
>
> 1. **The words:** what it's called, the day, time and place, a link, who it's from. And what happens there, so I get it right.
> 2. **Where it goes:** a story, a feed post, or a printed A3?
> 3. **One to three pictures you love,** of anything. They set the mood. Send a logo or a photo too, if one has to be on it.
> 4. **Someone walks past it. They** a. laugh, b. stop dead, c. feel the bass, d. come closer to check what it is.
> 5. **You'd rather own** a. a comic, b. a chrome car badge, c. a gig poster, d. an arcade machine, e. a stone statue.
> 6. **How strange?** a. A normal thing, drawn well. b. One thing wrong with it. c. As strange as it gets.

Open every picture they send. Take the mood and the colours, never what's in them.

## 2. The recipes

**Write three poster recipes.** A page draws them, so there's no code, no layout and no image prompt to write. You choose the idea, the picture and how it's printed.

**1. Ten things.** List ten things from this event's world that you could pick up, point at or be bitten by: tools, animals, food, body parts, machines. "A stapler" belongs on the list. "Teamwork" doesn't.

**2. Three ideas.** Each poster has one thing on it, and it's strange that it's there or strange what it's doing. "A cactus holds four balloons and nothing pops", for a talk on staying calm. A friend should be able to repeat it in one sentence. Use three different things, and make at least one poster by joining two that never meet. If they asked for a normal thing drawn well, join nothing: the surprise is which thing you chose.

Every AI reaches first for 🚀 💡 🎨 ✨ 🔥 ⭐ 🎉 💻 🎯. Go past those nine to the thing only this event would pick. The cactus is taken.

**3. The recipe.** One line for each part:

- "picture": one emoji, "🦂". Or two joined, {"emoji": "🌵", "with": "🎈", "where": "tips", "count": 4}, where "where" is tips, middle, top, bottom, left or right. What's joined on is drawn small, so keep it simple. Or one to three huge letters or numbers, {"letters": "5K"}.
- "draw", how it's printed:
  - "carved": black and white grain, like stone lit from one side. Bodies, hands, animals, teeth.
  - "banknote": engraved in fine lines that bend over it, like the head on a banknote. Faces, statues, old things, anything pompous.
  - "chrome": polished metal. Lips, tools, instruments, letters.
  - "pop": comic-book ink with fat outlines. Food, clothes, jokes, everyday things.
  - "dots": rings of glowing dots, best on dark paper. Night, music, space.
  - "lines": one set of lines bending over it. Animals, hands, letters.
  - "blocks": big pixels that stick out. Games, code, old computers.
  - "words": built out of the title itself. Anything with a simple outline.
- "words", how the type meets it:
  - "grip": two huge lines hold it from above and below. Round or wide things.
  - "beside": the type runs down to its edge. Tall or thin things.
  - "behind": it stands in front of the title. Things that reach up: hands, bottles, plants.
  - "inside": every word is printed on it. Only things with one big plain face: 🦷 👕 🥚 🎈 🫙.
  - "burst": the title explodes out of it. Round things and short titles.
- "ground": "plain", "rays", "stripes", "echo" (its outline again and again), "sun" (a disc behind it), "giant" (its own huge shadow) or "fade" (dots from the edges).
- "font": one fat typeface from Google Fonts that suits the thing. For example Anybody, Archivo, Anton, Bowlby One, Dela Gothic One, Rubik, Unbounded, Alfa Slab One, Titan One, Bungee, Bagel Fat One, Big Shoulders, Bricolage Grotesque, Pixelify Sans, Rozha One.
- "inks": "paper" is the loud colour that fills the sheet, taken from a real thing. "dark" is nearly black, "light" is nearly white, and "spot" is a second loud colour that argues with the paper.

Let what they'd rather own choose how one of them is drawn: a comic is "pop", a car badge is "chrome", an arcade machine is "blocks", a statue is "carved", a gig poster is "dots" or "lines".

The three posters share nothing: three pictures, three ways to draw, three ways to set the words, three fonts, and three papers nobody would mix up, such as one hot, one cold and one very dark or very pale.

**4. Your answer.** One sentence for each idea. Then one code block, and nothing after it:

{"posters": [
  {"idea": "A cactus holds four balloons and nothing pops", "picture": {"emoji": "🌵", "with": "🎈", "where": "tips", "count": 4}, "draw": "carved", "words": "behind", "ground": "sun", "font": "Bowlby One", "inks": {"paper": "#ff7a45", "dark": "#1c0f0a", "light": "#fff6e6", "spot": "#00a08a"}},
  {second poster},
  {third poster}
]}

Leave the event's words, dates and links out of the recipes. The page already has them.

## 3. Draw them

Put their facts and your recipes in one file. The day, time, place and link go in exactly as they gave them, and only what they gave.

```json
{"facts": {"title": "Staying calm", "lines": ["WED 14 JAN", "6 PM", "ROOM 12"], "link": "example.com/calm", "from": "Counselling unit"},
 "posters": [ … ]}
```

```bash
python3 <skill folder>/scripts/poster.py answer.json --out <folder> --sheet story,post
```

The sheets are `story`, `post` and `a3`. It saves each poster as a PNG, `all.jpg` with all of them side by side, and `posters.html`, a page where they can change anything by hand. It also keeps the three apart, remembers what it made for other events, and prints a line when it had to change something.

**A few more things a recipe can hold:**

| | |
|---|---|
| Their photo | `"photo": "dog.jpg"` in the facts, and `"picture": {"photo": "mine"}` in a recipe. A plain background comes off by itself. Add `"shape": "❤️"` to cut it to any outline. Best as "pop", "lines" or "dots" |
| Their logo | `"logo": "logo.png"` in the facts |
| A drawing of your own | `"picture": "kettle.svg"`. Black lines, white inside, and any one colour in it becomes the second colour. Keep it to things with simple outlines |
| Something with no emoji | A drawing, or type it in dots: `"picture": {"pixels": [".##.", "#oo#", "#**#", ".##."]}`, where `#` is dark, `o` light, `*` the second colour and `.` nothing. Draw it as "blocks" |
| Where a long title breaks | `"title": ["PHOTO", "WALK"]` |
| The other side, with "beside" | `"side": "left"` |

**No terminal or no browser?** Give them `scripts/poster.html`. It asks these same questions, hands them a message for any AI chat, and draws the answer on their own computer.

## 4. Look once, fix once

Open `all.jpg`, then each poster at full size.

| You see | Do this |
|---|---|
| You can't tell what the thing is in one second | Pick one with a plainer outline, or draw it "carved" or "pop" |
| What's joined on is a muddle | Use fewer, `"count": 3`, or one in the middle |
| It could be for any event | Change the picture, not the colours. Go back to your ten things |
| Two of them look like brothers | New picture and new paper for one of them |
| The words are hard to read | Another way to set them. "beside" and "behind" read fastest |

Change the recipes, draw again, and stop.

## 5. Hand over

Send the three pictures and `posters.html`. Then four short things: the idea of each poster in one sentence, which one you'd post and why, what to check (the date, the link, the right to use a photo or a logo), and that you'll do a round of changes. Make those in the recipes. If they ask for something a recipe can't hold, build that poster in full, from step 4 of `SKILL.md`.
