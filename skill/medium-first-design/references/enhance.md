# Enhancing something that exists

Somebody already uses this. It has working links, search rankings, a brand and habits built around it. A better-looking version that loses any of those is worse.

The promise to keep: **same facts, same functions, better design, and proof of all three.**

**For more than a tidy-up, start with `taste.md`.** Ask for their pictures before you begin, and ask the questions after step 3, when you know what's wrong. Their taste changes how it feels, never what it says or does.

## 1. Protect

Do this before you change anything.

1. **Find the source.**
   - *A project folder:* work in its own stack and conventions. Edit the real components, styles and tokens. Don't add a framework, a font service or a dependency it doesn't already have, unless the user agrees. If it works offline or promises privacy, loading fonts from another server breaks that promise: find the character somewhere else.
   - *Only a URL:* you can't edit it. Build the new version as a separate page from the live content, and say it's a proposal.
   - *Only a picture:* rebuild it, and list any text you couldn't read.
2. **Keep the original.** Work on a branch if it's a git project, or on a copy beside it. Never overwrite the only version.
3. **Take the "before":**
   ```bash
   python3 <skill folder>/scripts/eye.py look <page> --out before
   python3 <skill folder>/scripts/eye.py measure <page> --medium website
   python3 <skill folder>/scripts/eye.py keep save <page> keep.json
   ```
   `keep` records every piece of text, link, form field, tracking attribute, image, id and search tag. Save one file per page. In an app, save one per state as well, using `--do` to get there.
4. **Run what the project already has:** its build, its tests, its linter. Note what fails before you touch it.

If the site has several pages, do this for each type of page (home, listing, detail, form), then design those types.

## 2. Understand

Open the pictures. Write four lines:

- **For:** who comes here, and the one thing they came to do.
- **Good already:** two or three things worth keeping. There always are some: a colour people know, a good sentence, a clear order. Name them so you don't sand them off.
- **Brand:** what's fixed (logo, brand colour, name, tone) and what's only there by default (a framework's blue, the theme's font).
- **Medium:** the three lines from step 1 of `SKILL.md`. Is this page using anything only its medium can do?

## 3. Diagnose

List the **five problems that matter most**, worst first, in this order of importance:

1. **People fail:** can't find it, can't read it, can't tap it, don't know what to do.
2. **The order is wrong:** what matters most isn't what you see first.
3. **It ignores its medium:** it could be a PDF.
4. **It could be anyone's:** the default looks, with no reason for them.
5. **The finish is loose:** uneven spacing, five greys, seven text sizes, missing states.

Each one gets evidence and a cause, not an adjective:

> ✗ "The hero feels weak and generic."
> ✓ "The first screen spends 540px on a gradient and a slogan. What they do and where they do it is in 19px type at 3.3:1 contrast. Cause: a template hero with the facts poured in."

## 4. Choose how far to go

Use their words. Say which depth you picked, in one line, before you start.

| Depth | They said | You change | You don't touch |
|---|---|---|---|
| **Polish** | "clean up", "fix", "tidy", "polish" | Type sizes, spacing, contrast, alignment, states, phone layout | Layout, colours, fonts, wording |
| **Restyle** | "enhance", "improve", "make it look better", "modernise", or nothing specific | All of polish, plus type, colour, the shape of each section, and **one signature** | Section order, pages, functions, facts |
| **Rethink** | "redesign", "revamp", "start over", "make it stand out", "award-winning" | All of restyle, plus the order, the structure and how people interact with it | Facts, functions, URLs, the brand's fixed parts |

- **Restyle is the usual answer.** Polish alone won't be noticed by someone who asked for "better". A rethink nobody asked for throws away what people know.
- **A product people use every day** stays at polish or restyle. Moving a button costs every user something. Go further only if they ask.
- If the diagnosis calls for more than the depth allows (a restyle won't help because the order is wrong), do the depth they asked for and offer the next one at hand-over.

## 5. Change, in this order

Each layer rests on the one before. Take pictures after each.

1. **Reading.** Text sizes, line length, line height, contrast. This is the largest gain for the least risk.
2. **Order and space.** What comes first, what belongs together. Tighten inside groups and open up between them. Remove boxes that spacing makes unnecessary.
3. **Shape.** Give each section the form its content has: prices as a price list, steps as a line, one great quote at full size. This is what ends the "row of cards" look.
4. **Type and colour.** The new system, set in one place as tokens, replacing the scattered values.
5. **States.** Hover, focus, pressed, disabled, empty, error, loading, sent.
6. **The signature.** One idea from step 3 of `SKILL.md`, built from what this site already is.
7. **Motion.** Last, and only where it explains something.

**While you work:**

- **Text stays as written.** Moving it and re-breaking lines is fine. So is adding labels a form needs. To suggest better wording, put it in the hand-over as a suggestion.
  - *Exception:* template filler that says nothing ("Our Simple Process", "Learn More") can be replaced with a plain description. List every such change and pass it to `keep check` with `--allow`.
- **Leave alone:** URLs, form names and actions, hidden fields, ids and classes that scripts use, `data-` tracking, analytics, search tags, alt text (unless it's missing), and accessibility attributes.
- **Repair as you go:** missing labels, focus styles, alt text, page language. These were bugs.
- **Don't invent proof.** No new testimonials, numbers, logos or claims to fill a nicer layout. If the layout needs content that doesn't exist, the layout is wrong.
- **In a component project,** change the shared component once, not each place it's used. Check the other pages that use it.

| Stack | Where the change goes |
|---|---|
| Plain HTML and CSS | Variables at the top of the stylesheet; edit markup only where the shape changes |
| Tailwind | The theme config or `@theme` first, then classes. No arbitrary values where a token would do |
| React, Vue, Svelte | Shared components and the token file. Keep props and exports as they are |
| WordPress, Shopify, Webflow | A child theme, theme settings or custom CSS. Never the parent theme or core files |
| Bootstrap, Material and other kits | The kit's own variables first. Overriding class by class makes the next change harder |

## 6. Prove it

```bash
python3 <skill folder>/scripts/eye.py keep check keep.json <new page>
python3 <skill folder>/scripts/eye.py measure <new page> --medium website
python3 <skill folder>/scripts/eye.py look <new page> --out after
python3 <skill folder>/scripts/eye.py compare before after --out before-after.png
```

- **`keep check` must say nothing is lost.** Each LOST line is either put back or was changed on purpose and allowed by name. Read the "New words" list too: every line is interface wording or has a source.
- **Run the project's build and tests again.** Then use both versions the same way: menu, form with good and bad input, anything that opens or filters, and the main task by keyboard. Doing it to the old one too shows which faults were already there. Fix those if they're small, and report them either way.
- **Open the before and after side by side** and answer honestly: is it easier to use, or only newer? What got worse (slower, longer, less familiar)? If anything did, fix it or say so.
- Then run the five tests in `SKILL.md`.

## 7. Hand over

1. **The before/after picture.**
2. **Depth,** and the idea in one sentence.
3. **What changed and why:** the five problems, each with what fixed it.
4. **What didn't change:** "all text, 11 links and the booking form are the same", backed by `keep check`. List any wording you replaced.
5. **What to check:** things you couldn't test (the live form, real data, other browsers).
6. **How to go back,** and **three next moves**, numbered.

If they'll keep building on it, offer a one-page `DESIGN.md`: the idea, the tokens, the rules of the signature, and what not to do. Then the next page matches.
