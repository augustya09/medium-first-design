# Any other medium

Signs, packaging, merch, reports, video titles, big screens, and things not listed anywhere.

## Read it yourself

Answer these before designing. If you don't know one, find out: ask, or look at how good ones are made.

1. **Met:** how far away, for how long, standing or sitting, in what light, just after what?
2. **Order:** what's seen first, second, last? Does anyone control the pace?
3. **Made of:** what's the physical thing? What's its true size, material, number of colours, way of being made?
4. **Only here:** list five things it can do that a screen or a sheet of paper can't. Use one.
5. **Can't:** what will ruin it? Rain, a fold, a seam, a cheap printer, a bad projector, a washing machine?
6. **Around it:** what's beside it? A shelf of rivals, a busy wall, a dark room?
7. **Proof:** how can you check it in something like its real conditions, today?

Then return to step 2 of `SKILL.md`.

## Quick readings

| Medium | How it's met | What only it can do | Watch out for | Prove it |
|---|---|---|---|---|
| **Sign, wayfinding** | Walking, a bit lost, a glance | Be at the exact place of the decision; point | One message each. 3 mm of letter height per metre at the least, 8 mm to be comfortable. Arrows on the side they point to. Same words as the map | Stand where they'd stand. Walk the route |
| **Packaging, label** | On a shelf among rivals, then in the hand, then in a kitchen | Be opened; have a back; be turned round; be reused | Legal text and barcode need fixed room. Curves hide the sides. The front works at two metres | Wrap a printout round the real thing and put it beside rivals |
| **T-shirt, sticker, merch** | On a person, moving, in photos | Say something about whoever wears it | One to three inks, no fine lines, no gradients. A sponsor board isn't a shirt | Would someone wear it who wasn't given it free? |
| **Menu** | Hungry, in dim light, with company | Be passed round; set the mood; change daily | Group by how people order. Prices next to the dish, not in a column to compare. 10 pt at least | Read it at arm's length by candlelight |
| **Report, long PDF** | Skimmed for the answer, then searched, then quoted | Be cited; hold evidence beside the claim | Summary on page one. Headings that state findings. Page numbers, contents, sources. 10 to 11 pt, 60 to 70 characters a line | Read only headings, captions and first sentences |
| **Certificate, invitation** | Opened once, then kept or framed | Be a keepsake with a name on it | The name is the largest thing. Room for signatures. Paper matters more than ornament | Print one and sign it |
| **Business card** | Handed over in two seconds, found in a drawer in a year | Pass from hand to hand; have two sides | 85 × 55 mm (89 × 51 in the US). Name, what you do, one way to reach you. 7 pt at least | Print at full size, hand it to someone, ask what you do |
| **Video, titles, reel** | Sound off at first, on a phone, over by the time you decide | Time: order, pace, holding back, the cut | First second carries it. Text stays up long enough to read twice. Keep to the middle 80% | Watch it muted, then listen without looking |
| **Stage or event screen** | From far off, in the dark, behind a person | Be architecture and light; react live | Black is invisible, so it has no edge. White blinds people. Know the pixel size and the gaps between panels | View at 10% size across a dark room |
| **Lobby or shop screen** | In passing, on a loop, nobody waits | Change with the hour | Every frame makes sense alone. Hold each for 8 s or more. No small text | Look up at it for two seconds at a random moment |

## Building it

HTML and SVG will do for most flat things. Set the real size in millimetres or the real pixel size, mark each face with `data-canvas`, and use `eye.py look --size`. For anything folded, wrapped or cut, also make a plain drawing with fold and cut lines on it, and say what the printer or maker needs to confirm.
