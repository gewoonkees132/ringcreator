# M2 build plan

Approved by the owner on 22 December 2026. An orchestrator starts one agent for each phase, on Opus 5.6 at effort `max`; `docs/orchestrator-m2.md` says how they work. How M1 is put together, and what was learned while building it, is in the Handover of `docs/build-plan.md`.

## Build steps

One row is one phase. The numbers are the steps of section 36 of the design document. Steps 2 and 5 are split because they are large; 4, 7 and 8 because each has two parts that can be checked separately. New files are in bold. The language files, `app.css` and the list of modules in `index.html` change in most phases and are not named. The screens are checked with the `verify` skill. The orchestrator checks every phase; the last column but one names what comes on top.

| Phase | Branch | Phase ends | Files | Tests that prove it | Extra check | Status |
|---|---|---|---|---|---|---|
| 1 Test rings | `m2-document` | both sets download from Find my size | **`test/fixtures/v1/`**, **`core/testrings.js`**, **`ui/size/testrings.js`**, `library/sizes.json`, `ui/size/ways.js`, `ui/files.js`, `worker/`, `ARCHITECTURE.md` | both sets, also near 14.0 and 24.0 mm; every piece closed; the sizes in section 33 | none | done, 22 December 2026 |
| 2a Version 2 of the document | `m2-document` | every stored version 1 example opens with the same rings | **`library/details.json`**, `library/design.schema.json`; `core/`: fields, design, migrate, ops, diff, describe, sheet, library; `store/`: store, persist; `ui/`: model, hand, the Metal and Each ring steps | the Classic pair of section 32 byte for byte; the stored examples; random input; every operation; a saved undo history that still works after the upgrade | bug hunt (`/code-review`) on the cleaner and the upgrade step | done, 22 December 2026 |
| 2b What fits | `m2-document` | **live**; an old link shows the same rings in the live app | **`core/details.js`**, `core/profile.js`, `core/suggest.js`, `core/rules.js`, `library/rules.json`, `ui/values/shape.js`, `test/golden/` | every rule of section 28 on both sides of its limit; the table of widths; `makeRoom` against trying every width and thickness; the reference volumes of section 33 | spec-check on steps 1 and 2 | done, 22 December 2026 |
| 3 The seven surfaces | `m2-surfaces` | every surface looked at in every metal, on a flat and a round band; **live** | **`core/grain.js`**, `core/band.js`, `library/finishes.json`, `library/scene.json`, `worker/`; `render/`: materials, rig, stage, thumbs, print | the grain repeats without a seam; the two parts of a ring together equal the old mesh; no hash moves | none | next |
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
- Cloudflare deploys `main` only, by its documentation. With its preview builds on, it would also write the address of the live app in every pull request. They are off since 22 December 2026, and have to stay off.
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

- Done: phase 1, test rings; phase 2a, version 2 of the document; phase 2b, what fits. All three are live since 22 December 2026, with pull request 1. In the live app the eleven stored links and saved designs open with the same rings and the same pictures as before; only Bold's rings are the new ones, on purpose.
- **Next: phase 3,** the seven surfaces, on the branch `m2-surfaces`.
- The next free decision is D145, the next question Q103. **Open: Q102,** how the sizes on the drawing are rounded (below). It has to be answered before 5c.
- Cloudflare's preview builds are off. The owner, on 22 December 2026: "it no longer builds preview branches". The first push of `m2-document` got no check from Cloudflare, and the live app went on serving `main`.
- State: `npm test` gives 820 tests, 820 pass, 0 fail, in 10 s. 99.6 % of the lines of `core/` are covered. All 305 pictures of `tools/shots.mjs` are taken with no page problem. They show what they showed after 2a, but for the lower curve of High dome and the new line under its slider. Download: code 199.8 of 240 KB, data and styles 31.3 of 40 KB (Brotli; D144 raised the limits).
- A fresh reader compared phases 1 to 2b with the design document and found no fault in the code. What came out of it is Q102, and the camera of the cut-open view, below under "5c".

**Q102, open:** since D112 the parts of a High dome no longer add up on the drawing. A band of 4.0 × 2.0 mm reads "dome 1.8" and "side 0.3" beside "thickness 2.0", while fine-tuning and on the jeweller's sheet. The file, the weight and the price are right. Asked: two decimals where they are needed (1.75 and 0.25), as recommended; or one decimal, with the parts made to add up; or leave it.

- The address of the live app stays out of this public repository. The orchestrator has it.

**What fits** (sections 28, 32 and 33), in `core/details.js`:

- *`fitDetails(ring, library)`* takes what `ringDesign(design, index)` gives and says what is built. No screen, picture or file asks it yet; only `checkDesign` does. For a flat band of 5.0 × 1.8 mm with a bevel, a groove at one third and matte it gives:

  ```
  edges:   { type: 'bevel', width: 0.8, depth: 0.6 }
  middle:  { type: 'groove', width: 0.5, place: 0.33, depth: 0.5, at: [-0.578], under: 1.3 }
  surface: { type: 'matte', where: 'between' }
  strips:  [{ from: -2.5, to: -0.328, bright: true }, { from: -0.328, to: 1.7, bright: false }, { from: 1.7, to: 2.5, bright: true }]
  leftOff: []
  ```

  `at` has the middle of each line and `under` the metal below it. The strips cover the outside from side to side. Places are in millimetres from the middle of the band; left is negative, as on the sheet and in the outline.
- A place whose detail is left off is `none` or `polished`, and `leftOff` has `{ place, reason }`: `ridge`, `side`, `narrow`, `room` or `thin`, after the sentences of section 35.
- The answer has the keys of a ring, so `{ ...ring, ...fitDetails(ring, library) }` is the ring as it is built. `detailsName` takes it.
- *`makeRoom(design, ring, place, value, library)`* gives null for a choice that fits, otherwise `{ reason, change }` with `change` as `{ property: 'width' or 'thickness', value }`, or null where none helps. `ring` is null for both rings, as in `ui/hand.js`.
- *`checkDesign`* adds `{ level: 'warning', code: 'left-off', ring, property: <place>, reason }`. It shows nowhere yet: the interface asks for `wide-ring` only (`ui/size/block.js`).
- *The numbers:* `fits` in `library/rules.json` has the limits of section 28. `library/details.json` has the figures of section 33 beside the settings of each choice: `depth`, `inset`, `channel`, `places`. `shaped` marks hammered and sparkle.
- Lengths are whole nanometres inside the module. Compare no length of a detail in plain millimetres: a limit that is met exactly has to count as met (D141).

**The 0.25 mm of side** (section 33) is `side.least` in `library/rules.json`. `resolveProfile` in `core/profile.js` holds the dome or the ridge down. `tuningCap(ring, part, library)` in `core/suggest.js` gives `{ value, why }`, where `why` is `narrow` or `thin`: the end of `shape.too-…` in `i18n/`. Of the shapes as they start, at the suggested thickness, only High dome from 3.0 to 6.0 mm gets lower, by at most 0.07 mm.

**For 3:**

- `strips` says where the outside is bright and where it carries the surface. A band without lines has one strip from side to side. Where on the rounded edge the surface ends is for phase 3 to decide: the two sides are always polished (D116).
- Take the surface from `fitDetails`, not from the design: hammered or sparkle on a band under 1.5 mm is polished.
- `ringOf(design, index)` in `core/profile.js`, which the geometry gets, still has the shape, width, thickness and diameter only.
- Until 5a no line is drawn, but a link made by hand can hold one, and `strips` then has a bright place for it. Ask with `edges` and `middle` as `{ type: 'none' }` to leave it out.
- `materials.of(metal, surface)` goes by the id of the surface, and `library/finishes.json` has the roughness of all seven. A matte ring is drawn matte all over until there are two materials. A change to `finishes.json` or the scene asks for new first stills (`node tools/stills.mjs`).

**For later phases:**

- 4a and 4b: for a visitor nothing was to change, so six words still say "finish" and "afwerking": `property.surface`, `property.details`, `line.also.details`, `each.chip.details`, `each.own.surface` and `each.now.surface`. The first two are in the undo lines, which `test/v1.test.js` compares with those of version 1: write the new ones there by hand. The switch that goes is `createFinish` in `ui/values/metal.js`.
- 4a: `detailsName` gets the wish now. That is right while only the five surfaces without a shape can be chosen, because these fit every band. From 5c on the rail, the rows and the sheet have to get what is built (section 28).
- 5a: `fitDetails` measures the metal on the plain outline that `buildOutline` gives, and `core/details.js` imports `core/profile.js`. So keep that outline as a function of its own, and hand what fits to the one with the lines: an import the other way round is a cycle. `depth` is the e of a bevel, the 0.35 of a step and the g of a groove. The 96 points lie up to 0.002 mm inside the true curve, so a groove may leave that much more than `under` says.
- 5b: a row of beads lies `inset` + half a bead from the side, its channel is half a bead deep. `channel.floor` and `channel.rim` are the 0.55 and 0.95 of section 33.
- 5c, *a dimmed card:* `makeRoom` of its start value is not null. On Metal `ring` is null, also where ring B has its own choice; on Each ring it is 0 or 1. The button is `commit` with two operations, made by `operationFor` of `ui/hand.js` with the same `ring`: first the change, then the choice.
- 5c, *the sentences:* `thin` is also said where a line would leave less than 0.8 mm of metal, and `side` can come with a change of thickness. Take the figure in the sentence from `change`. Where a band is too narrow and set too thin by hand as well, no single change helps. On a band of 1.0 mm or thinner it can be that no other shape helps either, and then "Choose another shape" leads nowhere.
- 5c, *a slider* ends at what `fitDetails` builds of its highest value, with the rest of the ring as it is.
- 4a and 5c, *left is left:* `place` counts from the left of the cross-section as it is drawn (section 32). The core, the sheet and Each ring agree on that. The cut-open view looks from the other side, so there a groove at one third stands at two thirds, and a couple that drags it to the left would see it go right. `way` in `ui/draw.js` turns only the labels, not the metal. So the camera of the cut-open view has to change sides, before the panel shows a groove in it. `.scratch/spec-1/` has the sum.
- 5c, *the figures on the drawing:* each is rounded by itself, as in M1: a High dome of 1.5 mm thick reads 1.3 and 0.3. The answer to Q102 says how it should be.
- 5c: an undo line names a choice and not its size. After a bevel of 0.8 is made 1.1 it reads "Undone: edges back to bevel".
- 7a: a pair has a shaped detail when `fitDetails` builds an edge, a line or a surface with `shaped`.
- 7b: `sheetRows` in `core/sheet.js` writes "None" in the row Details, whatever the design holds, and names the surface of the wish in the row Finish.
- 8a: a starting design names only the places that are not plain, each with its whole value. A saved history with a step from Flat, Bold or Ridge still works without those designs (tried with the eleven examples). The hashes no longer hang on `library/designs.json`: `test/golden.test.js` has the six pairs written out. All eight designs of section 31 are built as they are asked for, nothing is left off (`.scratch/2b/section32.mjs`).

**Version 2 of the document** (section 32), how it is put together:

- *A ring.* `ringDesign(design, index)` gives its `edges`, `middle` and `surface` beside the rest. That is the wish of the couple, always whole and within its ranges.
- *The choices* are in `library/details.json`, a list per place. A setting of a choice is a range with a step, a start value and marks, or a list of options with a start value. `core/library.js` reads them: `PLACES`, `PLAIN`, `findDetail(library, place, id)`, `settingsOf(choice)`, `standardDetail(library, place, id)`.
- *The cleaner* is `normaliseDesign` in `core/design.js`. *The upgrade step* is `UPGRADES[1]` in `core/migrate.js`. `upgradeStep(step)` beside it does the same for a step of a saved undo history, for `readHistory` in `store/persist.js`. They take no value from the library on purpose: a start value that is tuned later must not change an old ring.
- *Version 2 is live,* so a change to the structure of the document takes a version 3, with an upgrade step of its own. In 2b the table, the keys and the Classic pair were held against section 32 once more: they agree.
- *Operations.* `setEdges`, `setMiddle` and `setSurface` take one whole value. An unknown choice or a missing setting throws; a number outside its range moves to the end, with a note such as `edges-min`. `overrideRing` takes one of the three places; `linkRing` takes `details` as well, for all three.
- *Two operations in one step:* `commit([{ operation, args }, …])`, of the store and of the model. When one throws, nothing has changed. The undo line names the last operation that changed something, so what makes room comes first and the choice last.
- *Between the rings* the three places are one property, `details`: `ROW_ORDER`, `ownProperties(design)` and `isOwn(design, property)` in `core/diff.js`. `isOwn` answers for a single place too.
- *Words.* `detailsName(ring, words, capitalFirst)` in `core/describe.js` gives "Bevel, matte". Every choice has a `.name` and an `.inline` in `i18n/`.
- *Controls.* `ui/hand.js` has the actions `edges`, `middle` and `surface`, with a whole value, and looks at each place by itself (section 29).

**What version 1 made** (`test/fixtures/v1/` and `test/v1.test.js`):

- Eleven designs, made by pressing the buttons of the live app. The README beside them says what is in a file. Never change them: once the live app writes version 2, nobody can make them again.
- The test opens each one as a document, as a link and as the browser kept it. It compares the text of the design, every undo and redo line, and of each ring the sizes, the volume, the weight and the file. `today(text)` in it gives the text in version 2, worked out from section 32 and not with the upgrade step.
- `bold` is the one that changed on purpose (D112): `CHANGED` in the test has its new sizes, volumes and files, worked out by hand. No other may change.
- `.scratch/check-v1.mjs` does it in the real app: it opens every saved design and link, and walks the whole history with the buttons.

**The test rings:**

- `core/testrings.js` has all of it. *Sets:* `offeredSet(method)`, `setSizes(id, diameter, library)`, `nearestIn(sizes, diameter)`, `testRingsName(index, sizes)`. *Solids:* `buildTestRings(ring, sizes, library)`, `testRingsStl(ring, sizes, library)`.
- A test ring is a `flat-court` from the ordinary `buildOutline` and `buildBand`. A change to that outline, or to the rounding of its corners, changes these files too.
- Its numbers are `testRings` in `library/sizes.json`. A character on a tab is a list of strokes (`STROKES`).
- The page is `ui/size/testrings.js`. The worker's request is `testrings`, and `testRings(ring, sizes)` in `worker/client.js` asks for it.
- One fine and one wide set of the Classic pair are pinned in `test/golden/` since 2b. They are the files of the end of phase 1.

**Changed since the Handover of M1** (`docs/build-plan.md`):

- `createFiles({ model, engine })` in `ui/files.js` takes the whole client of the worker instead of `stl`. Done and the ways share it: `save(index)` and `saveTestRings(index, sizes)`. The worker keeps its kinds of files in the table `FILES` of `worker/engine.js`. 7a adds its files in these two places.
- `createWays({ model, files, onSheet })`. In it `keep(diameter, method)` stores a size, and `use` closes the dialog as well.
- `buildBand(ring, detail, library, around)` takes the number of steps round. Left out, it is that of the level of detail.
- `sizeInFile(diameter)` in `core/sizes.js` writes a size for a file: "17.0", "17.25". `whileBusy(button, job)` in `ui/dom.js` is for a button that is at work. `createSizeChoice({ onStep })` in `ui/size/fields.js` is − and + over a few sizes. `piecesOf(positions, indices)` in `test/helpers/solid.js` takes a file apart into its solids.
- `tuningCap` takes the whole ring, because the inside curve counts, and gives the reason with the step.
- A saved history had four faults in M1, repaired in 2a. `readHistory` now ends a history at a step that no button makes, which only a damaged or edited one has; before, Undo threw an error there or named a ring that does not exist. `trimHistory` in `store/history.js` no longer drops the present design when a history is too long: the oldest steps go first, then the last ones that were undone.

**Watch out:**

- After a change to `core/details.js` or its numbers, run `node .scratch/2b/mutate.mjs 1/2` and `2/2` side by side (half a minute). It puts one fault at a time into a copy of the module and names each one that the tests do not notice.
- `test/golden/` is guarded, and 7a is the only phase that still writes in it.
- After any change to the cleaner, the upgrade step or `readHistory`, run `node .scratch/2a/differential.mjs`. It gives the same random documents, histories and links to version 1 (unpacked in `.scratch/2a/old/`) and to the app of today, and prints a line DIFFERENT for whatever is not the same. `.scratch/2a/check-history.mjs` walks an edited history, and one that is too long, in the real app.
- `readHistory` asks for the undo and redo line of a step with words that answer to every key. So a line that looks up its words by an argument of the step has to refuse by itself what is not there, as `ringName` does. `test/persist.test.js` tries every argument with the real words.
- Two runs of the same code do not give the same pictures to the pixel: now and then up to 1,600 pixels are off by up to 10 %, and more where a notice is just coming or going. Take the picture of the old commit once more before you blame a change. All the pictures at once take five to six minutes: let them run in the background.
- `boot.js` starts a worker of its own to see whether the browser knows modules. A stand-in for `Worker` in a check has to read the option `type`, or the page says that the browser is too old.
- Do not compare whole files with `assert.deepEqual`. When it fails, it writes out the difference and takes minutes. `Buffer.compare` does not.
- Tests of numbers that the owner may tune need a library with other numbers, because a rule can lie idle with the numbers of today. `tuned(…)` in `test/testrings.test.js` shows how, and "every limit and every figure is read from the library" in `test/details.test.js`.
- The check scripts are in `.scratch/` of this checkout, with a README that says how to call them and what they give. They speak version 2 since 2a. `slice/` slices a file with Cura's own engine and checks every solid without the app's code; 8b can use it.

## For the M2 review

Kept up during the build, so that the review does not depend on memory.

### Starting values changed

None changed. Chosen in phase 1, because section 33 leaves them open: a digit of the test rings is 3.0 mm wide, two characters stand 0.9 mm apart, and the digits start 0.5 mm deep in the tab (`testRings.digits` in `library/sizes.json`). Phase 2a chose none: `library/details.json` has the values of sections 27 and 32, `library/finishes.json` those of section 34. Phase 2b chose none: the limits in `library/rules.json` are those of section 28, the figures it added to `library/details.json` those of sections 27 and 33.

### Strings added

Section 35 gives every other string; these it does not give.

| Key | English | Dutch | Where it shows |
|---|---|---|---|
| `size.testring.action` | Download the file | Bestand downloaden | the one button of "Print test rings in plastic" (section 31 asks for it without a text) |
| `size.testring.set` | Set of test rings | Set testringen | the name of the switch between the two sets, for a screen reader |
| `property.edges`, `property.middle` | edges · middle | randen · midden | the undo line, once these can be chosen: "Undone: edges back to none", "Ongedaan gemaakt: randen terug naar geen" |
| the `.inline` of every choice | the names of section 35 with a small letter: "none", "nothing", "bead line" | "geen", "niets", "rij bolletjes" | the same line, and after the first choice in "Bevel, matte" |

### Differs from the design document

- **The tab of a test ring** (section 33) starts less than 1.0 mm inside the ring where the inside curve leaves less plastic than that on the bed: from about 0.83 mm of inside curve. Otherwise it would stick out into the hole. At least 0.3 mm stays.
- **Test rings, where the document can be read in two ways** (section 31), took these readings:
  - *A set moves no further than it has to.* Near 14.0 and 24.0 mm the present size can then lie between two rings of the fine set. Round 14.14 mm the set is 14.0 to 15.0, and the page starts at the nearest ring, 14.25.
  - *A set that is chosen by hand* goes round the present size of the ring too, like the one that is offered.
  - *"One line offers the fine set round the size that was found"*: pressing it stores that size with the method `testring`, and the page stays open with the fine set round it. The other reading stores nothing before "Use 17.5 mm".
  - *The switch* shows the whole line of section 35 for each set, with the figures from the library. On a phone it is two lines high.
  - *The check ring is flat* on the inside as well as the outside, and has the 2.0 mm of plastic of the others.
  - *"Between two sizes? Take the larger one."* is not on this page. Section 5 names the screen, the ruler and the printed sheet.
- **The outline of a test ring** has the 96 points of section 16, as section 33 gives only the 180 steps round. A fine set is 10.4 MB and a wide one 17.4 MB.
- **Version 2 of the document, where section 32 can be read in two ways** or says nothing, took these readings:
  - *An old document that somebody changed by hand.* `details` that are missing or not empty go without a word, like the rest of the upgrade; version 1 told the visitor that something was corrected. A finish that version 1 did not know, "hammered" too, becomes polished, or is dropped where it is ring B's own, and the visitor is told.
  - *The undo line of two operations in one step* names the last one that changed something: after "Make it 3.0 mm wide" it reads "Undone: edges back to none". A whole new design, or the number of rings, goes before anything else in the step.
  - *The undo line of "Match ring A"* names the three places together: "Undone: finish of ring B back to bevel, matte". The word "finish" there changes with the screens, in 4a and 4b.
  - *Until 4a* the switch [Polished | Matte] shows neither of the two for a design with another surface, which only a link made by hand can bring.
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

### Not done

- **The limits of section 28 wait for a goldsmith,** as that section says. One thing it does not limit is the metal under beads along the edges and under a step. On a flat band of 0.8 mm, the thinnest there is, 0.5 and 0.45 mm stay.
- **No test ring was printed in plastic.** Cura's own engine (4.12.1, layers of 0.2 mm) sliced four sets: Classic fine and wide, the deepest inside curve and the narrowest band. Up to the top of the tab every ring is one outline with its tab, nothing sticks out into a hole, and every digit stands above it. By its count a set takes 20 to 57 minutes. Worth trying at the review: one fine set, with the 10 cent coin.
- **The page of the test rings has no lasting test.** It was checked in Chrome with real input, on both layouts (45 of the 129 checks of `check-size.mjs`): both files, byte for byte against the core, with the worker and without it; both sets, − and + to the end, the line that offers the fine set, what is stored and when, ring B in Dutch, the keys, and every target at 44 px on a phone.
- **The QR code of the longest links was not read from paper,** which section 32 asks for. It takes the owner's printer and the Pixel 6, and stands on the list of the review (point 12 of the build prompt). Of 400 random pairs that differ in everything, with names of 24 letters, the largest code was version 16, as section 32 expects; with Greek and Cyrillic names it was version 18. The one read in M1 was version 15. All are printed 26 mm wide, so the dots get smaller: 0.34 mm in M1, 0.32 and 0.29 mm now. `test/qr.test.js` reads every version back.

### Speed (section 12, with the limits of section 34)

| What | Budget | Measured | How |
|---|---|---|---|
| App code, download | at most 240 KB (D144) | 199.8 KB with Brotli (M1 185.3, phase 1 191.1, phase 2a 195.9) | 22 December 2026 (phase 2b) |
| Data and styles, download | at most 40 KB (D144) | 31.3 KB with Brotli (M1 29.0, phase 1 29.7, phase 2a 31.1) | the same |
| Which details fit a ring, and what makes room for one more | no budget | 0.02 to 0.06 ms; 0.2 ms, and 0.8 to 1.6 where nothing helps | in Node on this machine, 22 December 2026 (phase 2b) |
| Reading the fullest saved history of version 1, 50 steps, at the start of a visit | no budget | 6 ms (version 1 itself 4 ms) | the first time in Node on this machine, both while other work was going on, 22 December 2026 (phase 2a) |
| A set of test rings, from the press to the file | no budget | fine 0.02 s, wide 0.03 to 0.05 s; with the page held four times slower 0.03 and 0.07 s. No task of the page over 50 ms | headless Chrome on this machine, phone layout, 22 December 2026 (phase 1) |

Left for phases 3 to 8b, with the limits of D144: 40.2 KB of code, and 8.7 KB of data and styles. Phases 1, 2a and 2b together took 14.5 and 2.3 KB.

To measure on the Pixel 6 afterwards (D143): dragging with beads on both rings, and with sparkle on both, at 60 frames a second or more.
