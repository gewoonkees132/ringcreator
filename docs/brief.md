# Ringcreator brief

Decisions from the scoping session of 2026-12-21. These are settled: reopen one only with the owner. They say *what* the app does. The brainstorm in [`brainstorm-prompt.md`](brainstorm-prompt.md) decides *how* it looks, feels and is built, and numbers its own decisions from D40.

## What it is

A free web app where a couple designs their pair of traditional wedding bands in a 3D scene. They know nothing about rings, and they leave with a spec sheet for a jeweller and a solid STL file for each ring.

It is a sister project of [Vasecreator](https://github.com/gewoonkees132/Vasecreator) ([vasecreator.com](https://vasecreator.com)), by the same owner: the same stack and rules, with v1's small scope and v2's step rail.

## Product

- **D1 Audience.** Couples designing their own wedding bands, with no prior knowledge of rings, profiles or metals.
- **D2 Outcome.** A spec sheet the couple takes to a jeweller, and one solid STL file per ring.
- **D3 Free and open.** GPL-3.0, public repository, no accounts, no paywall, nothing held back from export.
- **D4 One metal per ring.** The choices are yellow gold, white gold, rose gold, platinum and silver. No stones, and no two-tone within one ring. The two rings of a pair may differ (D9).
- **D5 Traditional.** Profiles are fixed types with parameters: flat, court, D-shape, flat-court, half-round and knife-edge. Their parameters include doming, edge rounding and comfort fit. There is no free profile editing.

## Flow

- **D6 Steps.** A step rail, like Vasecreator v2. On a first visit the user moves forward with Next; after that, any step on the rail can be clicked at any time.
  1. **Start.** One ring or a pair (pair is the default). Choose a starting design or a plain band.
  2. **Profile.** Shared by both rings.
  3. **Dimensions.** Width and thickness, shared.
  4. **Metal.** Shared.
  5. **Details.** Shared (D13).
  6. **Each ring.** Switch between ring A and ring B to set each ring's size and overrides (D9).
  7. **Done.** Spec sheet, share link and STL.
- **D7 Look filter.** For people who know nothing about rings. There are two tag groups:
  - **Look:** Classic, Vintage, Modern, Minimal.
  - **Feel:** Slim, Comfortable, Substantial.

  Both groups are multi-select chips. They filter the starting designs in step 1 and carry over to narrow the profile cards in step 2. Each card is a small render made by the app's own 3D engine. Its text gives the plain-language description first and the jeweller's term second, for example "Rounded inside and out, the most comfortable to wear · *court*". The tags are data in the library JSON.
- **D8 Guidance.**
  - The profile suggests a width and a thickness.
  - The metal sets the minimum thickness (silver is soft, so it needs more).
  - The ring size suggests a width.

  A suggestion pre-fills the value and highlights a recommended range on the slider, but never locks it. A value that can't be made is blocked; an unusual value gets a warning.
- **D9 Pair model.** A pair is a shared base plus per-ring overrides.
  - In step 6 any property can differ per ring, metal included.
  - Each property shows a mark saying whether it is still linked to the other ring, and "match the other ring" re-links it.
  - Editing steps 2–5 later changes both rings, except properties a ring has overridden.
  - A single ring is the same model with one ring.
- **D10 Ring size.** The user picks "unknown" or "measure".
  - **Unknown** designs at an average size, and the spec sheet says "size to be measured by the jeweller". The flow never blocks on size.
  - **Measure** offers three methods:
    - (a) measure the inside of a ring you own with a ruler;
    - (b) a printable paper strip;
    - (c) hold a ring against the screen after calibrating the screen with a bank card (ID-1 format, 85.60 × 53.98 mm).

  The size is stored internally as inner diameter in mm. It is shown in the Dutch, EU-circumference, US or UK system, switchable next to the value and remembered. Before relying on the conversion tables, verify them against ISO 8653 and Dutch jewellers' practice (Dutch sizes are usually the inner diameter in mm).

## Price

- **D11 Indicative retail price.**
  - Shown as one rough figure per ring and for the pair, in EUR: "≈ €…, indicative, excluding workmanship", without a breakdown.
  - Formula: `weight × purity × spot price per gram × (1 + margin) × 1.21` (Dutch VAT), rounded.
  - The margin and VAT live in a config file. There is no casting loss, and working hours are not priced.
- **D12 Price source.**
  - A small Cloudflare Worker serves `/api/prices`. It holds the provider's API key as a secret, caches prices for a day, and falls back to a bundled price shown with its date.
  - Every provider found that covers gold, platinum and silver in EUR needs a key: MetalpriceAPI, GoldAPI.io, API Ninjas and MetalCharts. Choose one at build time, on its current free-tier terms.

## Details

- **D13 Catalogue.**
  - **Milgrain:** rows of tiny beads along one or both edges, or next to a groove.
  - **Grooves:** straight, diagonal or wavy.
  - **Edge treatments:** bevel, step or chamfer.
  - **Procedural relief:** 3–4 repeating motifs, such as wave, rope or twist, leaf vine, scallop or Greek key.
  - **Finishes:** polished, satin or matte, brushed, sandblasted, hammered.
  - **Relief from an uploaded image.**
  - **Faceting:** diamond-cut surfaces that catch the light without stones.
- **D14 Geometry or render.** Milgrain, grooves, edges, relief, faceting and hammered texture are real geometry in the STL. Polished, satin, brushed and sandblasted appear only in the render and on the spec sheet.
- **D15 No engraving** for now.

## Scene and look

- **D16 The look is top priority.**
  - **Style:** a light studio scene with a soft backdrop, jewellery-catalogue lighting and a soft contact shadow.
  - **Rendering:** physically based metal materials, reflections from a bundled CC0 studio HDRI, AgX tone mapping and anti-aliasing. Mesh resolution is high enough for milgrain to read as beads.
  - **On phones:** render cheaper while the user drags, and at full quality once still.
- **D17 Scene contents.**
  - Steps 2–5 show both rings side by side; step 6 centres the selected ring.
  - A cross-section toggle cuts the ring open so the profile and comfort fit are visible.
  - No hand or finger model.
- **D18 Interface.** Quiet, with plenty of whitespace and the Inter font, so the rings are the brightest thing on screen. It works on desktop and on an Android phone with touch.
- **D19 Languages.** English and Dutch from the start, with a switch in the top bar. All text lives in one file per language.

## Output

- **D20 Spec sheet.** A printable page, printed to PDF by the browser, in the current UI language. It holds:
  - a front and a side render;
  - a cross-section drawing with dimensions;
  - for each ring: size in every system, width, thickness, profile, metal, details, estimated weight in grams and the indicative price.
- **D21 STL.** One watertight binary STL per ring, in mm, ready for wax printing and casting. No shrinkage compensation and no sprues.
- **D22 Editor basics.**
  - Undo and redo.
  - A share link with the whole design in the URL.
  - Autosave of the last design in the browser.
  - No library of saved designs.

## Architecture

- **D23 Vasecreator's rules.**
  - Plain JavaScript ES modules, with no build step and no framework.
  - three.js and fonts are bundled in `vendor/`, and there are no runtime dependencies.
  - The browser loads only from its own site; `/api/prices` (D12) is on that site.
- **D24 One design document.**
  - A design is one JSON document with a schema generated from code.
  - All geometry is computed from it in a pure `core/`.
  - The same design always gives the same bytes.
- **D25 Named operations.**
  - Every change goes through a named operation in `core/`, such as `setProfile`, `setWidth`, `addDetail`, `overrideRing` or `linkRing`.
  - The UI calls these operations, and a future MCP server for AI co-design will call the same ones. That makes the app ready for co-design, but co-design itself is not built.
- **D26 Library data.** Profiles, tags, starting designs, metals (density, purity, colour) and size tables are JSON files in `library/`.
- **D27 Hosting.** Cloudflare Workers with static assets, plus the price Worker. The domain is still to be decided.

## Milestones

- **D28 Three milestones,** each ending in a working app.
  - **M1, the plain band:** everything above except details. Look filter, profiles, dimensions, metal, pair and overrides, ring size with every method, studio scene, cross-section, price Worker, spec sheet, STL, English and Dutch, undo, share link, autosave. The starting designs are plain bands.
  - **M2, details:** milgrain, grooves, edges, finishes and procedural relief. Also about 8 final starting designs, together covering every Look and Feel tag, for the owner to review.
  - **M3:** relief from an uploaded image, and faceting.
- **D29 Review between milestones.** After each milestone the build session stops and shows screenshots of every step on desktop and on a phone. It continues only on the owner's approval.

## Working rules

- **D30 Tests.** `node --test` covers `core/`:
  - the STL is watertight;
  - dimensions are in mm and correct;
  - weights are right;
  - the same design gives the same bytes.

  The UI is checked in a real browser at the end of each milestone.
- **D31 Commits.** Plain commit messages. No AI attribution anywhere: no `Co-Authored-By` trailers and no "Generated with" lines.

## Out of scope for now

Stones, two-tone rings, engraving, free profile editing, a hand model, building AI co-design, a saved-designs library, pricing workmanship, accounts.

## Still open

- **Margin %** for D11: the owner fills it in. Until then the config holds 0%.
- **Gold purity:** 14k, 18k or both. This wasn't settled in scoping.
- **Price provider** for D12: chosen at build time.
- **Domain.**
- **Size tables:** verify Dutch practice against ISO 8653 (D10).
- **Image relief** (D13): what images are accepted, and how they map onto the band.
