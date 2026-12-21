# M1 build plan

Written by the first build session and approved by the owner on 21 December 2026. Every session reads the Handover first, and rewrites it when its build step ends.

## Build steps

Steps 4 to 8 are each split in two, so M1 takes 13 sessions. One row is one session.

| Build step | Session ends | Files | Tests that prove it | Handed to sub-agents (model) | Status |
|---|---|---|---|---|---|
| 1 Skeleton | the owner's documents committed alone, then the skeleton, pushed, with this plan saved | the set-up files of `docs/build-prompt.md`; `package.json`, `.gitignore`, `.gitattributes`, `.assetsignore`, `_headers`, `ARCHITECTURE.md`, `core/math.js`, `.github/workflows/ci.yml` | `architecture.test.js` (import rules, no cycles), `math.test.js` (the maths ban), `core-math.test.js` (sine, cosine, arctangent against exact values), `publish.test.js` (only the app is published); CI holds 90 % line coverage of `core/` | none | done, 21 December 2026 |
| 2 Core: document, cleaner, operations, rules, suggestions, sizes, price | spec-check on sections 14, 15, 5 and 7 done, and what is real repaired | `core/fields`, `design`, `migrate`, `ops`, `rules`, `suggest`, `sizes`, `price`; every `library/` file except `scene.json`; `tools/build-schema.mjs` and `npm run schema` | the Classic pair byte for byte; every operation and its normal form; the following rules of section 15; the cleaner with seeded random input; the upgrade example; the rules; suggestions and ranges; sizes both ways; the price and its rounding; valid library files; an up-to-date schema | `sizes` first as the trial hand-out, then `price` and `suggest`: builder (Sonnet). The document, cleaner and operations stay with the session. spec-check (Opus) at the end | done, 21 December 2026 |
| 3 Core: outline, mesh, 3D file, and the words | hashes pinned in one go with the owner's yes; spec-check on section 16 done and repaired | `core/profile`, `band`, `measure`, `stl`, `describe`, `diff`; `i18n/en.json` and `nl.json` complete from section 13; `test/golden/stl-hashes.json` | the solid and file tests of section 20; the eight reference volume pairs; the flat band against the formula; equal keys in both languages and words for every id; the patterns of section 13's last table | the STL writer and the transcription of section 13: builder (Sonnet); `describe`: builder (Opus); `diff`: builder (Sonnet). The outline and the mesh stay with the session. spec-check (Opus) at the end | |
| 4a Render: the pair | the pair in every metal and both finishes compared with the mockups and corrected; `server/` serves the files; the owner is told it is time to connect Cloudflare (D104) | `vendor/three-r188/` (byte sizes checked against section 12), `vendor/inter-<version>/`, `worker/engine` and `client`, `render/stage`, `tent`, `materials`, `shadows`, `views`, `quality`, `library/scene.json`, a bare `index.html`, `main.js` and `app.css`, `tools/serve.mjs`, `tools/screenshots.mjs`, the `verify` skill, `server/worker.js` and `wrangler.jsonc` (files only) | the worker engine in Node; `scene.json` valid; the import rules | the worker client and engine, and the Chrome screenshot driver: builder (Sonnet). The look stays with the session | |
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
- `server/` starts in 4a with the files only, so the owner can open the stage on the Pixel 6 early (D104). The prices route, KV and the cron times follow in 7a.

## Handover

Rewritten at the end of every session. The next session starts here.

- Done: build steps 1 and 2. Step 2 is the core without geometry: `core/library`, `fields`, `design` (normal form and the cleaner), `migrate`, `ops` (the fourteen operations), `rules`, `suggest`, `sizes`, `price`; every `library/` file except `scene.json`; `npm run schema`. Pushed, CI green. The spec-check of sections 14, 15, 5 and 7 is done and what was real is repaired (e8bbdae).
- Next: build step 3, core: outline, mesh, 3D file, and the words. First action: write `test/profile.test.js` from section 14 ("Resolving a shape") and section 16 ("The outline, exactly"), with the eight reference volume pairs of section 20 as the target, and see it fail. Then `core/profile.js`, `band.js`, `measure.js`. Commit before handing the STL writer and the transcription of section 13 to builders.
- State: `npm test` gives 208 tests, 208 pass, 0 fail. The CI command reports 99 % line coverage of `core/`.
- What step 3 builds on:
  - The library is one object, a key per file (`core/library.js` names them). Tests get it with `loadLibrary()` from `test/helpers/library.js`; `copyOf` gives a copy to tune.
  - `applyOperation(design, name, args, library)` returns `{ design, notes }`. Arguments go by name (`{ width: 4.5 }`); a ring is 0 (A) or 1 (B). An unchanged design comes back as the very same object. A design is frozen.
  - `normaliseDesign(input, library)` and `readDesign(text, library)` return `{ status: 'damaged' | 'newer' }` or `{ status: 'ok', design, notes }`; `isCorrected(result)` says whether the visitor is told. `ringDesign(design, index)` is what one ring shows. `startingDesignOf(design, library)` is the card that shows as chosen.
  - `checkDesign` gives findings by code; `OPERATIONS` is the list as data. The words for both come in step 3 (`i18n/`), keyed by those codes.
  - `weightOf(volume, metalId, library)` in `core/price.js` takes mm³: `core/measure.js` only has to give the volume. An end-to-end check for step 3: a court of 5.0 × 1.7 mm at 20.0 mm in yellow gold of 14 karat is ≈ €490, and the pair with the Classic ring A ≈ €840 (sections 3.5 and 13), at gold €109.47 per gram.
- Watch out:
  - A shell command over a few thousand characters is refused on this machine. Write files with the Write tool, not with a heredoc.
  - The builders work as intended. A brief that worked: the goal and what is built on it; the lines of the design document to read; the two files it may create; the exported functions as a contract; the document's own examples as test cases; "report, do not choose". Each came back in under two minutes with a branch `worktree-agent-…`. Take the files with `git checkout <branch> -- <files>`, check and commit them, then `git worktree remove .claude/worktrees/<name>` and `git branch -D <branch>`.
  - Both of my own mistakes in step 2 were in the briefs and tests I wrote, not in what came back: a test whose example could not tell two readings apart. Pick examples for which the readings differ.
  - `library/profiles.json` does not yet say how a shape's outside is built. The knife-edge's ridge needs that in step 3: add it as data, with `test/library.test.js`.
  - Still to add where they are used: the numbers of the screen, ruler and print ways of measuring in `sizes.json` (6b); the age of prices and choosing the newest set (7a); sorting cards by chips (5a); writing millimetres with one or two decimals (step 3, `describe`).
  - The cleaner's path for an old version cannot be reached while version 1 is the only one. The first upgrade step needs a test through `normaliseDesign`, and must read a document that has not been cleaned yet.
  - Section 4 says a control that opened on a difference changes ring A "until it is released (3.5)". Section 3.5 says when that is: the step is left, the button in its line is used, or a change is undone or redone. Build 3.5's rule in steps 5b and 6a.
  - To run the push check by hand from a tool call: `echo '{"tool_input":{"command":"git push origin main"}}' | node tools/check-push.mjs`.
  - `test/math.test.js` is the maths ban only and is guarded. Tests of the maths functions go in `test/core-math.test.js`. `core/math.js` holds only what Ringcreator uses; copy more from Vasecreator with a test when it is needed.
  - `render/` imports three.js by its path, `../vendor/three-r188/three.module.js`. The content security policy in `_headers` forbids inline scripts and `style` attributes in markup, and does not reach `/api/prices`.
  - `test/publish.test.js` fails on any committed file outside the app's folders that `.assetsignore` does not name. A new root file needs a line in its `APP_FILES`.
  - This machine has `core.autocrlf` on; `.gitattributes` keeps every text file on line feeds.
- Waiting for the owner:
  - **Q51 · Fine-tuning and the thickness.** Section 3.3 says every change of shape or width makes the thickness follow; the table of section 15 gives that to `setProfile` and `setWidth` only. It shows on Slim, Flat and Bold, which sit 0.1 mm under their suggestion with the following on: should moving a fine-tuning slider there leave the thickness (as built, after the table), or set it to the suggestion? Recommended: leave it. Not answered yet.

## For the M1 review

Kept up during the build, so that the review does not depend on memory.

### Starting values changed

| Value | File | Was | Is | Why |
|---|---|---|---|---|

### Strings added

| Key | English | Dutch | Where it shows |
|---|---|---|---|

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
- **`library/prices.json`** holds the example prices of section 19 (gold 109.47, silver 1.284, platinum 39.98, palladium 27.79 euro per gram, dated 21 December 2026) until `tools/refresh-prices` exists in step 7a.
- **`library/rules.json`** has the steps of the document (0.1 mm, 0.01) for the cleaner and the operations. `core/suggest.js` and `core/sizes.js` work in tenths and hundredths by construction, as section 15 asks, so a changed step there would need code.
- **The schema** (section 14) gives structure, ranges and ids, with one alternative per shape. It cannot express the whole normal form (an own value never equal to the base, for one), and says so in its description.
- **The Node version** is 26, the active long-term-support release on 21 December 2026. CI reads it from `engines` in `package.json`.

### Not done

### Speed (section 12)

| What | Budget | Measured | How |
|---|---|---|---|
