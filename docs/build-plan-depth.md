# Build plan: a depth beside the width

Written on 29 December 2026, right after the raised edge went live, and built on that day and the next. What is there now is in the Handover of `docs/build-plan-m2.md`.

**What a couple gets.** Under Details a bevel, a step and a groove have a second slider, **Depth**, right under the one for the width, with the marks shallow, medium and deep. It starts where the app was, so every saved design and every link keeps the ring it has.

**The design** is in `docs/design/ux-and-architecture.md`: decisions D219 to D226, and what they change in sections 26 to 30 and 32 to 35. Where this plan and the design differ, the design counts.

## What the owner decided

On 29 December 2026, and the last two on 30 December, one question at a time.

| | Asked | Answer |
|---|---|---|
| Q132 | which choices get a depth; recommended was the step alone | "Step, Bevel and grooves" |
| Q133 | the ranges: step 0.30–0.60, bevel 0.30–1.00, grooves 0.30–0.50, with pictures | "Yes, these" |
| Q134 | whether the warning for a thin band follows the depth of a raised edge | "Yes, follow the depth" |
| Q135 | what the line about the 15 % says now that a depth can be chosen | "Name the depth" |
| Q136 | who builds and who checks | the session builds it by itself; "Yes, two that check" |
| Q137 | whether the blue band of the thickness starts where the amber stripes end (D225) | "Yes, one figure" |
| Q138 | whether that band, and Slim with it, starts where the raised edge has room (D226) | "Yes, where the edge fits" |

D224 is not the owner's: it came out of the calculation, and goes to them with the pictures. So does one word: the warning for a thin band says "With this raised edge" now, because its figure goes by how deep that edge is.

## The numbers behind it

Calculated with the app's own core on 29 December 2026.

- **Room at the suggested thickness.** A bevel and a lowered step: 0.42 to 0.59 mm on Rounded all round and Rounded outside of 2.5 to 7 mm wide, 0.86 and more on the two flat shapes. A raised step on Rounded all round of 4 mm wide: 0.43 at 1.8 mm thick, 0.50 at 1.9, 0.57 at 2.0.
- **Strength.** How much thicker than 1.5 mm a band of 2.5 to 6 mm has to be with a raised edge of 0.8 mm, at the most: 0.33 mm at 0.35 deep, 0.42 at 0.45, 0.47 at 0.50, 0.56 at 0.60. So 1.5 mm plus the depth, rounded down to a tenth, gives the 1.8 of D213 and goes on from there.
- **Gold.** A lowered edge of 0.8 mm on a band of 3 mm takes 13 % off at 0.30 deep, 15 % at 0.35 and 21 to 23 % at 0.60, which only the flat shapes have room for there.

## The steps

One branch, `edge-depth`, one pull request, one commit or more per step. All five are done.

1. **The document.** Version 4 with its upgrade step, the undo steps in the browser, the schema, and an example of version 3 made with the app that is live. `settingsOf` takes only what has a start value, because `depth` is also a figure of hammered and sparkle.
2. **What fits.** The depths of section 28, the thin band with a raised edge, the suggestion, and what makes room.
3. **The outline and the solid.** They take any depth already. The tests and the checks have to reach the new ends: a bevel of 1.0, a step of 0.6, a groove of 0.3, on every shape, in every file.
4. **The words, the panel, the drawing and the sheet.** Three settings on a phone, the depth in blue on the cut, and two rings told apart by their depth.
5. **The proof,** and the pictures for the owner.

Left alone: `docs/brief.md`, `test/golden/` and every hash in it.

## The proof

Held on 29 and 30 December 2026 against the version that was live, unless it says otherwise.

- **Every other ring keeps its files,** to the byte: some 840 designs of version 3, with 3,102 files (`same`, three seeds). No hash in `test/golden/` moved.
- **Rings with a depth of their own** are one closed piece, of the right size and volume, with nothing turned over, and as deep as section 28 says, worked out apart from the core (`random`, ten seeds, 2,091 rings with every file they have). Cura lays every wall where the design has it (`slice`, three seeds, 421 files).
- **The way in.** Documents, links and histories of versions 1, 2 and 3 open with the same rings and without a message, in the tests and in Chrome. A link of version 4 in an app that is still open in version 3 says that it was made with a newer version, and to load the page again.
- **The screens.** Of the 829 pictures there were, 702 are the same and 127 changed, each looked at: the slider Depth or its chip, "this raised edge" in the warning, the depth in the line about the 15 %, and links and QR codes with the new version in them. A code that comes out smaller moves the lines of three sheets by a pixel. 63 pictures are new.
- **When a band is thin.** On 90,000 random rings with a raised edge one press on the warning ends it, and Slim keeps the edge wherever the suggested thickness has room for it.
- **Faults** put in the code one at a time, some 60 of them: the tests noticed all but two, and have a test for each of those now.
- **What the tests had not found.** Two checks with fresh eyes, and a last look by the session, found four things. A drag to the end of what a band has room for landed on the name beside it. The button of the warning had to be pressed up to four times. The app gave two figures for the thickness under which a ring can bend (D225), and Slim could take the raised edge off (D226). All of it is repaired, with tests.

Not done: printing on real paper, a ring with a deep edge in plastic, and the speed on the Pixel 6. No goldsmith has said yet whether the ranges, D224 and the 1.5 mm plus the depth are right: questions 8, 14 and 16 of `docs/goldsmith-questions.md` ask it.
