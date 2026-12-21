# M1 build plan

Written by the first build session and approved by the owner on 21 December 2026. Every session reads the Handover first, and rewrites it when its build step ends.

## Build steps

Steps 4 to 8 are each split in two, so M1 takes 13 sessions. One row is one session.

| Build step | Session ends | Files | Tests that prove it | Handed to sub-agents (model) | Status |
|---|---|---|---|---|---|
| 1 Skeleton | the owner's documents committed alone, then the skeleton, pushed, with this plan saved | the set-up files of `docs/build-prompt.md`; `package.json`, `.gitignore`, `.gitattributes`, `.assetsignore`, `_headers`, `ARCHITECTURE.md`, `core/math.js`, `.github/workflows/ci.yml` | `architecture.test.js` (import rules, no cycles), `math.test.js` (the maths ban), `core-math.test.js` (sine, cosine, arctangent against exact values), `publish.test.js` (only the app is published); CI holds 90 % line coverage of `core/` | none | done, 21 December 2026 |
| 2 Core: document, cleaner, operations, rules, suggestions, sizes, price | spec-check on sections 14, 15, 5 and 7 done, and what is real repaired | `core/fields`, `design`, `migrate`, `ops`, `rules`, `suggest`, `sizes`, `price`; every `library/` file except `scene.json`; `tools/build-schema.mjs` and `npm run schema` | the Classic pair byte for byte; every operation and its normal form; the following rules of section 15; the cleaner with seeded random input; the upgrade example; the rules; suggestions and ranges; sizes both ways; the price and its rounding; valid library files; an up-to-date schema | `sizes` first as the trial hand-out, then `price` and `suggest`: builder (Sonnet). The document, cleaner and operations stay with the session. spec-check (Opus) at the end | |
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
- `server/` starts in 4a with the files only, so the owner can open the stage on the Pixel 6 early (D104). The prices route, KV and the cron times follow in 7a.

## Handover

Rewritten at the end of every session. The next session starts here.

- Done: build step 1, the skeleton. The owner's documents are in a commit of their own (5ebeabc). The set-up files, the rule tests, `core/math.js`, `_headers`, `.assetsignore` and CI are in 47f2def, pushed, and CI is green on GitHub. D104 is recorded in the design document.
- Next: build step 2, core: document, cleaner, operations, rules, suggestions, sizes, price. First action: write `test/design.test.js` with the text of the Classic pair from section 14, byte for byte, and see it fail. Then `core/fields.js` and `core/design.js`. Commit those before handing `sizes` to a builder as the trial hand-out.
- State: `npm test` gives 22 tests, 22 pass, 0 fail. The CI command (in `.github/workflows/ci.yml`) reports 100 % line coverage of `core/`, which holds `math.js` only.
- Watch out:
  - The `builder` and `spec-check` agents were created in session 1 and have not been used yet. The first hand-out in step 2 is also their first test.
  - To run the push check by hand from a tool call: `echo '{"tool_input":{"command":"git push origin main"}}' | node tools/check-push.mjs`. Without that input it stops with "the hook input could not be read", because stdin is no terminal there.
  - `core/math.js` holds only what Ringcreator uses: `PI`, `TAU`, `dsin`, `dcos`, `datan`, `datan2`, `radians`, `clamp`, `lerp`. Vasecreator's has more (`dexp`, `derf`, `smoothstep`); copy one over with a test when it is needed.
  - `test/math.test.js` is the maths ban only and is guarded. Tests of the maths functions go in `test/core-math.test.js`, which is not.
  - `render/` imports three.js by its path, `../vendor/three-r188/three.module.js`, not as `three`: an import map would be an inline script, which the content security policy forbids. The import rule allows exactly that folder.
  - The content security policy in `_headers` also forbids inline scripts and `style` attributes in markup. Set styles from code (`element.style`) or in `app.css`. `_headers` does not reach `/api/prices`: the Worker sets its own headers.
  - `test/publish.test.js` fails on any committed file outside the app's folders that `.assetsignore` does not name. A new root file such as a favicon needs a line in its `APP_FILES`.
  - `package.json` has no `schema` script yet, though `CLAUDE.md` names it: step 2 adds it with `tools/build-schema.mjs`.
  - This machine has `core.autocrlf` on. `.gitattributes` keeps every text file on line feeds, so hashes and served bytes are the same here and in CI.
- Waiting for the owner: nothing. Q50 is answered (D104).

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
- **The Node version** is 26, the active long-term-support release on 21 December 2026. CI reads it from `engines` in `package.json`.

### Not done

### Speed (section 12)

| What | Budget | Measured | How |
|---|---|---|---|
