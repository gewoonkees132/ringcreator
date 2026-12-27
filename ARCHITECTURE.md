# Architecture

Keep this under 2,000 characters and true. The design is in `docs/design/ux-and-architecture.md`.

## Modules
Plain JavaScript ES modules. Each imports only what its line names.
- `core/`: the design document, operations, rules, suggestions, shape, mesh, grain, STL, weight, price, sizes; pure. Itself.
- `render/`: the three.js stage and every small picture. `core`, three.js.
- `store/`: undo, autosave, share link, price fetch. `core`.
- `worker/`: builds meshes, grain and STL files in Web Workers. `core`.
- `ui/`: steps, controls, sheets, drawings, words. `core`, `store`.
- `main.js`: wires the app. All of the above.
- `server/`: the Cloudflare Worker for `/api/prices`. `core`, `library/prices.json`.
- `guide/`: the pages of the Ring guide and their scenes. `core`, `render`, three.js.
- `tools/`: dev server, generators, screenshots. `core`, `server`, Node.
- `library/`, `i18n/`: data and words, loaded by `main.js` and passed in.

## Rules
- Imports follow the list above, with no cycles (`test/architecture.test.js`).
- `core/` gives the same bytes in every engine: it uses `core/math.js`, never `Math.sin`, `**` and the like (`test/math.test.js`).
- A design changes only through the operations in `core/ops.js`.
- No dependency, nothing from another site: three.js and Inter are in `vendor/`.
- STL bytes are pinned by hashes in `test/golden/`; rewrite them only for a change asked for.
- Made, never by hand: `library/design.schema.json` (`npm run schema`), `en/`, `nl/`, `guide/links.json` and `sitemap.xml` (`npm run guide`).
- CI keeps the coverage of `core/` at or above its floor.

## Decisions
- One JSON design document. Old versions are upgraded step by step; no step is ever removed.
- A pair is ring A's design as the base, plus ring B's own values.
- A ring is one closed grid, added points shared by its cells: watertight by construction. Test rings are many of them.
- Prices: the newest of the Worker's answer, the last one kept and the bundled file.
