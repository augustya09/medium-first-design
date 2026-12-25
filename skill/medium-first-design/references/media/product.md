# Product

Web apps, dashboards, tools, admin panels, long forms, checkouts.

## How it's met

- By someone with a job to do. Often daily, for hours, among other tabs.
- They learn where things are and stop looking. Their hands know it before their eyes do.
- The content is theirs, changes constantly, and is never as tidy as the mock-up.

Beauty here is **speed, clarity and calm**. A tool that makes someone feel competent is the good design. Ambition shows as precision.

## What only a product can do

| It can… | For example |
|---|---|
| **Show the result as you work** | The preview changes while you drag; the total updates as you type |
| **Be undone** | Do it at once and offer "Undo", in place of "Are you sure?" |
| **Be worked from the keyboard** | `/` to search, arrows through a list, Enter to open, Esc to leave, with the keys shown |
| **Let you handle the thing itself** | Edit the text where it stands. Drag the page, not a "position" field |
| **Know what you did last time** | Open where they left off, last printer selected, columns as they set them |
| **Notice** | "Three of these are late" above the table that proves it |
| **Get out of the way** | Panels that fold, density they can choose |

The signature in a product is usually **the one view where the work happens**, made excellent. Draw the real object there (the sheet of paper, the room, the timeline, the route), rather than describing it in form fields.

> A tool for printing on both sides described the job as "11 pages, 6 sheets, even pages first". Drawn instead as six sheets, fronts and backs, that fill in as each pass prints, the same facts need no explaining.

## Structure

- **One main action per screen.** Everything else is visibly quieter.
- **Frame, list, detail** covers most tools. Don't invent navigation.
- **Use the shape of the data:** things you compare go in a table, things in time on a timeline, things in a place on a map or plan. Cards only for things that are looked at rather than compared.
- **A figure needs a comparison** (against what, since when) and something you can do about it. If it has neither, cut it. For charts, use a chart skill if one is installed.
- **Ask in the order people think,** one idea at a time. Show later choices when they become relevant.
- **A wizard is for rare, risky tasks.** For daily ones, show it all on one screen.

## Every state

List these for each view, then design the ones that can happen:

first time and empty, loading, partly loaded, one item, far too many, long names, no results, invalid input, no permission, offline, failed (with a way to retry), saving, saved, read-only

Empty says what goes here and gives the button that starts it. Loading keeps the layout still. Failed says what happened to their work.

## Numbers

| | |
|---|---|
| Text | 13 to 15px for the interface, 16px in fields on a phone, nothing under 11px |
| Rows | 32 to 40px with a mouse, 44px or more by touch |
| Spacing | Steps of 4px |
| Figures | Lined-up (tabular), right-aligned, same number of decimals, unit in the header |
| Response | Something visible within 100 ms. Over 1 s, show progress. Over 10 s, let them leave |
| Colour | Mostly neutral. One accent for the main action and selection. Red, amber and green only for status, always with a word or shape |

## Where character goes

Tools can have character without decoration: the typeface and its figures, how the main object is drawn, one accent used exactly, the wording of empty and finished states, and how it feels to press things. Not in backgrounds, mascots or gradients.

## Signs it belongs somewhere else

- **It's a landing page:** a hero, a slogan, big padding, and the work below the fold.
- **It's a report:** figures, with nothing you can do about them.
- **It's a brochure of features:** every function shown at the same size.
- **It's a game:** motion between you and the task.

## Prove it

- Do the main task start to finish, by keyboard only, and count the steps before and after.
- After every press, check **where the focus went**. Apps that redraw the page often drop it, and the user starts again from the top.
- When something scrolls into view, check that the header isn't covering it (`scroll-margin-top`).
- Picture every state, not just the first: `eye.py look <page> --out <folder> --do "…"`. The same for `measure`, with `--dark` too.
- Fill it with ugly data: a 60-letter name, zero, 10,000 rows, a missing value, a negative number.
- Look at it at 1280 wide with the browser's own bars. That's the real screen.
- Leave halfway and come back.

## Enhancing one

- **Stay at polish or restyle.** People's hands know where things are. Keep order, names and shortcuts.
- What usually gives the most: one clear main action; one type scale; lined-up figures; fewer boxes inside boxes; proper empty, error and saving states; visible focus.
- Then improve the one view where the work happens.
- Run its tests. Check anything that reads the page's structure (tests, extensions, scripts).
