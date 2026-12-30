# Ringcreator brief

Decisions from the scoping session of 2026-12-21. These are settled: reopen one only with the owner. They say *what* the app does. The brainstorm in [`brainstorm-prompt.md`](brainstorm-prompt.md) decides *how* it looks, feels and is built, and numbers its own decisions from D40. Its result is [`design/ux-and-architecture.md`](design/ux-and-architecture.md). Where one of those decisions changes something below, the change is marked with its number.

## What it is

A free web app where a couple designs their pair of traditional wedding bands in a 3D scene. They know nothing about rings, and they leave with a spec sheet for a jeweller and solid STL files of each ring (D117).

Beside the app the site has the **Ring guide** (*Ringengids*): short articles with sources, each answering one question about wedding rings and leading the reader into the app or on to another article (D158, D159). Its design is [`design/ring-guide.md`](design/ring-guide.md).

It is a sister project of [Vasecreator](https://github.com/gewoonkees132/Vasecreator) ([vasecreator.com](https://vasecreator.com)), by the same owner: the same stack and rules, with v1's small scope and v2's step rail.

## Product

- **D1 Audience.** Couples designing their own wedding bands, with no prior knowledge of rings, profiles or metals. The Ring guide is for people who search for a question and have never heard of Ringcreator; couples who are already designing come second there (D158).
- **D2 Outcome.** A spec sheet the couple takes to a jeweller, and solid STL files: one per ring in M1, three per ring from M2 (D117).
- **D3 Free and open.** GPL-3.0, public repository, no accounts, no paywall, nothing held back from export.
- **D4 One metal per ring.** The choices are yellow gold, white gold, rose gold, platinum and silver. No stones, and no two-tone within one ring. The two rings of a pair may differ (D9).
- **D5 Traditional.** Profiles are fixed types with parameters: flat, court, D-shape, flat-court, half-round and knife-edge. Their parameters include doming, edge rounding and comfort fit. There is no free profile editing.

## Flow

- **D6 Steps.** A step rail, like Vasecreator v2. On a first visit the user moves forward with Next; after that, any step on the rail can be clicked at any time.
  1. **Start.** One ring or a pair (pair is the default). Choose a starting design; in M1 all six are plain bands (D45), and in M2 five of the eight carry a detail (D120).
  2. **Shape.** The profile, shared by both rings. Named "Shape" on the rail (D42).
  3. **Width.** Width and thickness, shared. Named "Width" on the rail (D42).
  4. **Metal.** Shared. The finish is chosen here too (D76). From M2 a row **Details** takes the place of the finish: edges, middle and surface (D13), all optional (D107, D119). It is no step of its own.
  5. **Each ring.** Switch between ring A and ring B to set each ring's size and overrides (D9).
  6. **Done.** Spec sheet, share link and STL.
- **D7 Look filter.** For people who know nothing about rings. There are two tag groups:
  - **Look:** Classic, Vintage, Modern, Minimal.
  - **Feel:** Slim, Comfortable, Substantial.

  Both groups are multi-select chips. They sort the starting designs in step 1 and carry over to the profile cards in step 2: the cards that match come first and the others are dimmed, never hidden (D103). Each card is a small render made by the app's own 3D engine. Its text gives the plain-language description first and the jeweller's term second, for example "Rounded inside and out, the most comfortable to wear · *court*". The tags are data in the library JSON.
- **D8 Guidance.**
  - The profile and the width suggest a thickness. The thickness follows that suggestion until the user sets it by hand, or until the two rings differ in profile or width. The width never moves by itself (D77, D81).
  - One thickness rule holds for every metal: under 0.8 mm is blocked, and under 1.5 mm gets a warning (D56). For a ring with a raised edge the warning comes under 1.5 mm plus the depth of that edge: 1.8 mm at 0.35 mm deep (D213, D221).
  - The ring size suggests a width, as a suggestion only: nothing is filled in (D79).

  A suggestion highlights a recommended range on the slider and never locks a value; only the thickness is also filled in (D77, D79). A value that can't be made is blocked; an unusual value gets a warning.
- **D9 Pair model.** A pair is a shared base plus per-ring overrides.
  - On Each ring any property can differ per ring, metal included, and from M2 the details as one property (D119).
  - Each property shows a mark saying whether it is the same for both rings or different, and "match the other ring" makes it the same again. The mark follows the values; there is no hidden link (D84).
  - Editing Shape, Width or Metal later changes both rings. Where the rings differ in a property, the step changes ring A and ring B keeps its own value (D102).
  - A single ring is the same model with one ring.
- **D10 Ring size.** The user picks "unknown" or "measure", or types in a size they already know (D85).
  - **Unknown** designs at an average size (17.5 mm for ring A and 20.0 mm for ring B: D65), and the spec sheet says "size to be measured by the jeweller". The flow never blocks on size.
  - **Measure** offers three methods:
    - (a) measure the inside of a ring you own with a ruler;
    - (b) a printable sheet with circles for a ring you own and a paper strip for the finger; the sheet carries its own print check (D63, D86);
    - (c) hold a ring against the screen after calibrating the screen with a bank card (ID-1 format, 85.60 × 53.98 mm).

    Test rings to print in plastic follow in M2 (D64, D75), with a check ring that a 10 cent coin should drop through (D121).

  The size is stored internally as inner diameter in mm. It is shown in the Dutch, EU-circumference, US or UK system, switchable next to the value and remembered. The systems follow formulas: the Dutch size is the inner diameter in mm and the EU size the inner circumference; US and UK sizes are marked approximate. ISO 8653 was not bought (D62).

## Price

- **D11 Indicative metal value.** It is called "metal value", not a retail price (D57).
  - Shown as one rough figure for the pair, in EUR: "≈ €… metal value · without the goldsmith's work" (D57). The Each ring step shows the figure of the chosen ring. A tap shows the weight and value per ring and the metal price per gram with its date. The figure is never split into metal, margin and VAT (D94).
  - Formula: for each counted metal in the alloy, `weight × its share × its spot price per gram`; the sum `× (1 + margin) × 1.21` (Dutch VAT), rounded. Counted are gold, platinum, the palladium in white gold and the silver of a silver ring (D58).
  - The margin and VAT live in a config file. There is no casting loss, and working hours are not priced.
- **D12 Price source.**
  - A small Cloudflare Worker serves `/api/prices`. It refreshes the prices twice a day and keeps the last good answer (D60). The app falls back to a bundled price shown with its date.
  - The provider is gold-api.com, which needs no key, behind a small adapter. MetalCharts is the documented replacement (D59).

## Details

- **D13 Catalogue.** Three places on the band, each starting plain (D107). Every choice is an option to discuss with the jeweller (D118).
  - **Edges,** always both: beads (milgrain), a bevel or a step (D113). A step is lowered or raised (D211). Both are cut into the plain band: for a raised edge the middle is cut lower (D212).
  - **Middle:** one groove, which can stand off the middle, two grooves, or a line of beads (D113). No diagonal or wavy grooves.
  - **Surface:** polished, matte, brushed, ice matte, sandblasted, hammered, or Sparkle, a faceted surface that catches the light without stones (D115). Polished and matte from M1, the others from M2 (D76). A surface covers the outside only; the edges can stay bright (D116).
  - **Relief from an uploaded image** (M3).

  Relief motifs such as rope, leaves or Greek key are left out (D113).
- **D14 Geometry or render.** Beads, grooves, bevels, steps, hammering and Sparkle are real geometry in the STL of the ring as designed (D117). Polished, matte, brushed, ice matte and sandblasted appear only in the render and on the spec sheet.
- **D15 No engraving** for now.

## Scene and look

- **D16 The look is top priority.**
  - **Style:** a light studio scene with a soft backdrop, jewellery-catalogue lighting and a soft contact shadow.
  - **Rendering:** physically based metal materials, reflections from a light tent built in code (D50), Khronos PBR Neutral tone mapping (D49) and anti-aliasing. Mesh resolution is high enough for milgrain to read as beads.
  - **On phones:** render cheaper while the user drags, and at full quality once still.
- **D17 Scene contents.**
  - Shape, Width and Metal show both rings side by side; Each ring centres the selected ring.
  - A cross-section toggle cuts the ring open so the profile and comfort fit are visible.
  - No hand or finger model.
- **D18 Interface.** Quiet, with plenty of whitespace and the Inter font, so the rings are the brightest thing on screen. It works on desktop and on an Android phone with touch.
- **D19 Languages.** English and Dutch from the start, with a switch in the top bar. All text of the app lives in one file per language. The articles of the Ring guide are files of their own, written in English first and then translated to Dutch (D165, D180).

## Output

- **D20 Spec sheet.** A printable page, printed to PDF by the browser, in the current UI language. It holds:
  - a front and a side render;
  - a cross-section drawing with dimensions;
  - for each ring: size in every system, width, thickness, profile, metal, details, estimated weight in grams and the metal value (D57).

  From M2 this page describes the plain band. When the couple has chosen details, a second page lists them as options to discuss with the jeweller (D118).
- **D21 STL.** One watertight binary STL per ring, in mm, ready for wax printing and casting. No shrinkage compensation and no sprues. From M2 there are three per ring: as designed, plain, and for wax with 0.1 mm extra for polishing (D117).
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
  - Every change goes through a named operation in `core/`, such as `setProfile`, `setWidth`, `setSurface`, `overrideRing` or `linkRing` (D126).
  - The UI calls these operations, and a future MCP server for AI co-design will call the same ones. That makes the app ready for co-design, but co-design itself is not built.
- **D26 Library data.** Profiles, tags, starting designs, metals (density, purity, colour) and size systems (formulas, not tables: D62) are JSON files in `library/`.
- **D27 Hosting.** One Cloudflare Worker serves the static assets and `/api/prices` (D60). Every push to main updates the site (D82). It runs on ring-creator.com (D157).

## Milestones

- **D28 Three milestones,** each ending in a working app.
  - **M1, the plain band:** everything above except details. Look filter, profiles, dimensions, metal with a polished or matte finish (D76), pair and overrides, ring size with every method except the test rings (D75), studio scene, cross-section, price Worker, spec sheet, STL, English and Dutch, undo, share link, autosave. The starting designs are six plain pairs (D45).
  - **M2, details:** first the plastic test rings (D75); then the three places of D13 with every surface, the second page of the spec sheet (D118) and the three files (D117). Also eight final starting designs, together covering every Look and Feel tag, for the owner to review (D120). It is built after the owner has approved M1 (D106).
  - **M3:** relief from an uploaded image. Faceting has moved to M2, as Sparkle (D115).
  - **The Ring guide** is a track of its own beside the M2 review and M3 (D185).
- **D29 Review between milestones.** After each milestone the build session stops and shows screenshots of every step on desktop and on a phone. It continues only on the owner's approval. Articles of the Ring guide go live by themselves, without such a review; only the layout and the scene of the first one wait for the owner's approval (D182).

## Working rules

- **D30 Tests.** `node --test` covers `core/`:
  - the STL is watertight;
  - dimensions are in mm and correct;
  - weights are right;
  - the same design gives the same bytes.

  The UI is checked in a real browser at the end of each milestone.
- **D31 Commits.** Plain commit messages. No AI attribution anywhere: no `Co-Authored-By` trailers and no "Generated with" lines. One exception: the page "How we make these articles" of the Ring guide says that its articles are written with AI (D181).

## Out of scope for now

Stones, two-tone rings, engraving, free profile editing, a hand model, building AI co-design, a saved-designs library, pricing workmanship, accounts.

## Still open

- **Margin %** for D11: the owner fills it in. Until then the config holds 0%.
- **Image relief** (D13): what images are accepted, and how they map onto the band. Parked until M3 (D71).

Settled in the design session:

- **Gold purity:** both 14 and 18 karat, with 14 preselected (D53).
- **Price provider** for D12: gold-api.com, with MetalCharts as the replacement (D59).
- **Size tables:** the size systems follow formulas, and Dutch practice was checked in the research. ISO 8653 was not bought (D62).
