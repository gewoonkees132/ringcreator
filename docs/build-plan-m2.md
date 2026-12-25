# M2 build plan

Approved by the owner on 22 December 2026. An orchestrator starts one agent for each phase, on Opus 5.6 at effort `max`; `docs/orchestrator-m2.md` says how they work. How M1 is put together, and what was learned while building it, is in the Handover of `docs/build-plan.md`.

## Build steps

One row is one phase. The numbers are the steps of section 36 of the design document. Steps 2 and 5 are split because they are large; 4, 7 and 8 because each has two parts that can be checked separately. New files are in bold. The language files, `app.css` and the list of modules in `index.html` change in most phases and are not named. The screens are checked with the `verify` skill. The orchestrator checks every phase; the last column but one names what comes on top.

| Phase | Branch | Phase ends | Files | Tests that prove it | Extra check | Status |
|---|---|---|---|---|---|---|
| 1 Test rings | `m2-document` | both sets download from Find my size | **`test/fixtures/v1/`**, **`core/testrings.js`**, **`ui/size/testrings.js`**, `library/sizes.json`, `ui/size/ways.js`, `ui/files.js`, `worker/`, `ARCHITECTURE.md` | both sets, also near 14.0 and 24.0 mm; every piece closed; the sizes in section 33 | none | done, 22 December 2026 |
| 2a Version 2 of the document | `m2-document` | every stored version 1 example opens with the same rings | **`library/details.json`**, `library/design.schema.json`; `core/`: fields, design, migrate, ops, diff, describe, sheet, library; `store/`: store, persist; `ui/`: model, hand, the Metal and Each ring steps | the Classic pair of section 32 byte for byte; the stored examples; random input; every operation; a saved undo history that still works after the upgrade | bug hunt (`/code-review`) on the cleaner and the upgrade step | done, 22 December 2026 |
| 2b What fits | `m2-document` | **live**; an old link shows the same rings in the live app | **`core/details.js`**, `core/profile.js`, `core/suggest.js`, `core/rules.js`, `library/rules.json`, `ui/values/shape.js`, `test/golden/` | every rule of section 28 on both sides of its limit; the table of widths; `makeRoom` against trying every width and thickness; the reference volumes of section 33 | spec-check on steps 1 and 2 | done, 22 December 2026 |
| 3 The seven surfaces | `m2-surfaces` | every surface looked at in every metal, on a flat and a round band; **live** | **`core/grain.js`**, `core/band.js`, `library/finishes.json`, `library/scene.json`, `worker/`; `render/`: materials, rig, stage, thumbs, print | the grain repeats without a seam; the two parts of a ring together equal the old mesh; no hash moves | none | done, 22 December 2026 |
| 4a The panel | `m2-panel` | the five surfaces without a shape can be chosen on laptop and phone | **`ui/steps/details.js`**, **`ui/values/details.js`**, `ui/steps/metal.js`, `ui/model.js`, `core/describe.js`, `render/views.js`, `library/scene.json` | the words of the row and the rail; the new views | none | done, 22 December 2026 |
| 4b Each ring and the info button | `m2-panel` | the plain route has as many taps as in M1; **live** | **`ui/controls/info.js`**, **`library/facts.json`**, `ui/steps/each.js`, `ui/hand.js`, the Shape and Width steps; for D145 `core/describe.js`, `ui/draw.js`, `ui/sheet.js` | every fact has both languages and a source; the taps, counted with real presses in M1 and in the new app; the parts on the drawing add up on every band | none | done, 23 December 2026 |
| 5a Bevel, step and grooves | `m2-shapes` | every combination is a closed solid | `core/profile.js`, `core/band.js`, `core/measure.js` | widths and depths worked out in the test; nothing outside the plain band | none | done, 23 December 2026 |
| 5b Beads and the finer grid | `m2-shapes` | the speed with beads is measured on this machine | **`core/relief.js`**, `core/band.js`, `worker/` | the height of a bead; a whole number of beads on every size | none | done, 23 December 2026 |
| 5c The screens of Edges and Middle | `m2-shapes` | every detail looked at from close by, at its smallest and largest | `ui/steps/details.js`, `ui/controls/slider.js`, `ui/draw.js`, `ui/steps/each.js` | the slider catches within 4 % of a mark; the sizes on the drawing; a reason and a button for every case in section 28 | none | done, 23 December 2026 |
| 6 Hammered and sparkle | `m2-shapes` | the largest ring stays under its limit; the speed with sparkle is measured on this machine; **live**, with 5a to 5c | `core/relief.js`, `library/details.json`, `render/materials.js` | patterns close on every size; nothing deeper than 0.3 mm; the largest ring | none | done, 23 December 2026 |
| 7a Three files per ring | `m2-shapes` | all files download, and their hashes are pinned | `core/`: profile, band, stl, sheet; `worker/`, `ui/files.js`, `ui/steps/done.js`, `test/golden/` | the wax solid is 0.2 mm wider and 0.1 mm thicker with the same inside; the plain file equals M1's | none | done, 23 December 2026 |
| 7b Page 2 of the sheet | `m2-shapes` | the sheet prints as two pages, and as one for a plain pair; **live** | **`ui/optionsheet.js`**, `core/sheet.js`, `ui/sheet.js`, `render/print.js`, `print.css` | when page 2 is there and what it lists; the PDF has one or two A4 pages in both languages | spec-check on steps 5 to 7 | done, 25 December 2026 |
| 7c Clean borders, round feet and the switch for what stays bright (D154 to D156) | `m2-shapes` | the borders of dents and facets and the feet of beads are clean at rest and in the files; the switch shows only where it changes the ring; **live**, with 7a and 7b | **`core/borders.js`**, `core/relief.js`, `core/band.js`, `worker/client.js`; for the switch `core/details.js`, `ui/values/` | the feet and the borders against section 33; thousands of random rings as solids, with more than one seed; the switch over every combination of details | none | done, 25 December 2026 |
| 8a Eight starting designs | `m2-starts` | **live** | `library/designs.json`, `ui/steps/start.js`, `render/thumbs.js` | every chip matches a design; the six M1 pairs keep their hashes, from test data of their own | none | done, 25 December 2026 |
| 8b The review | `m2-starts` | repairs are **live**; everything point 12 of the build prompt asks for is shown; then wait for the owner | repairs only | the whole suite; every kind of STL opened in Cura and checked by a separate script | spec-check on all of Part 4 | next |

**Every choice with every other** is 5,376 rings: four choices for the edges, four for the middle and seven surfaces, on six shapes, at both ends of width, thickness and size. Five surfaces have no shape, which leaves 2,304 different solids. `npm test` builds them all at the coarser spacing used while dragging (one took 0.1 to 0.2 s in a trial), spread over several test files, which Node runs side by side. The file's own spacing gets a separate run at the end of 5b, 6 and 7a. The narrowest and thinnest bands leave most details off, so the smallest band on which each combination fits is tested too.

### How the branches are kept safe (D142)

- `main` gets whole steps, by a pull request that the orchestrator merges once the tests are green here and on GitHub and `verify` has run.
- A branch goes to GitHub at the end of every phase. The repository is public, so the unfinished code can be seen.
- Cloudflare deploys `main` only, by its documentation. With its preview builds on, it would also write the address of the live app in every pull request. They are off since 22 December 2026, and have to stay off.
- A fault in the live app is repaired on `main` by itself. `main` is then merged into the branch.

### Where the plan differs from section 36 and the build prompt

The owner agreed to these on 22 December 2026.

- An orchestrator with one agent per phase takes the place of the sessions the owner would start by hand.
- The examples of version 1 are stored at the start of phase 1, not in step 2: step 1 already adds `testring` to the document.
- Hashes are pinned at two moments, each hash once. Bold's and those of the test rings in 2b, because they go live there; those of the other new files in 7a.
- From step 4 until phase 6 the live panel had Surface only. Its line then read "Plain is a fine choice. Or choose another surface."
- Phases 5a to 6 go live before phase 7. The owner asked for it on 23 December 2026: "can we push m2 - 6 to main, so i can review it on the worker." Until 7b was live, the 3D file and the sheet of a ring with a bevel, a step, beads, a groove or a pattern were those of the plain band, and the sheet said "None" beside Details.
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
- *D145 is built here,* because this phase works on the Shape step: the dome or ridge, the side and the inside curve to 0.01 mm, and the side as what the other two leave of the thickness (section 3.2). It shows in three places that have to agree: the drawing in the cut-open view (`ui/draw.js`), the figure beside a slider (`ui/values/shape.js`) and the sheet (`ui/sheet.js`). Rounding each part by itself is not enough: a Classic of 4.0 × 1.7 mm is 0.61 + 0.71 + 0.37 = 1.69. That happens on two in five Classic bands. With the side as what is left it reads 0.72, at most 0.01 mm from the real one. The longer figures also have to fit where the short ones stood.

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

For whoever starts M3 or repairs something: what is there and how it is put together. The Handover of `docs/build-plan.md` tells what M1 laid down, and most of it still holds; "Changed since M1" below says where it does not. The numbers of sections are those of the design document.

### Where M2 stands

- **All of Part 4 is built.** The owner goes through `docs/m2-review.md` and judges it. The lists for that are below, under "For the M2 review". M3 waits for the answer.
- **What a couple has:** eight designs to start from; edges, a line in the middle and seven surfaces, on both rings or on one; a reason and a button wherever something has no room; three files for each ring; a second page of the sheet, for the jeweller; test rings to print; and saved designs and links of version 1 that open with the same rings.
- **Going live.** `main` goes live with every push. A pull request gets no preview from Cloudflare, and that has to stay so (D142). The address of the live app stays out of this public repository: ask the owner for it.
- **State.** `npm test` gives 1220 tests, all pass, in about 45 s. 99.70 % of the lines of `core/` are covered, and CI keeps a floor under that. `tools/shots.mjs` gives 720 pictures. The download is 260.3 KB of code (270 at most) and 38.6 KB of data and styles (40 at most), with Brotli (D144, D146). The plain route takes six taps, as in M1.
- **The files.** 40 of them are pinned in `test/golden/`, which is guarded. Of the twelve of M1 two changed, both rings of Bold (D112). The file itself says of every other hash why it is as it is. A hash changes only when the owner asks for another shape or another file.
- **Numbers.** The next free decision is D157, the next question Q116 (Q113 to Q115 stand in the review).
- **The check scripts are not in git.** They lie in `.scratch/` of the checkout this was built in, with a README that says how each is called and what it gives. Copy that folder before the checkout goes.

### The document

Sections 29 and 32.

- *A ring.* `ringDesign(design, index)` gives its `edges`, `middle` and `surface` beside the rest. That is the wish of the couple, always whole and within its ranges. What is built of it says `core/details.js`.
- *The choices* are in `library/details.json`, a list for each place. A setting of a choice is a range with a step, a start value and marks, or a list of options with a start value. `core/library.js` reads them: `PLACES`, `PLAIN`, `findDetail`, `settingsOf`, `standardDetail`.
- *Old documents.* The cleaner is `normaliseDesign` in `core/design.js`, the upgrade step `UPGRADES[1]` in `core/migrate.js`. `upgradeStep` beside it does the same for a step of a saved history. They take no value from the library, on purpose: a start value that is tuned later must not change an old ring. Version 2 is live, so another change to the structure takes a version 3 with an upgrade step of its own.
- *A saved history.* `readHistory` in `store/persist.js` ends it at a step that no button makes. It asks for the undo and redo line of a step with words that answer to every key, so a line that looks up its words by an argument of the step has to refuse by itself what is not there, as `ringName` does. `trimHistory` never drops the design on show.
- *Operations.* `setEdges`, `setMiddle` and `setSurface` take one whole value. An unknown choice or a missing setting throws; a number outside its range moves to the end, with a note such as `edges-min`. `overrideRing` takes one of the three places; `linkRing` takes `details` as well, for all three.
- *Two operations in one undo step:* `commit([{ operation, args }, …])`, of the store and of the model. When one throws, nothing has changed. The undo line names the last one that changed something, so what makes room comes first and the choice last.
- *What visitors have in their browsers* is kept in `test/fixtures/`, and those files are never changed: `v1/` has eleven designs of version 1, made by pressing the buttons of the live app of then; `left-start.json` has three that came from Flat, Bold and Ridge while they stood on Start. `test/v1.test.js` and `test/left-start.test.js` open them as a document, a link and a history. Bold is the only ring of version 1 that changed, and `CHANGED` in the first has its new sizes, worked out by hand.

### What fits

Sections 28, 32 and 33, in `core/details.js`.

- *`fitDetails(ring, library)`* takes what `ringDesign` gives and says what is built. For a flat band of 5.0 × 1.8 mm with a bevel, a groove at one third and matte:

  ```
  edges:   { type: 'bevel', width: 0.8, depth: 0.6 }
  middle:  { type: 'groove', width: 0.5, place: 0.33, depth: 0.5, at: [-0.578], under: 1.3 }
  surface: { type: 'matte', where: 'between' }
  strips:  [{ from: -2.5, to: -0.328, bright: true }, { from: -0.328, to: 1.7, bright: false }, { from: 1.7, to: 2.5, bright: true }]
  stops:   true
  leftOff: []
  ```

  Places are in millimetres from the middle of the band; left is negative. `at` is the middle of each line, `under` the metal below it. The strips cover the outside from side to side. `stops` is whether the two positions of the switch "Between the edges | All of the outside" give another ring. A place that is left off is `none` or `polished`, and `leftOff` has `{ place, reason }`: `ridge`, `side`, `narrow`, `room` or `thin`.
- *Who asks what.* The pictures and the two files with details ask `pictureRing`; the words, the drawing and the sheet ask `builtRing(design, index, library)`. Nothing else works out what is built.
- *What makes room.* `makeRoom` gives null for a choice that fits, otherwise the reason and the smallest change of the width or the thickness that helps, or none. `adviceOn` is that answer for the screens: which ring it is for, whether it is more or less than now, and whether another shape helps. `leftOffs(design, library, only)` lists what is left off. `roomLine` in `core/describe.js` makes the sentence: it speaks of the measure that the button changes, and where no figure is true it gives none (`fit.thin.short`).
- *What the switch covers* is `innerPart(built)`: `between`, `line`, `sides`, or null where the switch does not show and no word is said about it (D156). It needs a ring as it is built.
- *Lengths are whole nanometres* inside the module. Compare no length of a detail in plain millimetres: a limit that is met exactly has to count as met (D141).
- *The numbers:* `fits` in `library/rules.json` has the limits of section 28, `library/details.json` the figures of section 33 beside the settings of each choice. `shaped` marks hammered and sparkle.
- *The 0.25 mm of side* is `side.least` in `library/rules.json`. `resolveProfile` in `core/profile.js` holds the dome or the ridge down for it, and `tuningCap(ring, part, library)` in `core/suggest.js` says where a slider of fine-tuning stops and why.

### The outline and its lines

Sections 27, 28 and 33, in `core/profile.js`.

- *Two outlines.* `buildOutline` is the plain band: what fits, the weight, the views, page 1 of the sheet and the test rings go by it. `linedOutline(ring, detail, library)` is that outline with the lines cut into it, and every mesh of a ring is made from it. Without a line, beads or a pattern it gives the plain outline, to the last bit. `core/details.js` imports `core/profile.js`, so what fits is handed to the outline; an import the other way round is a cycle.
- *How it is cut.* The outside with its two sides is a list of rows: the side, the slant of a bevel or the tread and the wall of a step, a strip of the outside, the wall of a groove, its floor, and so on. `cut` lowers a stretch of a row, `where` finds a place on it, `mirrored` makes the left edge. Between two rows comes a corner with the curve of section 16. The inside is copied from the plain outline.
- *`curves`* of an outline has the first and the last point of every curve between the two sides. Every strip of `fitDetails` begins and ends on one of them, or where a channel ends (`curvesBeside`). There a surface stops, and a pattern runs out.
- *An edge goes less deep* where the inside corner would leave less than 0.01 mm of straight side under it. `depth` in the answer of `fitDetails` is always what is built.
- *A row of beads* is points and nothing cut: one on the middle line of each row, at the foot of its half balls, where its channel begins to rise and where it ends. `beads: [{ at, size, floor, rim }]` says where. A pattern gives `across`, how far each point lies from the middle along the outline, and `corner`, how long the rounded edge is.
- *For wax* everything is laid out as designed. What moves gets points with a `lift`, and `placed` puts such a point 0.1 mm further out, square to the outline there: the outside, its rounded edges, the sides and a bevel. The inside, the floors and the walls stay. A wall goes up to where the moved outside stands above it (`meets`), and `sideCorner` draws the corner where something that stays meets the side that moved. `bed`, beside `points`, is where each point lies as designed, so the wax has as many beads as the ring, in the same places.
- *How far apart the points lie* is measured on the outline itself (`shareOf`), so the wax has points and columns of its own. A plain ring keeps the 96 points and 360 steps of section 16.
- *The numbers* are `lines` and `wax` in `library/rules.json`.

### The mesh

Sections 16, 27 and 33, in `core/band.js`.

- *One grid for every mesh.* `gridOf` puts the outline and its relief together, and `buildGrid` cuts every cell in triangles. A solid is closed because cells share their points. There are two levels: `'rest'`, the picture at rest and the file, and `'drag'`, the light mesh that follows a hand.
- *How a cell is cut.* As section 16 says, but under beads and under a pattern: there a light mesh takes the shorter of the two diagonals (D147, D150), and a mesh at rest follows the borders (below). Where both diagonals are as long, the cell stays as section 16 has it, so that rounding never decides.
- *In two parts.* The worker makes every mesh of the screen with `buildPicture(ring, detail, library, arc)`. For a polished ring that is `buildBand`, or `buildCutBand` for a ring that is cut open, to the byte. With a surface it is the same triangles, the polished ones first: `split` says where the others begin, `carries` which steps of the outline they are, and `places` holds two numbers for every point, its place in the grain. A whole ring then has its first row of points once more at the end, or the grain would run back in the last column.
- *The number of columns* hangs on the ring alone. With beads it is an even number to a bead, one through the middle of each and one between every two; without beads it is what the spacing asks, in four quarters that are alike. A mesh of a ring with beads, cut open with an odd number of them, goes through a gap at its other end, so the two ends have shapes of their own.
- *The largest ring.* `mesh.most` in `library/rules.json` is the limit of 1,000,000 triangles, the room for borders and feet counted with it. A ring that would go over it gets fewer columns: 27,809 of the 252,000 widest and thickest do, and their columns lie at most 0.0797 mm apart. The largest file as designed has 993,198 triangles, 49.7 MB, the largest for wax 969,680.

### Beads, dents and facets

Sections 27, 28 and 33, in `core/relief.js`, `core/pattern.js` and `core/borders.js`.

- *`reliefOf(ring, outline, detail, library)`* makes heights, square to the outline. It gives null for a ring without beads and without a pattern, and otherwise `around`, how many columns; `start`, where the first one stands; `bumps`, which steps of the outline it reaches; and `sliceAt(share)`, the outline at that place of the circle. `sliceAt` fills the same object every time: copy what you want to keep. At rest there are `follow` and `spare` as well, for the borders. The points of the grid move, and what is added belongs to the cells on both sides.
- *A pattern is a sheet of its own.* `patternOf(surface, round, reach, library)` in `core/pattern.js` gives how many dents or facets go round, and `at(x, y)`: the height there, zero or negative, how fast it rises both ways, and the `face`, which dent or which plane lies on top. `on(face, x, y)` gives the height of one face at any place. It is one object, filled anew every time.
- *Nothing shifts* while a size or a line is dragged. The chance of a dent or a facet hangs on its row, counted from the middle of the band, and on its place, counted from the top of the ring both ways (`chance` in `core/math.js`, in whole numbers). The points of the outline stand at whole steps from the middle too.
- *How deep a point goes:* square to the outline, and no deeper than 0.12 or 0.3 mm, than `relief.fold` allows on a sharp rounding, where points that go down come together, and than `relief.lip` allows beside a line. On a Ridge the points beside the middle go down as a fan, or they would pass each other.
- *Where a pattern stops:* 0.15 mm beside a line (`relief.out`), and at a side of the band over the whole rounded edge.
- *Borders and feet.* On a grid the edge between two dents, and the foot of a bead, are steps. In a mesh at rest and in a file `followBorders` in `core/borders.js` makes the triangles follow them, on the flat sheet:
  1. A point of the grid with another face beside it goes to the nearest corner where three faces meet, or else to the nearest edge, at most 0.49 of the way to its neighbours, so that no cell can fold.
  2. A side whose two ends do not lie on one face gets a point where it crosses the edge. That point belongs to the side, so the cells on both sides have the same one.
  3. A cell is then a polygon of its four corners and up to four such points, and is cut along lines that lie on one face.

  The numbers are `relief.borders` in `library/rules.json`; without them no point moves (`withoutBorders` in `test/helpers/library.js`). Where a pattern runs out, or a point is held back, the point lies on every face (`ANY`) and stays.
- *Traps in it.* On a rounded edge the points that go down come together, so a cut that is fine on the sheet can turn a triangle over on the metal. `followBorders` looks at the triangles themselves, from straight above (`isTurned`, `UPRIGHT`), and where one stands wrong it does everything once more without points on the sides of that cell: about 1 ring in 60 with sparkle. Three dents need not meet in one corner although each two of them do: the search takes at most eight steps and may find nothing. A flank of a facet ends where another flank of the same facet is lower: `over` in the answer of `on` says how far it has ended.
- *A bead* is a dent to that module, and the floor beside it one more face. A bowl with the same foot stands in for the ball, which spares a root; the height and the light on the metal are those of the half ball. On a dome a row is drawn larger, both ways (`scale`), or a foot would come out as an ellipse. A row of beads and a pattern are each a `Part` of one sheet, so a ring can have both.
- *The light.* A facet looks one way all over, so it flashes as a whole when the ring turns: a point on an edge comes once for every face that meets there, each lit as its own face, and those copies lie in one place to the last bit. In a light mesh a triangle has the light of the facet that two of its corners lie on. A dent and a bead are round and lit so, and a bead's light ends at its foot. A file has no light, and each point once. The light of a mesh for wax is not right on a bead: no picture draws one.
- *What it costs:* at most 3 % more triangles, and time: at rest the worker takes some 50 ms for a mesh with beads or hammered and 0.3 s for one with sparkle. So such a ring shows its light mesh first and gets sharper a moment later (`hasRelief` says for which rings that goes).

### Surfaces, grain and stage

Sections 16, 17, 27 and 34.

- *`pictureRing(ring, diameter, library)`* in `core/details.js` is what the stage, the small pictures and the file as designed draw: the shape and the sizes, the three places as they are built, and the strips.
- *Where a surface ends:* on the rounded edge of the band, or on the rounding of the line beside it, with 0.7 of that curve bright (`rules.edge.bright`).
- *The grain* is `drawGrain(id, library)` in `core/grain.js`, with its numbers in `library/finishes.json`: `strength`, `size` and `strokes`. The way the lines run is in the places of the mesh and not in the grain, and a whole number of grain pictures lies round a ring. It is measured from the middle on a plain ring, and from the right edge on a ring with lines or beads, so it lies still beside a groove that moves.
- *Tuning a grain.* three.js looks at the difference in height between two pixels of the screen, so a grain is at its strongest when it is about as wide as a pixel, and gone when it is much finer. Look at every change with the whole pair in view on a laptop at 1x and 2x and on a phone, and from close by.
- *The materials.* `materials.of(metal, surface)` gives one for a polished ring and a list of two otherwise. `materials.ready(surface)` resolves once the grain is there and the card has its program; it never fails.
- *Two workers* (D154): one makes the light meshes that follow a hand, the other what takes long: the meshes at rest, the grains and the files. `createMeshClient` in `worker/client.js` hands the work out by `detail`; of two meshes for one slot the newest counts, whichever worker made it. The worker for what takes long starts first. What it answers at once, the files and the grain, is the table `DIRECT` in `worker/engine.js`, and a file comes as a Blob, so saving one never holds the page.
- *What the stage waits for.* It keeps the old picture until the mesh and the grain are both in. For a ring with beads or a pattern it asks for the light mesh first (`ask` in `render/stage.js`). With the band cut open the mesh of that view goes before all others (`refresh`), and a finer mesh of a ring that nobody sees does not draw the finished picture again (`showsWhole`).
- *New triangles.* The triangles of a ring with `bumps` change with every mesh, so `render/rig.js` makes a new geometry for each. It gives the sphere round a ring by itself, and a tap looks at the plain band in 48 steps (`targets`): both spare a walk through all points.
- *Between two frames of the finished picture the camera stands aside* by a part of a pixel. Whatever asks where something is on the screen takes that off first, as `project` does.
- *Small pictures* are made one per frame, in the order they were asked for (`render/thumbs.js`). Those with whole rings on them, the cards of Start and the rows of the metals, take the light mesh of a ring with beads or a pattern (`SMALL`). `bare: 'plain'` in a request leaves out the edges, the middle and a pattern, as on the cards of the shapes; `'polished'` a fine surface as well.
- *The views* are in `library/scene.json`: `details` turns the pair to 62°, and on Each ring only the chosen ring (`eachDetails` in `composeView`); `detailCard` is for the cards of the places, `designCard` for those of Start, `pairCard` for the head of the sheet and the message over a link, `optionPair` for page 2. `pairLayout` and `pairShot` in `render/views.js` take the numbers of a view, so another way to turn the pair is one more entry there. The view that is cut open shows the half of the ring from 0.75 to 1.25 of the circle (`views.cut.keep`), so the left of the cross-section is left on the picture.
- *Kept pictures.* The stamp in `main.js` covers `scene.json`, `metals.json`, `finishes.json`, `details.json` and `rules.json`: after a change there a browser draws the pictures it kept again. A change to the scene or to `finishes.json` also asks for new first stills (`node tools/stills.mjs`).

### Three files for each ring

Sections 30, 33 and 34.

- *Which files there are* is in `core/files.js`: `FILE_KINDS` has the three, `fileKinds(design, library)` those a design has. `fileRing(design, index, kind, library)` is what a file holds, `fileNames(design, kind)` what it is called, and `ringStl(ring, library)` writes it.
- *Plain* is `ringOf`, the file of M1 byte for byte, whatever is on the ring. *As designed* is `pictureRing`, the ring of the stage at rest, point for point. *For wax* is that ring polished, with `extra`, 0.1 mm: dents are hammered into the finished ring and facets cut into it (D153). Commit `173a750` took the dents out of the wax. To put them back, start from it: a plain `git revert` no longer goes in by itself, because the borders and the feet were built on it. D153, section 30 and the two hashes of Hammered for wax have to change with it.
- *The choice on Done* is `model.fileKind()`, with `setFileKind` and `fileKinds`. It belongs to the visit: it is in no design, no link and no undo step. When the last detail with a shape goes, the switch stands on Plain; when one comes back, on what was chosen before.
- *The sentence under it* is `fileText(design, kind, library, words)`. The sentences of all kinds lie over each other in one place and only the chosen one is seen, so no button moves.

### Page 2 of the sheet

Sections 30 and 35.

- *Whether there is one* says `hasOptions(design, library)` in `core/options.js`, and all that hangs on it asks there. *What it says* is in the same module: `optionRows`, `optionSections` and `optionFoot`. Where a surface lies is read off the strips it covers and not off the setting "Where", so two settings that come to the same say the same.
- *The page* is `ui/optionsheet.js`; `createSheet` in `ui/sheet.js` keeps it ready with page 1. What both draw with is in `ui/paper.js`. The cross-section is the outline of the file as designed, cut through the middle of a bead of every row, and its sizes are those of the drawing in the app (`measured` in `ui/draw.js`). So the table, the drawing and the file say the same.
- *It always fits.* On page 2 the lines for notes give way first, from seven to two, and then the pictures, from 50 mm to 34. On page 1 the white between the rows gives way, by up to 14 mm, and a title that would take three lines gets smaller letters. That white is in whole pixels: Chrome lays a page out in 64ths of a pixel, and with millimetres there a sheet that had room came out a pixel lower now and then.
- *Never something old.* A picture or a code that no longer fits the design is taken off at once, and `keepReady` makes what is missing in rounds for as long as the sheet does not fit the design on show. The button waits 8 s at most and then prints without the pictures; without 3D it prints at once.

### Start and its eight designs

Sections 3.1, 31 and 34.

- *The designs* are in `library/designs.json`, in the order of the table of section 31. One names only the places that are not plain, each with its whole value, and under `own` what ring B has of its own. `startValues` in `core/design.js` fills in the rest. A design is added or changed there and in `i18n/`, without code. The rings behind the hashes are written out in `test/helpers/designs.js`, and `test/golden.test.js` holds the cards against them.
- *Which card is chosen* says `startingDesignOf` in `core/ops.js`. It goes by what was asked for and not by what is built, on both rings.
- *The last row of cards in sight is a cut one,* or nobody would see that there are more. That hangs on the height of the window, the words above the cards and the size of a picture (60, 70 or 80 px side by side, a card of 104, 112 or 128 px on a phone). The ranges are in `app.css`, worked out for the words of today in the language where they are longest: after a change to one of those, run `.scratch/8a/room.mjs`. On a phone on its side nothing of the second row shows; that stands under "Not done".
- *The place of a picture has a fixed size* in each range of windows. One that grew with the window would ask for eight new pictures at every step of the way. `ui/pictures.js` keeps one picture of each design in the browser.

### The row Details, its places and Each ring

Sections 26 to 29 and 34.

- *Which place is open* is `model.place()`: `edges`, `middle`, `surface`, or null. `openPlace(place)` opens one, `openPlace()` the one that was open last, `openPlace(null)` closes it.
- *The panel is part of the step Metal.* `goTo('metal')` from Details closes the panel and leaves the step as it is, so "this changes ring A only" stays (section 3.5). Every other `goTo` opens a step and works that line out anew (`lookAgain`).
- *`createDetails`* in `ui/steps/details.js` makes the row and the panel; *`createPlaces`* in `ui/values/details.js` is the three places as one control, for the panel and for the open row of Each ring alike. It takes the choices and their settings from `library/details.json`: one with `options` becomes a switch, one with a range a slider, or a ruler on a phone.
- *What a slider shows* is worked out in `ui/values/setting.js`, without a page, so tests reach it. A thumb that stands where the band ends keeps what was asked for (`kept` in `createScale`): the wish stays.
- *What has no room:* `roomNote` in `ui/values/room.js` makes the note with its button, `roomSteps` in `ui/hand.js` the one undo step behind it. A dimmed card and an amber note use the same.
- *The amber notes* are `createLeftOff` in `ui/values/room.js`. How many show is style: one on a phone and in the lowest windows, three on Shape, else all. On Shape and on Each ring they hang at the bottom of the panel, over what is scrolled behind them. `uncover()` brings what has the focus out from there: after a key at once, after a mouse only when the click is done, and never while a hand holds a slider.
- *On a phone* the dock is 262 px high for every choice. Only a line about ring B and a note of three lines make it higher, so measure it when you add something.
- *Each ring* opens the place itself, every time it is brought up to date. The chosen ring then stands turned, and the other one stays as it was.
- *A tap on a name* takes hold, moves and lets go in one press. `model.atOnce(work)` tells the page once of all that, and `tap` of `createHold` in `ui/controls/slider.js` uses it.
- *Words go by what is built,* and so does the rail: `differing` in `core/describe.js` names the details where the two rings differ as they are built. The marks in the rows of Each ring and "this changes ring A only" go by what ring B has of its own (`isOwn` in `core/diff.js`), also where that has no room.
- *Two rings with the same choice and another setting* are told apart by `detailsName(ring, library, words, capitalFirst, beside)`: "groove, one third", "brushed, across".

### Notes, facts and the focus

Sections 11, 26 and 35.

- *A fact* is a line in `library/facts.json` and two sentences, `<id>.fact` in `i18n/`. A choice without one has no button. The tests hold every source against `docs/research/`.
- *`createInfo`* in `ui/controls/info.js` is the button and its note. `behind(words)` puts it in a sentence, `over(holder)` on a chosen card, because a card is a button and cannot hold another one. The button is 24 px and lies over room that the words keep behind the last one (`.info-room` in `app.css`), so it makes no line higher. Under a finger it is 44 px or more: that area reaches further up than down, because the cards below lie over its lower part.
- *The focus is always in sight.* A list keeps 4 px free around what it brings in sight (`scroll-margin` in `app.css`), the row of chips brings a chip that stands half past its side into sight (`ui/controls/chips.js`), and in Details the card that has the focus stays in sight when its settings open below it (`choose` in `ui/values/details.js`).
- *Nothing makes the page longer than its window.* A label that is out of sight is placed at the top of the page unless its parent is placed (`.name-field` in `app.css`), and then a browser that brings something in sight can move the whole page.

### The test rings

Sections 5, 31 and 33. All of it is in `core/testrings.js`: which set is offered, its sizes, the solid and its file. A test ring is a `flat-court` from the ordinary `buildOutline` and `buildBand`, so a change to that outline changes these files too. The numbers are `testRings` in `library/sizes.json`, and a character on a tab is a list of strokes. The page is `ui/size/testrings.js`.

### Changed since M1

What the Handover of `docs/build-plan.md` says otherwise.

- `createFiles({ model, engine })` takes the whole client of the worker, and gives `save(index)` and `saveTestRings(index, sizes)`. `createWays({ model, files, onSheet })`. `createShape`, `createWidth` and `createMetal` get `say` beside `model`, for a screen reader.
- `buildBand(ring, detail, library, steps)` takes the number of steps round. Left out, it is that of the level of detail; a ring with beads or a pattern has its own.
- `tuningCap` takes the whole ring and gives `{ value, why }`. `sizeInFile(diameter)` in `core/sizes.js` writes a size for a file.
- `createSwitch` has `shown`, the options there are now, and `notes`, what a screen reader hears with each. `whileBusy(button, job)`, `whole(text)` and `isStacked()` are in `ui/dom.js`.
- `formatParts` in `core/describe.js` writes the dome, the side, the inside curve and the depth so that they add up to the thickness as it is written (D145). The drawing, the figure beside a slider and the sheet all ask it.
- A picture in a button takes no pointer (`pointer-events: none` in `app.css`): a card gets a new picture by itself, and a browser gives no click when what was pressed is gone by the time the button comes up.
- The page has two workers, a small picture of a pair two views, and Start eight designs.

### After a change, run

`npm test` always, and the `verify` skill for anything a visitor sees. Then these, all in `.scratch/`; its README says how each is called and what is good. Never more than six browsers at a time. A check that fails on a busy computer is run once more by itself before you believe it.

| After a change to | Run | Takes |
|---|---|---|
| anything a visitor sees | all 720 pictures before and after: `8b/shots.sh <folder>`, then `orchestrator/compare-all.mjs <before> <after> 40`; for what differs `5c/again.mjs` says whether the code did it | 3 min |
| the screens | `7a/checks.sh`, then `7a/after.sh` | 2½ and 3½ min |
| what gets the focus, or what hangs over a list | `8b/tabs.mjs`, `8b/card-focus.mjs`, `8b/list-focus.mjs`, `8b/keys.mjs` | ½ min each |
| Start, its cards, chips or words | `8a/room.mjs`, `8a/check-start.mjs` | 1 min |
| a starting design | `8a/through.mjs`, `8a/sheets.mjs` | 1 min |
| a place with a small picture, or how one is made | `fix/all.sh now`, `fix/lost.mjs`, `fix/crash.mjs` | 5 min |
| the row Details, its places, the sliders, what has no room | `5c/run.sh`, `5c/sweeps.sh`, `d156/panel.sh`, `orchestrator/room-lines.mjs` | 4, 1 and 3 min |
| what stays bright, or the switch for it | `d156/walks.sh` | 1 min |
| the info button, or a sentence with a fact | `4b/check-4b.mjs`, `4b/sweep-info.mjs`, `5c/infoline.mjs`, `8b/info-area.mjs` | 1 min |
| Done, the files or their names | `7a/check-7a.mjs` | ½ min |
| the sheet, its words or `print.css` | `d156/sheet.sh <seed>` | 3 min |
| any word | `8b/words.mjs`, which writes `docs/m2-review-words.md` | – |
| the document, the upgrade step or a saved history | `2a/differential.mjs`, `2a/check-history.mjs`, `check-v1.mjs` | 1 min |
| the outline or its lines | `7a/same-as-before.mjs`, `5a/fuzz.mjs`, `7a/d153/all-runs.sh` | ½, ¼ and 7 min |
| beads, a pattern, their borders or feet, or how a cell is cut | `d155/random.sh`, then `d155/turned.mjs 1/5 480 <seed>` to `5/5` | 5 and 8 min |
| a spacing, a size or a limit in `library/` | `d155/most.mjs` and `d155/largest-now.mjs`: the largest file | 1 min |
| a file | `7a/files.mjs` and `python -P 7a/look.py`, which reads the files without our code; `slice/slice.sh` for Cura's engine; `7a/d150/hashes.mjs` for every pinned file | 1 min |
| when the stage draws or asks for a mesh | `d154/settle.mjs`, `d154/wait.mjs go`, `d154/project.mjs`, `d154/frames.mjs`, one at a time | 2 min |
| the grain, the materials or a worker | `3/states.mjs` | ½ min |
| anything in `core/`, at the end | the fault scripts: `5b/found.mjs` first (every fault must find its place in the code), then `7a/d153/faults-older.sh` and `d155/all-faults.sh`. They put one fault at a time in a copy and say which ones the tests do not notice | ½ and ¾ hour |

### Watch out

- **Random rings find what a list does not.** With sparkle about 1 random ring in 300 had a triangle turned over, from five causes, the rarest in 1 of 16,000 rings, and no list had one. Try a change to the borders on thousands of random rings, with more than one seed.
- **A test copied from its code proves nothing, and an idle rule neither.** Tests of numbers that the owner may tune need a library with other numbers: `tuned(…)` in `test/testrings.test.js` shows how.
- *Never `deepEqual` two meshes, grains or files.* When it fails, Node takes minutes to write out how they differ and seems to hang. Use `sameAnswer` in `test/worker.test.js`, `same` in `test/picture.test.js`, or `Buffer.compare`.
- *Count the tests with `npm test`.* `node --test` by itself also counts the files in `test/helpers/`.
- *Two runs of the same code do not give the same pictures to the pixel:* now and then up to 1,600 pixels are off by up to 10 %, up to 21,000 in a picture from close by. Prices of more than two days ago get their date under the figure, and the sheet has the date of the day, so take both sets on one day.
- *A shot of Start that ends with "no answer after 30 s":* the pair had begun to sway, as it does after six seconds of rest. Take it once more, or ask for `prefers-reduced-motion: reduce`.
- *"Ending Chrome: no answer after 10 s"* on a busy computer comes after the work is done. It leaves a folder `ringcreator-chrome-…` in the Temp folder of Windows.
- *Do not read the stage with `toDataURL()`* from its canvas on the page: the browser may have handed the frame on, and the picture is empty. `app.stage.still()` draws one.
- *The sheet is not laid out on the screen:* its layout exists on paper only, or with print media emulated. A page that is too high is cut off without a word, because `.paper` hides what runs over. So look at the foot, and do not only count the pages.
- *Leave `:has()` out of `print.css`;* a test says so. Browsers of the baseline (D89) drop every rule that has it. `subgrid` stands in a declaration of its own for the same reason.
- *A finger area over a card swallows its taps,* and no picture shows it. Check with real touch.
- *A small picture for one more place on the page is asked for once more,* also when it is the same one: `stage.picture` makes it once and gives everyone who asks a canvas of their own. After a change to such a place run `sh .scratch/fix/all.sh now`: real presses in random orders, and every picture held against the one that should be there.
- *After a press the pictures come one at a time.* Whoever presses Next in the very moment the 3D is there gets the cards of Shape after what is left of Start. A check that presses that fast has to wait for them.
- *A stand-in for `Worker`* in a check has to read the option `type`, or the page says that the browser is too old (`boot.js`).
- *An old script in `.scratch/`* may edit the source. Read it before you run it.

### For later

- *Dragging a pattern faster.* A ring with hammered or sparkle gives the graphics card new triangles with every mesh, which costs some frames on a slow phone. Two ways win it back, both measured and neither built: writing the new triangles into the buffer that is there, or cells that keep one diagonal while a hand drags. The second asks for a change of section 33, so it is for the owner.
- *A pattern that follows the hand faster.* The owner lets it be for now (D149). While the band is cut open three light meshes are made for every change and only one is in view: asking for that one alone would take a third of the time. The camera then has to go by the ring of the cut mesh, and the whole rings have to be there again before the view goes back.
- *A start with one worker less.* If the first picture turns out too slow on the Pixel 6, start the worker for the light meshes only after it (`startBoth` in `worker/client.js`).
- *A fact with a link.* `library/facts.json` has an empty place for one. A press on the note closes it now; with a link in it that has to change.

## For the M2 review

Five lists for the owner. Each begins with what you should know if you read only that. What to try, to look at and to decide is in `docs/m2-review.md`.

### Starting values changed

**In short**

- Seven numbers of the document changed and one came in. All eight are about how something looks.
- No size of a ring changed: every width, depth and limit is that of the document.
- Six belong to the surfaces. Matte looked like polished on a flat band, so it is rougher now. The grain of sandblasted could not be seen with both rings in view, so it is twice as strong. Brushed and ice matte moved a little.
- Two belong to the cards of Start: the rings fill more of their picture.
- Where the document left a number open, the build chose one. Most say how finely a shape is built, and show nowhere.
- Nearly all are in `library/`, so you can change them without touching code. Two are worth a look before you do: sandblasted beside matte, and the pictures of Start.

**Changed**

| What | In the document | Now | Why |
|---|---|---|---|
| Matte, roughness | 0.34 | 0.50 | on a flat band it looked like polished |
| Brushed, roughness | 0.30 | 0.36 | nearer to matte, so that only the lines catch the light |
| Brushed, stretch along the lines (`anisotropy`) | 0.55 | 0.20 | stretched further, a flat band that is brushed along was one dull tone, and no light moved over it |
| Brushed, strength of the lines | 1.1 | 1.2 | to see the lines with the whole pair in view |
| Ice matte, roughness | 0.20 | 0.26 | it flickered while the ring turned |
| Sandblasted, strength of the grain | 1.6 | 3.4 | to see the grain with the whole pair in view |
| Card of Start, margin round the rings | 1.0 | 0.88 | the rings took three quarters of the height of the picture; now they take 85 %, still whole and with their shadows |
| Card of Start, how much lower the camera looks (`lower`) | – | 0.04 | from closer by, the shadow came to the lower side of the picture |

The first six are in `library/finishes.json`, the last two under `designCard` in `library/scene.json`.

**Chosen, because the document leaves them open**

| What | Chosen | Where |
|---|---|---|
| The grain of the surfaces | A brushed line is 0.025 mm wide and 1.5 to 8 mm long, and leans at most 1° to either side; 14,000 lie in one picture. A scratch of ice matte is 0.05 mm wide and 0.1 to 0.5 mm long, 15,000 in a picture. A grain of sandblasted is 0.04 mm wide. | `finishes.json` |
| The bright line beside a surface | 0.7 of the rounding of an edge stays polished (`edge.bright`). | `rules.json` |
| The facets of sparkle | The middle of a facet stands 0.17 mm above the floor of the pattern and its flanks begin at 0.2635 mm, so a level facet ends 0.12 mm from its middle (`height`, `tip`). Both come from the pictures you chose from. | `details.json` |
| A bevel or a step on a low side | At least 0.01 mm of the side stays straight above the rounding of the inside corner (`lines.clear`). | `rules.json` |
| The picture on the card of a choice | A field of view of 20°, the camera at the left of the ring and aimed no higher than 2.5 mm, and at least 5.05 mm of the band from top to bottom (`detailCard`). | `scene.json` |
| Page 2 of the sheet | The pair turned as on Details, larger in its picture (a margin of 0.86, there 1.12), with its shadows on it (`optionPair`). A line to write on every 7.4 mm in the table and every 8 mm under Notes, seven lines for notes at most, pictures 50 mm high. | `scene.json`, `print.css` |
| The pair at the head of the sheet and in the message over a link | The margin of 1.22 that the cards of Start had in M1 (`pairCard`). | `scene.json` |
| The ruler of a detail on a phone | The two names nearest to each other stand 54 pixels apart, room for a thumb, with a line for every 0.05 mm. A finger that lands within 22 pixels of a mark means that mark; with a mouse, and while dragging, it is the 4 % of section 27. A ruler may be 170 pixels narrow. | `ui/` |
| The digits of the test rings | A digit is 3.0 mm wide, two characters stand 0.9 mm apart, and they start 0.5 mm deep in the tab (`testRings.digits`). | `sizes.json` |
| How finely a pattern and the feet of beads are built (`relief`) | A point goes at most 0.49 of the way to its neighbours; a side gets no point within 0.12 of its length from an end; a cut leaves a twentieth of a cell beside it; a column has room for 6 added points in every 100, of which at most 4.4 were ever used. Under a sharp edge, points that would pass each other stop at 0.9 of the way (`fold`), and beside a line a point goes at most half of the way to it (`lip`). A triangle that looks lower than 0.005 of a cell from straight above counts as turned over; that one stands in the code (`UPRIGHT` in `core/borders.js`), because it is no matter of taste. | `rules.json` |
| The file for wax | Where the inside or the floor of a step comes to a side that has moved, the line goes up no more than the side goes out: 45 degrees. | `core/profile.js` |

### Strings added

**In short**

- M2 added 221 texts and changed one. Most are yours, word for word from section 35 of the document. The others were written by the build, where the document gave none: they are in the table below.
- They read best in `docs/m2-review-words.md`: English beside Dutch, by the place in the app, with a dot at every text of the build.
- A couple meets these most: the notes about what is left off, the lines about ring B's own middle or surface, and the button "Make ring B 3.0 mm wide".
- A goldsmith meets the table and the foot of page 2.
- None of them is final. Give the number of a text in that list with how you would say it.

| Key | English | Dutch | Where it shows |
|---|---|---|---|
| `size.testring.action` | Download the file | Bestand downloaden | the one button of "Print test rings in plastic" (section 31 asks for it without a text) |
| `size.testring.set` | Set of test rings | Set testringen | the name of the switch between the two sets, for a screen reader |
| `property.edges`, `property.middle` | edges · middle | randen · midden | the undo line: "Undone: edges back to none", "Ongedaan gemaakt: randen terug naar geen" |
| the `.inline` of every choice | the names of section 35 with a small letter: "none", "nothing", "bead line" | "geen", "niets", "rij bolletjes" | the same line, after the first choice in "Bevel, matte", in the sentences about what fits, and above the drawing: "groove 0.5 × 0.5 mm" |
| `each.own.surface`, `each.changes.choice` | Ring B has its own surface: matte. This changes ring A. | Ring B heeft een eigen oppervlak: mat. Dit verandert ring A. | in the panel, after the example of section 35 for the edges |
| `each.now.surface`, `each.still.choice` | Both rings have the same surface now. This still changes ring A only. | Beide ringen hebben nu hetzelfde oppervlak. Dit verandert nog steeds alleen ring A. | the same, once ring A has come to the surface of ring B |
| `each.own.middle` | Ring B has its own middle: two grooves. | Ring B heeft een eigen midden: twee groeven. | the same for the middle |
| `each.now.edges`, `each.now.middle` | Both rings have the same edges now. · … the same middle now. | Beide ringen hebben nu dezelfde randen. · … hetzelfde midden. | the same, once ring A has come to the choice of ring B |
| `drawing.place` | from the left | van links | on the drawing while the place of a groove is dragged: the distance from the left side to the middle of the groove |
| `place.from-left` | 1.8 mm from the left | 1,8 mm van links | the value of the slider Place between its marks, for a screen reader and in the undo line |
| `where.between.inline`, `where.line.inline`, `where.sides.inline`, `where.all.inline` | between the edges · one side of the line · both sides of the line · all of the outside | tussen de randen · één kant van de lijn · beide kanten van de lijn · de hele buitenkant | where two rings have the same surface on another part: "matte, all of the outside"; and in the table of page 2: where a surface lies |
| `fit.make.width`, `fit.make.thickness` with a ring | Make ring B 3.0 mm wide · Make Sam's ring 1.1 mm thick | Maak ring B 3,0 mm breed · Maak de ring van Sam 1,1 mm dik | the button of section 35 where it changes one ring of a pair |
| `fit.thin` for a line | A groove needs a band of at least 1.1 mm thick. | Voor een groef moet de ring minstens 1,1 mm dik zijn. | the sentence of section 35 for hammered, where too little metal would be left under a line |
| `fit.thin.short` | This band is too thin for two grooves. | Deze ring is te dun voor twee groeven. | the same, where neither a width nor a thickness makes room and only another shape helps: a figure would not be true there |
| `fit.off.thin`, `fit.off.side`, `fit.off.ridge`, `fit.off.room` | The groove is left off: this band is too thin for it. · … this shape has too little straight side for it. · … the ridge leaves no room for it. · … there is no room left between the edges. | De groef is weggelaten: deze ring is er te dun voor. · … deze vorm heeft er te weinig rechte zijkant voor. · … de rug laat er geen plaats voor. · … tussen de randen is geen plaats meer. | the amber note, where section 35 has it for a band that is too narrow |
| `fit.back.thickness` | It comes back from a thickness of 1.1 mm. | Vanaf een dikte van 1,1 mm komt die terug. | the same note, where a thickness brings it back |
| `fit.of` | the beads of ring B | de bolletjes van ring B | the same note, where only ring B lacks the detail |
| `fit.further` | There is no room for this groove further out. | Verder naar buiten is geen plaats voor deze groef. | under the slider Place, where the thumb stops because of the edges or the metal; section 35 has a line for a size only |
| `done.files.kind` | Kind of 3D file | Soort 3D-bestand | the name of the switch on Done, for a screen reader |
| `done.files.finish.two` | Matte and brushed are finishes, not shapes: they are on the sheet and not in the file. | Mat en geborsteld zijn afwerkingen, geen vormen: ze staan op het blad en zitten niet in het bestand. | under that switch, where the two rings have a different fine surface; section 35 has the sentence for one |
| `sheet.foot.files.wax` | A file with "for-wax" in its name is for casting, with 0.1 mm extra on the outside and the sides. | Een bestand met "for-wax" in de naam is om te gieten, met 0,1 mm extra aan de buitenkant en de zijkanten. | the foot of page 1, for a pair without a page 2, which would tell of it |
| `done.sheet.text.two.one` | Page 1: your band, plain, with every size. Page 2: what you like, as options to discuss. | Pagina 1: je ring, glad, met alle maten. Pagina 2: wat je mooi vindt, als opties om te bespreken. | the block of the sheet on Done, for one ring; section 35 has it for a pair |
| `sheet.options.text.one` | Page 1 is complete: one plain band. The details below are a wish. Please say what you can make, how you would do it, and what it adds. | Pagina 1 is compleet: één gladde ring. De details hieronder zijn een wens. Zeg gerust wat je kunt maken, hoe je het zou doen en wat het extra kost. | page 2 of the sheet, for one ring |
| `sheet.options.with.one`, `sheet.options.wish.one` | With the options, as in the design · The wish | Met de opties, zoals in het ontwerp · De wens | the same: under the second picture and above the table, where section 35 speaks of the couple |
| `sheet.options.both` | both rings | beide ringen | in the table and above the drawing, where the two rings are the same |
| `sheet.options.middle`, `.groove`, `.grooves` | in the middle · its middle 1.95 mm from the left · the middle of each 1.77 mm from the side | in het midden · het midden op 1,95 mm van links · het midden van elk op 1,77 mm van de zijkant | in the table: where a line is |
| `sheet.options.size`, `.beads`, `.inset` | 0.8 mm wide, 0.6 mm deep · 0.5 mm across, in a channel 0.25 mm deep · 0.17 mm from the side | 0,8 mm breed, 0,6 mm diep · 0,5 mm groot, in een geul van 0,25 mm diep · 0,17 mm van de zijkant | in the table: the sizes of an edge, a line and beads; the last for beads along the edges |
| `sheet.options.hammered`, `.sparkle` | dents about 1.25 mm across, at most 0.12 mm deep · facets 0.62 mm apart, about 0.17 mm high | deukjes van ongeveer 1,25 mm, hooguit 0,12 mm diep · vlakjes om de 0,62 mm, ongeveer 0,17 mm hoog | in the table: the sizes of the two patterns |
| `sheet.options.between` | between the grooves | tussen de groeven | in the table: where a surface lies, beside the four of section 27 |
| `sheet.options.outer`, `.narrow` | the strips outside them · the narrower strip beside it | de stroken erbuiten · de smallere strook ernaast | in the table: what stays polished as well, after "the two grooves" or "the groove" |
| `sheet.options.thick` | thick line: matte | dikke lijn: mat | under the drawing, below "dashed: the plain band" |
| `sheet.options.notes` | Notes | Notities | above the empty lines |
| `sheet.options.files.two`, `.files.one`, `.files.two.one` | Two 3D files for each ring: … · Three 3D files of the ring: … · Two 3D files of the ring: … | Twee 3D-bestanden voor elke ring: … · Drie 3D-bestanden van de ring: … · Twee 3D-bestanden van de ring: … | the foot of page 2, where no ring has a detail with a shape, and for one ring. What comes after the colon is section 35 |
| `sheet.options.files.hammered`, `.files.sparkle` | The dents are hammered into the finished ring, so they are not in "for-wax". · Sparkle is cut into the finished ring, so it is not in "for-wax". | De deukjes worden in de afgewerkte ring gehamerd en zitten dus niet in "for-wax". · Fonkeling wordt in de afgewerkte ring geslepen en zit dus niet in "for-wax". | the same foot, for a ring with one of them: the sentences that Done has under For wax (D153) |
| `sheet.options.weight.one` | Weight and metal value on page 1 are for the plain band. | Gewicht en metaalwaarde op pagina 1 horen bij de gladde ring. | the same foot, for one ring |
| `info.name` | More about this choice | Meer over deze keuze | the name of the info button for a screen reader, and when the mouse is on it |
| `property.surface` | surface (was: finish) | oppervlak (was: afwerking) | the undo line: "Undone: surface back to polished" |
| `property.details`, `line.also.details` | details (was: finish) | details (was: afwerking) | the undo line of "Match ring A", and "also different: thickness, details" in the dialog of a link |

Every other text is that of sections 30 and 35, word for word, with D148, D152 and D153. Two sentences of section 35 are written once and filled in: `fit.narrow` ("{choice} need a band of at least {limit} mm.") for each choice, and "the edges, the sides and the inside stay polished" on page 2. The sentence of M1 under the 3D files ("A solid model at finished size…") gave way to one for each kind; the foot of the sheet still says it.

### Differs from the design document

**In short**

- Everything you decided is built. Where the document could not be built as it was written, the build stopped and asked you: that became D145 to D156.
- Below are readings: places where the document says nothing or can be read in two ways, and what was taken. Most are about hundredths of a millimetre.
- What you may notice in the app:
  - After Heirloom, Edge or Sparkle a new width also brings the suggested thickness. A wider Heirloom is then thinner, and can cost less.
  - With beads, hammered or sparkle a new ring shows a simpler shape first, and the fine one a moment later.
  - Each ring has no info buttons: what they tell stands on the steps before it.
- What a goldsmith may notice: in the file for wax the walls beside a groove or a step are up to 0.2 mm higher on a steep shape, not 0.1, because the outside moves out square to itself.

#### What you see

- **The eight starting designs, where sections 3.1, 17, 31 and 34 can be read in two ways** or say nothing, took these readings:
  - *"As the pair, 16° above the horizon, margin 1.0":* the margin is 0.88 and the camera looks a little lower (under "Starting values changed").
  - *The picture on a card,* "about 173 × 72 px" in the panel, is 193 × 70, and 60 or 80 high in some windows. On a phone on its side it is 52 high. In the strip a card is 128 wide, and 104 or 112 on some widths. That is so that the last row or card in sight is a cut one, and one sees that there are more.
  - *The mockup cuts the rings off* at the sides of a card (`20-starts-test-rings-1-detail`). Section 34 has the pair with a margin, so they are whole.
  - *"The card shows as chosen while they are unchanged":* as they were asked for, also where a detail is not built. Sand with "All of the outside" is no longer Sand, although the ring is the same (that takes a bevel which came and went, because the switch does not show without one). Nor is Slim with beads that have no room. It is the reading of M1, which held the stored values too.
  - *With one ring* a card shows and compares ring A alone. Soft and Hammered then lose the wider ring B. Back to a pair both rings are equal, and no card is chosen, as section 3.1 has it for Soft.
  - *After Heirloom, Edge or Sparkle a new width brings the suggested thickness.* The thickness of these three is a designer's pick and not the suggestion, and choosing a design switches following on. That is the rule of 3.1. So a wider Heirloom can be thinner, and cost less: 4.0 × 1.8 mm becomes 4.4 × 1.6. A detail stays through it, or says why it is left off.
  - *Three files,* or two: Sand has Plain and For wax, because sandblasting is a finish and no shape (D152). Edge, Heirloom, Hammered and Sparkle have all three. All five have page 2 of the sheet.
  - *The two rings on a card stand 2.4 mm apart* on every screen, as in M1. On the stage of a phone it is 1.6 mm.
  - *On the stage* Start shows the pair as it stands on every quiet step, turned 34°. The bevel, the grain, the beads and the two patterns can all be seen there. Details turns the pair further, to 62°, and Done shows a pair with a detail that way too.

- **The row Details and its panel, where sections 26, 27 and 34 can be read in two ways** or say nothing, took these readings:
  - *"Add" and "Change"* are a plus and a pencil at the end of the row (D138). The word is in the name that a screen reader gets, and shows when the mouse is on the symbol. The chip on a phone has no symbol, as in the picture. The way back reads "Metal" with an arrow, like every other way back, and its name is "Back to Metal".
  - *"Both lines add · B differs"* are the row and the line on the rail: "Polished, no extras · B differs" and "Polished · B differs". The line of the metal says it of the metal alone. Without a detail in either ring the rail has no second line.
  - *The cards* on a laptop stand four in a row for Edges and Middle and three for Surface, as in the pictures.
  - *On a phone* the line "Plain is a fine choice" is left out (D131), and there is no way back in the foot: the three places stand there, and the icon Metal in the bar leads back (section 26).
  - *The row Details stays in sight* at the bottom of the list where the window is too low for the five metals. Otherwise nobody who does not scroll would find it on a small laptop.
  - *The picture on the row* is ring A from close by, as it is now. Section 26 does not name one; the picture has it.
  - *"ijsmat"* stands in italics behind "Ice matte. Coarse and sparkling." Section 27 gives that term, the table of section 35 leaves it out. In Dutch it is the name itself, so it is not said twice.
  - *On Done* the turned pair sways after a moment of rest, as every pair does there.
  - *What Done says of ring A* on a phone, and the sentence that describes the picture to a screen reader, name its details too.

- **The screens of Edges and Middle, where sections 26 to 29 can be read in two ways** or say nothing, took these readings:
  - *Width stands before Place* for a groove, as in the table of section 27. The picture has them the other way round.
  - *The card of a choice without room* shows the ring itself where the choice would fit on it alone, and the flat band of 5.0 × 1.8 mm where it would not.
  - *A choice that is left off* keeps its card chosen, dimmed, with its sentence. The row of the three places names what is built.
  - *"With one button under the cards":* the reason stands there on both layouts. On a phone it takes the place of what can be set, so the dock keeps its height.
  - *"Choose another shape"* stands there only where another shape helps. A High dome or a Ridge that has to be thicker gets the button of that thickness, and where nothing helps there is no button. Nor has the amber note about a ridge one on Shape itself, where it would lead nowhere.
  - *A sentence about room* names the measure that its button changes. Where neither a width nor a thickness makes room and only another shape does, no figure would be true, and the sentence has none: "This band is too thin for two grooves."
  - *"Where the change was made"* is Shape, Width, and the rows Width, Thickness and Shape of Each ring. The note names there what that control can repair: on Shape every reason but a band that is too narrow, on the others what a width or a thickness repairs.
  - *How many notes.* The panel on a laptop shows all of them and Shape at most three. A phone and the lowest windows show one at a time, that of the open place first. On Each ring a place that has something to set shows its own note only.
  - *Where a note stands on a phone:* under the cards if nothing can be set there, otherwise in the place of the sentence. It goes before the warning for a thin band and, outside the panel, before the line about ring B. On Shape and on Each ring it waits until the hand lets go, so that the dock does not move under it.
  - *What differs between the rings.* The marks in the rows of Each ring, and the line that a control changes ring A only (D102), go by what ring B has of its own, also where that is not built. The rail, under Each ring too, "B differs" and every name go by what is built.
  - *"The size that is changing, filled blue":* the blue pill has the size with its unit, and the word above it names the choice, or says "from the left" for the place of a groove. Of two edges and two grooves the right one is measured, beside the figure for what is left. The side is written as on the drawing of fine-tuning (D145), under a bevel and a step less the depth of that edge.
  - *The ruler of a detail* has no red ends on a phone. Red means that a ring cannot be made (section 10), and here there is just no larger choice.
  - *Two settings on a phone.* The direction and "Where" of a brushed ring share one row, which can be swiped. Of the two rulers of a groove one shows at a time, and a chip with its value brings the other.
  - *A tap on a name* that is out of reach goes as far as the band has room.
  - *Each ring on a phone:* the pictures of Edges and Middle are 31 px high, against 48 in the panel, so that the dock keeps its height. The names of the rings get shorter where they would push Next out of the window.
  - *In low windows* the pictures of the cards are lower, and the words over the cut move beside the two buttons where these are in the way. On phones narrower than 336 px a name just past the end of the ruler stays in sight, for a thumb.
  - *The maker of the schema* moved from `core/fields.js` to `tools/build-schema.mjs`, because the app never calls it: 1.2 KB less to download. The catalogue of the fields stays in the core (section 15), and the schema is the same to the byte.

- **The switch for what stays bright (D156), where sections 23, 27 and 35 can be read in two ways** or say nothing, took these readings:
  - *"Exactly where its two positions give another ring"* goes by the ring in hand, as it is built: on Metal that is ring A, on Each ring the one that is chosen there. Where only ring B has a line of its own the switch is on Each ring and not on Metal. A detail that is left off gives nothing to stop at, so the switch goes with it.
  - *Its first position* goes by what is built as well. Beads that have no room beside a groove in the middle leave that groove the only detail: "Both sides of the line".
  - *What is said of a surface* goes the same way, for each ring by itself. Two rings that differ only in a position that changes nothing read the same: no "B differs", and on Done "Ring B: the same design". The marks of Each ring still say that ring B has a surface of its own, as they do for every detail that is not built.
  - *What was chosen stays in the design* while the switch does not show. Another surface starts at the first position again, as every new choice starts at its standard.
  - *In the lowest windows* the two positions stand a little closer together, 8 pixels beside the words instead of 13. Otherwise "Beide kanten van de lijn" pushed the end of the other one out of sight on a phone held sideways. On an upright phone the row can be swiped, as before.

- **Each ring, the info button and the sizes, where sections 3.2, 26, 29, 30 and 35 can be read in two ways** or say nothing, took these readings:
  - *No info button on Each ring.* Section 26 names Shape, Width, Metal and the panel.
  - *Beside the sentence.* On a laptop Shape and Metal have their sentences on the cards, so the button stands on the chosen card. Where another line takes the place of the sentence there is no button: "no shape matches", while fine-tuning, and on a phone ring B's own value, an amber note about a detail, the warning for a thin band, and on Width the line about the suggested thickness or a value that cannot be made.
  - *Fewer facts than choices.* Of the shapes only "Rounded all round" has one, and of the metals rose gold and silver have none, as in the table of section 35.
  - *One source more.* That the stamp of yellow gold is on the inside is not in the source of section 35. It is in "details 2", which `facts.json` names beside it.
  - *"Fine grit"* for sandblasted is read as small grains. The research calls a grit of 220 to 400 fine, and 60 to 120 coarse.
  - *A plain ring* reads "Polished, no extras" in its row, as on Metal, while the line about the other ring stays "Ring A: polished", as in section 13.
  - *The open row on a phone* has no sentence, as the shapes and the metals have none there. The row for the direction keeps its place when there is nothing to set, so that the cards do not jump.
  - *Only the turn changes* while the row is open: 62° as in the panel. The camera stays at 13° above the floor, as on Each ring, and does not go to the 16° of the panel, or the other ring would move too.
  - *Two rings with the same choice and another setting* are named with that setting where a line sets one beside the other: "brushed, across", "bevel, 1.1 mm", "groove, one third". Otherwise both would read "brushed" with the mark "Different" beside it.
  - *The sheet names the direction* of a brushed ring, "Brushed, across, between the edges", which section 30 does not ask for: a goldsmith has to know it. It stands on page 2.
  - *The side in two decimals* (D145) reads 0.24 on under 1 % of the bands with fine-tuning at its very end, where 0.25 is built: the dome and the inside curve are rounded up there, and the parts have to add up.
  - *With long names* the line about the other ring takes two lines on a phone and makes the dock a few pixels higher, as such lines do on the other steps.

#### What fits, and the shape of a ring

- **What fits, where sections 27, 28, 32 and 33 can be read in two ways** or say nothing, took these readings:
  - *"The largest size that fits"* is a step of the slider: 0.05 mm, and 0.01 for the place of a groove. So the thumb can stand on it.
  - *Too little metal under a groove.* It first gets shallower, down to 0.3 mm (section 33). Then it moves towards the middle, and only then it gets narrower (section 28).
  - *A groove that has to be narrower* stands as near to its own place as it then can. The other reading leaves it in the middle once it had to go there. A size just past the end of the slider would then give another ring than the end itself.
  - *The free outside beside beads* begins where their channel ends, 0.95 of a bead from the middle line of the row. A flat band of 4.0 mm with beads of 0.5 mm then has room for two grooves of 0.35 mm, the figure in the example of section 28.
  - *"0.3 mm of surface between them"* holds for the two edges as well. With the numbers of today there is always that much.
  - *"0.8 mm of metal, measured straight down to the inside"* is measured on the outline as it goes into the file, with its rounded edges, and where the floor of a line has least under it: at the end that lies farthest from the middle of the band. The floor of a bead line goes out to 0.55 of a bead.
  - *The reason for too little metal* is "too thin". Section 35 has no sentence of its own for it.
  - *A band that lacks two things* gives the first of these as the reason: a ridge, too little side, too narrow, too thin. The side goes before the width, because a High dome of its suggested thickness has too little of it at every width.
  - *What counts as fitting.* A choice that is built smaller than asked for fits. So does an edge that leaves no room for the line in the middle: the edges are placed first, and the line is left off with its note. The other reading dims the card of that edge.
  - *"Together with everything else"* is all that is built now, if need be smaller. What was left off already does not count. For both rings at once only ring A is looked at, as for the dimmed card.
  - *"The smallest change"* is counted in millimetres. Between a width and a thickness that are equally near, the thickness goes first. Counted in steps, 0.5 mm of width would be as small as 0.1 mm of thickness.
  - *A narrower band is a change too.* A High dome of 6.0 mm whose thickness was set to 2.4 mm by hand has room for beads at 3.5 mm: there its dome is held at half the width, which leaves more side.
  - *One change, never two.* Where a band is too narrow and set too thin by hand as well, no single change makes room, and section 28 then offers another shape. On a band of 1.0 mm or thinner that may not help either.
  - *The table of widths* goes by the steps of the slider. A Ridge typed at 6.3 mm gets the thickness of 6.5 mm, and has room for beads and bevels too.
  - *`checkDesign`* reports a detail that is left off with the code `left-off`, the place, and the reason in a field of its own.
  - *"This band is too thin for a higher curve."* stands under the height of the ridge as well, because section 33 gives one line for both. Only the dome or the ridge is held down, never the curve of the inside.

- **The surfaces, where sections 27 and 34 can be read in two ways** or say nothing, took these readings:
  - *"A value per dot"* for sandblasted. A dot is 0.008 mm, finer than a pixel of every screen, and such a grain cannot be seen. Every dot still gets a value, but it is then spread over 0.04 mm, five dots. The lines of brushed are three dots wide and the scratches of ice matte six.
  - *Strength* now means the same for every surface: it counts for heights of which three standard deviations fill the range. The research drew its pictures in another way, so its strengths cannot be compared one to one.
  - *"Stretched along the lines"* is built as it is written. On real brushed metal the light spreads across the lines. With the weak stretch of now the lines themselves do the work.
  - *Where the surface ends.* The two sides are always polished (D116), but nothing is said of the rounded edge between a side and the outside. A narrow part of it carries the surface and the rest is bright, so a fine bright line runs along both edges.
  - *8 × 8 mm.* Round the ring the grain is stretched or shrunk until a whole number of pictures fits: by at most 8.3 %, and 12.5 % for slanted lines, which then run at 42 to 48 degrees.
  - *Ice matte glitters while the ring turns,* more than a polished ring does. Section 35 calls it "Coarse and sparkling"; when it was softened further it looked like sandblasted.
  - *At real size* on a laptop sandblasted comes close to matte, because its grain is finer than a pixel there. On a phone, and with the whole pair in view, it does not.

- **Bevel, step and grooves, where section 33 can be read in two ways** or says nothing, took these readings:
  - *"The plain outline comes first; details then replace stretches of it."* That outline has its rounded edges already. A bevel is the straight line between two of its points, and a tread or a floor is the outline itself, 0.35 or g lower. So both walls of a groove on a dome are exactly as high as it is deep, and the floor follows the dome.
  - *A low side with soft edges.* The inside corners do not change, and at the softest setting they take up to 45 % of the side. Where that leaves too little for the depth of section 33, the edge goes less deep: on a court with 0.6 mm of side 0.32 instead of 0.35 mm. The standard fine-tuning never comes to it.
  - *"At most 45 % of the shorter part"* is there so that two corners fit on one part. The first and the last part have one new corner and the inside corner on them, so there it is 90 % of what the inside corner leaves. On a Classic with a bevel the corner at the foot then reaches 0.044 mm.
  - *"The outer corner of a step keeps the rounding of the shape"* holds along the outside. Along the side it is held to what the step leaves of it: 0.15 instead of 0.20 mm on a Classic.
  - *The points.* The strips that remain of the outside have one at least every 0.1 mm too, and so have long roundings. A curve keeps at least the 8 points of section 16.
  - *A surface stops* on the rounding of a line in the way it stops at the edge of the band: 0.7 of that curve stays bright. So a fine bright line runs along every bevel, step and groove.
  - *The cards of the shapes and page 1 of the sheet* leave the lines out: a shape card shows "the standard shape", and page 1 is the plain band. The cards do show a fine surface, and page 1 only where there is no page 2.

- **Beads, where section 33 can be read in two ways** or says nothing, took these readings:
  - *Distances from the middle line of a row* are straight, in the plane of the cross-section, and along the row they are counted at its middle line. So a bead on a slope is a half ball that stands square on the slope. *"Rises smoothly"* is 3t² − 2t³.
  - *"They run out along the corner curve":* at the side a channel ends 0.95 of a bead from its middle line, or where the rounding of the edge ends, whichever comes first. The straight side never moves. On a sharp rounding, points that went half a bead deep, square to it, would pass each other, so there the channel gets shallower sooner. With the standard fine-tuning that is so on nearly every flat band with beads along the edges, on at most one in ten of the domed ones, and never with the crispest edges. At least half of the depth is left at such a point (0.52), and 0.45 while something is dragged.
  - *The surface beside a channel* begins 0.95 of a bead from the middle line, measured along the finger, as what fits already did. On a slope the channel itself ends a little before that, and the strip between is bright: at the suggested thickness by at most 0.07 mm, at the most by 0.21 (a Ridge of 3.0 × 3.0 mm with beads of 0.6; a High dome of 4.8 × 3.0 has 0.18).
  - *0.06 mm apart* is measured before the beads are cut in: along the outline, and round the ring at its outside. On the steep foot of a bead two points then lie up to 0.2 mm apart. The number of columns is an even number for each bead, so it is often less than 0.06.
  - *The first bead stands at the top of the ring,* where the picture is cut open.
  - *Beside the channels* the outside keeps the spacing of the plain band.
  - *"Under beads"* (D147), and under a pattern (D150), while something is dragged, is every cell with a corner on a point that a bead or a pattern moves. For beads that goes half a cell past the foot, as far as their light reaches there; a bright strip beside a pattern keeps the cut of section 16. *"That counts as extra length":* two directions that lie 60 degrees apart count for 0.1 mm, set square to the length of the diagonal, and less turned ones for less. Two diagonals that differ by less than 0.00001 mm² count as equal.
  - *The light* turns from ball to floor over the width of one cell at the foot of a bead while something is dragged. At rest it does so at the foot itself (D155). No shade was added between the beads: the light of the tents makes it dark enough there.

- **The round feet (D155), where section 33 can be read in two ways** or says nothing, took these readings:
  - *"The foot of each bead"* is the circle where the half ball of the table comes down to the floor of its channel: half a bead round its middle, measured as the table measures. That is how it lies on a flat band and on a dome. Where a soft edge makes the channel shallower ("Bounds" in section 33) the ball sinks a little into the floor, up to 0.005 mm inside that circle; the triangles follow the circle there too, and tiny points of up to about 0.014 mm are left.
  - *Where two beads overlap.* The number of beads is rounded, so they stand up to 0.0035 mm closer together or further apart than their size. Where they overlap each foot stops halfway, on a straight line between the two, as high as both balls are there.
  - *Where they just touch* the floor between them runs out in a point. Its last 0.05 mm, at most 0.012 mm wide, gets one triangle on each side of the line halfway, at most 0.009 mm above the true surface: a point at the very tip would leave slivers of triangles, thinner than D154 allows.
  - *Where they leave a little room* the floor shows between them. With beads of 0.6 mm it can be 0.0026 mm: up to two triangles for each gap then begin at the foot of the neighbour, and are lit as that one is.
  - *Where the channel runs out,* at a rounded edge, on a dome or against the surface beside it, nothing is followed. The wall has no border: its points stay on the grid, and its cells are cut as they were.
  - *Beside hammering or sparkle* feet and borders are followed in one go, and the points of the pattern lie where they lay. Only on the very largest rings is there less room: 50 of 42,364 random rings of the widest, thickest and largest get a few columns less, all with sparkle beside the beads. No file for wax does.
  - *"At rest"* begins when the second worker has made the mesh, as with D154. Until then a new ring with beads shows the light one, also after a press on a card.
  - *The weight does not change.* A mesh at rest holds a little less of each ball than the grid did, because its flank goes straight up from the foot: a row of 0.4 mm on a flat ring of 17.5 takes 5.4 mm³ away, and the grid took 5.2. The weight goes by the plain band (section 33).

- **Hammered and sparkle, where sections 27, 28, 33 and 34 can be read in two ways** or say nothing, took these readings:
  - *"The nearest dent"* is the one with the least k × r². With a k of its own for every dent, the nearest by distance alone would make the surface jump where one dent hands over to the next, and section 33 says that they meet in soft ridges. The pictures the owner chose from were made this way.
  - *"Moved by up to"* is both ways, and along and across by themselves: a dent by up to 0.35 of m along the band and 0.35 of 0.86 m across, a facet by up to 8 % of 0.62 and of 0.5 mm. Row 0 lies on the middle of the band.
  - *"The whole pattern is lowered"* by the same 0.214 mm on every ring: as high as a facet can reach when it slopes as far as it can. So no facet changes its depth because a ring is a size larger, and the highest one of a ring may lie a little under the plain band.
  - *"No point lies more than 0.3 mm deep":* the deepest valley that three facets can leave is 0.27 mm. So the limit stands in the library and never has to cut.
  - *How many go round* is counted on the outside of the ring, where it is thickest. On a dome those near the sides lie a little closer together.
  - *Square to the outline* does not hold on a Ridge near its middle, where the points of both slopes would pass each other: there they go down as a fan, just as deep under their slope. The ridge itself shows as a fine line through the pattern, as in metal.
  - *Beside a line on a steep dome* a point goes sideways too, at most half of the way to that line, and so a little less deep there.
  - *"Run out to zero over 0.15 mm beside a bright strip"* begins where the rounding of the line ends. A strip of 0.3 mm between two lines runs out from both sides, and hardly anything of the pattern shows on it.
  - *"Every ring stays under 1,000,000 triangles"* goes before the 0.06 mm, on the largest rings only. The points that the borders and the feet of beads may add count with it. The columns of such a ring lie at most 0.080 mm apart, and 27,809 of the 252,000 widest and thickest rings tried are among them.
  - *"Their directions come from the height function itself":* a facet looks one way all over, also where the band under it bends. Where the pattern runs out the light follows the metal, so a facet that is cut off by the edge of the band turns with it.
  - *The cards of the shapes and page 1 of the sheet* show such a ring polished, as the plain band. A fine surface stays on the cards, and on page 1 where there is no page 2.
  - *On a phone* the pictures of Surface are as high as those of the other two places. Otherwise the cards would jump, and the dock would get 14 px higher when Hammered is chosen, with its ruler. The ruler fits beside "Where" from 360 px on; on a phone of 320 px that row still has to be swiped by 33 px (24 in Dutch).

- **The clean borders (D154), where sections 16, 17, 33 and 34 can be read in two ways** or say nothing, took these readings:
  - *"Where a side of a cell still crosses a border, the cells on both sides share a point there":* not where it crosses within 0.12 of its length from an end. The triangle there would be a sliver, and what is left of the step is at most a few thousandths of a millimetre. Nor on the sides of a cell in which a triangle would be turned over or stand almost upright: on a rounded edge the points that go down come together. That is one cell, now and then two, in about 1 of 60 rings with sparkle.
  - *"A corner inside a cell gets a point too"* where no line between the points round that cell lies on one dent or flat side. Where there is such a line the cell is clean without it.
  - *"Lines that each lie on one dent or flat side":* where neither is possible, because the pattern runs out there or a corner lies too close to a side, the line that stays closest to the surface. That is under 1 % of the pattern, most of it at the edges of the band.
  - *Where a pattern runs out* a point without a dent or a facet, or one that is held back, lies on every one of them and stays where the grid has it.
  - *"At rest"* begins when the second worker has made the mesh. Until then a new ring shows the light one, also after a press on a card, where nobody drags anything. A visitor who comes back to such a ring sees that first too.
  - *"Full quality is back within 0.3 s of letting go"* (section 12) is read as the ring in view. While a size is dragged that is the one cut open, and its mesh at rest is asked for before all others. The whole rings come after it, and the view goes back to the pair 1.5 s after the hand let go (D41). The figures are under "Speed". Where both rings are in view, as after a press on the card of Sparkle, the light mesh is there at once and the second ring is at rest after some 0.6 s. A third worker would halve that; section 16 speaks of two.
  - *"A facet is flat and its ridges are sharp"* (section 34) holds for the light mesh as well, within what its grid can show: each triangle has the light of one facet, and the edges of the facets go in steps.

#### The files and the sheet

- **Three files per ring, where sections 30, 33 and 35 can be read in two ways** or say nothing, took these readings:
  - *"Moved outward by 0.1 mm, square to themselves":* every point of the outside goes 0.1 mm along its own direction. So a dome becomes an arc with a radius 0.1 mm larger round the same middle, which lies further out at its ends than the same arc 0.1 mm higher would. The rounded edges of the outside, and a bevel with its corners, move the same way.
  - *"The inside line is continued to the new sides":* it keeps its shape up to where its corner began, and from there goes straight on, the way it goes there. Continued along its own curve it would come 0.009 mm higher on a Classic. The corner then ends on the new side as high as it did.
  - *Where the inside is steep* it comes up higher than its corner did: with the crispest edges, or on a narrow band with much comfort fit. The side then begins 0.02 mm above it, and the inside goes up no more than it goes out. The end of the corner lies at most 0.1 mm higher than it was. The floor of a step runs on to the side the same way, down along a dome.
  - *"The walls of grooves and steps stay where they are":* a wall goes straight up to where the moved outside stands above it. The outside moved square to itself, so on a slope that is more than 0.1 mm higher: up to 0.17 on a dome and 0.2 on the steepest Ridge. The new corner on top reaches 0.08 mm, as every new corner does.
  - *"Beads keep their floor and stand 0.1 mm higher":* a half ball that is stretched, half of s wide and half of s plus 0.1 mm high. A half ball on a post of 0.1 mm was tried: it fills the narrow gap between two beads, on one ring of a pair and not on the other, because the beads stand a hair closer or further apart on each size.
  - *"At most 0.06 mm apart"* holds on the wax itself, which is larger. So its rows can have more points than those of the ring as designed, and it can have more columns.
  - *"No point of the as-designed solid lies outside the plain one"* (section 34) holds for the plain shape. The plain file is made of straight pieces, and the ring as designed has more of them on its curves, so a little of it lies outside those: up to 0.0047 mm at the standard fine-tuning, on a High dome of 3.0 mm thick, and up to 0.0097 with the softest edges on a Flat band as thick (`.scratch/d156/outside-scan.mjs`, 482,000 rings with lines; random ones with beads and patterns stay under that).
  - *Hammered and sparkle for wax* leave a polished ring (D153): the same file, byte for byte, as for the ring without them. A fine surface is in no file.
  - *The sentence stands under the switch,* as section 30 says; the picture has it above.
  - *A pair where only ring B has a detail* has all three kinds. The file of ring A as designed is then the plain one with another name.
  - *What is chosen* is kept for the visit. A pair that loses its last detail with a shape while As designed is chosen goes to Plain, and back again when it gets one.
  - *About a pattern* the sentence speaks only with For wax, about a fine surface with every kind. Where one ring is hammered and the other has sparkle, both sentences stand there, in the order of the rings. Two different fine surfaces share one sentence.
  - *"The notes on the sheet name the files that go with it":* page 1 names the plain files, as it is the plain band. Page 2 says in its foot what each kind of file holds.
  - *On a phone* the buttons of the files stand one scroll further down on Done than in M1. It takes as many taps.

- **Page 2 of the sheet, where sections 28, 30, 33 and 35 can be read in two ways** or say nothing, took these readings:
  - *"One for each ring where the two differ":* the rings share a row where every word of it is the same for both. A groove of the same size and place on bands of another width gives two rows, because on each it lies another distance from the left.
  - *The cross-section, "twice where the rings differ in those":* there is one drawing where the profile, the width, the thickness, the edges and the middle as they are built are the same. Otherwise there is one for each ring that has an edge or a middle, also with the same bevel on bands of 4 and 6 mm: a goldsmith has to be able to make both. A ring without either is on page 1 as it is.
  - *"At the scale of page 1":* both drawings have the scale that page 1 chose for the pair. Two bands of 10 mm fit beside each other at 5 : 1, with their sizes.
  - *Page 1 sends both rings to page 2,* also where only one of them has something there. Page 2 says which.
  - *Where it is.* A surface is "between the edges", on "one side of the line", on "both sides of the line" or on "all of the outside", as in section 27, or else "between the grooves". An edge or a line that the surface covers is called by it: "Bevel, on both edges, matte".
  - *The jeweller's term* stands where section 27 gives one: milgrain, diamond-cut, and in English ijsmat. The other choices go by their own name.
  - *The surface on the drawing* is a thick line on the outline, with its name below: "thick line: matte". The mockup has "matte on top" inside the drawing. There is no room for that on a narrow band or beside a groove, and it does not say where the surface ends. Where the rings of one drawing have another surface there is no thick line, and the table says it.
  - *The look.* The drawing is blue and hatched and "Notes" is a small blue heading, as on page 1, where the mockup has both in black: the two pages are one sheet. The words under a picture stand on one line instead of two, for the room.
  - *The side on the drawing* is what page 1 says of it less the depth of the edge as the table says it, so it may lie 0.015 mm from the real one (D145). *"Left underneath"* is the least metal there is, at the outer end of the floor. The foot of a groove is rounded by 0.08 mm (section 33), so the file has up to 0.05 mm more there.
  - *"Yes, but" with a line* goes on to the margin, and the line after "Adds €" is 28 mm long.
  - *"A few empty lines"* are seven at most, and two at the least on the fullest page.
  - *The foot* says "Two 3D files" where no ring has a detail with a shape. With hammered or sparkle it has a sentence more for each: the dents, or the facets, are not in "for-wax", as Done says too (D153). Somebody who casts from that file has to know it.
  - *"A fine surface is in no file … and page 2 carries it":* "it" is the surface. Page 2 has it in the table, on the drawing and in the second picture, and the foot, whose words are those of section 35, says nothing of it.
  - *"The foot says 'page 1 of 2'":* it stands at the right in the foot of page 1, under the code.
  - *Without 3D* the two pictures are left out with their words, and the rest of both pages is complete.
  - *Page 1 at its fullest,* with two long names and a finger of 21 mm in a narrow, thick band, would run over its lower margin. There its white gives way, by up to 14 mm. A page that has room is that of M1, to the pixel.

- **Test rings, where the document can be read in two ways** (section 31), took these readings:
  - *A set moves no further than it has to.* Near 14.0 and 24.0 mm the present size can then lie between two rings of the fine set. Round 14.14 mm the set is 14.0 to 15.0, and the page starts at the nearest ring, 14.25.
  - *A set that is chosen by hand* goes round the present size of the ring too, like the one that is offered.
  - *"One line offers the fine set round the size that was found"*: pressing it stores that size with the method `testring`, and the page stays open with the fine set round it. The other reading stores nothing before "Use 17.5 mm".
  - *The switch* shows the whole line of section 35 for each set, with the figures from the library. On a phone it is two lines high.
  - *The check ring is flat* on the inside as well as the outside, and has the 2.0 mm of plastic of the others.
  - *"Between two sizes? Take the larger one."* is not on this page. Section 5 names the screen, the ruler and the printed sheet.

- **The tab of a test ring** (section 33) starts less than 1.0 mm inside the ring where the inside curve leaves less plastic than that on the bed: from about 0.83 mm of inside curve. Otherwise it would stick out into the hole. At least 0.3 mm stays.

- **The outline of a test ring** has the 96 points of section 16, as section 33 gives only the 180 steps round. A fine set is 10.4 MB and a wide one 17.4 MB.

#### Under the hood

- **Version 2 of the document, where section 32 can be read in two ways** or says nothing, took these readings:
  - *An old document that somebody changed by hand.* `details` that are missing or not empty go without a word, like the rest of the upgrade; version 1 told the visitor that something was corrected. A finish that version 1 did not know, "hammered" too, becomes polished, or is dropped where it is ring B's own, and the visitor is told.
  - *The undo line of two operations in one step* names the last one that changed something: after "Make it 3.0 mm wide" it reads "Undone: edges back to none". A whole new design, or the number of rings, goes before anything else in the step.
  - *The undo line of "Match ring A"* names the three places together: "Undone: details of ring B back to bevel, matte".

### Not done

**In short**

- What is left takes a person: the Pixel 6, paper, plastic, a goldsmith. That is the review, `docs/m2-review.md`.
- No goldsmith has seen a detail, a file or page 2 of the sheet. The limits come from the research and wait for one.
- Known, and left as it is:
  - With sparkle on both rings the shape may stay behind the hand on a phone. You let it be for now (D149).
  - Opened in the minute a build goes live, the app can stay on its first picture. Loading it again helps. Whether it should do so by itself is a question of the review.
  - On a phone on its side Start shows little of its cards at once. The list scrolls.
- The app was tried in Chrome only: not in Firefox or Safari, not on an iPhone, and not with a screen reader itself.

**For a person**

- **The surfaces, the lines, the beads and the two patterns were judged on this screen,** against the mockups and your pictures, in yellow gold, rose gold and platinum. They were not held beside a real ring.
- **The eight cards of Start were judged on this screen too.** On the Pixel 6 it is still to be seen whether Edge and Sand, and Classic and Soft, are told apart as fast on a card of 104 pixels wide.
- **The speed with beads, hammered and sparkle was measured on this computer only.** The Pixel 6 comes afterwards (D143). What to measure is at the end of "Speed".
- **Nothing was printed on paper.** Chrome made PDFs, and they were judged at the size of the paper, in colour, in grey and as an ordinary copy. For the oldest browsers of the baseline (D89) Chrome stood in, without `:has()` and `subgrid` in `print.css`: there the sheet prints whole.
- **The QR code of the longest links was not read from paper,** which section 32 asks for. Of 400 random pairs that differ in everything, with names of 24 letters, the largest code was version 16, as section 32 expects; with Greek and Cyrillic names it was version 18. The one read in M1 was version 15. All are printed 26 mm wide, so the dots get smaller: 0.34 mm in M1, 0.32 and 0.29 mm now. `test/qr.test.js` reads every version back.
- **No ring was printed in plastic or cast,** and no file was opened in the program Cura itself. Cura's own engine sliced eleven files and four sets of test rings, and a script with numpy alone found every file closed, in one piece and of the right size.
- **The limits of section 28 wait for a goldsmith,** as that section says. One thing it does not limit is the metal under beads along the edges and under a step. On a flat band of 0.8 mm, the thinnest there is, 0.5 and 0.45 mm stay.

**Known, and left**

- **Just after a build the live app can be a mix.** On 23 December 2026 Cloudflare still handed out some old files beside the new ones, up to 45 s after a build was done. A page that is opened just then can fail to load a module, and it says nothing: the first still stays, without the steps. Loading it again helps. M1 has the same. A few lines that load the page once more by themselves would close it.
- **On a phone on its side Start shows part of one row of cards.** Nothing of the second row shows in a window of up to 408 pixels high in Dutch and 428 in English, and the first row is cut up to 396 and 416: at 360 pixels two thirds of it show in Dutch, half in English. The list scrolls.
- **A tap beside a mark on the ruler of a phone takes more than the 4 ms of section 12:** see "Speed". A tap on a name does the work once since the review, and not four times.
- **With sparkle on both rings the picture may follow the hand too slowly on a phone.** Here it stays within the 75 ms, also with the page held four times slower, but Chrome cannot hold a worker back.
- **Now and then a card of Surface comes a second late,** the first time in a visit: three times in some 260 visits here. Chrome then says for 1.1 s that the card's program is not ready (`compileAsync` of three.js in `render/stage.js`), while the picture is at rest. It would not come back when looked for, so nothing was changed.
- **A chosen card in the fourth row is not brought into sight** when somebody comes back to Start on a laptop. In a window of 800 pixels the upper half of its picture shows, with the check mark, and the rail and the stage say which design it is. On a phone the strip goes to the chosen card.
- **On the cards of a bevel and a step** the upper edge is bright and the lower one hardly shows, where the mockup has both bright. That is the light, not the shape: you kept one light for every view (D137). A sandblasted bevel on a flat band in yellow gold is hard to see with the whole pair in view.
- **Where a pattern runs out, its borders are not followed all the way.** Beside a line and at the edge of the band the dents and facets fade away. The points there that have no pattern, or are held back, stay on the grid, so the last cell or two of a border still go in steps, a few thousandths of a millimetre high. Nothing of it shows on the stage.
- **Shown flat, a few triangles low on each bead** are a little darker or brighter than their neighbours: a half ball is steep at its foot, and 0.06 mm is coarse there. It is no fault in the file.
- **On page 1 the two heads do not stand level where only one ring has a name.** "Ring A" and its shape then stand 1.06 mm higher or lower than "Ring B" with its own; the pictures, the drawings and the rows under them are level. M1 prints it like that. What keeps page 2 level would do it here too (`sectionHeads`), but it changes the sheet of a pair without details, and that was to stay as it is.
- **On a phone of 320 px wide** ring B just touches the button "Cut open" while the pair stands turned, and an open info note covers a part of the rings.

**Without a lasting test**

- **The screens have no lasting tests as pages:** Start, the panel and Each ring, the switch on Done, page 2 of the sheet, the page of the test rings and the message over a link. What they say and do is worked out in modules that do have tests. The pages themselves were checked in Chrome with real presses, keys and touch, on up to twelve screens and in both languages, with what Chrome gives a screen reader. The scripts are on this computer, in `.scratch/`, and are named in the Handover.

### Speed (section 12, with the limits of section 34)

| What | Budget | Measured | How |
|---|---|---|---|
| App code, download | at most 270 KB (D146) | 258.8 KB with Brotli (M1 185.3, phase 1 191.1, phase 2a 195.9, phase 2b 199.8, phase 3 205.0, phase 4a 210.0, phase 4b 214.3, phase 5a 217.0, phase 5b 220.4, phase 5c 226.7, phase 6 232.7, phase 7a 236.9, phase 7b 245.9, the clean borders 256.1, the round feet 258.1, the switch of D156 258.7) | 25 December 2026 (phase 8a) |
| Data and styles, download | at most 40 KB (D144) | 38.5 KB with Brotli (M1 29.0, phase 1 29.7, phase 2a 31.1, phase 2b 31.3, phase 3 31.4, phase 4a 32.3, phase 4b 33.5, phase 5a 33.5, phase 5b 33.6, phase 5c 35.5, phase 6 35.7, phase 7a 36.1, phase 7b 37.8, the clean borders 37.9, the round feet 37.9, the switch of D156 37.9) | the same |
| A press in the panel Details, until the first frame that answers it | the picture within 50 ms, and at most 4 ms of work | opening it, another place, a card: 3 to 15 ms, 32 the first time in a visit; on the phone layout with the page held four times slower 12 to 39. The rings show a choice of Edges or Middle after 16 ms, 22 at the most, and one of Surface after 24; held back 38 to 48, 60 at the most. The work behind a press: a place 1.6 ms, a card 3.4, opening the panel 2.1, and 7 to 8 the first time. A tap on a name costs 6 ms on the slider of the laptop and 13.5 on the ruler of a phone, as a tap on the ruler of the width did before this phase (13.1): the picture changes its quality for the hand there | headless Chrome on this machine, the laptop as it is and the phone layout held back, with nothing beside it, 23 December 2026 (phase 5c, `.scratch/5c/speed.mjs`, `tap.mjs`) |
| Its cards, from the press until the last one has its picture | one picture per frame | 52 ms the first time in a visit, when the panel opens at Edges (phase 4a 0.21 s, at Surface, which waits for its grain). A place with another metal or width: Edges 31 ms, Middle 23, Surface 38. Held back 124, and 62, 44 and 50. After that they are kept. No frame over 10 ms, 31 when held back, and no task over 50 ms. **With the round feet** the cards of Edges take 0.10 s the first time in a visit and 73 ms with another width, and those of Middle 42 (56, 39 and 25 before in the same rounds): the card of beads shows the mesh at rest, and it comes last | the same; the round feet on 24 December 2026, both versions in turn |
| Dragging a size of Edges or Middle, with the band cut open and the drawing on it | at least 60 frames a second | 128 to 130, what the screen can show here, with 95 % of the frames within 9 ms. A new mesh is there within 4 ms with a bevel and a groove, within 7 to 9 with beads. A step costs 0.7 ms of work, 2 ms at most for 95 % of them. On the phone layout with the page held four times slower: the size of beads 124 to 137, the width of a groove 99 to 103, its place 66 to 83 with beads along the edges and 76 to 78 with a bevel and matte; the longest frame 46 ms, a step 6 ms, 10 to 14 at most for 95 % | the same |
| A surface, from the choice to the first frame that has it | the picture within 50 ms, for 95 % of the touches | matte 0.02 s the first time. The other three wait for their grain the first time in a visit, which is over the 50 ms: sandblasted 0.06, ice matte 0.08, brushed 0.12 s. After that 0.01 s for all four. With the page held four times slower 0.03, 0.09, 0.10 and 0.16 s, then 0.01 to 0.03 s; the worker cannot be held back. No frame over 9 ms, 32 ms when held back. On the main thread it takes what it took before phase 3: 1 ms, and 4 when held back | headless Chrome on this machine, 22 December 2026 (phase 3) |
| Dragging the width, and turning, with a surface on both rings | at least 60 frames a second | 144, as before phase 3: what the screen can show. Without that limit a frame of the width drag on the phone layout takes 0.28 ms polished and 0.31 to 0.34 ms with a surface | the same |
| The same with a bevel or a step and grooves on both rings | at least 60 frames a second | the width 129, as with plain rings, and a new mesh is there within 4 ms. On the phone layout with the page held four times slower: the width 99 to 101, against 102 to 115 with plain rings, and a turn 127, as with plain rings. A ring of 5.0 mm with a step and two grooves has 216 points along its outline, a plain one 96 (110 and 64 while dragging). Its mesh with matte takes the worker 3.3 ms, a plain polished one 0.5 (1.2 and 0.2 while dragging) | headless Chrome on this machine, with nothing beside it, 23 December 2026 (phase 5a, `.scratch/5a/drag.mjs`) |
| The same with beads of 0.5 mm along the edges and round the middle of both rings, 7 mm wide | at least 60 frames a second | the width 127 to 129, as with plain rings and in M1; a new mesh is there within 12 ms polished and 22 matte (plain 2). On the phone layout with the page held four times slower 66 to 82, against 93 to 107 with plain rings and 91 to 109 in M1. The shorter diagonal under the beads (D147) does not show in it: 71 and 77 polished and 71 matte, against 68, 82 and 71 in the same rounds with every cell cut as section 16 says. A turn costs what it costs with plain rings: 1.3 ms a frame there. So the spacing while dragging did not have to grow. **With the round feet** a light mesh has the same bytes and takes as long: 129 frames a second as before in the same rounds, each mesh on its way for 4.5 ms as before, and held back 86 to 93 (89 to 95 before) | headless Chrome on this machine, with nothing beside it, 23 December 2026 (phase 5b, `.scratch/5b/speed-all.sh`; with D147 at the end of phase 5c, `.scratch/5b/drag-cases.mjs`; the round feet on 24 December 2026, `.scratch/d155/drag.mjs`) |
| The mesh of such a ring, in the worker | no budget | while dragging 144,384 triangles, 2.5 ms polished and 4.0 matte (plain 24,576, and 0.2 and 0.5 ms); at rest 368,640 triangles, 5.7 and 10.3 ms (plain 69,120, and 0.6 and 1.0). The mesh and the file of a band of 10 mm at 24.0 take 26 to 27 ms. The shorter diagonal under the beads (D147) is 0.5 ms of this while dragging, 1.4 to 1.8 at rest and 2 in the file. **With the round feet**, the shortest of 14 times and the middle one in brackets: a court of 6 mm with beads in all three rows takes 2.3 ms (2.5) while dragging, as before; at rest for the picture 46 (67), and 6 (10) before; its file 65 (98), and 16 (22) before. Heirloom takes 36 (66) at rest, and 5 (8) before; its file 41 (68), and 13 (18) before. Beads beside sparkle take 296 (341) at rest, and 243 (281) before | in Node on this machine with nothing beside it, both ways of cutting in turn, 23 December 2026 (end of phase 5c, `.scratch/5c/both.mjs`); the round feet in the same way on 24 December 2026 (`.scratch/d155/speed-first.mjs`, `drag-time.mjs`) |
| The first frame with a new mesh of both rings, on the main thread | at most 4 ms of work for a touch | 1.4 to 1.6 ms with beads, 0.6 plain (M1 1.6); with the page held four times slower 6 to 13, and 2.0 to 2.8 plain (M1 6.8). There one ring takes 4.5 ms polished and 5.6 matte, so it depends on whether both come in the same frame. Until the graphics card is done with it 13 to 15 ms, and 3 plain. **With the round feet** one ring at rest takes 1.0 ms, 2.0 at most, as before; held back 6.3, 14 at most, and 4.4 before: that is when nothing moves | headless Chrome, as above (`.scratch/5b/frame.mjs`, `frame-spread.mjs`; the round feet: `.scratch/d154/frames.mjs`) |
| One small picture of a ring with beads | one per frame | 14 to 20 ms, of which 1 on the main thread (plain 3 to 4); with the page held four times slower 20 to 26, of which 4 to 5 (plain 7). **With the round feet** a row of the metals takes 4 ms and a card of Start 7 to 12, from the light mesh (8 to 9 and 15 to 17 before in the same rounds); a card of Edges or Middle, from close by, 36 to 65 from the mesh at rest (7 to 8 before), of which the worker does all but 1 | the same; the round feet: `.scratch/d155/cards.mjs` |
| A tap on a ring of the stage | the picture within 50 ms | 2 ms with beads and without; 10 ms with the page held four times slower. Until this phase a tap went through all triangles: 5 and 38 ms with plain rings, and it would have been 29 and 210 with beads | the same (`.scratch/5b/tap.mjs`) |
| Dragging the width with sparkle or hammered on both rings, 7 mm wide | at least 60 frames a second; the picture within 75 ms, for 95 % of the touches (D149) | the frames: 127 to 128 on the laptop with either, as with plain rings. The shape of the rings follows within 15 ms with hammered and within 53 with sparkle (before the clean borders 18 and 58 in the same rounds), both under the 75. On the phone layout with the page held four times slower: 69 to 91 frames a second with hammered, following within 29 ms, and 61 to 91 with sparkle, within 67 (before 51 to 86 and 28, 58 to 76 and 85). So both are within the 75 ms and over the 60 frames here, which sparkle was not at the end of phase 7a. Taking the slider shortly after a change of a ring with sparkle, both rings follow within 71 to 74 ms (87 to 156 before): the hand has a worker for itself. | headless Chrome on this machine, 14 to 25 % busy with our own work included, both versions in turn, 24 December 2026 (the clean borders, `.scratch/6/speed.mjs width`) |
| Turning such a pair | at least 60 frames a second | 145, what the screen can show, with plain rings, beads, sparkle and hammered alike, also with the page held four times slower. With the clean borders 127 to 128 on the phone layout held back, as before them in the same rounds | the same, with little beside it |
| Choosing one of them, from the press until both rings have it | the picture within 75 ms, as above | hammered 17 ms and sparkle 40, at most 17 and 41 (before the clean borders 40 and 120, **over the 75**). A new ring shows its light mesh first. The one at rest takes its place after 0.11 and 0.61 s, on both rings. On the phone layout with the page held four times slower 21 and 46 | headless Chrome on this machine, 19 to 27 % busy with our own work included, both versions in turn, 24 December 2026 (the clean borders, `.scratch/q110/press.mjs`) |
| Choosing beads, from the press until both rings have them | the picture within 50 ms | 9 to 10 ms, 14 at most: with the round feet (D155) a new ring with beads shows its light mesh first. Before 17 to 18, and 103 the first time in a visit. The one at rest takes its place after 0.06 to 0.20 s, on both rings. Beside sparkle 33 ms, and at rest after 0.72 s (0.61 before). On the phone layout with the page held four times slower 13 to 20 ms (22 to 23 before, and 315 the first time) | headless Chrome on this machine, 15 to 19 % busy with our own work included, both versions in turn, 24 December 2026 (the round feet, `.scratch/d155/press.mjs`) |
| Full quality after letting go of the width, of the ring in view, which is cut open | within 0.3 s | pairs of 7 mm: hammered 0.03 s, sparkle 0.14; the heaviest pair there is 0.10 (before the clean borders 0.03, 0.09 and 0.08). The whole rings, which come into view 1.5 s after the hand let go (D41), have theirs after 0.12, 0.72 and 0.52 s (before 0.04, 0.14 and 0.14). With beads 0.03 s since the round feet, and every ring after 0.10 to 0.15 (before 0.01 and 0.02). Until then the light meshes stand there. The worker of a phone is slower, and nothing here can hold it back | headless Chrome on this machine, 11 % busy with our own work included, both versions in turn, 24 December 2026 (the clean borders, `.scratch/d154/wait.mjs go`) |
| The seven cards of Surface, from the press until the last one has its picture | one picture per frame | 0.48 s the first time in a visit, 0.56 at most, and 0.37 with another width (before the clean borders 0.26, 0.33 and 0.12 in the same hour). The card of sparkle comes last and takes it. Meanwhile a ring that is dragged waits at most 15 ms for its shape (64 before) | headless Chrome on this machine, 14 % busy with our own work included, both versions in turn, 24 December 2026 (the clean borders, `.scratch/6/cards-time.mjs`) |
| The first frame with a new mesh of both rings, with a pattern | at most 4 ms of work for a touch | sparkle 1.9 ms (2.5 at most), hammered 1.7 (2.0) in phase 6. With the page held four times slower, at the end of phase 7a: sparkle 5.9 (7.1 at most) and hammered 4.4 (5.3), and 7.1 and 5.1 with the cut of before D150. Until the graphics card is done with it 16 and 8 ms, held back 19 and 12. **With the clean borders,** one ring in a frame: the light mesh takes 0.9 ms with sparkle and 0.6 with hammered, held back 4.1 and 3.2. The one at rest, which comes when nothing moves, takes 4.3 and 0.7 ms (1.5 and 0.7 before), held back 8.8 and 3.8 (5.7 and 3.3), and until the graphics card is done with it 17 and 7 ms, held back 22 and 8 (17 and 10). With sparkle it is 14 MB for each ring, 11 before (24 December 2026, `.scratch/d154/frames.mjs`) | the same |
| The mesh of a ring with a pattern, in the worker, and the file of the largest ring | no budget for a mesh; about 1 s for a file | a court of 7 mm, the shortest of many times and the middle one in brackets. While dragging: sparkle 13 ms (14), hammered 3.5 (3.8); before the clean borders 14 (15) and 3.6 (3.9). At rest for the picture: 289 (330) and 48 (55); before 49 (76) and 15 (23). The file: 257 (331) and 47 (53); before 57 (86) and 20 (20). The largest file of all, 994,290 triangles and 49.7 MB: 289 (296); the same ring before, with 988,416 triangles, 94 (103) | in Node on this machine, 12 % busy with our own work included, both versions in turn, 24 December 2026 (the clean borders, `.scratch/d154/mesh-speed.mjs`) |
| A 3D file, from the press on Done until the browser has it | about 1 s, and the page never held longer than 50 ms | the largest as designed 0.38 s, 0.40 at most; before the clean borders 0.12 s, 0.16 at most; the largest for wax (48.4 MB) 0.08, 0.11 at most; plain 4 ms. Heirloom, 16 MB, 0.05 s in each kind with beads since the round feet (0.02 before). The largest with beads beside sparkle takes 0.56 s, 0.74 the first time (0.47 and 0.63 before in the same hour), and the largest for wax 0.12 (0.06 before). The longest frame meanwhile 16 ms, 23 for wax, and no task over 50. On the phone layout with the page held four times slower 0.15, 0.12 and 0.007 s (0.17 and 0.13 at most), the longest frame 40 ms. For wax the computer was a quarter to half busy with other work. The copy of the bytes into a Blob then took the page 26 to 60 ms, held back, and with it 3 of 14 saves of the 50.0 MB were over the 50. Since phase 7b the worker makes the Blob: that copy is gone, and 18 saves in three browsers had no task over 50 ms at all, 0.13 s from the press to the file and 0.15 at most. While the pictures of the sheet are still being made, in the first moments on Done, a task of 51 to 64 ms can come in between, as it could before. **A file that is asked for while the meshes at rest are still being made** waits for the one in hand: with sparkle on a pair of 7 mm 0.51 s, 0.83 at most (0.16 before), the largest 0.42 s (0.16 before); with beads since the round feet 0.09 to 0.12 s (0.02 before) | headless Chrome on this machine, 2 to 4 % busy with other work except where it says so, 23 December 2026 (phase 7a, `.scratch/7a/speed.mjs`; the Blob phase 7b, `.scratch/7b/held.mjs`) |
| The button of the sheet, from the press until the print dialog opens | no budget | at once on Done with everything ready, as it nearly always is. Pressed on arriving there, before the pictures are made: a plain pair 34 ms (140 at most), the pair of the owner's sheet 80 (254), sparkle on both rings 137 (368), everything at once 156 (382); before this phase 32 to 34 (295 at most). Straight after a change on Done 39, 80, 161 and 160 (38 to 46 before). On the phone layout with the page held four times slower 64, 143, 187 and 213, 373 at most (59 to 67 before, 289 at most), and after a change 63, 148, 213 and 232 (68 to 72 before). Arriving there holds the page in one task, held back 83 to 122 ms with a page 2 and 69 to 109 before. With pictures that never come it prints without them after 8 s, and without 3D at once. A letter of a name on Done takes 15 to 21 ms of work there with a page 2, 32 at most, and 10 without (10 to 12 before). **With the clean borders** sparkle on both rings takes 0.41 s on arriving, 0.97 at most, and 0.41 after a change (0.13, 0.39 and 0.14 before them, on the same day); held back 0.47 and 0.52 (0.17 and 0.19). The others stay as they were. With the round feet the pair of the owner's sheet takes 120 ms on arriving and 138 after a change (87 and 100 before in the same rounds), a pair with beads on ring B alone 87 and 95 (58 and 61), and beads in all three rows with sparkle 0.48 and 0.56 s (0.38 and 0.37) | headless Chrome on this machine, 1 to 17 % busy with other work, a third to a half for the task on arriving, 24 December 2026 (phase 7b, `.scratch/7b/press.mjs`, `typing.mjs`) |
| 3D takes over | within 3 s on 4G, within 1 s from cache | on the phone layout, held to 9 Mbit/s and a round trip of 50 ms, with two workers that start: a first visit 0.95 s, from cache 0.54, and a kept pair with sparkle 0.67 (before the clean borders, with one worker, 0.94, 0.55 and 0.69). With the page held four times slower 1.22, 0.89 and 0.95 s (before 1.14, 0.85 and 0.97). The rings with sparkle show their light mesh then, and are at rest after 1.18 s (0.74 before). A kept pair with beads shows after 0.64 s and is at rest after 0.74 (0.59 and 0.64 before the round feet). Without a network in between 0.26 to 0.27 s, before phase 3 0.25 to 0.26 s. A visitor who comes back to a matte pair 0.18 to 0.19 s, as before; to a brushed one 0.23 s | headless Chrome on this machine; the start on 4G on 24 December 2026, 15 to 23 % busy with our own work included, both versions in turn (`.scratch/d154/start4g.mjs`), the rest on 22 December |
| A first visit over 4G, until all eight cards of Start have their picture | one picture per frame, never all at once, and nothing held longer than 50 ms | 1.24 s on the laptop, 1.26 at most, with the 3D there after 0.99; the six of before took 1.05, with the 3D after 1.00. On the phone layout with the page held four times slower 1.74, 1.85 at most, with the 3D after 1.46 as before; the six took 1.55. One picture at a time, up to 77 ms apart and 106 held back, because Hammered and Sparkle wait for their mesh. No task over 50 ms once the 3D is there, and no frame over 9 ms, 32 held back. A visitor who comes back has all eight from the browser after 0.25 s, 0.52 held back, before the 3D. Drawn anew from cache, after a change of the light or the size, they are there after 0.80 and 1.31 s (0.62 and 1.02 for the six). Whoever presses Next in the very moment the 3D is there has the six cards of Shape after 0.32 s, and 0.52 held back (0.12 and 0.26 before); 0.3 s later that is 0.05 s more than before | headless Chrome on this machine, held to 9 Mbit/s and a round trip of 50 ms, about 35 % busy with our own work included, five rounds of both versions in turn, 25 December 2026 (phase 8a, `.scratch/8a/first.mjs`, `next-at-once.mjs`) |
| A tap on a card of Start, until both rings have it | the picture within 50 ms, and within 75 with a pattern (D149) | 22 to 24 ms, as before; Sparkle 39 to 47, 55 at most. The mesh at rest takes the place of the light one after 0.17 s with Heirloom, 0.12 to 0.19 with Hammered and 0.57 to 0.68 with Sparkle. On the phone layout with the page held four times slower 31 to 42 ms, and at rest after 0.19 to 0.20 and 0.60 s. No task over 50 ms | the same, about 17 % busy (`.scratch/8a/tap.mjs`) |
| Which details fit a ring, and what makes room for one more | no budget | 0.02 to 0.06 ms; 0.2 ms, and 0.8 to 1.6 where nothing helps | in Node on this machine, 22 December 2026 (phase 2b) |
| Reading the fullest saved history of version 1, 50 steps, at the start of a visit | no budget | 6 ms (version 1 itself 4 ms) | the first time in Node on this machine, both while other work was going on, 22 December 2026 (phase 2a) |
| A set of test rings, from the press to the file | no budget | fine 0.02 s, wide 0.03 to 0.05 s; with the page held four times slower 0.03 and 0.07 s. No task of the page over 50 ms | headless Chrome on this machine, phone layout, 22 December 2026 (phase 1) |

Left for the repairs of the review (8b), with the limits of D144 and D146: 11.2 KB of code, and 1.5 KB of data and styles. The eight starting designs took 0.1 KB of code and 0.6 of the data and styles: three designs and their words went out and five came in, and Start has some styles of its own for the fourth row. The switch of D156 and the two repairs of the sheet took 0.6 KB of code. The round feet took 2.0 KB of code, 0.4 of it for the repair of the borders that came with them, and the clean borders 10.2 KB of code and 0.1 of the data. Phase 7b took 9.0 KB of code and 1.7 of the data and styles: page 2 of the sheet with its drawing and its two pictures, its 43 texts in two languages, and its styles. Phases 1 to 7b together took 60.6 KB of code, 5 KB each. Comments are still nearly a third of the code we send, 75 KB. Most of them stand in `render/stage.js`, `core/describe.js`, `core/profile.js` and `app.css`.

To measure on the Pixel 6 afterwards (D143): dragging with beads on both rings, dragging the place of a groove between beads along the edges, and dragging with sparkle and with hammered on both, at 60 frames a second or more; and with sparkle also how far the shape stays behind the hand. With beads, sparkle and hammered, how long the mesh at rest takes after letting go and after a press on their cards, on both rings: Chrome can hold the page back and not a worker, so no figure here says what a phone does. A guess from the processors is some 2.5 s for two rings with sparkle, and 0.6 s for two with beads. Until then the light mesh stands there; look whether the change can be seen. How smoothly a pair with sparkle turns: each ring has half as many points again as before D154. The button of the sheet on Done with sparkle on both rings: its pictures wait for the meshes at rest, by the same guess some 2 s after a change and up to 4 s on arriving, and after 8 s the sheet prints without them. And whether the start of the app is still within 3 s and 1 s now that two workers start. If it is not, start the one for the light meshes only after the first picture (`startBoth` in `worker/client.js`). Also how long the seven cards of the surfaces take the first time in a visit, and whether turning a pair in ice matte stays smooth. And how long a first visit takes until all eight cards of Start have their picture: Hammered and Sparkle wait for a worker there, which nothing here can hold back.
