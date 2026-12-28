---
name: verify
description: Start Ringcreator, drive it in Chrome and look at the result. Run before every push that changes what a visitor sees, and whenever a change to the stage, the page or the styles needs proof. The tests do not cover the screens; this does.
---

# Verify: look at the real app

`npm test` proves the core. It does not open a browser. This skill does, in the installed Chrome, headless, on this machine's own graphics card. No packages are needed.

## The fast way (about 2 seconds a picture pair, 25 seconds for all)

```
node tools/screenshots.mjs --only <part of a shot's name>
```

- It starts its own server, opens every matching shot of `tools/shots.mjs` on a laptop (1280 × 800) and on the review phone (412 × 915 at 2.625), waits until the picture is at rest, and writes `<shot>-<layout>.png` to `.scratch/screenshots/`.
- Without `--only` it takes every shot. `--layout laptop` or `--layout phone` takes one layout. `--headed` shows the window. `--out <folder>` writes elsewhere.
- **Exit code 1 means it failed**: a shot threw, or a page reported a problem (an uncaught error, `console.error`, a file that did not load, a refused content security policy). The problems are printed. Exit code 0 with no pictures looked at is not a pass.
- Then **open the pictures with the Read tool and look at them**. Compare with the approved pictures in `docs/design/mockups/screens/`, and where they differ from the design document, the document wins.

Which shots to take:

| Changed | Take |
|---|---|
| anything a visitor sees | `--only pair-classic` at the least, on both layouts |
| the frame, the controls, Start, the words | `--only pair-classic`, `--only start-`, `--only step-`, `--only about` and `--only small-` (a phone held sideways, 320 px wide, just wide enough for side by side) |
| the tents, materials, tone, shadows, `library/scene.json`, `library/metals.json`, `library/finishes.json` | `--only metal-` (the pair in all eight metals, polished and matte) |
| the outline, the mesh, a starting design, the camera or the placing | `--only design-` and `--only one-ring` |
| `render/`, or the template of the Ring guide (`guide/`, `tools/guide/pages.mjs`, `tools/guide/drawn.mjs`, `docs/guide/guide.json`) | also `node tools/guide.mjs shots <id>` for each live article: `node tools/guide.mjs status` names them, and its pictures go to `.scratch/guide/shots/<id>/` |
| before a push | all of them, in six runs side by side: `node tools/screenshots.mjs --part 1/6` to `--part 6/6` |

To see many at once, make a contact sheet (ImageMagick is installed):

```
magick montage .scratch/screenshots/metal-*-laptop.png -tile 4x -geometry 640x400+4+4 .scratch/screenshots/sheet-metals.png
```

Two things in `index.html` are made, and `npm test` says when they are out of date:

- the list of modules, after a module was added or an import changed: `npm run preload`;
- the two first stills in `ui/stills/`, after a change to the Classic pair, the stage or the camera: `node tools/stills.mjs`. Look at both files afterwards.

## A new state needs a new shot

Add an entry to `SHOTS` in `tools/shots.mjs`: a `name`, and `prepare`, the body of an async function that runs in the page once the app is ready, with `app` in scope. The page's handle is the export of `main.js`:

- `app.ready`: resolves when the stage has drawn its first picture.
- `app.library`, `app.store.design()`, `app.store.commit(name, args)`: the data, the design on show, and changing it as the interface does.
- `app.model`: what the interface does: `next()`, `goTo(step)`, `toggleTag(tag)`, `toggleCut()`, `undo()`, `startAgain()`, `setLanguage(language)`.
- `app.stage.whenStill()`: resolves when every mesh is in and the picture at rest is finished. The screenshot script awaits it after `prepare`.

A shot is in English unless it has `language: 'nl'`, and `layouts` gives it windows of its own, `query` adds to the address, and `still: false` is for a page without the stage. The failure states are `--only fail-`; `?speed` in the address shows how fast the app is on that device.

A design changes only through the named operations of `core/ops.js`; the helper `change([name, args], …)` in `tools/shots.mjs` commits them in the page. A path of the page's own modules inside such a script must not stand in a literal `import('…')`: the import rules read the tool's source and would take it for the tool's import. Keep the path in a constant, as both tools do.

## By hand

```
node tools/serve.mjs          # http://localhost:8030/, the repository root with the headers of _headers
```

Start it in the background and stop it by its own task id when done. For a check the shots do not cover (timing, a sequence of actions, reading values from the page), write a short script in `.scratch/` on `tools/chrome.mjs`: `launchChrome()`, `browser.newPage({ width, height, deviceScaleFactor, mobile })`, `page.goto(url)`, `page.evaluate(text)`, `page.screenshot(path)`, `page.send(method, params)` for real keys, mouse and touch (`Input.dispatchKeyEvent` and the like), and `page.problems` and `page.logs` for what the page reported. Close the browser in a `finally`.

## The site as Cloudflare serves it

Only when `server/`, `_headers` or `.assetsignore` changed. Nothing is deployed and no account is needed.

```
cd server
WRANGLER_SEND_METRICS=false npx --yes wrangler@4 deploy --dry-run      # the settings are accepted
WRANGLER_SEND_METRICS=false npx --yes wrangler@4 dev --port 8791 --ip 127.0.0.1
```

With `dev` running, ask for the app's files (200, with the content security policy), for `/api/prices`, and for files that must stay off the site (`/server/worker.js`, `/docs/brief.md`, `/package.json`, `/CLAUDE.md`: all 404). Stop wrangler by its process id, and remove `server/.wrangler/` and `server/node_modules/` afterwards.

## What counts as verified

- The exit code is 0 and no problem was printed.
- The pictures were opened and looked at, on both layouts, and they show what the change was meant to show.
- Anything that looks off against the mockups or the design document is repaired, or written down in `docs/build-plan.md` under "For the M1 review".

Say in the report which shots were taken and what was seen. A push that changes what a visitor sees waits for this.
