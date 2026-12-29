# Build plan: a raised edge, in one choice with the lowered one

Written on 27 December 2026. The owner answered its questions on 29 December, and it was built that day. This plan is done: what is there now is in the Handover of `docs/build-plan-m2.md`.

**What a couple gets.** Under Details, Edges, the tile "Verlaagde rand" becomes **"Getrapte rand"** (English stays "Step"). Under it stands a switch **Verlaagd | Verhoogd**, and then the width slider that is there now. A new Step starts lowered. Every saved design and every link keeps the ring it has.

**The design** is in `docs/design/ux-and-architecture.md`: decisions D211 to D218, and what they change in sections 26, 27, 28, 30, 32, 33 and 35. This plan says how it is built. Where the two differ, the design counts.

## How it is run

The owner approved this on 29 December 2026 (Q129). One agent at a time, because the steps change the same files, all on Opus 5.6, on the branch `raised-edge` in a worktree of its own.

| | Who | What | Effort | Status |
|---|---|---|---|---|
| 1 | orchestrator | the answers in the design document and in this plan | | done, 29 December 2026 |
| 2 | builder 1 | steps 1 and 2 | `xhigh` | done, 29 December 2026 |
| 3 | builder 2 | step 3 | `max` | done, 29 December 2026 |
| 4 | reviewer | the upgrade step and the outline, with fresh eyes | `high` | done, one finding (D218) |
| | **the owner** | **looks at the pictures, and answers what is open** | | done, 29 December 2026 |
| | builder 1 | repairs the finding (step 2, D218) | `xhigh` | done, 29 December 2026 |
| 5 | builder 3 | step 4 | `high` | done, 29 December 2026 |
| 6 | spec-check | the changed sections against the code | `high` | done; four points, settled in the design or repaired |
| 7 | orchestrator | step 5 | | done, 29 December 2026 |
| | **the owner** | **says yes before anything goes live** | | "yes may go live", 29 December 2026 |

The orchestrator checks every step before the next one begins, and is the only one that pushes, opens the pull request and merges. `docs/orchestrator-m2.md` says how, except that the efforts are those above and that the check scripts of M2 are now `node test/check.mjs`.

**What the owner answered with the pictures,** on 29 December 2026: "yes yes".

- **Q130.** A raised edge is good on domed shapes too, with the plain band as a dashed line in the cut-open view (D217). The sentence "Both edges lie a little higher." stays.
- **Q131.** 0.8 mm also stays under the deepest dent or facet between raised edges, or the surface is left off (D218). The reviewer had found 0.62 mm there with Sparkle and 0.72 with Hammered. It found nothing else.

## For a builder

- Read this plan, the decisions D211 to D218, the sections they changed (`git diff 3938048..HEAD -- docs/design/ux-and-architecture.md` shows them together) and the Handover of `docs/build-plan-m2.md`. Then the code you change.
- Build the numbers, names and sentences as the design says. What it leaves open you decide, and report. What cannot be built as written you leave out, and report: nothing else in its place.
- `core/` is built test-first, with expected values from the design or from a calculation written out in the test.
- **While you build** run `node test/check.mjs quick` (12 s) and the slow test files of what you change, such as `node test/check.mjs quick --with lines`. Run `npm test` once at the end (about 3 minutes here). Run slow things that do not depend on each other at the same time, but never two of the heavy ones.
- Leave alone: `docs/brief.md`, the design document, `test/golden/`, `test/architecture.test.js`, `test/math.test.js`, `tools/check-push.mjs`, `tools/guard-brief.mjs`, `.github/`, `.claude/`. No hash in `test/golden/` moves; when one does, the code is wrong.
- `test/checks/` and `test/helpers/` are the judges. `test/checks/section.mjs` works a cross-section out apart from the core: it follows the design, never the code. The raised step is in it.
- Commit each whole piece on this branch, with green tests and a plain message: what changed and why. No AI attribution. Do not push, merge, open a pull request or switch branches. Start no agents.
- End with a clean `git status`. Report in at most 40 lines: the commits; the end of the test run, and for `core/` the failing run from before the code; the size of the download (`node test/check.mjs size`); what you decided yourself; what can be read in two ways; what is not done, and why.

## The steps

One branch, one pull request, one commit or more per step.

### 1. The document

1. The decisions are written (D211 to D218), and the brief says so too (D8, D13).
2. **Version 3 of the document.** The step gets a setting `level`: `{"type":"step","level":"lowered","width":0.8}`, or `"raised"`. Version 2 is live, so this needs a new version. Without one, a tab that still runs the old app would open a raised ring as a lowered one, without a word.
   - `library/details.json`: `level` with options `lowered` and `raised`, start `lowered`.
   - `core/library.js`: `SETTINGS` becomes `size, level, width, place, direction, where`. The cleaner, the operations and the panel all follow that list.
   - `core/fields.js`: `VERSION` 3 and the meaning of `detail.level`. `core/ops.js`: the description of `setEdges`. Then `npm run schema`.
   - `core/migrate.js`: `UPGRADES[2]` gives every step in the base and in any ring's `own` the level `lowered`, also when an unknown `level` stood there. `upgradeStep` does it for `setEdges` and `overrideRing` in a saved history, only where `level` is missing. Nothing comes from the library.
   - `test/fixtures/design-v3.json`, new. The files of versions 1 and 2 do not change.

The switch shows in the panel by itself as soon as `level` is in `SETTINGS`: give it its three words from section 35 right away. Until step 3 the app draws a raised step as a lowered one. Nothing of this is live.

*Proof:* documents, links and histories of versions 1 and 2 open with the same rings and without a message; the Classic pair of version 3 byte for byte; random input through the cleaner.

### 2. What fits, and when a band is thin

`core/details.js`, `core/suggest.js`, `core/rules.js`, `core/ops.js`, `library/details.json`, `library/rules.json`.

- `fitDetails`: for a raised step the depth and the metal as in section 28, in whole nanometres (D141). It also gives `under`, the metal left at the thinnest place at the chosen width: the drawing shows that figure.
- The middle takes the depth of a raised edge off its metal before it works out its own depth.
- Hammered and Sparkle between raised edges need 0.8 mm under their deepest point too, measured with the narrowest edge, or they are left off as too thin. `under` of the edges is then what is left under that point (D218).
- `makeRoom` and `adviceOn` need no rule of their own. Test them: "too thin" has to lead to a button with a thickness.
- The least depth, 0.30, is a new number in `details.json`. The 0.8 mm is `fits.under`, which is there.
- **Thin** (D213): 1.8 mm is a new number in `rules.json`, beside `warnBelow`. `checkDesign` reports `thin` by it where a raised edge is built. The suggestion, the recommended range, the stops and the class of a thickness start from it for a raised step on a band of 2.5 mm wide or more. The operations that let the thickness follow use that suggestion; `setEdges` still leaves the thickness as it is.

*Proof:* the table of section 28; both sides of every limit; fit and depth stay the same over the whole slider; `makeRoom` against trying every width and thickness; a design without a raised step gets the same suggestions, findings and thicknesses as before.

### 3. The outline and the solid

`core/profile.js`, `linedOutline`. Only a level of `raised` takes the new path, so a lowered step keeps its exact bytes.

- The edge rows are the plain strip, from the inside corner over the rounded edge to the wall, and then the wall down. The side and its two corners stay as on the plain band, so `under` and `free` may not subtract the depth.
- Everything between the walls is cut `g` lower, the floors of grooves `g` plus their own depth. `heightAt` for the walls of grooves has to count from the lowered floor.
- **For wax** (D214) the floor moves out 0.1 mm like the outside, while `cut` now sets the lift of everything it lowers to 0. The walls stay, and both of their ends have to meet outsides that moved. This is the hardest part: do it last in this step, with `test/helpers/wax.js` first.
- Beads in the middle and patterns lie on the lowered floor. `core/relief.js` works from the points of the outline and should need nothing; the tests have to show it.

*Proof:* `test/lines.test.js` and the solids with raised in every list. "Every choice with every other" grows from 5,376 to 6,720 rings, and from 2,304 to 2,880 solids: `npm test` may take at most 15 s longer for all of step 3 on this laptop, so say what it takes before and after, and test fewer combinations of what does not touch each other when it is more. No point above the plain band. Volumes against a calculation of their own. `node test/check.mjs same random slice`: the same files as before without a raised step, and thousands of random rings with more than one seed. **No hash in `test/golden/` moves.**

**Then the owner looked** at real renders: Flat, Flat with a soft inside, Rounded all round and Rounded outside, at 3, 5 and 7 mm wide, with strips of 0.5, 0.8 and 1.1, polished, and matte or hammered between the edges, with the lowered step beside them.

### 4. The words, the panel, the drawing and the sheet

The words are in section 35 of the design.

| Place | Change |
|---|---|
| `core/describe.js` | wherever a ring's own edge is named (row, rail, Done, undo, notes, sheet, screen reader), use the words of its level; one helper gives the key. In `detailName`, do not name the level a second time |
| `ui/values/details.js` | the switch appears by itself from `SETTINGS`. The tile says "Getrapte rand", the sentence follows the level |
| the same, no room | "Verhoogd" on a band that is too thin may not be stored as it is: it would be left off, and the switch would vanish with it. Do as a dimmed card does: change nothing, and show the reason with the button "Maak de ring 1,1 mm dik". `asked` then has to hold the whole value and not only the type |
| the same, thin | the note of D213 under the choices of Edges, with the button "Maak de ring 1,8 mm dik" |
| `ui/values/measure.js`, `ui/hand.js`, `core/describe.js` | the amber stripes, the note and its button, the blue band, the stops, "voorstel" and the sentence for the two numbers, all by the limit of the ring in hand |
| `ui/draw.js` | `measured`: for a raised edge the top of the side does not come down, and the second size is "blijft eronder" at the thinnest place, not the side. Sizes of lines in the middle count from the lowered floor. `sizesOnCut`: the R stays where it is on the plain band. The plain band stands round the cut of a raised edge as a dashed line, whatever is in use (D217) |
| `ui/optionsheet.js`, `core/options.js` | page 2 names the level, and the cross-section shows what is left underneath |
| `core/describe.js`, `ui/price.js` | the line about the weight (D215), where a ring is built with a shaped detail. A test holds its 15 % against the volume of a 3 mm band |
| `docs/goldsmith-questions.md` and `.nl.md` | question 8 also about the raised edge; question 14 about 0.8 mm under a wide floor; and from which thickness a raised edge wears well (the app says 1.8 mm) |
| the panel on a phone | beside the switch the chip of the width stands a little lower: put the two level |
| `tools/shots.mjs` | raised: panel, no room, thin, drawing, Each ring, page 2; laptop, phone and small phone, in both languages |

`isRaised` (`core/library.js`) and `thinBelow` (`core/rules.js`) are there for this, and the four functions of `core/suggest.js` take the edges as their last argument.

*Proof:* tests of the words in both languages; the `verify` skill; a walk with the keyboard alone; ring A raised and ring B lowered on Each ring; undo and redo over the switch; the sheet on paper.

### 5. The proof, and live

1. The table "After a change, run" in `docs/build-plan-m2.md`: the rows for the document, the outline, beads and patterns, a spacing or limit, the panel, the sheet, any word, and a file. All pictures before and after: only those with a step or the metal value may differ.
2. The largest ring stays under 1,000,000 triangles and 50 MB. The download stays under 270 KB of code and 40 KB of data and styles. On 29 December 0.9 KB of the 40 was left; the new words and settings take about 0.2.
3. Slice a raised ring with Cura's engine, in all three files.
4. Ask the owner before pinning new hashes for a raised ring; `test/golden/` is guarded.
5. The spec-check on the changed sections.
6. Rewrite the Handover of `docs/build-plan-m2.md` where it changed, and mark this plan as done.
7. After the owner's yes: `node tools/check-push.mjs`, then merge. Open an old link and a new one in the live app.

**There is no easy way back after step 5.7.** From then on every design is saved as version 3, also one without a step. An app put back to version 2 would call those designs "from a newer version". Repair forward instead.

## The proof

Held on 29 December 2026 against the version that was live, unless it says otherwise.

- **Every other ring keeps its files,** to the byte: some 800 designs of version 2, stored and drawn, with every file they have (`same`, five seeds). No hash in `test/golden/` moved.
- **Raised rings** are one closed piece, of the right size and volume, with nothing turned over, and with 0.8 mm of metal between the edges measured in the file itself (`random`, six seeds of the orchestrator and more of the builders, every middle and every surface). Cura lays every wall where the design has it (`slice`, three seeds).
- **The way in.** Documents, links and histories of versions 1 and 2 open with the same rings and without a message, in the tests and in Chrome. A link of version 3 in an app that is still open in version 2 says that it was made with a newer version, and to load the page again.
- **The screens.** Of the 718 pictures there were, 669 are the same and 49 changed, each looked at: the Dutch card, a step named by its level, its switch, and links and QR codes with the new version in them. 111 pictures are new.
- **Faults** put in the code one at a time, 44 of them, by the builder of the outline, the reviewer and the orchestrator: the tests noticed all but one, which changes no ring.
- **On paper:** a pair with raised edges saved as a PDF has its two pages.

Not done: printing on real paper, a raised ring in plastic, and the speed on the Pixel 6.

## Left out on purpose

- A hollow (concave) band. That is a shape, not an edge.
- A slider for the depth. The owner asked for it the same day, right after this went live: `docs/build-plan-depth.md`.
- A different height for the left and the right edge. Edges are always the same on both sides (D113).
- A ninth starting design with a raised edge.
- A warning of its own for the lowered edge. It costs a band less strength, and the limit of 1.5 mm stays there (section 28).
- A way back beside the note in two rare cases. With two grooves, a pattern and raised edges, "All of the outside" can take the pattern off, and its switch goes with it: Undo, or the surface once more, brings it back. And a band that is both too narrow and too thin for a raised edge gets a note without a button, because one press changes one measure.
