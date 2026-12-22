# M2 build plan

Approved by the owner on 22 December 2026. An orchestrator starts one agent for each phase, on Opus 5.6 at effort `max`; `docs/orchestrator-m2.md` says how they work. How M1 is put together, and what was learned while building it, is in the Handover of `docs/build-plan.md`.

## Build steps

One row is one phase. The numbers are the steps of section 36 of the design document. Steps 2 and 5 are split because they are large; 4, 7 and 8 because each has two parts that can be checked separately. New files are in bold. The language files, `app.css` and the list of modules in `index.html` change in most phases and are not named. The screens are checked with the `verify` skill. The orchestrator checks every phase; the last column but one names what comes on top.

| Phase | Branch | Phase ends | Files | Tests that prove it | Extra check | Status |
|---|---|---|---|---|---|---|
| 1 Test rings | `m2-document` | both sets download from Find my size | **`test/fixtures/v1/`**, **`core/testrings.js`**, **`ui/size/testrings.js`**, `library/sizes.json`, `ui/size/ways.js`, `ui/files.js`, `worker/`, `ARCHITECTURE.md` | both sets, also near 14.0 and 24.0 mm; every piece closed; the sizes in section 33 | none | next |
| 2a Version 2 of the document | `m2-document` | every stored version 1 example opens with the same rings | **`library/details.json`**, `library/design.schema.json`; `core/`: fields, design, migrate, ops, diff, describe, sheet, library; `store/`: store, persist; `ui/`: model, hand, the Metal and Each ring steps | the Classic pair of section 32 byte for byte; the stored examples; random input; every operation; a saved undo history that still works after the upgrade | bug hunt (`/code-review`) on the cleaner and the upgrade step | to do |
| 2b What fits | `m2-document` | **live**; an old link shows the same rings in the live app | **`core/details.js`**, `core/profile.js`, `core/suggest.js`, `core/rules.js`, `library/rules.json`, `ui/values/shape.js`, `test/golden/` | every rule of section 28 on both sides of its limit; the table of widths; `makeRoom` against trying every width and thickness; the reference volumes of section 33 | spec-check on steps 1 and 2 | to do |
| 3 The seven surfaces | `m2-surfaces` | every surface looked at in every metal, on a flat and a round band; **live** | **`core/grain.js`**, `core/band.js`, `library/finishes.json`, `library/scene.json`, `worker/`; `render/`: materials, rig, stage, thumbs, print | the grain repeats without a seam; the two parts of a ring together equal the old mesh; no hash moves | none | to do |
| 4a The panel | `m2-panel` | the five surfaces without a shape can be chosen on laptop and phone | **`ui/steps/details.js`**, **`ui/values/details.js`**, `ui/steps/metal.js`, `ui/model.js`, `core/describe.js`, `render/views.js`, `library/scene.json` | the words of the row and the rail; the new views | none | to do |
| 4b Each ring and the info button | `m2-panel` | the plain route has as many taps as in M1; **live** | **`ui/controls/info.js`**, **`library/facts.json`**, `ui/steps/each.js`, `ui/hand.js`, the Shape and Width steps | every fact has both languages and a source; the taps, counted with real presses in M1 and in the new app | none | to do |
| 5a Bevel, step and grooves | `m2-shapes` | every combination is a closed solid | `core/profile.js`, `core/band.js`, `core/measure.js` | widths and depths worked out in the test; nothing outside the plain band | none | to do |
| 5b Beads and the finer grid | `m2-shapes` | the speed with beads is measured on this machine | **`core/relief.js`**, `core/band.js`, `worker/` | the height of a bead; a whole number of beads on every size | none | to do |
| 5c The screens of Edges and Middle | `m2-shapes` | every detail looked at from close by, at its smallest and largest | `ui/steps/details.js`, `ui/controls/slider.js`, `ui/draw.js`, `ui/steps/each.js` | the slider catches within 4 % of a mark; the sizes on the drawing; a reason and a button for every case in section 28 | none | to do |
| 6 Hammered and sparkle | `m2-shapes` | the largest ring stays under its limit; the speed with sparkle is measured on this machine | `core/relief.js`, `library/details.json`, `render/materials.js` | patterns close on every size; nothing deeper than 0.3 mm; the largest ring | none | to do |
| 7a Three files per ring | `m2-shapes` | all files download, and their hashes are pinned | `core/`: profile, band, stl, sheet; `worker/`, `ui/files.js`, `ui/steps/done.js`, `test/golden/` | the wax solid is 0.2 mm wider and 0.1 mm thicker with the same inside; the plain file equals M1's | none | to do |
| 7b Page 2 of the sheet | `m2-shapes` | the sheet prints as two pages, and as one for a plain pair; **live** | **`ui/optionsheet.js`**, `core/sheet.js`, `ui/sheet.js`, `render/print.js`, `print.css` | when page 2 is there and what it lists; the PDF has one or two A4 pages in both languages | spec-check on steps 5 to 7 | to do |
| 8a Eight starting designs | `m2-starts` | **live** | `library/designs.json`, `ui/steps/start.js`, `render/thumbs.js` | every chip matches a design; the six M1 pairs keep their hashes, from test data of their own | none | to do |
| 8b The review | `m2-starts` | repairs are **live**; everything point 12 of the build prompt asks for is shown; then wait for the owner | repairs only | the whole suite; every kind of STL opened in Cura and checked by a separate script | spec-check on all of Part 4 | to do |

**Every choice with every other** is 5,376 rings: four choices for the edges, four for the middle and seven surfaces, on six shapes, at both ends of width, thickness and size. Five surfaces have no shape, which leaves 2,304 different solids. `npm test` builds them all at the coarser spacing used while dragging (one took 0.1 to 0.2 s in a trial), spread over several test files, which Node runs side by side. The file's own spacing gets a separate run at the end of 5b, 6 and 7a. The narrowest and thinnest bands leave most details off, so the smallest band on which each combination fits is tested too.

### How the branches are kept safe (D142)

- `main` gets whole steps, by a pull request that the orchestrator merges once the tests are green here and on GitHub and `verify` has run.
- A branch goes to GitHub at the end of every phase. The repository is public, so the unfinished code can be seen.
- Cloudflare deploys `main` only, by its documentation. With its preview builds on, it would also write the address of the live app in every pull request. So no branch is pushed before the owner has said that they are off: see `docs/orchestrator-m2.md`.
- A fault in the live app is repaired on `main` by itself. `main` is then merged into the branch.

### Where the plan differs from section 36 and the build prompt

The owner agreed to these on 22 December 2026.

- An orchestrator with one agent per phase takes the place of the sessions the owner would start by hand.
- The examples of version 1 are stored at the start of phase 1, not in step 2: step 1 already adds `testring` to the document.
- Hashes are pinned at two moments, each hash once. Bold's and those of the test rings in 2b, because they go live there; those of the other new files in 7a.
- Between steps 4 and 7 the live panel has Surface only. Its line then reads "Plain is a fine choice. Or choose another surface."
- The Pixel 6 is measured afterwards (D143). Until then 5b and 6 measure on this machine.

## Notes for each phase

What the planning found, so that nobody has to find it again. Sections are those of the design document; the pictures are in `docs/design/mockups/screens/`.

### 1 Test rings

Sections 5, 31, 33 ("Test rings") and 35 ("Start and test rings"). Pictures `20-starts-test-rings-2-detail` and `13-ring-size-1-phone` to `-4-phone`.

- **First of all, before anything else changes:** store what version 1 makes in `test/fixtures/v1/`, made with the live app itself by pressing its buttons: designs, links, and the undo history as the browser keeps it. Among them a pair in matte, a pair where only ring B is matte, and a pair where every value differs. Check first that the live app serves the files of commit `2fbebfd`.
- A link copied in the live app starts with its address, and the address stays out of this public repository. Store a link from the `#` on.
- The fine set goes round the ring's present size as it is (18.14 gives 17.64 to 18.64), the wide set round the nearest half millimetre. That is how section 31 says it.
- The digits have a point in both languages, as the file names have: the same design gives the same bytes.
- The tab starts 1.0 mm inside the outside of the ring. A flat court of 3.0 mm thick can have an inside curve of 1.2 mm, and there the tab would stick out into the curve: let it start less deep, with at least the 0.3 mm of overlap.
- `methods` in `library/sizes.json` feeds the list of ways, the cleaner and the schema. The new way needs its words, its icon and `npm run schema`.
- `ARCHITECTURE.md` says that every mesh is one closed grid. A set of test rings is several closed solids in one file: correct that line, and keep the file under 2,000 characters.
- The hashes of the test rings are pinned in 2b, not here.

### 2a Version 2 of the document

Sections 14, 15, 18 and 32.

- `sameValue` and `copyValue` in `core/design.js` know one kind of object, the shape. They have to learn the three new fields.
- The way for an old version through `normaliseDesign` has never run, because version 1 was the only one. Test the upgrade step through it, with documents that were not cleaned.
- `store/persist.js` keeps the history with the names of its operations. Without an upgrade of each step it is cut off at the first `setFinish`.
- On Each ring the three fields count as one property, "details" (section 29). In the document they stay three.
- For a visitor nothing changes in this phase. The switch [Polished | Matte] stays on Metal until 4a and writes `setSurface`.
- `finish` or `details` stands in 13 test files: describe, design, diff, hand, i18n, library, link, ops, prices, schema, sheet, store and worker. The check scripts in `.scratch/` use `setFinish` too.

### 2b What fits

Sections 28, 32 ("What fits") and 33 ("A quarter of a millimetre of side", "Reference volumes").

- A limit that is met exactly counts as met (D141). Compare in whole numbers: a Ridge of 6.5 × 2.5 mm has exactly 0.6 mm of side, and plain arithmetic gives 0.5999999999999999.
- `makeRoom` looks in the steps of the slider: 0.5 mm of width, 0.1 mm of thickness. A new width takes the thickness along where that follows.
- `tuningCap` in `core/suggest.js` does not get the inside curve now. The second limit on the dome needs it.
- `test/golden.test.js` takes its rings from `library/designs.json`. Give it the six M1 pairs as test data of its own: three of them leave Start in 8a.
- Pinned here, after the volumes and the solids pass: Bold's two hashes, one fine and one wide set of test rings. No other hash moves.
- Checked for the plan with the core of M1: every volume of sections 20 and 33 agrees within 0.005 mm³, and the table of widths holds.

### 3 The seven surfaces

Sections 27 ("Surface", "What stays bright"), 30 ("Page 1 without a page 2") and 34. Pictures `17-catalogue-3-detail` and `17-catalogue-4-detail`.

- One grid drawn in two parts, not two meshes: the file does not change by a byte.
- The grid goes round without a double column. Mind the place of the grain at the last one.
- The two weak spots of section 34 come first: sandblasted from as far as a couple sees it, and matte against polished on flat bands. Tune the numbers in `library/`, and list each change.
- The row Finish on the sheet gets its new sentence here, when the picture shows it that way.
- Matte designs of visitors change their look here, on purpose (D116).

### 4a The panel

Sections 26, 27, 34 ("Views") and 35 ("Metal and Details"). Pictures `18-details-1-laptop`, `-2-laptop`, `-4-phone` and `-5-phone`.

- Until 5c the panel has Surface only, with the five surfaces that have no shape: no row of three places, and the line "Plain is a fine choice. Or choose another surface." It goes on the list of strings; 5c takes it out again.
- D138 to D140 hold here: a symbol where it says the same as a word, and no line that repeats the screen.
- The phone's dock is 262 px high on every step. A dock that grows moves the rings.

### 4b Each ring and the info button

Sections 26 ("The info button"), 29 and 35 ("The facts behind the info button"). Picture `19-each-ring-sheet-files-1-laptop`.

- The app of M1, for counting its taps, is commit `2fbebfd`: unpack it in `.scratch/`. By its code the plain route takes six: five times Next, then the print button.
- The facts are words, in `i18n/`. Their source and the empty place for a link are in `library/facts.json`.

### 5a Bevel, step and grooves

Sections 27, 28 and 33. Pictures `17-catalogue-1-detail`, `-2-detail` and `-4-detail`.

- The plain outline stays as it is; a detail replaces a stretch of it.
- Test the corners where a detail meets the edge of the band, and two details that nearly touch.

### 5b Beads and the finer grid

Sections 33 ("Beads, hammering and sparkle are heights", "The grid") and 34.

- The two ends of the cut-open band (`buildCutBand`) are made from the outline. With beads they have to be made from the points of the cut row itself.
- Measure with `?speed` and beads on both rings, with the processor held four times slower, next to the same drag on M1. While dragging, a ring has about four times the triangles of M1. If that is too slow, the spacing while dragging grows first (section 34).

### 5c The screens of Edges and Middle

Sections 26 to 29 and 35. Picture `18-details-3-laptop`.

- The panel gets its three places, and the line of section 35 comes back.
- A dimmed card, the amber note and the open info button are in no mockup: sections 26 and 28 describe them.

### 6 Hammered and sparkle

Sections 27, 33 and 34. Picture `17-catalogue-3-detail`.

- The largest rings come to about 1,000,000 triangles and 50 MB by a count on paper, right at the limit of section 33. If the real ones go over, the spacing of 0.06 mm grows a little: it is a starting value, so it goes on the list.
- Look at the cards too: a card picture of sparkle at the file's spacing is heavy.

### 7a Three files per ring

Sections 30 ("Three files per ring") and 33 ("The three files"). Picture `19-each-ring-sheet-files-3-detail`.

- Pinned here: the three files of both rings of Edge, Heirloom, Hammered and Sparkle, and the wax file of Classic. Those four designs come to Start in 8a, so take them from test data.

### 7b Page 2 of the sheet

Sections 30 and 35 ("Done and the sheet"). Picture `19-each-ring-sheet-files-2-a4`.

- Look at it as paper: print it to a PDF and make pictures of that. The fullest sheets are in Dutch, with bands of 3 mm thick, long names and a pair in two metals.

### 8a Eight starting designs

Sections 31 and 34 ("Views"). Picture `20-starts-test-rings-1-detail`.

- Flat, Bold and Ridge leave Start, not Shape.
- Remake the first stills when `test/page.test.js` asks for it.

### 8b The review

All of Part 4, and point 12 of the build prompt.

- Cura 4.12 is on this machine, with `CuraEngine.exe`, which works from the command line. The separate script can use Python with numpy.
- `node tools/refresh-prices.mjs` brings the prices of the day.
- Ask the owner again whether the four old `t3/…` branches and worktrees of M1 may go.

## Handover

Rewritten at the end of every phase. The next phase starts here.

- Done: the plan. The owner's answers to it are D141 to D143 in the design document.
- **Next: phase 1,** on the branch `m2-document`, which starts from `main`.
- The next free decision is D144, the next question Q101. No question is open.
- State: `npm test` gives 646 tests, 646 pass, 0 fail. Download: code 185 KB, data and styles 29 KB (Brotli).
- The address of the live app stays out of this public repository. The orchestrator has it.

## For the M2 review

Kept up during the build, so that the review does not depend on memory.

### Starting values changed

None yet.

### Strings added

Section 35 gives every other string; these it does not give.

None yet.

### Differs from the design document

None yet.

### Not done

None yet.

### Speed (section 12, with the limits of section 34)

| What | Budget | Measured | How |
|---|---|---|---|
| App code, download | at most 215 KB (D127) | 185 KB with Brotli | the app of M1, 22 December 2026 |
| Data and styles, download | at most 35 KB (D127) | 29 KB with Brotli | the same |

To measure on the Pixel 6 afterwards (D143): dragging with beads on both rings, and with sparkle on both, at 60 frames a second or more.
