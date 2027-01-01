# Showcase

Finished work, shown to other people: a project on Behance or Dribbble, a case study, the pictures in an app store, an award entry.

The work is done. This is a new piece, about the work, and it's met in a way the work never is. Most weak ones are the work again, only bigger.

## How it's met

- **As a cover first,** the size of a matchbox, in a wall of other people's covers. Most people go no further.
- **Then in a browser window,** under the site's own bar. What they want first is to see the whole thing at once.
- **One window at a time,** until a window tells them nothing new. Then they leave.
- **By someone who might hire you, someone who might copy you, and the client,** who reads every word.

## What only a showcase can do

| It can… | For example |
|---|---|
| **Show all of it in one sight** | Every screen of an app in one window. Nobody who uses it ever sees that |
| **Put things side by side** | Before and after, day and night, the sketch and the thing |
| **Be louder than the work** | An app has to stay calm for a thousand taps. A board gets one look |
| **Put it in somebody's world** | The phone in a hand, the menu on its table, the sign on its street |
| **Stop time** | The one frame that explains the animation |
| **Say why** | One line about the choice that was hard |

## Structure

**The whole of it first. Then one thing at a time. Then stop.**

- **Cover:** one object, and the name, best of all where the real thing would have its maker's. It's seen without the page, so it isn't board 1 made smaller.
- **Board 1: all of it.** Someone who closes the tab here has seen the work, and knows what it is and who it's for.
- **Three or four more, one thing each.** Choose what's different about the work. Don't give every screen a board.

Each board:

- **Fits one window.** If it has to be scrolled, it's two boards, or it's too big.
- **Has one line,** under eight words, that says what people do with it: "Borrow a ladder by Saturday", not "Item page". No paragraph.
- **Has an arrangement of its own:** a row, a fan, one in a hand, a pile, a grid lying flat. If two boards place the screens alike, change one.
- **Has a colour of its own,** so that the page is a set of posters. Try the page behind them in black, in white and in a colour from the work, and choose by looking.

**The work stays exact.** It's the evidence. Don't redraw a screen, change a word in it, lay grain over it or crop the part that isn't good. Put screens in a device with the right corners. Everything loud happens round them, and `printed.md` has a way of doing that.

**In an app store** the pictures stand in a row, and up to three of them show in the search results. The whole goes across those three.

## Numbers

The first two lines were measured on Behance in December 2026, and the last four come from the sites' own help pages. They change these.

| | |
|---|---|
| A laptop's window | 1440 × 790 of page. A picture is shown 1150 px wide in it. The first one starts 137 px down, under the site's bar |
| A phone | The full width of it, about 390 px |
| A board | 2800 × 1575. It fits that window, and stays sharp on a good screen |
| How many | About five. More than six windows of scrolling is a lot to ask |
| Screens on a board | One phone: a fifth of the board's width. Three: a fifth each, or a little less. Five in a row: a seventh. Seven: a ninth, with one of them bigger |
| The line on a board | Capitals 50 px high or more. Any less, and nobody can read it on a phone |
| Cover, Behance | 808 × 632 at least. Make it 1616 × 1264. It's seen 404, 202 and 115 px wide |
| Dribbble | 1600 px wide or more, and 4:3 if it mustn't be cropped |
| App Store | 1320 × 2868 for the largest iPhones. Up to ten, nothing see-through |
| Google Play | Up to eight for each kind of device, 9:16 or 16:9, 1080 px or more on the short side. Also one wide picture, 1024 × 500 |

## Before it goes public

People read a showcase more closely than anybody reads the app. So read every word on every screen, aloud:

- filler text, test names, prices that can't be right, a date that falls on another weekday, typing mistakes
- anybody's real name, number, face or balance
- other people's logos, photos and music. Is there a right to show them here?
- who did what. Ask before you name somebody. Say which parts AI drew.

**Don't mend these on the boards.** List them, with the screen each one is on, and ask for the corrected screen. A page can be taken down, but not unseen, so nothing goes public without a clear yes from whoever owns the work.

The words go with it in one text file: the title, two sentences, the tags, the tools, and that list.

## Signs it belongs somewhere else

- **It's the app:** screens at full size, one below another. They came to see it, not to use it.
- **It's a slide deck:** a heading and bullets on every board, "The problem", "The process".
- **It's a style guide:** colour circles, an alphabet, "Aa".
- **It's an advert:** store badges, five stars, "Download now".
- **It's anybody's mock-up:** phones floating over a gradient, at an angle nobody holds one.

## Prove it

```bash
python3 <skill folder>/scripts/eye.py boards 1.png 2.png 3.png --cover cover.png --page "#000000" --out <folder>
```

If the boards are a web page, run `eye.py measure` on that first, with `--medium print --size 2800x1575`. It finds words that run off a board.

`boards` measures the pictures against a laptop's window, and draws three sheets:

- `laptop.png`, each board in its window. Give each five seconds. What did it tell you? If two say the same, cut one.
- `phone.png`. Look at it at actual size, and read every line.
- `cover.png`, at the three sizes, on pale, white and dark. What is it, at the smallest?

In the next version, prove that the screens are still where they were: `eye.py same before.png after.png --box 240,420,560,1160`, one box for each.

## Enhancing one

Cut before you add. In a long page, half the boards say what another one said. Shrink what's left until each fits its window, put the whole work on top, and leave one line on each. When the sizes are right, write them down. They're locked now, and only then does it get loud.
