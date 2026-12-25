# Phone app

iOS and Android screens, as mock-ups or as native code.

## How it's met

- In one hand, in bursts of 3 to 60 seconds, interrupted, sometimes in sunlight or on a bus.
- Often opened by a notification, straight into the middle.
- Between other apps. The system has already taught people how things move, go back and close.

## What only a phone app can do

| It can… | For example |
|---|---|
| **Be on the lock screen** | The one fact they'd open the app for, in a widget or live status |
| **Use the camera, place and motion** | Point it at the thing instead of typing the thing |
| **Be felt** | A tick as a dial passes each step; a firm tap on success |
| **Be flicked, pulled, held** | The gesture matches the object: tear, stamp, slide, stack |
| **Arrive** | One useful notification at the right moment, that can be answered in place |
| **Work with no signal** | Tickets, maps and notes that are simply there |
| **Know it's you** | A face or fingerprint in place of a form |

A gesture is a shortcut. There's always a visible way to do the same thing.

## Follow the platform

Break these only for the signature.

| | iOS | Android |
|---|---|---|
| Going back | Swipe from the left edge; top-left button | System back, from either edge |
| Main sections | Tab bar at the bottom, 3 to 5, with labels | Navigation bar at the bottom, 3 to 5, with labels |
| Main action | A button in the content or the bar | Often a floating button, bottom right |
| Choices and confirmation | Sheets and menus | Bottom sheets and dialogs |
| Type | SF Pro, with Dynamic Type | Roboto or the brand's, sized in `sp` |
| Smallest target | 44 × 44 pt | 48 × 48 dp |

**A character of its own:** type in headings, colour, how the main object is drawn, icons, sound and touch. Keep the system's navigation, text fields, keyboards and share sheet.

## Structure

- **The main action sits in the bottom third,** where the thumb is. The top is for reading.
- **One job per screen.** If it needs a tour, it's doing too much.
- **Start doing before signing up.** Ask for an account, and for each permission, at the moment it's needed, with the reason.
- **Cover:** first run, empty, loading, offline, failed, long text, the keyboard open.

## Numbers

| | |
|---|---|
| Mock-up size | 390 × 844. Check 360 × 800 and 430 × 932 |
| Safe areas | About 59 at the top and 34 at the bottom on iPhones without a home button |
| Text | 17 body, 34 large title, nothing under 11 |
| Side margins | 16 to 20 |
| Large text | At 200% nothing is cut off; rows grow |

**As an HTML mock-up:** one `<section>` per screen at 390 × 844 in a row, linked so the user can click through. Give real screens, not one hero screen. For native code, use the project's own framework and the system's components.

## Signs it belongs somewhere else

- **It's a website:** a menu icon, a footer, hover effects, underlined links.
- **It's a dashboard:** four charts at a size nobody can read.
- **It's a poster:** a beautiful first screen, and the task is three taps away.

## Prove it

- `measure --medium phone`, then look at the screens at real size, about 7 cm wide.
- Hold a thumb over the bottom right corner. What can you reach? What does it cover?
- Do the main task with the keyboard open and the text at its largest.
- Describe it in black and white: could someone still use it?

## Enhancing one

Keep the tabs, their order and their names. Improve the screen people open most. What usually gives the most: a larger main action lower down, one type scale from the system's styles, fewer borders, real empty states, and touch feedback.
