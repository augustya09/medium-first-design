# Email

Newsletters, invitations, announcements, receipts.

## How it's met

- **First as one line in a list:** who it's from, the subject, and a preview. Most emails are only ever that.
- Then in a narrow column on a phone, perhaps in dark mode, perhaps with pictures blocked.
- Between messages from people. Something that reads like a person gets read.

## What only email can do

| It can… | For example |
|---|---|
| **Be answered** | "Reply with your size." No form, no login, and it reaches a person |
| **Be from someone** | A name, a voice, a reason for writing today |
| **Arrive on the right day** | The morning before. The week it's due |
| **Know them** | Their order, their seat, their last visit, in the first line |
| **Be kept and found** | The ticket, the address and the code, in text they can search for in a year |
| **Work as plain text** | It's the one medium where words alone are native |

The signature is often in **the writing and the first line**, not the picture.

## Structure

1. **From, subject, preview.** Design these three first. The subject says what's inside in under about 45 characters, and the preview adds to it. Put the preview in a hidden first line.
2. **The point,** in the first two sentences.
3. **One thing to do.** One button, plus the same link in words.
4. **Anything else,** smaller.
5. **Who sent it, why they got it, how to stop it.** Marketing email needs a real address and an unsubscribe link.

## Numbers

| | |
|---|---|
| Width | 600 to 640px, one column. Two only if they stack |
| Text | 16px or more, line height 1.5 |
| Button | 44px tall, real text on a coloured cell, never a picture |
| Size | HTML under 102 KB, or Gmail cuts it off and hides the unsubscribe link |
| Pictures | `alt` on every one, `width` set, and under half of the area |

**Code it the old way.** The older Outlook for Windows, still supported, draws email with Word's engine.

- Lay out with `<table role="presentation">`, with widths on cells and padding on `<td>`.
- Put styles inline. Keep a `<style>` block for phone and dark mode only.
- No scripts, forms, video, `position`, or web fonts you depend on. Set a good fallback stack: Georgia, Arial, Verdana, Trebuchet MS, Courier New.
- Flexbox, grid, background pictures and rounded corners may vanish. It must look right without them.
- **Dark mode** may flip your colours. Avoid pure white and pure black, give a transparent logo a light outline, and add `<meta name="color-scheme" content="light dark">`.

## Signs it belongs somewhere else

- **It's a web page:** a menu bar, three columns of cards, five buttons.
- **It's a poster:** one big picture holding all the words. With pictures off, it's blank.
- **It's a leaflet:** it isn't from anyone, or to anyone.

## Prove it

- `look --widths 700,390 --no-images`: does it still make sense?
- `look --dark`, and `measure --medium email`.
- Read only the from line, subject and preview. Would you open it?
- Paste the text alone into a plain message. Does it hold up?
- Ask the user to send a test to themselves. You can't see how every mail app draws it, so say so.

## Enhancing one

Rewrite nothing without asking, but suggest a subject and preview. What usually gives the most: one column, one button, live text in place of text in pictures, larger body text, and the point moved to the top. Keep merge tags (`{{first_name}}`), tracking links and the unsubscribe link exactly as they are.
