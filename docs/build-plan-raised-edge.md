# Build plan: a raised edge, in one choice with the lowered one

Written on 27 December 2026. Nothing is built yet.

**What a couple gets.** Under Details, Edges, the tile "Verlaagde rand" becomes **"Trede"** (English stays "Step"). Under it stands a switch **Verlaagd | Verhoogd**, and then the width slider that is there now. A new Step starts lowered. Every saved design and every link keeps the ring it has.

**What the owner settled** (27 December 2026): the raised edge joins the lowered one as one option, with a switch. The rest of this plan is a proposal until the owner has answered the questions below.

## To start the session

> Build `docs/build-plan-raised-edge.md`. Read it whole first, then the Handover of `docs/build-plan-m2.md`. Ask me the open questions before step 1. Stop after step 3 and show me the pictures. Do not push to `main` before I say so.

## Questions for the owner, before step 1

| # | Question | Recommended |
|---|---|---|
| 1 | The words: tile "Trede", switch "Verlaagd / Verhoogd", and on the sheet "verlaagde rand" and "verhoogde rand"? | yes |
| 2 | A raised edge is made by cutting the middle 0.35 mm lower, so nothing stands above the plain band (D125). The thickness slider then sets the thickness of the plain band, as it does now. Good? | yes. The ring never comes out thicker than the sheet says |
| 3 | At least 0.8 mm of metal under the lowered middle, the limit grooves have now? | yes, and put it to the goldsmith: this floor is far wider than a groove |
| 4 | In the file for wax, does the lowered middle get the extra 0.1 mm for polishing? The floors of grooves and of the lowered step do not. | yes: here the floor is most of the outside, and it is polished or finished |

After step 3, with the pictures: **5. Is a raised edge good on domed shapes too?** (See "On a dome" below.) Recommended: yes.

## What it is, exactly

- **Shape.** A strip of width b along each side keeps the plain outline. At b from the side a wall goes straight down by g. Between the two walls the outside is the plain outside line, moved down by g. It is the lowered step the other way round.
- **Width b:** 0.50–1.10 mm, start 0.8, the marks of the lowered step.
- **Depth g:** 0.35 mm. Less where 0.8 mm would not remain under the middle, and never less than 0.30: under that it is left off, with the reason `thin`.
- **Where the metal is measured:** straight down, at the thinnest place between the walls, *with the narrowest strip (0.50 mm), whatever width is chosen*. The slider then changes neither whether it fits nor how deep it is. Measured at the chosen width, a wide strip could fit where a narrow one does not, and the low end of the slider would have nothing to show.
- **Width and side:** the limits of the lowered step, 2.5 mm wide and 0.6 mm of side. The tile is then dimmed for the same rings as today, and only "Verhoogd" can fail by itself.
- **Lines in the middle** are cut into the lowered floor. Their rule of 0.8 mm counts from there.
- **What stays bright:** as for the lowered step. The strips are bright, the surface lies on the floor, and "All of the outside" also covers the strips, except with hammered and sparkle.
- **Weight and price** stay those of the plain band (D117). A raised edge takes off roughly 9 to 19 % of the metal. The lowered one already takes up to 18 % off a narrow band, so this needs no new rule.

**Where it fits,** calculated with the core on 27 December 2026 at the standard fine-tuning and the suggested thickness:

| Shape | Raised edge |
|---|---|
| Rounded all round, Rounded outside, Flat with a soft inside, Flat | from 2.5 mm wide, at every strip width |
| High dome | no: too little side, as for the lowered step. On a much thicker band it can fit, from 1.9 mm |
| Ridge | no: too little side under 6.5 mm wide, and too little metal from there. On a much thicker band it can fit, from 2.5 mm |

**On a dome** the strip stands above what lies beside it, but not always above the middle. With a strip of 0.8 mm the middle is as high as the strip from about 6 mm wide on Rounded all round, and from about 4.5 mm on Rounded outside. The [Raised Rails Band of Krikawa](https://www.krikawa.com/unique-mens-wedding-bands/modern-mens-wedding-bands/mens-lathed-wedding-bands) looks like that. So no sentence may say that the edges are higher than the middle.

## Before you begin

- Start from the newest `origin/main`. The local `main` was behind on 27 December 2026. Use a branch and worktree of its own: `raised-edge`.
- This file was not committed when it was written. If it is missing in the new worktree, copy it from the main checkout.
- Pull request #10 changes the design document and `docs/build-plan-m2.md`. Ask the owner whether it goes in first. The Ring guide is being built beside this; both add to `i18n/`.
- **Numbers.** Decisions up to D204 are taken, the last ones in `docs/design/ring-guide.md`, and questions up to Q122. Check again, and take the next free ones.
- The check scripts are not in git. They are in `.scratch/` of the worktree `m2-document-2128687be40a457b`, with a README. Copy that folder.
- Run `npm test`, and take the 720 pictures of "before" (`8b/shots.sh`).

## The steps

One branch, one pull request, one commit or more per step. Tests come first in `core/`, with expected values from this plan or worked out in the test.

### 1. The decision and the document

1. Write the decision in `docs/design/ux-and-architecture.md`: sections 27, 28, 30, 32, 33 and 35, and the lists of decisions. D113 is added to, not replaced. Then let `update-brief` change the line about edges in `docs/brief.md`.
2. **Version 3 of the document.** The step gets a setting `level`: `{"type":"step","level":"lowered","width":0.8}`, or `"raised"`. Version 2 is live, so this needs a new version. Without one, a tab that still runs the old app would open a raised ring as a lowered one, without a word.
   - `library/details.json`: `level` with options `lowered` and `raised`, start `lowered`.
   - `core/library.js`: `SETTINGS` becomes `size, level, width, place, direction, where`. The cleaner, the operations and the panel all follow that list.
   - `core/fields.js`: `VERSION` 3 and the meaning of `detail.level`. `core/ops.js`: the description of `setEdges`. Then `npm run schema`.
   - `core/migrate.js`: `UPGRADES[2]` gives every step in the base and in any ring's `own` the level `lowered`, also when an unknown `level` stood there. `upgradeStep` does it for `setEdges` and `overrideRing` in a saved history, only where `level` is missing. Nothing comes from the library.
   - `test/fixtures/design-v3.json`, new. The files of versions 1 and 2 do not change.

*Proof:* documents, links and histories of versions 1 and 2 open with the same rings and without a message; the Classic pair of version 3 byte for byte; random input through the cleaner.

### 2. What fits

`core/details.js`, `library/details.json`, `library/rules.json`.

- `fitDetails`: for a raised step the depth and the metal as above, in whole nanometres (D141). It also gives `under`, the metal left at the thinnest place at the chosen width: the drawing shows that figure.
- The middle takes the depth of a raised edge off its metal before it works out its own depth.
- `makeRoom` and `adviceOn` need no rule of their own. Test them: "too thin" has to lead to a button with a thickness.
- The least depth, 0.30, is a new number in `details.json`. The 0.8 mm is `fits.under`, which is there.

*Proof:* the table above; both sides of every limit; fit and depth stay the same over the whole slider; `makeRoom` against trying every width and thickness.

### 3. The outline and the solid

`core/profile.js`, `linedOutline`. Only a level of `raised` takes the new path, so a lowered step keeps its exact bytes.

- The edge rows are the plain strip, from the inside corner over the rounded edge to the wall, and then the wall down. The side and its two corners stay as on the plain band, so `under` and `free` may not subtract the depth.
- Everything between the walls is cut `g` lower, the floors of grooves `g` plus their own depth. `heightAt` for the walls of grooves has to count from the lowered floor.
- **For wax** (question 4) the floor moves out 0.1 mm like the outside, while `cut` now sets the lift of everything it lowers to 0. The walls stay, and both of their ends have to meet outsides that moved. This is the hardest part: do it last in this step, with `test/helpers/wax.js` first.
- Beads in the middle and patterns lie on the lowered floor. `core/relief.js` works from the points of the outline and should need nothing; the tests have to show it.

*Proof:* `test/lines.test.js` and the solids with raised in every list. "Every choice with every other" grows from 5,376 to 6,720 rings, and from 2,304 to 2,880 solids: watch the time of `npm test`. No point above the plain band. Volumes against a calculation of their own. Thousands of random rings with more than one seed. **No hash in `test/golden/` moves.**

**Stop here.** Show the owner real renders: Flat, Flat with a soft inside, Rounded all round and Rounded outside, at 3, 5 and 7 mm wide, with strips of 0.5, 0.8 and 1.1, polished, and matte or hammered between the edges. Put the lowered step beside them. Ask question 5. If the answer is no, the limit goes in `rules.json` and the table above changes.

### 4. The words, the panel, the drawing and the sheet

| Place | Change |
|---|---|
| `i18n/en.json`, `i18n/nl.json` | see the table of words below |
| `core/describe.js` | wherever a ring's own edge is named (row, rail, Done, undo, notes, sheet, screen reader), use the words of its level; one helper gives the key. In `detailName`, do not name the level a second time |
| `ui/values/details.js` | the switch appears by itself from `SETTINGS`. The tile says "Trede", the sentence follows the level |
| the same, no room | "Verhoogd" on a band that is too thin may not be stored as it is: it would be left off, and the switch would vanish with it. Do as a dimmed card does: change nothing, and show the reason with the button "Maak de ring 1,1 mm dik". `asked` then has to hold the whole value and not only the type |
| `ui/draw.js` | `measured`: for a raised edge the top of the side does not come down, and the second size is "blijft eronder" at the thinnest place, not the side. Sizes of lines in the middle count from the lowered floor. `sizesOnCut`: the R stays where it is on the plain band |
| `ui/optionsheet.js`, `core/options.js` | page 2 names the level, and the cross-section shows what is left underneath |
| `docs/goldsmith-questions.md` and `.nl.md` | question 8 also about the raised edge; question 14 about 0.8 mm under a wide floor |
| `tools/shots.mjs` | raised: panel, no room, drawing, Each ring, page 2; laptop, phone and small phone, in both languages |

Words, for the owner to approve:

| | English | Dutch |
|---|---|---|
| tile | Step | Trede |
| label of the switch | Height | Hoogte |
| switch | Lowered · Raised | Verlaagd · Verhoogd |
| name of the edge | lowered edge · raised edge | verlaagde rand · verhoogde rand |
| sentence, lowered | Both edges lie a little lower. | Beide randen liggen iets lager. |
| sentence, raised | Both edges stand a little above the part beside them. | Beide randen steken iets uit boven het deel ernaast. |

*Proof:* tests of the words in both languages; the `verify` skill; a walk with the keyboard alone; ring A raised and ring B lowered on Each ring; undo and redo over the switch; the sheet on paper.

### 5. The proof, and live

1. The table "After a change, run" in `docs/build-plan-m2.md`: the rows for the document, the outline, beads and patterns, a spacing or limit, the panel, the sheet, any word, and a file. All pictures before and after: only those with a step may differ.
2. The largest ring stays under 1,000,000 triangles and 50 MB. The download stays under 270 KB of code and 40 KB of data and styles.
3. Slice a raised ring with Cura's engine, in all three files.
4. Ask the owner before pinning new hashes for a raised ring; `test/golden/` is guarded.
5. `spec-check` on the changed sections, and `/code-review` on the upgrade step and the outline.
6. Rewrite the Handover of `docs/build-plan-m2.md` where it changed, and mark this plan as done.
7. After the owner's yes: `node tools/check-push.mjs`, then merge. Open an old link and a new one in the live app.

**There is no easy way back after step 5.7.** From then on every design is saved as version 3, also one without a step. An app put back to version 2 would call those designs "from a newer version". Repair forward instead.

## Left out on purpose

- A hollow (concave) band. That is a shape, not an edge.
- A slider for the depth. The lowered step has none either.
- A different height for the left and the right edge. Edges are always the same on both sides (D113).
- A ninth starting design with a raised edge.
