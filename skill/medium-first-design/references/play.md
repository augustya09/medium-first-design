# Pages that open, zoom and play

For a page with an opening, a camera that moves as you scroll, a place to walk round, or a game in it. It goes on top of `media/website.md`: the page still has a job, and this is how the show stays out of its way.

## The job comes first

- **What they came for is one press away, always:** during the opening, halfway down, inside the game.
- **A menu can be a place** (a street of shops, a drawer of tools) if every sign is up from the start, in plain words. The main action is the biggest thing there, and something in the picture should lead to it.
- **Whatever the show says is on the page as text too:** real headings, links and buttons, in the order you'd read them.
- **What will change goes at the top of the file,** in one block: dates, links, prices. Try it with no date, a date next week, one more than a hundred days off, and one that's gone.

## The opening

- **Three and a half seconds at most, once.** It ends on a still picture that says everything by itself.
- **Nothing waits for it.** The button works from the first moment, and nothing passes in front of it.
- **A press on the title plays it again.**
- **It starts the same way every time.** Without this, somebody who refreshes halfway down lands in the middle of the show:

```js
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
scrollTo(0, 0)
```

Only do that on a page that is a show. On a page for reading, let the browser keep their place.

## Scrolling as a camera

- **At the top, the first picture fills the window,** whatever its shape: `Math.max(innerWidth / w, innerHeight / h)`. Look at 4:3 and at a phone, because that's where the edges come into view.
- **One move at a time.** Pull back, then turn, then arrive. Whatever belongs to a later stage (glass, reflections, a frame) is at zero when you start.
- **Follow the scroll with a little weight,** the same on a fast screen as on a slow one:

```js
const dt = Math.min(.1, (now - last) / 1000)            // a page that was asleep mustn't leap
last = now
at += (goal - at) * (1 - Math.exp(-dt * 8))
if (Math.abs(goal - at) < .0005) at = goal              // arrived, so stop drawing until something changes
```

- **Every stop is worth stopping at.** People don't scroll to the points you had in mind.
- **Say that it moves,** in a few words on the first screen: "Scroll, and it fills up".
- **Anything they press is a real button,** laid over the canvas and moved by the same sums as the picture, in the order you'd read them. Give it `inert` while it's out of view.

## A game in it

- **It's a way of getting somewhere, never the only one.** A list of names stays on screen, and pressing one takes you there by itself.
- **Forgive.** Stopping near the door counts. Escape and Back both leave.
- **Arrow keys move the player only while they're playing,** and scroll the page the rest of the time. A phone gets thumb controls.
- **"Like that game"** means the camera, the pace and the feel. Names, characters, logos and artwork stay behind.
- **Keep the rules apart from the drawing,** so you can run them without a browser. Send the player between every pair of places by itself. In one town, 3 trips in 90 got stuck behind a building, and no picture showed it.

## When it can't run

| If | Then |
|---|---|
| They've asked for less motion | The first and last states, and nothing between. Nothing waves, blinks or runs either: check flags, lamps and strips of text as well as the big move |
| There's no 3D | The same picture, flat. A canvas that has had one kind of drawing in it can't be given another, so swap in a new one |
| The machine is slow | Time the frames for a second and lower the sharpness, before you take away anything they can see |
| Scripts don't load | The words, the date and the link are still there |
| Somebody opens the file from a folder | One file with everything inside. End every script you pack into it with a `;` |

A window that's nearly square or taller needs its own arrangement, not a smaller copy of the wide one.

## Prove it

```bash
python3 <skill folder>/scripts/eye.py try <page> --out <folder>
```

It opens the page the way people do, and lists what stopped working: a button with something on top of it, a control the keyboard can't reach, a page that keeps moving for somebody who asked it not to, an empty screen without 3D. Then it saves three sheets for you to judge:

| Sheet | Ask |
|---|---|
| The opening, from 0.2 to 5 seconds, with less motion and without scripts | Does it start at once, and does it end on a picture that says everything? |
| Ten stops on the way down | Is every one worth stopping at? Does anything jump? |
| Seven window shapes | Is the main thing to press in sight in all of them? Does anything run into anything? |

It can't play your game, and it's one browser on one computer. Do the rest by hand: every control in the wrong order, twice, fast. Play to the end and come back. Then say which phones and browsers nobody has tried.

A window that's covered by another one runs at a few frames a second. Bring it to the front before you worry about speed.
