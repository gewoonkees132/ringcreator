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
| 7a Three files per ring | `m2-shapes` | all files download, and their hashes are pinned | `core/`: profile, band, stl, sheet; `worker/`, `ui/files.js`, `ui/steps/done.js`, `test/golden/` | the wax solid is 0.2 mm wider and 0.1 mm thicker with the same inside; the plain file equals M1's | none | next |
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
- From step 4 until phase 6 the live panel had Surface only. Its line then read "Plain is a fine choice. Or choose another surface."
- Phases 5a to 6 go live before phase 7. The owner asked for it on 23 December 2026: "can we push m2 - 6 to main, so i can review it on the worker." Until 7b is live, the 3D file, the sheet, the weight and the price of a ring with a bevel, a step, beads, a groove or a pattern are those of the plain band, and the sheet says "None" beside Details.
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

Rewritten at the end of every phase. The next phase starts here.

- Done and live since 22 December 2026, with pull request 1: phase 1, test rings; phase 2a, version 2 of the document; phase 2b, what fits. In the live app the eleven stored links and saved designs opened with the same rings as before; only Bold's are the new ones, on purpose.
- Done and live since 22 December 2026, with pull request 2: phase 3, the seven surfaces. Every saved design with a matte ring has its new look, on purpose (D116); everything else looks as it did, and no file changed.
- Done and live since 23 December 2026, with pull request 3: phase 4a, the panel, and phase 4b, Each ring and the info button. In the live app every stored link and saved design has the same rings and files as before. A pair with a matte ring stands turned on Done now, on purpose (section 26).
- Done and live since 23 December 2026, with pull request 4: phase 5a, bevel, step and grooves; phase 5b, beads and the finer grid; phase 5c, the screens of Edges and Middle, with what the owner's answers asked for at its end (D147 and D148); and phase 6, hammered and sparkle. The owner wanted to see them on the live app before phase 7. A couple can choose everything of M2 now, on Metal and on Each ring, and sees it on the stage. The files, page 1 of the sheet, the weight, the price and the cards of the shapes are still those of the plain band, and the sheet says "None" beside Details: 7a and 7b put that right.
- Done on `m2-shapes` since 23 December 2026 and not live: phase 7a, three files per ring. Done saves each ring as designed, plain or for wax, and page 1 of the sheet names the plain files. The live app still has one file per ring, that of the plain band.
- **Next: phase 7b,** page 2 of the sheet, on the same branch. 7a and 7b go live together, with a pull request of their own.
- **Q106 is answered** (D150). The owner, on 23 December 2026: "make them clean. Especially on files that need exporting and printing, ect later". So the cells under hammered and sparkle are cut along their shorter diagonal too, on the screen and in the files. Phase 7a builds it as its last part, and pins the six hashes that change again. What it takes is under "For later phases".
- **Q107 and Q108 are for the owner,** from phase 7a. Q107: is the fact about hammered still true, now that a ring can be cast with its dents? Q108: the sentence under Plain, for a pair without details (`.scratch/7a/andere-zin.png`). Built are the words of section 35.
- **The speed with both patterns** (D149). The owner, on 23 December 2026: "its fine if it misses the target for now.", and then "widen the target a bit". The picture follows a touch within 75 ms instead of 50 on a ring with hammered or sparkle, and with everything else within 50. No figure was named: the 75 is a reading of "a bit". Hammered meets it, sparkle does not yet.
- The next free decision is D151, the next question Q109.
- Cloudflare's preview builds are off. The owner, on 22 December 2026: "it no longer builds preview branches". The first push of `m2-document` got no check from Cloudflare, and the live app went on serving `main`.
- State: `npm test` gives 1116 tests, all of them pass, in 26 to 31 s. 99.67 % of the lines of `core/` are covered. The 14 hashes of before did not move, and 26 came with this phase. `tools/shots.mjs` gives 684 pictures, 22 of them new (`--only files`). They lie in `.scratch/7a/all/`, to hold those of a later phase against. Every check script in `.scratch/` passes: `bash .scratch/7a/checks.sh` runs those of the screens (two and a half minutes), and `bash .scratch/7a/after.sh` the walks through the whole app, the panel and the app in random states (three and a half), six browsers at a time. The one line the last one calls bad, in `line nl narrow`, is a row that ends in dots at 320 px, as it may. Download: code 237.0 of 270 KB, data and styles 36.1 of 40 KB (Brotli; D144 and D146).
- The plain route takes six taps, as in M1: counted with real presses in both, on a laptop, a phone and a phone of 320 px wide (`.scratch/4b/taps.mjs`, and `.scratch/5c/couples.mjs bare` for the app of now).
- A fresh reader compared phases 1 to 2b with the design document and found no fault in the code. What was left of it, the camera of the cut-open view, is done in 5c.

**Answered on 23 December 2026.** The owner on Q103, Q104 and Q105: "Q105 raise it to 270 kB, q104 a q103 this text is not required, instead make it a more fun fact, maybe on how it's made." These are D146 to D148 in the design document. All three are in the app since the end of phase 5c: the limit of the download, beads that are round from close by ("How a cell is cut" below), and a fact beside Bevel about how a ring is made. Nothing of it is left to build.

**D145 is built:** `formatParts({ thickness, dome, inside }, words)` in `core/describe.js` writes the dome or the ridge, the side and the inside curve, with two decimals where one would not give the size. The side is what the other two, as they are written, leave of the thickness, so it may lie 0.01 mm from the real one. The drawing, the figure beside a slider of fine-tuning and the sheet all ask it. `sizesOnCut` in `ui/draw.js` names for each row the `part` it takes from it, beside the `key` of its word.

- The address of the live app stays out of this public repository. The orchestrator has it.

**Three files per ring** (sections 30, 33 and 34), how they are put together:

- *Which files there are* is in `core/files.js`. `FILE_KINDS` has the three, `fileKinds(design, library)` those a design has: without as designed where no ring is built with a detail that has a shape. `fileRing(design, index, kind, library)` is what a file holds, and `ringStl(ring, library)` writes it, in the worker by the same request as before. `fileNames(design, kind)` moved there from `core/sheet.js` and puts the kind at the end: `ring-a-size-17.5-for-wax.stl`.
- *Plain* is `ringOf`, the file of M1, byte for byte, whatever is on the ring. *As designed* is `pictureRing`, the ring of the stage at rest, point for point. *For wax* is that ring with `extra`, 0.1 mm, and polished where a surface has `wax: false` in `library/details.json`, as sparkle does. `extra` is `wax.extra` in `library/rules.json`. Without it every line and every mesh is what it was, to the last bit.
- *The outline for wax.* `linedOutline` lays everything out as designed. What moves gets points with a `lift`, and `placed(p)` in `core/profile.js` puts such a point 0.1 mm further out, square to the outline there. The outside, its rounded edges, the sides and a bevel move; the inside, the floors and the walls stay. A wall goes up to where the moved outside stands above it (`meets`), which on a slope is not where it stood. `sideCorner` draws the corner where something that stays meets the side that moved.
- *`bed`,* beside `points`, is where each point lies as designed. `core/relief.js` lays the beads and the dents by it, so the wax has as many as the ring, in the same places. A bead is a half ball that is stretched: as wide as it was, 0.1 mm higher, on the same floor (`tall` in `rowsOfBeads`). A dent is as deep as it was. Beside a wall it runs out from the end of the outside as designed or of that for wax, whichever comes first.
- *How far apart its points lie* is measured on the wax itself, which is longer round its outside and over every curve (`shareOf`). So the wax has points of its own, and more columns. A plain ring for wax keeps the 96 points and 360 steps of section 16.
- *The light* of a mesh for wax is not right on a bead. No picture draws one, and a file has no light. Draw such a ring from its file, as `.scratch/7a/owner/solid.js` does.
- *The choice on Done* is `model.fileKind()`, with `model.setFileKind(kind)` and `model.fileKinds()`. It belongs to the visit: it is in no design, no link and no undo step. When the last detail with a shape goes, the switch stands on Plain; when one comes back, on what was chosen before. `createSwitch` got `shown`, the options there are now, and `notes`, the text a screen reader hears with each.
- *The sentence under it* is `fileText(design, kind, library, words)` in `core/describe.js`, with what the rings show that is not in the file. The sentences of all kinds lie over each other in one place, and only the chosen one is seen. So the block keeps its height and no button moves.
- *The tests.* `test/wax.test.js` holds the wax against section 33 by hand, with the arcs and the stretched half ball written out in the test. `test/wax-solid.test.js`, `test/wax-relief.test.js` and `test/wax-dents.test.js` do every edge with every middle on every shape. `checkSections` in `test/helpers/wax.js` lays the cross-sections of the wax and of the ring over each other: nowhere through itself, nowhere thinner, 0.1 mm thicker where something moved, no thicker where it stays. `checkSolid` there holds the solid: closed, W + 0.2 and T + 0.1 mm, the same inside. `test/files.test.js` has the kinds, the names, the plain file of a ring with details, and the file as designed against the picture. The hashes are in `test/golden.test.js`, with the four designs written out.

**Rows of beads** (sections 27, 28 and 33), how they are put together:

- *Two steps.* `linedOutline` in `core/profile.js` gives the outline its points and cuts nothing: each row gets one on its middle line, at the foot of its half balls, where its channel begins to rise and where it ends, and in between they lie at most `relief.apart` apart. The outline then has `beads: [{ at, size, floor, rim }]`, with `at` the number of the point on the middle line. `reliefOf(ring, outline, detail, library)` in `core/relief.js` makes heights of that, square to the outline. Only the points of the grid move, so the solid stays closed. `gridOf` in `core/band.js` puts the two together for every mesh.
- *What `reliefOf` gives,* or null for a ring without beads and without a pattern: `around`, how many columns the grid has; `start`, at which step of the circle the first one stands; `bumps`, which steps of the outline have beads; and `sliceAt(share)`, the outline at that place of the circle, with `points`, `normals` and `leans`, how far each direction leans the way round. `sliceAt` fills the same object every time: copy what you want to keep.
- *The columns* are an even number to a bead: one through the middle of each, and one between every two. They follow the beads along the edges; a line of another size in the middle takes them as they come. The first bead stands at the top, a quarter round, because the picture is cut open there. With an odd number of beads the other end goes through a gap, so the two ends have shapes of their own. A mesh of a ring with beads has `start` for that, and `far` beside `outline` when it is cut open. No other mesh has these two.
- *How a cell is cut* (D147, `fillCells` in `core/band.js`). Under `bumps` along the shorter of its two diagonals, everywhere else as section 16 says. Where both are as long, the cell stays as section 16 has it, so that rounding never decides. The triangles of such a ring change while it is dragged. So `render/rig.js` makes a new geometry for each mesh with `start`, and no other ring takes over its triangles.
- *How deep.* On a sharp rounding, points that go down square to it come together. There a point stops at `relief.fold`, 0.9 of the way to where it would meet its neighbours.
- *Where a channel ends* there is no corner. `curves` has the same number twice there, `[v, v, x]`, and the surface begins at that very point.
- *The light* on a bead is that of a ball. At its foot it turns to that of the floor over the width of one cell; a sharp line there showed the grid as steps.
- *For three.js* the rig gives the sphere round a ring by itself: without it three.js goes through every point of each new mesh before it draws. A tap looks at the plain band in 48 steps (`targets` in `render/rig.js`), because going through all triangles took 0.2 s with the page held four times slower.
- *The tests.* `test/beads.test.js` holds the outline and the heights against section 33, with a half ball, the number of beads and what a row takes away worked out by hand. The light is tested there too: on a ball, halfway at its foot, and on the five steepest outsides. So is the cut of the cells: the shorter diagonal, worked out from the points and the directions, and along the foot of a bead the way the foot runs. `test/beads-solid.test.js` builds every edge with every middle on every shape, 27 trouble spots (`beadSpots` in `test/helpers/lines.js`) and the largest ring. `isGrid` and `surveyOf` in `test/helpers/solid.js` check a mesh of hundreds of thousands of triangles in one pass.

**Hammered and sparkle** (sections 27, 28, 33 and 34), how they are put together:

- *The heights are a sheet of their own.* `patternOf(surface, round, reach, library)` in `core/pattern.js` gives `number`, how many dents or facets go round, and `at(x, y)`, with `x` along the band from its top and `y` across it from its middle. That answers with the `height`, zero or negative; how fast it rises both ways; and for sparkle `facet`, how far the place lies from the middle of its facet. It is one object, filled anew every time.
- *Nothing shifts* while a size or a line is dragged. The chance of a dent or a facet hangs on its row, counted from the middle of the band, and on its place, counted from the top of the ring both ways (`chance` in `core/math.js`, in whole numbers). The points of the outline stand at whole steps from the middle too (`addSteps` in `core/profile.js`), so the grid does not run over the pattern.
- *On the ring.* `linedOutline` gives such a ring two figures more: `across`, how far each point of the outside lies from the middle, along the plain outline, and `corner`, how long the rounded edge is. `shapedStrips(ring, library)` names the strips that carry the pattern. `layPattern` in `core/relief.js` lays the sheet on them and gives a `cut(slice, share)`, as a row of beads does; `sliceAt` calls them one after another, so a ring can have both.
- *How deep a point goes:* square to the outline, and no deeper than 0.12 or 0.3 mm, than `relief.fold` allows on a sharp rounding, and than `relief.lip`. On a steep dome a point goes sideways too, and went through the wall of a groove; now it goes at most half of the way to the line beside it. On a Ridge the points beside the middle go down as a fan, or they would pass each other.
- *Where it stops:* beside a line over `relief.out`, 0.15 mm, from where the rounding of that line ends; at a side of the band over the whole rounded edge. A strip of 0.3 mm runs out from both sides, so hardly anything of a pattern shows on it.
- *The columns.* Without beads there are as many as the spacing asks, in four quarters that are alike. So the ring can be cut open where a plain one is, and its mesh has no `start`. With beads they are the columns of the beads, at the closer of both spacings.
- *The largest rings.* `mesh.most` in `library/rules.json` is the limit of 1,000,000 triangles. A ring that would go over it gets fewer columns, still an even number to a bead, and no other ring changes. The largest of all, found by a count over everything a couple can set (`.scratch/6/largest.mjs`), is a flat court of 10 × 3 mm at 23.9 with an inside curve of 0.1, the softest edges, beads of 0.6 along them, two grooves of 0.3 and sparkle all over. It asks for 1,197,840 triangles and gets 998,200, a file of 49.9 MB, with its columns 0.0606 mm apart. Of the rings that are cut back, others come closer to the limit: 999,936 triangles as designed and 999,552 for wax are the most that any gets, 50.0 MB (phase 7a, `.scratch/7a/largest.mjs`).
- *The light.* A facet looks one way all over, the way it looks in its middle, so it flashes as a whole when the ring turns. A dent is lit by its own slope. Where a pattern runs out, the light follows the steep surface there. A point that is held back by `fold` or `lip` is lit as the even surface it lies on.
- *The screens.* A card asks `stage.picture` for its picture. They are made one per frame, wait for the grain, and are kept by the whole design. The cards of Surface show the mesh at rest: with the one for dragging the facets had stairs along their edges at 2x. A picture with whole rings on it takes the one for dragging (`SMALL` in `render/thumbs.js`: the cards of Start and the rows of the metals). `plain(ring)` there leaves the lines and a pattern off the cards of the shapes and off page 1 of the sheet; a fine surface stays. The row Finish of the sheet and its dot go by what is built (`builtRing`).
- *The tests.* `test/pattern.test.js` finds every dent and every facet from the heights alone and holds them against the table of section 33. `test/relief.test.js` is about how the sheet lies on the metal: the columns, the rows, where it stops, what holds a point back, and the light. `test/pattern-solid.test.js` and `test/pattern-pairs.test.js` build it with every edge, every middle and every shape, at 26 trouble spots (`patternSpots` in `test/helpers/pattern.js`) and on the largest ring: one closed solid, inside the plain band, in which no two ways down cross.

**Bevel, step and grooves** (sections 27, 28 and 33), how they are put together:

- *Two outlines.* `buildOutline` in `core/profile.js` is the plain band: what fits, the weight, the views, the drawing, the sheet and the test rings go by it. `linedOutline(ring, detail, library)` beside it is that outline with the lines cut into it, and every mesh of a ring is made from it. It takes `edges` and `middle` as `fitDetails` builds them, with their `depth` and `at`, and `pictureRing` hands them on. Without a line, beads or a pattern it gives the plain outline, to the last bit. `core/details.js` imports `core/profile.js` to measure what fits, so the answer is handed to the outline: an import the other way round is a cycle. The plain file gets `ringOf`, which has no details, so it is the file of before.
- *How it is cut.* The outside with its two sides becomes a list of rows: the side, the slant of a bevel or the tread and the wall of a step, a strip of the outside, the wall of a groove, its floor, its other wall, and so on. `cut(row, from, to, down)` takes a stretch of a row and lowers it, `where` finds a place on a row, and `mirrored` makes the left edge. Between each two rows comes a corner with the curve of section 16. The two inside corners and the inside are copied from the plain outline.
- *`curves`* of an outline has the numbers of the first and the last point of every curve between the two sides, from the right, and since phase 7a the x of the corner it rounds, as designed: for wax the points of a curve do not say where the line is. Every strip of `fitDetails` begins and ends on one of them, or where a channel ends, and `carried` in `core/band.js` finds there where a surface stops.
- *The grain* is measured from the middle on a plain ring, and from the right edge on a ring with lines or beads. So it lies still on both sides of a groove that moves.
- *An edge goes less deep* where the rounding of the inside corner would leave less than 0.01 mm of straight side under it. That only happens with edges softer than standard, on a low side. `depth` in the answer of `fitDetails` is always what is built.
- *The numbers* are `lines` in `library/rules.json`: how far a new corner reaches, those 0.01 mm, and how far apart the points lie.
- *Pictures without lines, on purpose:* the cards of the shapes, which show "the standard shape", and all pictures of the sheet, because page 1 is the plain band. `bare: true` in a request to `thumbs.picture` leaves the edges, the middle and a pattern out.
- *The tests.* `test/helpers/lines.js` makes any ring: `ringWith(library, shape, width, thickness, { edges, middle, tuning, diameter })`. It also has every pair of an edge and a middle (`PAIRS`, `KINDS`), `smallestBand` and `troubleSpots`. `checkOutline` in `test/lines.test.js` holds an outline against section 33 at every point, with the plain band of `test/helpers/plain.js`, which is worked out apart from the core. `checkSolid` in `test/lines-solid.test.js` holds its mesh: closed, every triangle facing out, no metal more than the plain band. Three volumes are worked out by Pappus, without the mesh.

**The row Details, its three places and Each ring** (sections 26 to 29 and 34), how they are put together:

- *Which place is open* is `model.place()`: `edges`, `middle` or `surface`, and null while the metals show or the row on Each ring is shut. `model.openPlace(place)` opens one, `model.openPlace()` the one that was open last in this visit, at first Edges, and `model.openPlace(null)` closes it. `goTo` always closes it, so the rail leads to the metals, also when Metal is pressed with the panel open. The model gives the view with it: `details` on Metal, `eachDetails` on Each ring.
- *`createDetails({ model, say })`* in `ui/steps/details.js` makes the row, and the `body` and the `foot` of the panel. `ui/steps/metal.js` has them in its own step, and hides the metals while the panel is open. Opening it gives the focus to the headline, going back gives it to the row.
- *`createPlaces({ model, info, onShape })`* in `ui/values/details.js` is the three places as one control: `picks`, the row of the three; `arrange(layout)`, which gives the parts from top to bottom; and `draw`, `reveal` and `update`. It shows and changes the ring in hand, so the panel and the open row of Each ring use the same one. It takes the choices and their settings from `library/details.json`: one with `options` becomes a switch, one with a range a slider, or a ruler on a phone. `info` is an info button behind the sentence, which Each ring does not have; `onShape` brings up the shapes.
- *What a slider shows* is worked out in `settingScale(ring, place, key, library, words)` of `ui/values/setting.js`: where the thumb stands, both ends of what fits, the line that says why, and what a screen reader hears. `settingsShown` says which settings show. There is no page in that file, so `test/setting.test.js` reaches it. `snap` and `nextMark` in `ui/controls/marks.js` make the slider and the ruler catch (D114).
- *The wish stays* (section 28). A thumb that stands where the band ends keeps what was asked for, also when it is taken in hand and let go: `kept` in `createScale`.
- *What has no room.* `adviceOn` in `core/details.js` says what helps, `roomLine` in `core/describe.js` puts it in words, `roomNote` in `ui/values/room.js` makes the note with its button, and `roomSteps` in `ui/hand.js` the one undo step behind it. A dimmed card and an amber note use the same four.
- *The amber notes* are `createLeftOff` in `ui/values/room.js`. The panel, Shape, Width and Each ring have their own. `update(control, alone)` shows those that the control in question can repair, the open place first. How many of them show is style: one on a phone and in the lowest windows, three on Shape, else all (`.left-off .note` in `app.css`).
- *On a phone* a note stands under the cards where nothing can be set there, or else in the place of the sentence. The dock is 262 px high for every choice; only a line about ring B and a note of three lines make it higher. A ruler has its row to itself there. Where a choice has a second setting, one shows at a time, and a chip names the other one with its value (`updateSettings`).
- *Each ring on a phone.* The row of the chips gives way to a way back and the three places, as it does for fine-tuning (`atPlaces` in `ui/steps/each.js`). The pictures of all three places are 31 px high there; `detailCard.down` in `library/scene.json` keeps the whole height of a band of 5 mm in view in a slot that low.
- *Each ring opens the place itself,* every time it is brought up to date: `model.openPlace(…)` in its `update`. The chosen ring then stands turned by `views.details.turn` (62°), the other one stays at 34°, and the camera stays that of `each` (`eachShot` in `render/views.js`). "Match ring A" gives the focus to the head of its row, or to the place on a phone, because the button itself is gone after it.
- *The drawing* while a slider of Edges or Middle is in use: `measured(ring, using, library, words)` in `ui/draw.js` gives the size above the cut and the one beside it, with their places on the outline. With `using` as `middle.width` these are the size of the detail and what it leaves; without it the width and the thickness. `model.hold(on, part)` says which size a hand is on. Without a `part` the band stays whole, and so everything under Surface does.
- *Words go by what is built:* the row, the rail, Done, the picture in words and the drawing ask `builtRing(design, index, library)`. *Whether two rings differ* goes by what was asked for in the marks of Each ring, in its line on the rail and in D102 (`isOwn`), and by what is built in "B differs".
- *The words of the row* are `detailsRow(design, library, words)`: `text`, `other` ("B differs", or null) and `action`. They come apart, because on a narrow phone only the first may be cut off. Each ring asks `detailsText(ring, library, words)`: the choices of one ring, or "Polished, no extras".
- *Two rings with the same choice and another setting* are told apart: `detailsName(ring, library, words, capitalFirst, beside)` names what the ring `beside` it has otherwise: "bevel, 1.1 mm", "groove, one third", "brushed, across", "matte, all of the outside". The undo line of a slider does the same with the design of before.
- *The views* `details` and `detailCard` are in `library/scene.json`. `pairLayout` and `pairShot` in `render/views.js` take the numbers of a view, so another way to turn the pair is one more entry there. On Done the pair stands turned when one of its rings has a detail that is built (`restingView` in `ui/model.js`), and the still for the next visit is made that way too.
- *A film strip* brings the chosen card back in sight after a tap on half of it, and after Undo: `reveal(id, true)` in `ui/controls/cards.js`. The shapes and the starting designs do not do that.
- *In a low window* the row Details stays in sight at the bottom of the list, and the metals pass behind it. The amber note on Shape and on Each ring does the same.

**The cut-open view** (section 32) shows the half of the ring from 0.75 to 1.25 of the circle (`views.cut.keep` in `library/scene.json`), so the left of the cross-section is left on the picture, in the big view and on the cards of the shapes. `test/views.test.js` holds it there.

**The info button** (sections 26 and 35), how it is put together:

- *The facts.* `library/facts.json` says which choices have one: `{ id, source, link }`, with the parts of `docs/research/` it was held against, and an empty place for a link. The sentence is `<id>.fact` in `i18n/`. `factAbout(id, library, words)` gives it, or null; `metalFact(metalId, library, words)` first asks for the karat, then for the metal. A choice without a fact has no button, so a new fact needs no code: a line in `facts.json` and two sentences. The tests hold every source against the headings of the research, and every sentence against section 35.
- *`createInfo({ model, say })`* in `ui/controls/info.js` is the button and its note. `behind(words)` puts it in a sentence. `over(holder)` lays it on the chosen card, because a card is a button and cannot hold another one: Shape and Metal on a laptop. There it goes to the end of the words with the class `info-room`, and moves along when these do. `update(fact)` sets the fact, or hides the button with null.
- *The note* closes on a second press, Escape, a press anywhere else, a press on the note itself, focus that moves on, scrolling, another size of the window, another step and another fact. The focus stays on the button, and `say` tells a screen reader the fact. The note stands under the button where the panel has room for it, otherwise over the words. Stacked it always stands over them, on the stage, clear of the two round buttons.
- *The room.* The button is 24 px and lies over the room that the words keep behind the last one, so it makes no line higher. On fifteen widths of phone no sentence takes a line more than it did. Side by side three do: platinum in English (its row is 82 px high, was 72), and on a phone held sideways platinum in Dutch and the sentence of Width in English.

**The seven surfaces** (sections 27, 30 and 34), how they are put together:

- *What the picture gets.* `pictureRing(ring, diameter, library)` in `core/details.js` gives the shape and the sizes, the edges, the middle and the surface as they are built, and the `strips` of `fitDetails`. The stage, the small pictures and the file as designed all use it.
- *The mesh in two parts.* The worker makes every mesh of the screen with `buildPicture(ring, detail, library, arc)` in `core/band.js`. For a polished ring that is `buildBand` (or `buildCutBand`) to the byte. With a surface it is the same triangles, the polished ones first. `split` says where the others begin, `carries` which steps of the outline they are (as text, to compare), and `places` holds two numbers for every point: its place in the grain, in pictures. A whole ring then has its first row of points once more at the end, or the grain would run back in the last column.
- *Where the surface ends:* on the rounded edge of the band, or on the rounding of the line beside it. Counted from the side, or from the line, 0.7 of that curve stays bright (`rules.edge.bright`).
- *The way the lines run* is in the places, not in the grain: round the ring, along the finger, or at 45 degrees. A whole number of grain pictures lies round a ring, so that it closes.
- *The grain* is `drawGrain(id, library)` in `core/grain.js`. Its numbers are in `library/finishes.json`: `strength`; `size`, how wide a line or a grain is, in millimetres; and `strokes` with their number, length and spread in degrees. Without `strokes` every dot gets a height of its own, which is then made as wide as `size`. The size of the picture is `rules.grain`.
- *Tuning.* three.js r188 looks at the difference in height between two pixels of the screen, not per millimetre. So a grain is at its strongest when it is about as wide as a pixel, and gone when it is much finer. Look at every change with the whole pair in view on a laptop at 1x and 2x and on a phone, and from close by. 1 mm is about 12 pixels with the pair in view on a laptop, and 75 at the largest zoom at 2x.
- *The materials.* `materials.of(metal, surface)` gives one material for a polished ring and a list of two otherwise. `materials.ready(surface)` resolves once the grain is there and the card has its program. It never fails: a surface whose grain does not come shows by its roughness alone.
- *The stage* keeps the old picture until the mesh and the grain are both in. The one worker makes everything in turn: while it draws a grain or the mesh of a card, a ring that is being dragged waits for its shape, 0.07 s for a grain and up to 0.11 for the card of sparkle. A mesh brings the surface it was made for, so a metal changes at once and a surface with its mesh.
- *Kept pictures.* The stamp in `main.js` covers `scene.json`, `metals.json`, `finishes.json`, `details.json` and `rules.json`: after a change there a browser draws the pictures it kept again. A change to `finishes.json` or the scene also asks for new first stills (`node tools/stills.mjs`).

**What fits** (sections 28, 32 and 33), in `core/details.js`:

- *`fitDetails(ring, library)`* takes what `ringDesign(design, index)` gives and says what is built. The pictures ask it through `pictureRing`, the words and the drawing through `builtRing(design, index, library)`, which is the ring of `ringDesign` with this over it (`builtOf` does that for a ring by itself). The files as designed and for wax ask it through `pictureRing` too. For a flat band of 5.0 × 1.8 mm with a bevel, a groove at one third and matte it gives:

  ```
  edges:   { type: 'bevel', width: 0.8, depth: 0.6 }
  middle:  { type: 'groove', width: 0.5, place: 0.33, depth: 0.5, at: [-0.578], under: 1.3 }
  surface: { type: 'matte', where: 'between' }
  strips:  [{ from: -2.5, to: -0.328, bright: true }, { from: -0.328, to: 1.7, bright: false }, { from: 1.7, to: 2.5, bright: true }]
  leftOff: []
  ```

  `at` has the middle of each line and `under` the metal below it, measured on the 96 points of the plain outline. The ring itself never has less, and on a High dome up to 0.007 mm more. The strips cover the outside from side to side. Places are in millimetres from the middle of the band; left is negative, as on the sheet and in the outline.
- A place whose detail is left off is `none` or `polished`, and `leftOff` has `{ place, reason }`: `ridge`, `side`, `narrow`, `room` or `thin`, after the sentences of section 35.
- *`makeRoom(design, ring, place, value, library)`* gives null for a choice that fits, otherwise `{ reason, change }` with `change` as `{ property: 'width' or 'thickness', value }`, or null where none helps. `ring` is null for both rings, as in `ui/hand.js`. A change for both keeps what ring B has as well.
- *`adviceOn(design, ring, place, value, library)`* is that answer for the screens: which one ring of a pair the change is for, whether it is more or less than now, and where no change helps, whether another shape does. *`leftOffs(design, library, only)`* lists what is left off, by place and by ring, each with its own `advice()`; the same choice on both rings is one entry.
- *`innerPart(ring)`* says what a surface that stops at the lines covers: `between`, `line` (one side of a groove), or null where it covers all there is and "Where" does not show.
- *`checkDesign`* adds `{ level: 'warning', code: 'left-off', ring, property: <place>, reason }`. The interface asks it for `wide-ring` only (`ui/size/block.js`); what is left off it has from `leftOffs`.
- *The numbers:* `fits` in `library/rules.json` has the limits of section 28. `library/details.json` has the figures of section 33 beside the settings of each choice: `depth`, `inset`, `channel`, `places`, and for hammered and sparkle the whole table. `shaped` marks these two.
- Lengths are whole nanometres inside the module. Compare no length of a detail in plain millimetres: a limit that is met exactly has to count as met (D141).

**The 0.25 mm of side** (section 33) is `side.least` in `library/rules.json`. `resolveProfile` in `core/profile.js` holds the dome or the ridge down. `tuningCap(ring, part, library)` in `core/suggest.js` gives `{ value, why }`, where `why` is `narrow` or `thin`: the end of `shape.too-…` in `i18n/`. Of the shapes as they start, at the suggested thickness, only High dome from 3.0 to 6.0 mm gets lower, by at most 0.07 mm.

**For later phases:**

- Q106, *if the owner says yes:* one line in `reliefOf` (`core/relief.js`), after the one that marks the beads: `if (strips.length) outline.across.forEach((y, v) => { if (y === y) bumps[v] = 1; });`. The triangles then change with every mesh, so `render/rig.js` may not take over those of the mesh before, as it does not with `start`. `isGrid` in `test/helpers/solid.js` has to be told. The variant `shorter` in `.scratch/6/variants.mjs` is the app with it. The worker takes no longer over such a mesh. The page does a little: dragging the width on the phone layout, held four times slower on a busy computer, gave 38 frames a second with sparkle against 52, and 56 with hammered against 58.
- Later, *a pattern that follows the hand faster.* The owner lets it be for now. Nine tenths of the time of such a mesh go into the heights and the light, point by point (`node .scratch/6/where.mjs`). All points of a column have the same `x`, so which dents or facets of each row lie nearest can be worked out once per column in `seek` (`core/pattern.js`), with the same bytes. That was thought out, not tried. `node .scratch/6/faster.mjs <folder with the code before>` times both in turns and says whether the bytes are the same.
- 7b, *what the sheet says of the files.* The foot of page 1 names the plain files, because page 1 is the plain band. Where no ring has a detail with a shape it says in one sentence more what a file with "for-wax" in its name is (`sheet.foot.files.wax`), because then no page 2 does. Where one has, that sentence is left out and page 2 tells of all three, in its foot. Mind a pair with a fine surface other than matte and nothing else: it gets a page 2 (section 30) and has two kinds of file, so "Three 3D files for each ring" of section 35 is not true there. `fileKinds(design, library)` says which kinds there are.
- 7b: `bare: true` in `render/print.js` keeps the lines off the pictures of page 1. Those of page 2 go without it. `sheetRows` in `core/sheet.js` writes "None" in the row Details, whatever the design holds. `finishOf` in that file adds the direction of a brushed ring: "Brushed, across". For a matte ring the row has the sentence of section 30 (`sheet.row.matte`), which holds as long as there is no page 2. With page 2 the row reads "Polished", and the direction goes there. For the figures of page 2: `settingText(ring, place, key, library, words)` in `core/describe.js` writes one setting of a choice ("1.1 mm", "2.0 mm from the left", "across"), and `measured(ring, using, library, words)` in `ui/draw.js` gives the size of a detail with what it leaves, as section 35 writes them.
- Later, *when a fact gets its link:* a press on the note closes it now, because a finger would press what lies under it otherwise. With a link in it that has to change.
- 8a: Edge, Heirloom, Hammered and Sparkle are written out in `test/golden.test.js`, with the figures of section 31. Give Start the same, and their files are the pinned ones.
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

- `createFiles({ model, engine })` in `ui/files.js` takes the whole client of the worker instead of `stl`. Done and the ways share it: `save(index)` and `saveTestRings(index, sizes)`. The worker keeps its kinds of files in the table `FILES` of `worker/engine.js`. `save(index)` saves the kind that Done stands on; the worker needed nothing new for it.
- `createWays({ model, files, onSheet })`. In it `keep(diameter, method)` stores a size, and `use` closes the dialog as well.
- `buildBand(ring, detail, library, steps)` takes the number of steps round. Left out, it is that of the level of detail. A ring with beads or a pattern has its own number, whatever is asked.
- `sizeInFile(diameter)` in `core/sizes.js` writes a size for a file: "17.0", "17.25". `whileBusy(button, job)` in `ui/dom.js` is for a button that is at work. `createSizeChoice({ onStep })` in `ui/size/fields.js` is − and + over a few sizes. `piecesOf(positions, indices)` in `test/helpers/solid.js` takes a file apart into its solids.
- *A picture in a button takes no pointer* (`pointer-events: none` in `app.css`). A browser gives no click when what was pressed is gone by the time the mouse button comes up, and a card gets a new picture by itself. So a press on a card, a metal, the row Details or a starting design could be lost, in M1 too. `node .scratch/6/press.mjs` presses all seven kinds while their picture is replaced.
- `createShape`, `createWidth` and `createMetal` get `say` beside `model`, for a screen reader. `whole(text)` in `ui/dom.js` keeps a number with its unit on one line, and `isStacked()` says which layout is on show. `createPicks` in `ui/controls/picks.js` keeps the chip in hand in sight when its words get longer, unless the row was swiped away from it.
- `tuningCap` takes the whole ring, because the inside curve counts, and gives the reason with the step.
- A saved history had four faults in M1, repaired in 2a. `readHistory` now ends a history at a step that no button makes, which only a damaged or edited one has; before, Undo threw an error there or named a ring that does not exist. `trimHistory` in `store/history.js` no longer drops the present design when a history is too long: the oldest steps go first, then the last ones that were undone.

**Watch out:**

- After a change to the outline, the relief or the files, run `node .scratch/7a/same-as-before.mjs 0 6` to `5 6` side by side (half a minute): 11,200 outlines, 1,750 meshes and 87 files as designed or plain against those of `2e7ef71`, byte for byte. For the wax run `node .scratch/7a/fuzz.mjs <seed> 55` with six seeds side by side: random rings with everything on them, held as the tests do; more than 200,000 of them gave nothing wrong. `node .scratch/7a/pairs.mjs 1/6` to `6/6` is the run at the spacing of the file (a minute): 5,270 rings in all 168 combinations of shape, edge, middle and cast surface gave nothing wrong. `node .scratch/7a/faults.mjs` and then `node .scratch/orchestrator/mutate-copies.mjs .scratch/7a/faults.json 5` put 56 faults in the last commit (three and a half minutes), and the tests notice all of them.
- After a change to Done, the switch or the names, run `node .scratch/7a/check-7a.mjs <laptop|phone|narrow|sideways|tablet|tight> <en|nl>`: real presses, keys and touch, every file that is saved held against the bytes of the core, and what Chrome gives a screen reader. `node .scratch/7a/paper.mjs` prints fourteen sheets and says how much room is left on each.
- To see whether a file is right, let a program that is not ours say so: `node .scratch/7a/files.mjs` writes 37 files, and `python -P .scratch/7a/look.py .scratch/7a/files/*.stl` reads them with numpy alone and gives the box, the inside, the volume and whether each is closed and in one piece. `slice/slice.sh` lets Cura's own engine slice one.
- The search for the largest file has to be done anew when a spacing, a size or a limit in `library/` changes: `.scratch/7a/asked.mjs` counts what 448,800 rings ask for, `.scratch/7a/largest.mjs` builds the ones that ask for most.
- After a change to a pattern, to how it lies on the metal or to its light, run `node .scratch/6/mutate.mjs 1/3` to `3/3` side by side (some minutes): 146 faults, and the tests notice all of them. `node .scratch/6/pairs.mjs <drag or rest> 1/6 <seconds>` to `6/6` builds both patterns beside everything, in a mixed order, for as long as it is given: 36,000 rings at the spacing while dragging and 1,500 at that of the file gave nothing wrong. `.scratch/6/same-as-before.mjs 1/4` to `4/4` holds every ring without a pattern against that of `381f2f8`, byte for byte (that commit lies unpacked in `.scratch/6/old/`). `node .scratch/4b/walk.mjs shine <nl|en> <laptop|phone|narrow> .scratch/6` walks a couple with both patterns through the whole app.
- To judge a pattern, look at it from close by (`.scratch/6/near.mjs`) and while the ring turns (`.scratch/6/flicker.mjs`), on the laptop at 1x and 2x and on the phone. A facet that is lit point by point turns into a bead, and a border that is a little off shows as a dark or a bright tooth.
- After a change to the three places, what has no room, the sliders or the drawing, run `bash .scratch/5c/run.sh "laptop phone narrow sideways tight" "pull panel keys room two each marks draw"`: six browsers side by side, about four minutes. It works them with a real mouse, touch and keys, in both languages, and holds what Chrome gives a screen reader against the words. `.scratch/5c/mutate.mjs 1/2` and `2/2` put 141 faults in the logic, the words and the numbers of this phase (four minutes side by side); the tests notice all of them.
- To find what nobody thought of, `bash .scratch/5c/sweeps.sh "laptop:1 phone:1 narrow:1 sideways:1 tight:1 low:1" 45` brings the app in random states on these screens for 45 seconds, and says where a note is squeezed, words are covered or cut off, a chosen card is out of sight or a target is too small. It found faults of this phase that no other check saw. `node .scratch/4b/walk.mjs <bare|beads|line|apart> <nl|en> <laptop|phone|narrow> .scratch/5c` walks the couples of this phase through the whole app.
- On a phone the dock may not get higher with a new line or setting: `.scratch/5c/dockold.mjs` holds 672 of its heights against those of phase 5b.
- After a change to the beads, the mesh, the cut faces or the rig, run `node .scratch/5b/mutate.mjs 1/4` to `4/4`, two side by side (two minutes each). It puts 108 faults in, and the tests notice all of them. `.scratch/5b/check-beads.mjs laptop` and `phone` do the beads in the real app (half a minute). `.scratch/5b/same-as-before.mjs` holds 3,600 rings without beads against those of `29cabcb`, byte for byte. `.scratch/5b/fuzz.mjs <seed> 40` tries random rings with beads, and holds the cut of every cell against D147. `.scratch/5b/pairs-rest.mjs 1/6` to `6/6` is the run at the spacing of the file (half a minute): 7,200 rings asked for, 1,120 different ones with beads, nothing wrong.
- Count the tests with `npm test`. `node --test` by itself also counts the five files in `test/helpers/`, which hold no tests, and gives five more.
- A fault script tries only the faults whose text is still in the code. `node .scratch/5b/found.mjs` looks up those of all eight scripts at once. Run it after every phase and bring the scripts up to date.
- After a change to the outline, its corners or where a surface stops, run `node .scratch/5a/mutate.mjs 1/4` to `4/4`, two side by side (a minute and a half each). It puts 75 faults in the code and the numbers of the lines, and the tests notice all of them. `.scratch/5a/check-5a.mjs laptop` and `phone` do the lines in the real app (half a minute): the stage, a link, a saved design, dragging, Undo, the cut-open view, a lost 3D, and that the plain file, the price and the sheet stay plain. `.scratch/5a/same-as-before.mjs` holds 900 outlines and 400 meshes without a line against those of `5d7ea3c`, byte for byte (that commit lies unpacked in `.scratch/5a/old/`). `.scratch/5a/fuzz.mjs <seed> 15` tries random rings with lines for 15 seconds, four seeds side by side; 70,000 of them gave nothing that is wrong.
- To judge the light, `.scratch/5a/light.mjs <laptop|laptop2|phone> <yellow|platinum> <between|all> <pair|near-round|near-flat>` draws every line beside every surface on one sheet (half a minute). `.scratch/5b/light.mjs` does it for the beads, without the word `between` or `all`, and `.scratch/5b/flicker.mjs` measures how much a turning pair flickers. Look at the walls and the floors at full size: shading that runs on over a sharp edge shows there first.
- The fault scripts work on copies of the project. A test that reads one more folder makes every copy fail, and then every fault seems to be noticed. That had happened to those of 2b, 3 and 4a in phase 4b, when `test/library.test.js` began to read `docs/research/`. They have that folder now, and part 1 of each first tries a copy without a fault.
- After a change to the info button, Each ring or a sentence beside a choice, run `node .scratch/4b/check-4b.mjs laptop info`, `laptop each`, `phone info` and `phone each` side by side (half a minute). `.scratch/4b/walk.mjs plain`, `same` and `differ` walk three couples through the whole app with real presses, in both languages, on a laptop, a phone and one of 320 px wide (50 s, side by side), and leave a picture and every word of each stop in `.scratch/4b/walk/`. `.scratch/4b/taps.mjs` counts the taps in M1 and now (half a minute). `.scratch/4b/sweep-info.mjs` holds every sentence with a fact against fifteen widths of phone, and `.scratch/5c/infoline.mjs` looks whether the button stands beside the last word at every width from 320 to 430 px (an empty element behind the words makes Chrome break the line there: `.info-room` in `app.css`). `.scratch/4b/mutate.mjs 1/2` and `2/2` put 53 faults in the code, the facts and the words of this phase (half a minute); the tests notice all but another name for the info button.
- On a busy computer a check can end with "Ending Chrome: no answer after 10 s", after it has done all its work, or with a page that gives "no answer after 30 s". Node then says no more than its version. Run it once more by itself, two browsers at a time. With six at once a tap on the ruler of a phone can get lost as well (`check-5c.mjs phone marks`); with three it does not. It leaves a folder `ringcreator-chrome-…` in the Temp folder of Windows.
- After a change to the row or the panel, run `node .scratch/4a/check-panel.mjs laptop` and `phone` side by side (20 s). It goes through them with real keys, mouse and touch, and holds what Chrome gives a screen reader against the words. `.scratch/4a/cards.mjs` draws the cards of all seven surfaces on eight bands (3 s), `.scratch/4a/mutate.mjs 1/2` and `2/2` put 50 faults in the words, the views and their numbers (25 s), and all of them are noticed.
- After a change to `core/details.js` or its numbers, run `node .scratch/2b/mutate.mjs 1/2` and `2/2` side by side (half a minute). It puts one fault at a time into a copy of the module and names each one that the tests do not notice.
- `test/golden/` is guarded, and no phase of M2 writes in it any more. A hash changes only when the owner asks for another shape or another file. If the owner says yes to Q106, that is such a change: six hashes, the four of Hammered as designed and for wax and the two of Sparkle as designed.
- After any change to the cleaner, the upgrade step or `readHistory`, run `node .scratch/2a/differential.mjs`. It gives the same random documents, histories and links to version 1 (unpacked in `.scratch/2a/old/`) and to the app of today, and prints a line DIFFERENT for whatever is not the same. `.scratch/2a/check-history.mjs` walks an edited history, and one that is too long, in the real app.
- `readHistory` asks for the undo and redo line of a step with words that answer to every key. So a line that looks up its words by an argument of the step has to refuse by itself what is not there, as `ringName` does. `test/persist.test.js` tries every argument with the real words.
- Two runs of the same code do not give the same pictures to the pixel: now and then up to 1,600 pixels are off by up to 10 %, up to 21,000 in a picture from close by (`line-near-`, `surface-near-`), and more still where a notice is just coming or going. Before you blame a change, or call a difference one of these, run `node .scratch/5c/again.mjs <pictures before> <pictures after> <folder with the code before>`. It takes the pictures that differ again with both codes, up to six times, and says which ones changed with the code (some minutes; `git archive <commit> | tar -x -C <folder>` unpacks the code before). Turning the camera of the cut-open view, for instance, changed 6 of the 47 that differed. All the pictures at once take five to six minutes, and in six runs side by side two and a half (`--part 1/6` to `6/6`): let them run in the background.
- A shot of Start that ends with "no answer after 30 s" on a busy computer: the pair had begun to sway, as it does after six seconds of rest, and `whenStill` waits until that is over. The version of M1 does it too. Take the shot once more. A script that draws Start itself can ask for `prefers-reduced-motion: reduce` before it opens the page; the pair then lies still.
- After a change to the grain, the two parts or the materials, run `node .scratch/3/mutate.mjs 1/6` to `6/6`, two side by side (half a minute each). It puts 84 faults in, one at a time; those in where a surface stops are in `.scratch/5a/mutate.mjs` now. The tests notice all but one: lines that slant the other way, as good a slant as this one. `.scratch/3/states.mjs laptop` and `phone` do the lost 3D, the worker that fails and the browser without WebGL, with a grain in play.
- A test that compares two whole meshes or grains with `deepEqual` needs minutes to write out how they differ, and seems to hang. Use `sameAnswer` as in `test/worker.test.js`, or `same` as in `test/picture.test.js`.
- `boot.js` starts a worker of its own to see whether the browser knows modules. A stand-in for `Worker` in a check has to read the option `type`, or the page says that the browser is too old.
- Do not compare whole files with `assert.deepEqual`. When it fails, it writes out the difference and takes minutes. `Buffer.compare` does not.
- Tests of numbers that the owner may tune need a library with other numbers, because a rule can lie idle with the numbers of today. `tuned(…)` in `test/testrings.test.js` shows how, and "every limit and every figure is read from the library" in `test/details.test.js`.
- The check scripts are in `.scratch/` of this checkout, with a README that says how to call them and what they give. They speak version 2 since 2a. `slice/` slices a file with Cura's own engine and checks every solid without the app's code; 8b can use it.

## For the M2 review

Kept up during the build, so that the review does not depend on memory.

### Starting values changed

Phase 3 tuned the numbers of section 34, which says "to tune first, in build step 3". All are in `library/finishes.json`.

| Surface | What | Document | Now | Why |
|---|---|---|---|---|
| Matte | roughness | 0.34 | 0.50 | on a flat band it looked like polished |
| Brushed | roughness | 0.30 | 0.36 | nearer to matte, so that only the lines catch the light |
| Brushed | stretch along the lines (`anisotropy`) | 0.55 | 0.20 | stretched further, a flat band that is brushed along was one dull tone, and no light moved over it |
| Brushed | strength | 1.1 | 1.2 | to see the lines with the whole pair in view |
| Ice matte | roughness | 0.20 | 0.26 | it flickered while the ring turned |
| Sandblasted | strength | 1.6 | 3.4 | to see the grain with the whole pair in view |

Chosen in phase 3, because section 34 leaves them open: a brushed line is 0.025 mm wide and 1.5 to 8 mm long, 14,000 of them lie in one picture, and they lean at most 1 degree to either side; a scratch of ice matte is 0.05 mm wide and 0.1 to 0.5 mm long, 15,000 in a picture; a grain of sandblasted is 0.04 mm wide. And in `library/rules.json`: beside a surface 0.7 of the rounding of the edge stays bright (`edge.bright`).

Chosen in phase 4a, because section 34 leaves them open, for the card of a choice (`detailCard` in `library/scene.json`): a field of view of 20°, the camera at the left of the ring, so that the band ends inside the picture at the right as in the mockup, and aimed no higher than 2.5 mm, so that the lower edge of a wide band stays in view. The other numbers of the two views are those of section 34.

Chosen in phase 1, because section 33 leaves them open: a digit of the test rings is 3.0 mm wide, two characters stand 0.9 mm apart, and the digits start 0.5 mm deep in the tab (`testRings.digits` in `library/sizes.json`). Phase 2a chose none: `library/details.json` has the values of sections 27 and 32, `library/finishes.json` those of section 34. Phase 2b chose none: the limits in `library/rules.json` are those of section 28, the figures it added to `library/details.json` those of sections 27 and 33. Phase 4b changed and chose none: the 62° of the open row on Each ring is the number of the panel.

Chosen in phase 5a, because section 33 leaves it open: at least 0.01 mm of the side stays straight between a bevel or a step and the rounding of the inside corner (`lines.clear` in `library/rules.json`). The reach of a new corner, 0.08 mm, and the spacing of its points are those of section 33.

Chosen in phase 5b, because section 33 leaves it open: where an edge is rounded so sharply that points under a channel would pass each other, they stop at 0.9 of the way (`relief.fold` in `library/rules.json`). The spacing for beads, 0.06 mm and 0.12 while dragging, is that of section 33: it did not have to grow.

Chosen in phase 5c, because the document leaves them open: on the ruler of a phone the two names nearest to each other stand 54 pixels apart, room for a thumb, and there is a line for every 0.05 mm (`ui/values/setting.js`). A card of a choice shows at least 5.05 mm of the band from top to bottom, so that both edges stay in a low picture (`detailCard.down` in `library/scene.json`). A finger that lands within 22 pixels of a mark means that mark; with a mouse, and while dragging, it is the 4 % of section 27. The flat band of 5.0 × 1.8 mm for a card without room is that of section 26 (`cardBand` in `library/rules.json`).

Chosen in phase 6, because section 33 leaves them open. In the middle of a facet its plane stands 0.17 mm above the floor of the pattern and its flanks begin at 0.2635 mm, so a level facet ends 0.12 mm from its middle (`height` and `tip` in `library/details.json`). Both come from the pictures the owner chose from. A point goes at most half of the way to the line beside its strip (`relief.lip` in `library/rules.json`). No figure of the table changed, and the spacing did not have to grow: 0.06 mm for sparkle and 0.10 for hammering, twice that while dragging. Only a ring that would have more than 1,000,000 triangles has its columns further apart: 0.061 mm on the largest, 0.063 where the beads are 0.5 mm, 0.067 where they are 0.4. A larger spacing for every ring would have had to be 0.07 mm, and coarser beads on all of them. The pictures of Surface on a phone are 48 px high in the panel and 31 on Each ring, as those of Edges and Middle are (66 and 46 before), and a ruler may be 170 px narrow (190 before): see "Differs".

Phase 7a chose no number: the 0.1 mm of the wax is that of section 33 (`wax.extra` in `library/rules.json`), and its spacing is that of the ring. Where the inside or the floor of a step comes to a side that has moved, the least rounding of 0.02 mm and the 45 % of section 16 hold there too, and the line goes up no more than the side goes out: 45 degrees.

### Strings added

Section 35 gives every other string; these it does not give.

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
| `where.between.inline`, `where.line.inline`, `where.all.inline` | between the edges · one side of the line · all of the outside | tussen de randen · één kant van de lijn · de hele buitenkant | where two rings have the same surface on another part: "matte, all of the outside" |
| `fit.make.width`, `fit.make.thickness` with a ring | Make ring B 3.0 mm wide · Make Sam's ring 1.1 mm thick | Maak ring B 3,0 mm breed · Maak de ring van Sam 1,1 mm dik | the button of section 35 where it changes one ring of a pair |
| `fit.thin` for a line | A groove needs a band of at least 1.1 mm thick. | Voor een groef moet de ring minstens 1,1 mm dik zijn. | the sentence of section 35 for hammered, where too little metal would be left under a line |
| `fit.off.thin`, `fit.off.side`, `fit.off.ridge`, `fit.off.room` | The groove is left off: this band is too thin for it. · … this shape has too little straight side for it. · … the ridge leaves no room for it. · … there is no room left between the edges. | De groef is weggelaten: deze ring is er te dun voor. · … deze vorm heeft er te weinig rechte zijkant voor. · … de rug laat er geen plaats voor. · … tussen de randen is geen plaats meer. | the amber note, where section 35 has it for a band that is too narrow |
| `fit.back.thickness` | It comes back from a thickness of 1.1 mm. | Vanaf een dikte van 1,1 mm komt die terug. | the same note, where a thickness brings it back |
| `fit.of` | the beads of ring B | de bolletjes van ring B | the same note, where only ring B lacks the detail |
| `fit.further` | There is no room for this groove further out. | Verder naar buiten is geen plaats voor deze groef. | under the slider Place, where the thumb stops because of the edges or the metal; section 35 has a line for a size only |
| `done.files.kind` | Kind of 3D file | Soort 3D-bestand | the name of the switch on Done, for a screen reader |
| `done.files.finish.two` | Matte and brushed are finishes, not shapes: they are on the sheet and not in the file. | Mat en geborsteld zijn afwerkingen, geen vormen: ze staan op het blad en zitten niet in het bestand. | under that switch, where the two rings have a different fine surface; section 35 has the sentence for one |
| `sheet.foot.files.wax` | A file with "for-wax" in its name is for casting, with 0.1 mm extra on the outside and the sides. | Een bestand met "for-wax" in de naam is om te gieten, met 0,1 mm extra aan de buitenkant en de zijkanten. | the foot of page 1, for a pair without a detail that has a shape: such a pair has no page 2 that tells of it |
| `info.name` | More about this choice | Meer over deze keuze | the name of the info button for a screen reader, and when the mouse is on it |
| `property.surface` | surface (was: finish) | oppervlak (was: afwerking) | the undo line: "Undone: surface back to polished" |
| `property.details`, `line.also.details` | details (was: finish) | details (was: afwerking) | the undo line of "Match ring A", and "also different: thickness, details" in the dialog of a link |

Phase 3 added `sheet.row.matte`, the new sentence of the row Finish. Its texts are those of sections 30 and 35. Phase 4b added 17 facts (`<id>.fact`), and phase 5c the one about the bevel (D148), word for word those of section 35. Phases 5a, 5b and 6 added none. In phase 7a `done.files.text`, the sentence of M1 under the block ("A solid model at finished size…"), gave way to those of the three kinds; the foot of the sheet still says it. In phase 5c a sentence of section 35 is written once and filled in: `fit.narrow` is "{choice} need a band of at least {limit} mm." with "{need|needs}" for one thing or several.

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
  - *The undo line of "Match ring A"* names the three places together: "Undone: details of ring B back to bevel, matte".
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
  - *The cards of the shapes and the sheet* leave the lines out, though they do show the surface. A shape card shows "the standard shape", and page 1 is the plain band.

- **Beads, where section 33 can be read in two ways** or says nothing, took these readings:
  - *Distances from the middle line of a row* are straight, in the plane of the cross-section, and along the row they are counted at its middle line. So a bead on a slope is a half ball that stands square on the slope. *"Rises smoothly"* is 3t² − 2t³.
  - *"They run out along the corner curve":* at the side a channel ends 0.95 of a bead from its middle line, or where the rounding of the edge ends, whichever comes first. The straight side never moves. On a sharp rounding, points that went half a bead deep, square to it, would pass each other, so there the channel gets shallower sooner. That happens on a quarter of the bands with beads along the edges: with standard and slightly softer edges, not with the crispest or the softest. At worst 0.45 of the depth is left at such a point.
  - *The surface beside a channel* begins 0.95 of a bead from the middle line, measured along the finger, as what fits already did. On a slope the channel itself ends up to 0.1 mm before that, and the strip between is bright.
  - *0.06 mm apart* is measured before the beads are cut in: along the outline, and round the ring at its outside. On the steep foot of a bead two points then lie up to 0.2 mm apart. The number of columns is an even number for each bead, so it is often less than 0.06.
  - *The first bead stands at the top of the ring,* where the picture is cut open.
  - *Beside the channels* the outside keeps the spacing of the plain band.
  - *"Under beads"* (D147) goes half a cell past the foot of a bead, as far as its light reaches. *"That counts as extra length":* two directions that lie 60 degrees apart count for 0.1 mm, set square to the length of the diagonal, and less turned ones for less.
  - *The light* turns from ball to floor over the width of one cell at the foot of a bead. No shade was added between the beads: the light of the tents makes it dark enough there.

- **The row Details and its panel, where sections 26, 27 and 34 can be read in two ways** or say nothing, took these readings:
  - *"Add" and "Change"* are a plus and a pencil at the end of the row (D138). The word is in the name that a screen reader gets, and shows when the mouse is on the symbol. The chip on a phone has no symbol, as in the picture. The way back reads "Metal" with an arrow, like every other way back, and its name is "Back to Metal".
  - *"Both lines add · B differs"* are the row and the line on the rail: "Polished, no extras · B differs" and "Polished · B differs". The line of the metal says it of the metal alone. Without a detail in either ring the rail has no second line.
  - *The cards* on a laptop stand four in a row for Edges and Middle and three for Surface, as in the pictures.
  - *On a phone* the line "Plain is a fine choice" is left out (D131), and there is no way back in the foot: the three places stand there, and the icon Metal in the bar leads back (section 26).
  - *The row Details stays in sight* at the bottom of the list where the window is too low for the five metals. Otherwise nobody who does not scroll would find it on a small laptop.
  - *The picture on the row* is ring A from close by, as it is now. Section 26 does not name one; the picture has it.
  - *"ijsmat"* stands in italics behind "Ice matte. Coarse and sparkling." Section 27 gives that term, the table of section 35 leaves it out. In Dutch it is the name itself, so it is not said twice.
  - *On Done* the turned pair sways after a moment of rest, as every pair does there.
  - *What Done says of ring A* on a phone, and the sentence that describes the picture to a screen reader, name its details now. In M1 a matte pair was described as if it were polished.

- **Each ring, the info button and the sizes, where sections 3.2, 26, 29, 30 and 35 can be read in two ways** or say nothing, took these readings:
  - *No info button on Each ring.* Section 26 names Shape, Width, Metal and the panel.
  - *Beside the sentence.* On a laptop Shape and Metal have their sentences on the cards, so the button stands on the chosen card. Where another line takes the place of the sentence there is no button: ring B's own value on a phone, the warning for a thin band, "no shape matches", and while fine-tuning.
  - *Fewer facts than choices.* Of the shapes only "Rounded all round" has one, and of the metals rose gold and silver have none, as in the table of section 35.
  - *One source more.* That the stamp of yellow gold is on the inside is not in the source of section 35. It is in "details 2", which `facts.json` names beside it.
  - *"Fine grit"* for sandblasted is read as small grains. The research calls a grit of 220 to 400 fine, and 60 to 120 coarse.
  - *A plain ring* reads "Polished, no extras" in its row, as on Metal, while the line about the other ring stays "Ring A: polished", as in section 13.
  - *The open row on a phone* has no sentence, as the shapes and the metals have none there. The row for the direction keeps its place when there is nothing to set, so that the cards do not jump.
  - *Only the turn changes* while the row is open: 62° as in the panel. The camera stays at 13° above the floor, as on Each ring, and does not go to the 16° of the panel, or the other ring would move too.
  - *Two rings with the same choice and another setting* are named with that setting where a line sets one beside the other: "brushed, across", and since phase 5c "bevel, 1.1 mm" and "groove, one third" too. Before, both read "brushed" with the mark "Different" beside it.
  - *The sheet names the direction* of every brushed ring in the row Finish, until 7b. Section 30 always gives such a ring a page 2, which is not there yet, and a goldsmith has to know it.
  - *The side in two decimals* (D145) is 0.24 on 735 bands with fine-tuning at its very end, where 0.25 is built: the dome and the inside curve are rounded up there, and the parts have to add up.
  - *With long names* the line about the other ring takes two lines on a phone and makes the dock a few pixels higher, as such lines do on the other steps.

- **The screens of Edges and Middle, where sections 26 to 29 can be read in two ways** or say nothing, took these readings:
  - *Width stands before Place* for a groove, as in the table of section 27. The picture has them the other way round.
  - *The card of a choice without room* shows the ring itself where the choice would fit on it alone, and the flat band of 5.0 × 1.8 mm where it would not.
  - *A choice that is left off* keeps its card chosen, dimmed, with its sentence. The row of the three places names what is built.
  - *"With one button under the cards":* the reason stands there on both layouts. On a phone it takes the place of what can be set, so the dock keeps its height.
  - *"Choose another shape"* stands there only where another shape helps. A High dome or a Ridge that has to be thicker gets the button of that thickness, and where nothing helps there is no button.
  - *"Where the change was made"* is Shape, Width, and the rows Width, Thickness and Shape of Each ring. The note names there what that control can repair: on Shape every reason but a band that is too narrow, on the others what a width or a thickness repairs.
  - *How many notes.* The panel on a laptop shows all of them and Shape at most three. A phone and the lowest windows show one at a time, that of the open place first. On Each ring a place that has something to set shows its own note only.
  - *Where a note stands on a phone:* under the cards if nothing can be set there, otherwise in the place of the sentence. It goes before the warning for a thin band and, outside the panel, before the line about ring B. On Shape and on Each ring it waits until the hand lets go, so that the dock does not move under it.
  - *What differs between the rings.* The marks of Each ring and its line on the rail go by what ring B has of its own, also where that is not built. "B differs" and every name go by what is built.
  - *"The size that is changing, filled blue":* the blue pill has the size with its unit, and the word above it names the choice, or says "from the left" for the place of a groove. Of two edges and two grooves the right one is measured, beside the figure for what is left. Under beads the side is written as on the drawing of fine-tuning (D145), under a bevel or a step it is the rest itself.
  - *The ruler of a detail* has no red ends on a phone. Red means that a ring cannot be made (section 10), and here there is just no larger choice.
  - *Two settings on a phone.* The direction and "Where" of a brushed ring share one row, which can be swiped. Of the two rulers of a groove one shows at a time, and a chip with its value brings the other.
  - *A tap on a name* that is out of reach goes as far as the band has room.
  - *Each ring on a phone:* the pictures of Edges and Middle are 31 px high, against 48 in the panel, so that the dock keeps its height. The names of the rings get shorter where they would push Next out of the window, as long ones did since phase 4b.
  - *In low windows* the pictures of the cards are lower, and the words over the cut move beside the two buttons where these are in the way. On phones narrower than 336 px a name just past the end of the ruler stays in sight, for a thumb.
  - *The maker of the schema* moved from `core/fields.js` to `tools/build-schema.mjs`, because the app never calls it: 1.2 KB less to download. The catalogue of the fields stays in the core (section 15), and the schema is the same to the byte.

- **Hammered and sparkle, where sections 27, 28, 33 and 34 can be read in two ways** or say nothing, took these readings:
  - *"The nearest dent"* is the one with the least k × r². With a k of its own for every dent, the nearest by distance alone would make the surface jump where one dent hands over to the next, and section 33 says that they meet in soft ridges. The pictures the owner chose from were made this way.
  - *"Moved by up to"* is both ways, and along and across by themselves: a dent by up to 0.35 of m along the band and 0.35 of 0.86 m across, a facet by up to 8 % of 0.62 and of 0.5 mm. Row 0 lies on the middle of the band.
  - *"The whole pattern is lowered"* by the same 0.214 mm on every ring: as high as a facet can reach when it slopes as far as it can. So no facet changes its depth because a ring is a size larger, and the highest one of a ring may lie a little under the plain band.
  - *"No point lies more than 0.3 mm deep":* the deepest valley that three facets can leave is 0.27 mm. So the limit stands in the library and never has to cut.
  - *How many go round* is counted on the outside of the ring, where it is thickest. On a dome those near the sides lie a little closer together.
  - *Square to the outline* does not hold on a Ridge near its middle, where the points of both slopes would pass each other: there they go down as a fan, just as deep under their slope. The ridge itself shows as a fine line through the pattern, as in metal.
  - *Beside a line on a steep dome* a point goes sideways too, at most half of the way to that line, and so a little less deep there.
  - *"Run out to zero over 0.15 mm beside a bright strip"* begins where the rounding of the line ends. A strip of 0.3 mm between two lines runs out from both sides, and hardly anything of the pattern shows on it.
  - *"Every ring stays under 1,000,000 triangles"* goes before the 0.06 mm, on the largest rings only (see "Starting values").
  - *"Their directions come from the height function itself":* a facet looks one way all over, also where the band under it bends. Where the pattern runs out the light follows the metal, so a facet that is cut off by the edge of the band turns with it.
  - *The cards of the shapes and page 1 of the sheet* show such a ring polished, as the plain band. A fine surface stays on them.
  - *On a phone* the pictures of Surface are as high as those of the other two places. Otherwise the cards jumped and the dock got 14 px higher when Hammered was chosen, with its ruler. The ruler fits beside "Where" from 360 px on; on a phone of 320 px that row still has to be swiped by 33 px (24 in Dutch).

- **Three files per ring, where sections 30, 33 and 35 can be read in two ways** or say nothing, took these readings:
  - *"Moved outward by 0.1 mm, square to themselves":* every point of the outside goes 0.1 mm along its own direction. So a dome becomes an arc with a radius 0.1 mm larger round the same middle, which lies further out at its ends than the same arc 0.1 mm higher would. The rounded edges of the outside, and a bevel with its corners, move the same way.
  - *"The inside line is continued to the new sides":* it keeps its shape up to where its corner began, and from there goes straight on, the way it goes there. Continued along its own curve it would come 0.009 mm higher on a Classic. The corner then ends on the new side as high as it did.
  - *Where the inside is steep* it comes up higher than its corner did: with the crispest edges, or on a narrow band with much comfort fit. The side then begins 0.02 mm above it, and the inside goes up no more than it goes out. The end of the corner lies at most 0.1 mm higher than it was. The floor of a step runs on to the side the same way, down along a dome.
  - *"The walls of grooves and steps stay where they are":* a wall goes straight up to where the moved outside stands above it. The outside moved square to itself, so on a slope that is more than 0.1 mm higher: up to 0.16 on a dome and 0.2 on the steepest Ridge. The new corner on top reaches 0.08 mm, as every new corner does.
  - *"Beads keep their floor and stand 0.1 mm higher":* a half ball that is stretched, half of s wide and half of s plus 0.1 mm high. A half ball on a post of 0.1 mm was tried: it fills the narrow gap between two beads, on one ring of a pair and not on the other, because the beads stand a hair closer or further apart on each size.
  - *"Hammering moves with the outside":* the dents are counted on the ring as designed. Round the wax there would be one more on some sizes: 54 and not 53 on a flat band of 1.8 mm thick at 17.5. No dent goes deeper than it did.
  - *Beside a line, and along the crispest edges,* where a dent stops short, the wax adds between 0.01 and 0.13 mm instead of 0.1, on a stretch as wide as the points lie apart: the wall of the dent stands somewhere between two points, and the wax has points of its own. It is nowhere thinner than the ring.
  - *"At most 0.06 mm apart … and 0.10"* holds on the wax itself, which is larger. Its rows have more points than the ring as designed, and the largest rings for wax come under the limit of 1,000,000 triangles as well: their columns lie up to 0.069 mm apart. On one ring in a hundred two rows under a pattern lie half a thousandth of a millimetre further apart than that, because no point stands closer than that to the end of a strip (since phase 6).
  - *Sparkle for wax* leaves a polished ring. A fine surface is in no file.
  - *The sentence stands under the switch,* as section 30 says; the picture has it above.
  - *A pair where only ring B has a detail* has all three kinds. The file of ring A as designed is then the plain one with another name.
  - *What is chosen* is kept for the visit. A pair that loses its last detail with a shape while As designed is chosen goes to Plain, and back again when it gets one.
  - *About sparkle* the sentence speaks only with For wax, about a fine surface with every kind. Two different fine surfaces share one sentence.
  - *"The notes on the sheet name the files that go with it":* page 1 names the plain files, as it is the plain band. See "For later phases" for what page 2 adds.
  - *On a phone* the buttons of the files stand one scroll further down on Done than they did. It takes as many taps.

### Not done

- **Nothing was cast or printed in wax,** and no goldsmith has seen a file for wax. The files were read back by a script with numpy alone (closed, one piece, the right box, inside and volume), and Cura's own engine sliced six of them: one outline inside and one outside at every height, the inside equal in every kind, and the outside 0.2 mm wider for wax. Every kind of file in Cura itself comes in 8b.
- **The switch on Done has no lasting test** as a page, like the other screens. Which kinds there are, the sentences and the names have one. The page was checked in Chrome with real presses, keys and touch on six screens, in both languages, with every saved file held against the bytes of the core.
- **The surfaces were judged on this screen,** not beside a real matte, brushed, ice matte or sandblasted ring.
- **The lines were judged on this screen too,** against the mockups, and not beside a real ring with a bevel, a step or a groove. With "all of the outside" the surface runs over the lines, and they are then softer than beside a bright strip. A sandblasted bevel on a flat band in yellow gold is hard to see with the whole pair in view.
- **The beads were judged on this screen,** against the mockups, and not beside a real ring with milgrain.
- **Hammered and sparkle were judged on this screen,** against the mockups and the owner's example, in yellow gold, rose gold and platinum, and not beside a real ring.
- **The borders of facets and dents run in little stairs** at the largest zoom, and a little on a sharp screen with the whole ring in view. Every cell is cut along the same diagonal there, as section 16 says. This is Q106.
- **The speed with beads, hammering and sparkle was measured on this machine only.** The Pixel 6 comes afterwards (D143).
- **With sparkle on both rings the picture follows the hand too slowly:** see the table Speed. The owner lets it be for now.
- **Now and then a card of Surface comes a second late,** the first time in a visit: three times in some 260 visits here. Chrome then says for 1.1 s that the card's program is not ready (`compileAsync` of three.js in `render/stage.js`, since phase 3), while the picture is at rest. It would not come back when looked for (`.scratch/6/stall3.mjs`), so nothing was changed.
- **The limits of section 28 wait for a goldsmith,** as that section says. One thing it does not limit is the metal under beads along the edges and under a step. On a flat band of 0.8 mm, the thinnest there is, 0.5 and 0.45 mm stay.
- **The panel has no lasting test,** like the other screens. What it says and does is worked out in modules that have one (`test/room.test.js`, `setting`, `marks`, `draw`, `hand` and `describe`). The page itself was checked in Chrome with real keys, mouse and touch, and with what Chrome gives a screen reader, but not with a screen reader itself: `.scratch/4a/check-panel.mjs` (87 checks on the laptop, 109 on the phone), `.scratch/5c/check-5c.mjs` (the three places, on ten screens from 320 px wide to a phone held sideways), and `.scratch/4b/check-4b.mjs` for the info button and the row on Each ring (148 and 182).
- **On the cards of a bevel and a step** the upper edge is bright and the lower one hardly shows, where the picture has both bright. That is the light, not the shape: the owner kept one light for every view (D137).
- **On a phone of 320 px wide** ring B just touches the button "Cut open" while the pair stands turned, and an open info note covers a part of the rings.
- **Just after a build the live app can be a mix.** On 23 December 2026 Cloudflare still handed out some old files beside the new ones, up to 45 s after the build of phase 4 was done. A page that is opened just then can fail to load a module, and it says nothing: the first still stays, without the steps. Loading it again helps. M1 has the same. A few lines that load the page once more by themselves would close it; that is for the owner to decide at the review.
- **No test ring was printed in plastic.** Cura's own engine (4.12.1, layers of 0.2 mm) sliced four sets: Classic fine and wide, the deepest inside curve and the narrowest band. Up to the top of the tab every ring is one outline with its tab, nothing sticks out into a hole, and every digit stands above it. By its count a set takes 20 to 57 minutes. Worth trying at the review: one fine set, with the 10 cent coin.
- **The page of the test rings has no lasting test.** It was checked in Chrome with real input, on both layouts (45 of the 129 checks of `check-size.mjs`): both files, byte for byte against the core, with the worker and without it; both sets, − and + to the end, the line that offers the fine set, what is stored and when, ring B in Dutch, the keys, and every target at 44 px on a phone.
- **The QR code of the longest links was not read from paper,** which section 32 asks for. It takes the owner's printer and the Pixel 6, and stands on the list of the review (point 12 of the build prompt). Of 400 random pairs that differ in everything, with names of 24 letters, the largest code was version 16, as section 32 expects; with Greek and Cyrillic names it was version 18. The one read in M1 was version 15. All are printed 26 mm wide, so the dots get smaller: 0.34 mm in M1, 0.32 and 0.29 mm now. `test/qr.test.js` reads every version back.

### Speed (section 12, with the limits of section 34)

| What | Budget | Measured | How |
|---|---|---|---|
| App code, download | at most 270 KB (D146) | 237.0 KB with Brotli (M1 185.3, phase 1 191.1, phase 2a 195.9, phase 2b 199.8, phase 3 205.0, phase 4a 210.0, phase 4b 214.3, phase 5a 217.0, phase 5b 220.4, phase 5c 226.7, phase 6 232.7) | 23 December 2026 (phase 7a) |
| Data and styles, download | at most 40 KB (D144) | 36.1 KB with Brotli (M1 29.0, phase 1 29.7, phase 2a 31.1, phase 2b 31.3, phase 3 31.4, phase 4a 32.3, phase 4b 33.5, phase 5a 33.5, phase 5b 33.6, phase 5c 35.5, phase 6 35.7) | the same |
| A press in the panel Details, until the first frame that answers it | the picture within 50 ms, and at most 4 ms of work | opening it, another place, a card: 3 to 15 ms, 32 the first time in a visit; on the phone layout with the page held four times slower 12 to 39. The rings show a choice of Edges or Middle after 16 ms, 22 at the most, and one of Surface after 24; held back 38 to 48, 60 at the most. The work behind a press: a place 1.6 ms, a card 3.4, opening the panel 2.1, and 7 to 8 the first time. A tap on a name costs 6 ms on the slider of the laptop and 13.5 on the ruler of a phone, as a tap on the ruler of the width did before this phase (13.1): the picture changes its quality for the hand there | headless Chrome on this machine, the laptop as it is and the phone layout held back, with nothing beside it, 23 December 2026 (phase 5c, `.scratch/5c/speed.mjs`, `tap.mjs`) |
| Its cards, from the press until the last one has its picture | one picture per frame | 52 ms the first time in a visit, when the panel opens at Edges (phase 4a 0.21 s, at Surface, which waits for its grain). A place with another metal or width: Edges 31 ms, Middle 23, Surface 38. Held back 124, and 62, 44 and 50. After that they are kept. No frame over 10 ms, 31 when held back, and no task over 50 ms | the same |
| Dragging a size of Edges or Middle, with the band cut open and the drawing on it | at least 60 frames a second | 128 to 130, what the screen can show here, with 95 % of the frames within 9 ms. A new mesh is there within 4 ms with a bevel and a groove, within 7 to 9 with beads. A step costs 0.7 ms of work, 2 ms at most for 95 % of them. On the phone layout with the page held four times slower: the size of beads 124 to 137, the width of a groove 99 to 103, its place 66 to 83 with beads along the edges and 76 to 78 with a bevel and matte; the longest frame 46 ms, a step 6 ms, 10 to 14 at most for 95 % | the same |
| A surface, from the choice to the first frame that has it | the picture within 50 ms, for 95 % of the touches | matte 0.02 s the first time. The other three wait for their grain the first time in a visit, which is over the 50 ms: sandblasted 0.06, ice matte 0.08, brushed 0.12 s. After that 0.01 s for all four. With the page held four times slower 0.03, 0.09, 0.10 and 0.16 s, then 0.01 to 0.03 s; the worker cannot be held back. No frame over 9 ms, 32 ms when held back. On the main thread it takes what it took before phase 3: 1 ms, and 4 when held back | headless Chrome on this machine, 22 December 2026 (phase 3) |
| Dragging the width, and turning, with a surface on both rings | at least 60 frames a second | 144, as before phase 3: what the screen can show. Without that limit a frame of the width drag on the phone layout takes 0.28 ms polished and 0.31 to 0.34 ms with a surface | the same |
| The same with a bevel or a step and grooves on both rings | at least 60 frames a second | the width 129, as with plain rings, and a new mesh is there within 4 ms. On the phone layout with the page held four times slower: the width 99 to 101, against 102 to 115 with plain rings, and a turn 127, as with plain rings. A ring of 5.0 mm with a step and two grooves has 216 points along its outline, a plain one 96 (110 and 64 while dragging). Its mesh with matte takes the worker 3.3 ms, a plain polished one 0.5 (1.2 and 0.2 while dragging) | headless Chrome on this machine, with nothing beside it, 23 December 2026 (phase 5a, `.scratch/5a/drag.mjs`) |
| The same with beads of 0.5 mm along the edges and round the middle of both rings, 7 mm wide | at least 60 frames a second | the width 127 to 129, as with plain rings and in M1; a new mesh is there within 12 ms polished and 22 matte (plain 2). On the phone layout with the page held four times slower 66 to 82, against 93 to 107 with plain rings and 91 to 109 in M1. The shorter diagonal under the beads (D147) does not show in it: 71 and 77 polished and 71 matte, against 68, 82 and 71 in the same rounds with every cell cut as section 16 says. A turn costs what it costs with plain rings: 1.3 ms a frame there. So the spacing while dragging did not have to grow | headless Chrome on this machine, with nothing beside it, 23 December 2026 (phase 5b, `.scratch/5b/speed-all.sh`; with D147 at the end of phase 5c, `.scratch/5b/drag-cases.mjs`) |
| The mesh of such a ring, in the worker | no budget | while dragging 144,384 triangles, 2.5 ms polished and 4.0 matte (plain 24,576, and 0.2 and 0.5 ms); at rest 368,640 triangles, 5.7 and 10.3 ms (plain 69,120, and 0.6 and 1.0). The mesh and the file of a band of 10 mm at 24.0 take 26 to 27 ms. The shorter diagonal under the beads (D147) is 0.5 ms of this while dragging, 1.4 to 1.8 at rest and 2 in the file | in Node on this machine with nothing beside it, both ways of cutting in turn, 23 December 2026 (end of phase 5c, `.scratch/5c/both.mjs`) |
| The first frame with a new mesh of both rings, on the main thread | at most 4 ms of work for a touch | 1.4 to 1.6 ms with beads, 0.6 plain (M1 1.6); with the page held four times slower 6 to 13, and 2.0 to 2.8 plain (M1 6.8). There one ring takes 4.5 ms polished and 5.6 matte, so it depends on whether both come in the same frame. Until the graphics card is done with it 13 to 15 ms, and 3 plain | headless Chrome, as above (`.scratch/5b/frame.mjs`, `frame-spread.mjs`) |
| One small picture of a ring with beads | one per frame | 14 to 20 ms, of which 1 on the main thread (plain 3 to 4); with the page held four times slower 20 to 26, of which 4 to 5 (plain 7) | the same |
| A tap on a ring of the stage | the picture within 50 ms | 2 ms with beads and without; 10 ms with the page held four times slower. Until this phase a tap went through all triangles: 5 and 38 ms with plain rings, and it would have been 29 and 210 with beads | the same (`.scratch/5b/tap.mjs`) |
| Dragging the width with sparkle or hammered on both rings, 7 mm wide | at least 60 frames a second; the picture within 75 ms, for 95 % of the touches (D149) | the frames: 143 on the laptop with either, as with plain rings. The shape of the rings: with hammered it is new 63 times a second and follows within 33 ms, with sparkle 18 times and within 110 ms, **over the 75**. On the phone layout with the page held four times slower: 48 to 68 frames a second with hammered, following within 39 ms, and 38 to 52 with sparkle, within 101 to 117, **both under the 60 frames**. Plain rings had 67 to 81 there and beads 35 to 60 in the same rounds, less than in phase 5b, because other work ran beside it: the app of before the patterns gives the same in turns with that of now (plain 78 and 78, beads 56 and 54). The spacing while dragging did not grow: the owner lets it be for now | headless Chrome on this machine, 5 to 30 % busy with other work, 23 December 2026 (phase 6, `.scratch/6/speed-all.sh`) |
| Turning such a pair | at least 60 frames a second | 145, what the screen can show, with plain rings, beads, sparkle and hammered alike, also with the page held four times slower | the same, with little beside it |
| Choosing one of them, from the press until both rings have it | the picture within 75 ms, as above | hammered 42 ms the first time, then 34, the longest 60; sparkle 185 to 192 ms, **over the 75**: a choice shows the mesh of the file at once, 70 ms for each ring. Held back 62 to 64, and 177 to 231. Matte in the same rounds 10 to 16 ms, held back 53 to 67 | the same |
| The seven cards of Surface, from the press until the last one has its picture | one picture per frame | 0.47 s the first time in a visit, 0.68 at most, and 0.14 with another width; held back 0.75 and 0.33. Meanwhile a ring that is dragged waits up to 0.11 s for its shape, held back 0.17. The five of before took 0.21 s | the same |
| The first frame with a new mesh of both rings, with a pattern | at most 4 ms of work for a touch | sparkle 1.9 ms (2.5 at most), hammered 1.7 (2.0); held back 12 and 8, beads 9 in the same rounds. Until the graphics card is done with it 16 and 8 ms, held back 23 and 12 | the same |
| The mesh of a ring with a pattern, in the worker, and the file of the largest ring | no budget for a mesh; about 1 s for a file | a court of 7 mm. While dragging: sparkle 113,424 triangles in 14 to 16 ms, hammered 50,464 in 4 to 5 (beads 2, plain 0.4). At rest: 412,176 in 58 to 70, and 183,264 in 17 to 28. The largest ring there is, 998,200 triangles, 80 to 100 ms, and with its file of 49.9 MB 0.15 to 0.21 s. With the shorter diagonal (Q106) all of these are the same, within a tenth | in Node on this machine, 20 % busy with other work, both ways of cutting in turn, 23 December 2026 (phase 6, `.scratch/6/node-speed.mjs`) |
| A 3D file, from the press on Done until the browser has it | about 1 s, and the page never held longer than 50 ms | the largest ring there is (50.0 MB): as designed 0.12 s, 0.16 at most; for wax 0.08, 0.09 at most; plain 4 ms. Heirloom, 16 MB, 0.02 s in each kind with beads. The longest frame meanwhile 16 ms, no task over 50. On the phone layout with the page held four times slower 0.15, 0.10 and 0.007 s (0.17 and 0.12 at most), the longest frame 40 ms | headless Chrome on this machine, 2 to 4 % busy with other work, 23 December 2026 (phase 7a, `.scratch/7a/speed.mjs`) |
| 3D takes over | within 1 s from cache | 0.26 to 0.27 s, before phase 3 0.25 to 0.26 s. A visitor who comes back to a matte pair 0.18 to 0.19 s, as before; to a brushed one 0.23 s | the same, without a network in between |
| Which details fit a ring, and what makes room for one more | no budget | 0.02 to 0.06 ms; 0.2 ms, and 0.8 to 1.6 where nothing helps | in Node on this machine, 22 December 2026 (phase 2b) |
| Reading the fullest saved history of version 1, 50 steps, at the start of a visit | no budget | 6 ms (version 1 itself 4 ms) | the first time in Node on this machine, both while other work was going on, 22 December 2026 (phase 2a) |
| A set of test rings, from the press to the file | no budget | fine 0.02 s, wide 0.03 to 0.05 s; with the page held four times slower 0.03 and 0.07 s. No task of the page over 50 ms | headless Chrome on this machine, phone layout, 22 December 2026 (phase 1) |

Left for phases 7b to 8b, with the limits of D144 and D146: 33.0 KB of code, and 3.9 KB of data and styles. Phase 7a took 4.3 KB of code and 0.4 of the data and styles: the outline for wax, the three kinds of file, and the switch. Phases 1 to 7a together took 51.7 KB of code, 4.7 KB each. The two phases that still build something (7b and 8a) would take 9 KB at that pace. Comments are still nearly a third of the code we send, 73 KB. Most of them stand in `render/stage.js`, `core/describe.js`, `core/profile.js` and `app.css`.

To measure on the Pixel 6 afterwards (D143): dragging with beads on both rings, dragging the place of a groove between beads along the edges, and dragging with sparkle and with hammered on both, at 60 frames a second or more; and with sparkle also how far the shape stays behind the hand. Also how long the seven cards of the surfaces take the first time in a visit, and whether turning a pair in ice matte stays smooth.
