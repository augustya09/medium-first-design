# Print

Posters, flyers, notices, menus, brochures, programmes.

## How it's met

A poster is read three times, and most people only do the first:

| From | Time | It must give them |
|---|---|---|
| **Across the street or hall,** 3 m or more | 1 to 2 s | One picture or one word that makes them look again |
| **Walking up,** about 1 m | 5 s | What it is, when, where |
| **Standing at it,** arm's length | 30 s | Details, price, link |

It competes with whatever else is on that wall. It can't be clicked, scrolled or corrected. A flyer or menu is held, folded, passed on, and spilled on.

## What only print can do

| It can… | For example |
|---|---|
| **Be the real size** | The object at 1:1. A door as big as a door, across four sheets |
| **Use the paper** | Unprinted paper as a colour; brown, newsprint or coloured stock; one ink on it |
| **Be cut, folded, torn, punched** | Tabs that are the ticket. A fold that hides the answer |
| **Belong to its spot** | Written for the lift, the queue, the back of a door, the lamp post |
| **Repeat** | Ten in a row that make one picture |
| **Hold fine detail** | Something that rewards coming close, sharper than any screen |
| **Stay** | On the fridge or in a pocket. Make it worth keeping |

## Structure

- **One thing dominates:** at least half the area, or type so large that it is the picture. If you can't say which thing, there isn't one.
- **Three sizes of text,** one for each distance, clearly different: about 10 : 3 : 1.
- **The facts sit together** in one block, once: what, when, where, how much, how. Write the day as well as the date.
- **Let something bleed** off the edge, or leave a real margin. Halfway looks like a mistake.
- **Not everything needs to be on it.** Leave out what they can find at the link.

## Numbers

| | |
|---|---|
| Letter height | At the least 3 mm for each metre of distance; 8 mm is comfortable. So 25 mm for a headline read at 3 m |
| Smallest text | 8 pt in the hand, 14 pt on a wall |
| Bleed | 3 mm on every side for a print shop. Keep text 5 mm or more inside the cut (10 mm on a poster) |
| Pictures | 300 dpi at final size; 150 is enough for a large poster |
| Colour | Bright greens, oranges and violets go dull in CMYK. Avoid relying on glow. Ask for a proof |
| QR code | At least a tenth of the scanning distance, and never under 20 mm. Dark on light, with four modules of clear space, and the web address in words beside it |

**Building it in HTML:** set the page in millimetres, with `@page { size: 297mm 420mm; margin: 0 }`, and one element at that size with `data-canvas`. Keep type and drawings as vectors. Export with the browser's Print to PDF, background graphics on, then check that the PDF has one page at the right size. For a print shop, make the page 6 mm larger both ways and extend the background into it. Say that the colours are RGB and the shop will convert them.

## Signs it belongs somewhere else

- **It's a web page:** a button, "click here", rounded cards, a top bar with a logo and links.
- **It's an Instagram post:** four words, a mood, and no address.
- **It's a document:** paragraphs at one size.
- **It's a sponsor sheet:** the logos are the most colourful thing on it.

## Prove it

- `look --size 1191x1684` (A3), then open the small copy. At 110px wide, is there still one clear thing, and do you know what kind of event it is?
- `measure --medium print`, then look at the full-size picture: does any type cross a drawing by accident?
- Print it on plain paper at 100%, or the top half across two sheets. Pin it up and walk away.
- Read out only the facts block. Is anything missing: the day, the place, the price, who it's from?
- Scan the QR code from the printed sheet.

## Enhancing one

Keep the facts exactly and the brand's marks. What usually gives the most: choose one thing and make it three times larger; put scattered facts into one block; cut the fonts to one or two; delete decoration; shrink the logos to one quiet row.
