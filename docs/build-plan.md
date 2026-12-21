# M1 build plan

Written by the first build session and approved by the owner on 21 December 2026. Every session reads the Handover first, and rewrites it when its build step ends.

## Build steps

Steps 4 to 8 are each split in two, so M1 takes 13 sessions. One row is one session.

| Build step | Session ends | Files | Tests that prove it | Handed to sub-agents (model) | Status |
|---|---|---|---|---|---|
| 1 Skeleton | the owner's documents committed alone, then the skeleton, pushed, with this plan saved | the set-up files of `docs/build-prompt.md`; `package.json`, `.gitignore`, `.gitattributes`, `.assetsignore`, `_headers`, `ARCHITECTURE.md`, `core/math.js`, `.github/workflows/ci.yml` | `architecture.test.js` (import rules, no cycles), `math.test.js` (the maths ban), `core-math.test.js` (sine, cosine, arctangent against exact values), `publish.test.js` (only the app is published); CI holds 90 % line coverage of `core/` | none | done, 21 December 2026 |
| 2 Core: document, cleaner, operations, rules, suggestions, sizes, price | spec-check on sections 14, 15, 5 and 7 done, and what is real repaired | `core/fields`, `design`, `migrate`, `ops`, `rules`, `suggest`, `sizes`, `price`; every `library/` file except `scene.json`; `tools/build-schema.mjs` and `npm run schema` | the Classic pair byte for byte; every operation and its normal form; the following rules of section 15; the cleaner with seeded random input; the upgrade example; the rules; suggestions and ranges; sizes both ways; the price and its rounding; valid library files; an up-to-date schema | `sizes` first as the trial hand-out, then `price` and `suggest`: builder (Sonnet). The document, cleaner and operations stay with the session. spec-check (Opus) at the end | done, 21 December 2026 |
| 3 Core: outline, mesh, 3D file, and the words | hashes pinned in one go with the owner's yes; spec-check on section 16 done and repaired | `core/profile`, `band`, `measure`, `stl`, `describe`, `diff`; `i18n/en.json` and `nl.json` complete from section 13; `test/golden/stl-hashes.json` | the solid and file tests of section 20; the eight reference volume pairs; the flat band against the formula; equal keys in both languages and words for every id; the patterns of section 13's last table | the STL writer and the transcription of section 13: builder (Sonnet); `describe`: builder (Opus); `diff`: builder (Sonnet). The outline and the mesh stay with the session. spec-check (Opus) at the end | done, 21 December 2026 |
| 4a Render: the pair | the pair in every metal and both finishes compared with the mockups and corrected; `server/` serves the files; the owner is told it is time to connect Cloudflare (D104) | `vendor/three-r188/` (byte sizes checked against section 12), `vendor/inter-<version>/`, `worker/engine` and `client`, `render/stage`, `tent`, `materials`, `shadows`, `views`, `quality`, `library/scene.json`, a bare `index.html`, `main.js` and `app.css`, `tools/serve.mjs`, `tools/screenshots.mjs`, the `verify` skill, `server/worker.js` and `wrangler.jsonc` (files only) | the worker engine in Node; `scene.json` valid; the import rules | the worker client and engine, and the Chrome screenshot driver: builder (Sonnet). The look stays with the session | done, 21 December 2026 |
| 4b Render: the other views | the four views match picture 15-3; the review pictures for the one-tent experiment of section 17 are made | `render/cutface`, `thumbs`, `print`; the cut-open, Each ring and Real size views; turning, zoom and idle sway; the still; points on screen; lost context; `tools/stills.mjs` | the cut-open mesh with its caps (closed, ear clipping) | none | |
| 5a Frame, store and Start | Start works on both layouts in both languages, with undo and autosave | `store/store`, `history`, `persist`; `ui/frame`, `i18n`, `a11y`, `controls/`, `price` (the figure, from the bundled prices), `steps/start`, the About panel; the real `index.html` | the three store verbs; 50 undo steps; a commit that changes nothing; saving against a fake storage | the store: builder (Sonnet). The frame and the controls stay with the session | |
| 5b Shape, Width and Metal | Next alone leads from Start to Metal on both layouts | `ui/draw`, `ui/steps/shape`, `width`, `metal` | the drawing's sizes come from the core outline; the screens by `verify` | one screen each: builder (Sonnet), Shape first and then the other two. The drawing stays with the session | |
| 6a Each ring | the example of section 14 can be made by hand on both layouts | `ui/steps/each` with the size block, the names and the five rows; the "changes ring A only" state on Shape, Width and Metal; the one-ring form | the screens by `verify`; the pair logic is covered in step 2 | none: it needs sections 3.5 and 4 whole | |
| 6b Ring size | every way sets a size; the sizing sheet prints at true size as a PDF | `ui/size/` (the list, known size, screen set-up and measuring, ruler, print), the Real size view, `ui/sizesheet`, `print.css` | the ruler's mean and its 1 mm check; the strip's scale marks at π × d | known size with ruler, and the sizing sheet: builder (Sonnet) | |
| 7a Prices and the link | `/code-review` on the link, the cleaner and the Worker done, and what is real repaired | `server/provider-goldapi`, `bounds`, the prices route, KV and cron in `wrangler.jsonc`; `store/prices`, `store/link`; `tools/refresh-prices.mjs`; the price details; the link dialog | the adapter and the sanity checks with the four recorded answers; link round trip, limits, damaged and newer links | the price Worker: builder (Sonnet) | |
| 7b Done | the sheet prints on one A4 page in both languages; the session reports whether the QR code stays in M1 | `ui/steps/done`, `ui/sheet`, the file names, the STL download, `core/qr` | the file names of section 3.6; the sheet's scales; the QR code against a worked example from the standard | the sheet and the QR code: builder (Opus) | |
| 8a Failure states, accessibility, speed | keyboard and screen-reader pass done; the speed table measured on this machine | `boot.js`; the No 3D, storage and clipboard states; the `?speed` readout; `tools/build-preload.mjs`; the two first stills | the preload list is complete | none planned | |
| 8b Review | everything point 12 of the build prompt asks for is shown; then wait for the owner | fresh `library/prices.json`, the screenshots, the lists below brought up to date | the whole suite | spec-check (Opus) on the whole app | |

### Where the plan differs from section 22

- `core/describe`, `core/diff` and the language files move to step 3, so that core is whole when it is checked and every screen builder has its words.
- Section 22 names neither the store nor the worker: the worker goes with the stage (4a) and the store with the frame (5a).
- Step 2 added three files the layout of section 20 does not name: `core/library.js` (the names of the library files and the finders), `tools/load-library.mjs` (reads the library for tools and tests) and `test/helpers/` with `test/fixtures/`.
- Step 3 went as planned, but for who built what: the STL writer and `core/diff` stayed with the session, because each was smaller than its brief. The transcription of section 13 (Sonnet) and `core/describe` (Opus) went to builders. Step 3 added two files the layout of section 20 does not name: `test/helpers/solid.js` (the solid checks, shared by the mesh and the file tests) and `test/golden.test.js` (the hash test).
- `server/` starts in 4a with the files only, so the owner can open the stage on the Pixel 6 early (D104). The prices route, KV and the cron times follow in 7a.
- Step 4a went as planned. Both hand-outs went to builders (Sonnet): the worker with its client, and the Chrome driver with the screenshot script. It added files the layout of section 20 does not name: `render/blend.js` (the blend of the frames at rest), `tools/chrome.mjs` (the Chrome driver) and `tools/shots.mjs` (the list of pictures), `icon.svg` (the logo, also the page's icon), and the tests `scene`, `views`, `quality`, `worker` and `server`. The scene's test is its own file, not part of `test/library.test.js`: `scene.json` is not part of the core's library.

## Handover

Rewritten at the end of every session. The next session starts here.

- Done: build steps 1, 2, 3 and 4a. Step 4a is the stage with the pair: three.js r188 and Inter in `vendor/`; `library/scene.json`; the worker (`worker/engine`, `client`); `render/stage`, `tent`, `materials`, `shadows`, `views`, `quality` and `blend`; a bare `index.html`, `app.css` and `main.js` that show the Classic pair; `tools/serve`, `chrome`, `screenshots` and `shots`; the `verify` skill; `server/worker.js` and `wrangler.jsonc`, which serve the files only. Pushed. The pair was looked at in all eight metals and both finishes, the six starting designs and one ring alone, on both layouts, and compared with the mockups `07-start-1-laptop` and `10-metal-1-laptop`: nothing in the light, the tone or the shadows needed correcting. What was seen is under "Seen on the stage" below.
- Next: build step 4b, render: the other views. First action: read sections 9 and 17 again and open the mockup picture `15-states-camera-3-detail`. Then the cut-open mesh with its caps, test-first in `core/` (closed, ear clipping), and its message in the worker; then `render/cutface` and the Cut open view; the Each ring and Real size views; turning, zoom and idle sway; the still; the points on screen; lost context; `render/thumbs` and `render/print`; `tools/stills.mjs`; and the review pictures for the one-tent experiment of section 17. Add a shot to `tools/shots.mjs` for every view as it comes, and run the `verify` skill before every push.
- State: `npm test` gives 382 tests, 382 pass, 0 fail, in about 3.7 s. `node tools/screenshots.mjs` takes all 46 pictures in about 22 s with no page problem.
- What step 4b builds on:
  - **The stage** is `createStage({ canvas, library, scene, meshes })` in `render/stage.js`. It has `show(design)`, `resize(cssWidth, cssHeight, layout, devicePixelRatio)`, `setMoving(on)`, `whenStill()`, `on('ready' | 'error', listener)` and `dispose()`. Of the contract of section 17 that leaves for 4b: set the view and the ring in front; a small picture; the print pictures; a still; the place on screen of a list of points; and the events lost, back, failed for good, ring tapped and pose changed.
  - Inside the stage: two slots, `a` and `b`, each a group (the mesh and its shadow) under one group `rig`, which is what turning turns, so that the light stays where it is. A slot keeps one geometry per level of detail and fills it anew with every mesh. Nothing is drawn until every ring of the design has a mesh. A frame is asked for only by `invalidate()`. `whenStill()` resolves when every mesh is in and the blended picture is on the canvas; the screenshot script waits for it.
  - **The views** are pure functions in `render/views.js`, without three.js: `reachOf(ring, turn, library)`, `pairLayout(rings, layout, scene, library)`, which gives each ring's position, turn and shadow patches and the box round them, and `fitCamera(box, { fieldOfView, elevation, round, margin, aspect })`. The other views of section 17's table belong there too, with their tests in `test/views.test.js`. A layout is `'laptop'` (side by side) or `'phone'` (stacked).
  - **`library/scene.json`** already holds every number of section 17 and of the motion of section 9: `views.each`, `views.cut`, `views.shapeCard`, `views.designCard`, `views.metalRow`, `cut` (the cut colour, the hatching, the outline), `motion` (the 0.4 s, the 1.5 s, the angles, the zoom, the key step, the idle sway, the wait after a lost context), `slots` (the sizes of the small pictures and the still's 800 px). It is not part of the core's library object: `main.js` loads it and hands it to the stage, and `loadScene()` in `tools/load-library.mjs` reads it for tests.
  - **The light**: `render/tent.js` builds a tent from `scene.tents.<warm|neutral>` and `scene.tent` and bakes it; `bakeTents(renderer, scene)` gives `{ maps: { warm, neutral }, dispose }`, and `materials.setMaps(maps)` takes new maps, which is what a context that came back needs. The close-up tent of section 17 (horizon 0.7, nadir 0.6) is not in the data yet.
  - **Quality**: `render/quality.js` is the pixel ratio and the level of detail (`'rest'` or `'drag'`); `render/blend.js` blends the eight shifted frames at rest, and is `null` where the browser has no half-float render targets, in which case the picture is one frame.
  - **The worker**: `createMeshClient({ library })` in `worker/client.js` gives `mesh(slot, ring, detail)`, a promise of `{ around, along, positions, normals, indices }` or of `null` when a newer request for that slot overtook it, `stl(ring)`, a promise of the file's bytes, and `dispose()`. `worker/engine.js` is the other side, and runs in Node for its tests.
  - **The page**: `main.js` exports `app` with `ready`, `library`, `stage`, `design` and `show(design)`. Tools reach it with `(await import('/main.js')).app`. Step 5a replaces the bare page with the real frame and the store; keep that handle, or change `tools/screenshots.mjs` with it.
  - **The tools**: `node tools/serve.mjs` is the app on `http://localhost:8030/`; `node tools/screenshots.mjs [--only <text>] [--layout laptop|phone]` takes the shots of `tools/shots.mjs`; `tools/chrome.mjs` drives the installed Chrome. `.claude/skills/verify/SKILL.md` says how to use them.
- What every later step builds on (from steps 2 and 3):
  - A ring for the geometry is `{ profile, width, thickness, diameter }`; `ringOf(design, index)` in `core/profile.js` makes one. `ringDesign(design, index)` in `core/design.js` gives a ring's shape, sizes, metal and finish. The level of detail is `'rest'` (96 points, 360 steps: the file and the picture at rest) or `'drag'` (64 points, 192 steps); the numbers are `rules.outline` and `rules.mesh`.
  - `buildOutline(ring, detail, library)` gives `{ count, points, normals, rounding, shape }`: x, y per point (x along the finger, y outward from the inside radius), anticlockwise from the curve at C1. `ui/draw` makes its drawings from it, and `ringSizes(ring, library)` in `core/measure.js` gives dome, side, inside curve and R for the labels.
  - `buildBand(ring, detail, library)` gives `{ around, along, positions, normals, indices }` as typed arrays. The axis is z and the ring rests on z = 0. Point (u, v) has the index `u × along + v`.
  - `ringStl(ring, library)` gives the bytes of the file; `writeStl({ positions, indices })` writes any mesh, so M2's test rings use it too.
  - `ringVolume(ring, library)` is mm³ from the 96-point outline; `priceRings([{ volume, metal }], prices, library)` turns it into the figures on screen.
  - `applyOperation(design, name, args, library)` gives `{ design, notes }`; the arguments go by name (`{ metal }`, `{ finish }`, `{ design }`, `{ count }`).
  - Words: `i18n/<language>.json` is one flat object. Every function of `core/describe.js` takes it as `words`. `fill(pattern, values)` fills the `{placeholders}`; `formatMm`, `formatShort`, `formatDiameter`, `formatEuro` and `formatDate` write numbers for the language without `Intl`. `ringName(design, index, words, 'label' | 'inline' | 'start')` gives "Ring A", "ring A" or "Sam's ring".
  - `railLines`, `designCardLine`, `doneLines`, `otherRingLine`, `readerSentence`, `linkCardLines`, `alsoLine`, `undoLine`, `redoLine` and `feelSentence` are the sentences put together from a design. `feelSentence` gives null under 1.5 mm, where the warning takes its place.
  - `core/diff.js`: `ownProperties(design)` is what ring B has of its own, in the order of the rows of Each ring; `compareDesigns(a, b)` is the link dialog's data; `changeOf(operation, args, before, after)` is what a history step changed. The store (5a) keeps the operation's name and arguments with each step and calls `changeOf` for the undo line; an opened link is the operation name `'open'`.
  - Key families in the language files: `step.`, `tag.`, `design.<id>.name|look`, `shape.<id>.name|sentence|term|sheet.term|sheet.line`, `slider.<dome|inside|edge|ridge>.`, `drawing.`, `metal.<family>.name|inline|sentence`, `metal.<id>.sheet`, `finish.<id>.`, `system.<id>.`, `method.<id>.found|sheet`, `way.<id>.title|line`, `rule.<code>.title|text|action`, and by screen `frame.`, `start.`, `shape.`, `width.`, `each.`, `size.`, `sizesheet.`, `price.`, `done.`, `sheet.`, `message.`, `about.`, `line.`. A one-ring form ends in `.one`. The line about a ring's own value is two keys: `each.own.<property>` and `each.changes.<slider|cards|sliders|rows|switch>`; once the values are equal, `each.now.<property>` and `each.still.<…>`.
- Watch out:
  - A shell command over a few thousand characters is refused on this machine. Write files with the Write tool, not with a heredoc. A change to several files at once goes well as a small script in `.scratch/` that fails when a text it replaces is not found.
  - The import rules read the source as text, template strings too. A tool that writes a script for the page must not hold the page's module path in a literal `import('…')`: `tools/shots.mjs` and `tools/screenshots.mjs` keep it in a constant.
  - The screens have no tests. `node tools/screenshots.mjs` exits with 1 on any problem a page reports, and a favicon that is missing counts. Look at the pictures: an exit code of 0 says nothing about the look.
  - Chrome is started with `--no-proxy-server`. Without it every fresh page waits about a second for Chrome's search for a proxy.
  - Printing a line of a mockup's HTML fills the screen: those files hold their pictures as text. Cut the output (`cut -c1-300`).
  - The builders of step 4a ran through T3's `delegate_task` (Sonnet, own worktree) and came back in minutes, each on a branch `t3/<name>`. The brief of step 3 still works: the goal and what is built on it; the lines of the design document to read; the files it may create; the exported functions as a contract; the document's own examples as test cases; "report, do not choose". Take the files with `git checkout <branch> -- <files>`, then read the tests against the document, then the code.
  - A local run of wrangler (the `verify` skill has the commands) leaves `server/.wrangler/` and `server/node_modules/`. Git ignores both; remove them afterwards. Never deploy from this machine: Cloudflare deploys from GitHub.
  - A transcription is checked fastest by script: for every string, with its placeholders as wildcards, look for it in section 13. `.scratch/` is not kept, so write it again when a later step adds words.
  - In my own briefs and tests, pick examples for which two readings differ.
  - A test of "the ends of the ranges" takes every range at either end in every combination: the spec-check counts anything less as a gap.
  - `test/golden/` is guarded: a write there asks the owner. The hash test is `test/golden.test.js`. A change to `core/profile`, `band`, `stl`, `math`, to `rules.edge`, `ridge`, `outline` or `mesh`, to a shape's proportions or to a starting design's sizes moves a hash, and then needs the owner's yes. The cut-open mesh of 4b is a new function beside `buildBand`, not a change to it.
  - Still to add where they are used: the numbers of the screen, ruler and print ways of measuring in `sizes.json` (6b); the age of prices and choosing the newest set (7a); sorting cards by chips (5a); the first step of a fine-tuning slider that reaches the cap of half the width, and the greyed track beyond it (5b, section 3.2); the cut-open mesh with its caps (4b); the price sentences, the sheet's lines and the file names in `describe` (7a, 7b); the prices route, the KV binding `PRICES` and the cron times in `server/` (7a); `boot.js`, the first stills and the list of modules in `index.html` (8a).
  - The rules `tuning-min`, `tuning-max` and `name-long` have no words: the operations never store such a value, and the document gives no sentence for them.
  - The cleaner's path for an old version cannot be reached while version 1 is the only one. The first upgrade step needs a test through `normaliseDesign`, and must read a document that has not been cleaned yet.
  - Section 4 says a control that opened on a difference changes ring A "until it is released (3.5)". Section 3.5 says when that is: the step is left, the button in its line is used, or a change is undone or redone. Build 3.5's rule in steps 5b and 6a.
  - To run the push check by hand from a tool call: `echo '{"tool_input":{"command":"git push origin main"}}' | node tools/check-push.mjs`.
  - `test/math.test.js` is the maths ban only and is guarded. Tests of the maths functions go in `test/core-math.test.js`. `core/math.js` holds only what Ringcreator uses; copy more from Vasecreator with a test when it is needed. `Math.hypot` is not exact either: the core uses `Math.sqrt`. `render/` is free to use `Math`.
  - `render/` imports three.js by its path, `../vendor/three-r188/three.module.js`. The content security policy in `_headers` forbids inline scripts and `style` attributes in markup: set styles from code or in `app.css`. It does not reach `/api/prices`.
  - `test/publish.test.js` fails on any committed file outside the app's folders that `.assetsignore` does not name. A new root file needs a line in its `APP_FILES`.
  - This machine has `core.autocrlf` on; `.gitattributes` keeps every text file on line feeds.
- Waiting for the owner:
  - **Cloudflare (D104).** The owner was told at the end of step 4a that it is time to connect Cloudflare, with the steps of section 19. Until that is done, a push changes nothing a visitor can see. Once it is, ask for the workers.dev address and open the stage there.
  - **Q51 · Fine-tuning and the thickness.** Section 3.3 says every change of shape or width makes the thickness follow; the table of section 15 gives that to `setProfile` and `setWidth` only. It shows on Slim, Flat and Bold, which sit 0.1 mm under their suggestion with the following on: should moving a fine-tuning slider there leave the thickness (as built, after the table), or set it to the suggestion? Recommended: leave it. Not answered yet: asked in the sessions of steps 2, 3 and 4a.

## For the M1 review

Kept up during the build, so that the review does not depend on memory.

### Starting values changed

| Value | File | Was | Is | Why |
|---|---|---|---|---|

### Strings added

Section 13 gives every other string; these it does not give. They are written in its voice, or put together from its own words.

| Key | English | Dutch | Where it shows |
|---|---|---|---|
| `metal.gold-yellow-18k.sheet` | Yellow gold, 18 karat (750) | Geelgoud, 18 karaat (750) | the sheet, Metal row; section 13 gives 14 karat only |
| `metal.gold-white-18k.sheet` | White gold, 18 karat (750), palladium alloy, rhodium-plated | Witgoud, 18 karaat (750), palladiumlegering, gerhodineerd | the same |
| `metal.gold-rose-18k.sheet` | Rose gold, 18 karat (750) | Roségoud, 18 karaat (750) | the same |
| `month.1` … `month.12` | January … December | januari … december | every date |
| `system.eu.name`, `system.us.name`, `system.uk.name` | EU · US · UK | EU · US · UK | the list of size systems (`system.nl.name` is the document's "Dutch") |
| `counted.pd.name` | Palladium | Palladium | the price line, where palladium starts it |
| `property.width` … `property.tuning` | width · thickness · shape · metal · finish · size · name · fine-tuning | breedte · dikte · vorm · metaal · afwerking · maat · naam · verfijning | the rail ("width differs") and the undo line; the words are the document's, as separate keys |
| `ring.a.short`, `ring.b.short` | A · B | A · B | the rail: "B differs" |
| `price.explain.plural` | What {counted} in your rings are worth today, with 21 % VAT. A jeweller's price is higher: it also covers making the rings. | Wat {counted} in jullie ringen vandaag waard zijn, met 21 % btw. De prijs bij een juwelier is hoger: daar zit ook het maken van de ringen in. | the price details with white gold; the document gives the first sentence, the second is that of the gold |
| `price.explain.plural.one` | What {counted} in your ring are worth today, with 21 % VAT. A jeweller's price is higher: it also covers making the ring. | Wat {counted} in je ring vandaag waard zijn, met 21 % btw. De prijs bij een juwelier is hoger: daar zit ook het maken van de ring in. | the same, with one ring |
| `size.real.text.one` | True size on this screen. Hold your own ring, or a finger, next to it. | Ware grootte op dit scherm. Houd je eigen ring, of een vinger, ernaast. | Real size with one ring ("next to them" needs two) |
| `each.still.sliders` | These sliders still change {other} only. | Deze schuifregelaars veranderen nog steeds alleen {other}. | Shape with fine-tuning open, once ring A has ring B's shape; the document gives the cards' sentence |
| `line.reader.thickness` | {thickness} mm thick | {thickness} mm dik | the screen-reader sentence, where ring B has its own thickness |
| `line.undo.tuning.ring` | Undone: fine-tuning of {ring} is back | Ongedaan gemaakt: verfijning van {ring} is terug | undo of one ring's fine-tuning; after "width of ring B" |
| `line.redo.tuning.ring` | Redone: fine-tuning of {ring} | Opnieuw gedaan: verfijning van {ring} | redo of the same |

### Differs from the design document

- **Build order** (section 22): see "Where the plan differs from section 22" above.
- **`.assetsignore`** (section 19) also names `.claude/`, `.gitignore` and `.gitattributes`: they are not the app either.
- **`_headers`** (section 19) sets the policy the section describes, and adds `base-uri 'none'`, `form-action 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`. Caching: only `vendor/` gets a header (a year); the rest uses Cloudflare's default, which re-checks on each visit.
- **three.js** (ARCHITECTURE.md) is imported by its path in `vendor/three-r188/`, not by the name `three`, because the content security policy leaves no room for an import map.
- **The maths tests** are two files: `test/math.test.js` is the ban, `test/core-math.test.js` tests the functions.
- **Where the document can be read two ways** (sections 5, 14 and 15), the core took these readings. The spec-check of step 2 named each; none changes a number.
  - *A missing fine-tuning value* gets the Classic pair's value, moved into the range of the shape it belongs to, as section 14 says literally. A flat band without an edge value therefore gets 0.6, not flat's standard 0.2. The other reading is the shape's own standard value. It only shows in a link that was written by hand.
  - *An unknown shape* becomes the court, and the proportions that came with it are kept, within the court's ranges.
  - *"There is no ring"* means the list of rings is missing or empty. A list that holds something that is not a ring opens with a default ring and a correction.
  - *A size without a diameter, or without a known way of measuring,* becomes the average of that ring, not measured.
  - *An empty name is no name.* The normal form needs that, or one design could be written down in two ways; the document does not say it.
  - *A number halfway between two steps goes up,* read as a decimal (0.145 becomes 0.15). Section 14 says "rounded to its step" without naming the tie.
  - *Fine-tuning does not make the thickness follow:* see Q51 in the Handover.
  - *Minus and plus on a ring size* (section 5 says only "with − and +") step from the size the system shows, so one press changes the number on screen by one size. EU steps by 1, US by a quarter, UK by a letter step, Dutch by 0.25 mm. Over Z½ the plus leaves a UK size as it is.
  - *A Dutch size* is written with one decimal, or two where the second is not a zero, like the millimetres: "18,0", "17,25".
  - *An operation tells* when it moves a value to an end of its range, cuts a name, or moves a size that is not measured onto an average size. Putting a typed 4.26 mm on 4.3 mm is not told.
  - *An operation given something it cannot read* (a width that is no number, a metal that does not exist) stops with an error instead of a note: that is a mistake in the code that called it, not a value that cannot be made.
- **Where section 13 can be read two ways, or gives no example**, the words took these readings (build step 3).
  - *Ring B with a name, on Done and for screen readers,* reads "Robin's ring: 5.0 mm wide" / "De ring van Robin: 5,0 mm breed", as section 13 writes the same line in an open row ("Sam's ring: 4.0 mm wide"). The other reading is the label, "Robin: 5.0 mm wide".
  - *The line about a ring's own value* is two keys, what the ring has and what the control changes ("This slider changes ring A."), so that every control gets its own second sentence. Section 13 gives no second sentence after a thickness or a fine-tuning of its own; the keys allow one.
  - *A shape in the undo line* is its plain name as on its card: "Undone: shape of ring B back to Flat". *A metal* is "yellow gold, 14 karat"; *a size* is in millimetres, "20.0 mm", whatever size system is chosen.
  - *The undo line names a ring* for a size and a name always, and for the rest when the step was one ring's (the open row of Each ring, or a shared control that changes ring A only). With one ring that reads "size of the ring".
  - *Undoing a change of name* names the ring as the design it went back to names it: "the name of Robin's ring is as it was".
  - *In the link dialog* a line of a card is blue when it shows something else in the two designs. A fine-tuning counts where a ring has the same shape in both with other proportions. Sizes differ also when only the way of measuring does. Sizes and names are compared for the rings both designs have; a ring that one design lacks is "number of rings". Two designs that differ only in whether the thickness follows show no difference at all.
  - *A date* is written from the first ten characters of the prices' own time stamp, which is in UTC: no time zone moves the day.
- **The numbers of the outline and the mesh** (section 16) are in `library/rules.json`: `edge` (the 45 % and the 0.02 mm), `ridge` (the 0.02 mm), `outline` (the points per part, at rest and while dragging) and `mesh` (360 and 192 steps). `library/profiles.json` says which shape has a ridge for an outside. The document names them as numbers of the construction, without a file. A change to any of them moves the STL hashes.
- **`library/prices.json`** holds the example prices of section 19 (gold 109.47, silver 1.284, platinum 39.98, palladium 27.79 euro per gram, dated 21 December 2026) until `tools/refresh-prices` exists in step 7a.
- **`library/rules.json`** has the steps of the document (0.1 mm, 0.01) for the cleaner and the operations. `core/suggest.js` and `core/sizes.js` work in tenths and hundredths by construction, as section 15 asks, so a changed step there would need code.
- **The schema** (section 14) gives structure, ranges and ids, with one alternative per shape. It cannot express the whole normal form (an own value never equal to the base, for one), and says so in its description.
- **The Node version** is 26, the active long-term-support release on 21 December 2026. CI reads it from `engines` in `package.json`.

- **Inter** (sections 10 and 20). `vendor/inter-4.1/` is named after the current release in the rsms/inter repository, v4.1. Its four files are the subsets Google Fonts makes of that Inter, with the weight as the one axis: upright Latin (48 KB), upright Latin Extended (85 KB), italic Latin (52 KB) and italic Latin Extended (92 KB). The files give their own version as 4.001. The release's own variable file holds every script and is several times the 80 KB that section 12 gives the fonts, and this machine has no tool to cut it down. A browser fetches the Latin file only; Latin Extended when a name needs it, and the italics when the jeweller's term first shows.
- **Where section 17 can be read two ways, or gives no number**, the stage took these readings (build step 4a).
  - *"2.4 mm between them"* is the gap between the rings as they stand, turned: between the points of the two outlines that reach furthest towards each other. One ring alone stands in the middle, turned as ring A.
  - *"The box round the rings and their shadows, times the margin"* is that box made larger about its own middle. The camera looks at that middle.
  - *A card's size* is width × height, and a card faces the point (0, 1.5, 0) with its top up.
  - *A shadow patch's two sizes* are its whole length and breadth, not half of them.
  - *The warm tint below the horizon* starts at the stop under the horizon: the horizon itself (0.6) is not tinted, so the colour comes in gradually.
  - *The frames at rest* are blended by drawing each on the canvas and adding it up in a half-float picture, so every frame is tone-mapped and multisampled like a moving one. Where a browser has no such picture, the picture at rest is one frame.
  - *"It is back at rest"*: the pixel ratio is back the moment a drag is let go; no number waits in between. A ratio that was lowered because frames were slow is kept for the next drag.
  - *A frame that took over 250 ms* is not counted as slow: it is a pause, a tab that was hidden. The document gives no such number; it is `quality.slow.pause` in `library/scene.json`.
  - *The motion numbers of section 9* (0.4 s, 1.5 s, the angles, the zoom, the idle sway) and the 5 s wait after a lost context are in `library/scene.json` under `motion`, beside the numbers of section 17.
- **The layouts** are named `laptop` (side by side) and `phone` (stacked) in the data and the code. The rule of section 2 is written once, in `app.css`, as the custom property `--layout`; `main.js` reads it.
- **The bare page** of step 4a shows the logo, the name and the stage. The stage stands where the frame will leave it room: from 540 px on a laptop (356 px in the compact form) under a top bar of 56 px, and between a top bar of 48 px and a bottom bar of 64 px on a phone. The backdrop is the mockup's: one gradient behind the whole page. Step 5a builds the real frame.
- **The Worker** (section 19) answers 404 under `/api/` until step 7a, and its settings hold no price store and no cron times until then (D104). So the price store is not made by the first deploy, but by the first one after step 7a. The settings also turn the traces off by name, and carry the compatibility date 1 December 2026.
- **The dev server** listens on port 8030, on both loopback addresses.

### Seen on the stage

Build step 4a compared the pair with the mockups `07-start-1-laptop` and `10-metal-1-laptop`. These are for the owner to judge at the review; none was changed.

- **Measured colours against the rich ones** (section 9). With the measured colours of `library/metals.json`, yellow gold is paler than in the mockups, and white gold and platinum are greyer and a little warmer. With the richer colours of the look-development renders put in for a moment (yellow 0.98, 0.74, 0.38), the picture matched the mockups closely in its highlights, its dark lines and its shadows: the tents, the tone mapping and the shadows give the approved look, and the difference is the colour alone.
- **Matte silver** stands out little from the backdrop: it is the palest metal on the palest finish.
- **One ring alone** fills the stage, far larger than a ring of the pair: the camera rule of section 17 fits whatever it shows.
- **The rings of the mockups** look a little thinner and a little less turned than the true 4 mm and 5 mm bands at 34°.
- **On a laptop** the pair is about a fifth larger on screen than in the mockup: the bare page's stage is 740 px wide and the mockup's 670 px. The real frame of step 5a decides.
- **The close-up tent** of section 17 (a brighter floor) is not built yet: step 4b shows whether the cut-open view needs it.

### Not done

### Speed (section 12)

| What | Budget | Measured | How |
|---|---|---|---|
| The live stage, without a first still yet | picture within 1.2 s; 3D within 1 s from cache | on the build machine, not the Pixel 6: first picture after 0.16 s and the picture at rest after 0.20 s from cache; about 1.0 s on a first start | headless Chrome on a laptop with an RTX 3070, a script on `tools/chrome.mjs`, 21 December 2026 (build step 4a) |
