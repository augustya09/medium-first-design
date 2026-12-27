# Website

Landing pages, portfolios, shops, event and company sites, blogs.

## How it's met

- From a link or a search, with a question already in mind. Usually on a phone, often one-handed.
- The first screen gets a few seconds. Then they scroll, skim headings, and stop where something concerns them.
- They can leave at any point, and may land on a page that isn't the home page.

## What only a website can do

Pick one for the signature. It should do the page's main job, not sit beside it.

| It can… | For example | Built with |
|---|---|---|
| **Answer** | Type a postcode, date or size and get their result, not a general claim | A form that updates the page; URL parameters so the answer can be shared |
| **Be tried** | Play the instrument, turn the object, mix the paint, before buying anything | Pointer and keyboard events, Web Audio, canvas, SVG |
| **Use scrolling as a control** | Scroll through a day, a depth, a build, a price range, or pull a camera back (`play.md`) | `position: sticky`; `animation-timeline: scroll()` or `view()`, inside `@supports` |
| **Be somewhere** | A street, a workshop, a shelf, where the signs are the menu | Canvas or CSS 3D, with real buttons on top (`play.md`) |
| **Know the moment** | Open now or closed, today's menu, what's in season, next departure | `Date`, their real hours, `Intl` for formats |
| **Hold everything** | A whole catalogue you can search, sort and compare on one page | Good HTML tables, filters, `<details>` |
| **Remember** | Where they were, what they picked | `localStorage`, the URL |
| **Connect** | An item in a list grows into its own page | View Transitions, with plain links underneath |
| **Reshape itself** | A real phone version, not a stack of the desktop one | Container queries, `:has()`, a different layout |
| **Be heard** | A before and after you can listen to | Web Audio. Only on a press, never by itself |

**The page must work without the signature:** with no script, on a slow phone, by keyboard, with less motion.

## The first screen

It answers three things without scrolling, on a phone too: **what is this, is it for me, what do I do next?** Plain words do that better than a slogan. The signature starts here.

Then show a little of what comes next at the bottom edge, so people know to scroll.

## Give each part the shape of its content

This is what ends the "row of cards" look. Ask what kind of content it is, then use its natural form:

| Content | Its natural form | Not |
|---|---|---|
| Prices | A price list: name, what's included, figure, aligned in columns | Three cards with one "popular" |
| Services that differ in size | A list in order of size, where the biggest takes the most room | Three equal boxes with icons |
| Steps | A line you follow, with time or place marked on it | 01 / 02 / 03 cards |
| Comparison | A table | Two cards |
| One strong quote | One quote, large, with the person's name | Three small ones with stars |
| Several quotes | Placed beside the thing each one is about | A carousel |
| Many similar things | An index you can scan and filter | An endless grid |
| Questions | Questions with answers that open, or just the answers in running text | A separate page |
| Facts and figures | In the sentence they support, or drawn to scale | A stats row |
| Hours, address, contact | Text that can be copied, in full, on every page | Icons in the footer |
| People | Named, with what each one does | A grid of circles |

Two neighbouring parts shouldn't have the same silhouette, unless they're the same kind of thing.

## Numbers

| | |
|---|---|
| Design at | 390 wide first, then 1440. Check 320, 768 and 1920 |
| Body text | 16 to 20px. Nothing under 12px |
| Largest heading | 40 to 64px on a phone, 72 to 200px on desktop: `clamp()` between them |
| Things to press | 44px tall on a phone. 24px is the minimum |
| Form fields | 16px text or larger, or iPhones zoom in. A visible label on every field |
| Speed | Main content in 2.5 s, response to a press in 200 ms, nothing jumping about |
| Pictures | Set `width` and `height`; modern formats; `loading="lazy"` below the first screen, never on it |
| Fonts | One or two families, only the weights used, `font-display: swap` |

## Signs it belongs somewhere else

- **It's a brochure:** nothing would be lost as a PDF.
- **It's a poster with a scroll bar:** one great first screen, then nothing with the same care.
- **It's a slide deck:** every section fills the screen with a centred phrase.
- **It's an app:** panels, badges and dashboards on a page meant to be read.
- **It's a film:** you wait for it.

## Prove it

- Pictures at 1440 and 390. Look at the phone first.
- Tab through the whole page. You can always see where you are, in a sensible order.
- Turn scripts off, or break one. The content is still there.
- Refresh halfway down. It opens where it should.
- `look --still`: with less motion, everything is visible.
- If anything moves, opens or plays, run `eye.py try`. It does the last four of these for you, and opens the page in seven window shapes. `play.md` says how to read what it saves.
- Try the signature the wrong way: quickly, twice, with nonsense typed in, by thumb.
- Work it by keyboard from one end to the other **and back**. Snapping and dragging often trap the arrow keys, and no picture shows it.
- Read only the headings, aloud.

## Enhancing one

What usually gives the most, roughly in this order:

1. Move the facts (what, where, for whom, price) up, and make them big enough to read.
2. Replace the rows of cards with the shapes in the table above.
3. Left-align everything that's read.
4. Cut the text sizes to six and the greys to two.
5. Put labels on the form and a clear state after sending.
6. Turn one thing the page describes into something the visitor can do.
