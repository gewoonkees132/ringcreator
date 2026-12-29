# Build plan: a depth beside the width

Written on 29 December 2026, right after the raised edge went live.

**What a couple gets.** Under Details a bevel, a step and a groove have a second slider, **Depth**, right under the one for the width, with the marks shallow, medium and deep. It starts where the app was, so every saved design and every link keeps the ring it has.

**The design** is in `docs/design/ux-and-architecture.md`: decisions D219 to D224, and what they change in sections 26 to 30 and 32 to 35. Where this plan and the design differ, the design counts.

## What the owner decided

On 29 December 2026, one question at a time.

| | Asked | Answer |
|---|---|---|
| Q132 | which choices get a depth; recommended was the step alone | "Step, Bevel and grooves" |
| Q133 | the ranges: step 0.30–0.60, bevel 0.30–1.00, grooves 0.30–0.50, with pictures | "Yes, these" |
| Q134 | whether the warning for a thin band follows the depth of a raised edge | "Yes, follow the depth" |
| Q135 | what the line about the 15 % says now that a depth can be chosen | "Name the depth" |
| Q136 | who builds and who checks | the session builds it by itself; "Yes, two that check" |

D224 is not the owner's: it came out of the calculation, and goes to them with the pictures.

## The numbers behind it

Calculated with the app's own core on 29 December 2026.

- **Room at the suggested thickness.** A bevel and a lowered step: 0.42 to 0.59 mm on Rounded all round and Rounded outside of 2.5 to 7 mm wide, 0.86 and more on the two flat shapes. A raised step on Rounded all round of 4 mm wide: 0.43 at 1.8 mm thick, 0.50 at 1.9, 0.57 at 2.0.
- **Strength.** How much thicker than 1.5 mm a band of 2.5 to 6 mm has to be with a raised edge of 0.8 mm, at the most: 0.33 mm at 0.35 deep, 0.42 at 0.45, 0.47 at 0.50, 0.56 at 0.60. So 1.5 mm plus the depth, rounded down to a tenth, gives the 1.8 of D213 and goes on from there.
- **Gold.** A lowered edge of 0.8 mm on a band of 3 mm takes 13 % off at 0.30 deep, 15 % at 0.35 and 21 to 23 % at 0.60, which only the flat shapes have room for there.

## The steps

One branch, `edge-depth`, one pull request, one commit or more per step.

1. **The document.** Version 4 with its upgrade step, the undo steps in the browser, the schema, and an example of version 3 made with the app that is live. `settingsOf` takes only what has a start value, because `depth` is also a figure of hammered and sparkle.
2. **What fits.** The depths of section 28, the thin band with a raised edge, the suggestion, and what makes room.
3. **The outline and the solid.** They take any depth already. The tests and the checks have to reach the new ends: a bevel of 1.0, a step of 0.6, a groove of 0.3, on every shape, in every file.
4. **The words, the panel, the drawing and the sheet.** Three settings on a phone, the depth in blue on the cut, and two rings told apart by their depth.
5. **The proof,** and the pictures for the owner.

Left alone: `docs/brief.md`, `test/golden/` and every hash in it.
