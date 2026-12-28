# Ringcreator

**[ring-creator.com](https://ring-creator.com)**

A free web app where a couple designs their pair of traditional wedding bands in a 3D scene, without needing to know anything about rings. They leave with a spec sheet to take to a jeweller and a solid STL file for each ring.

Sister project of [Vasecreator](https://github.com/gewoonkees132/Vasecreator): plain JavaScript and three.js, no build step, no dependencies.

## Status

Both milestones are built, first the plain band and then the details. The second one waits for its review.

A couple starts from one of eight designs and can change everything: six shapes, width and thickness, five metals, and a pair whose rings may differ. The app helps them find their ring sizes and shows the metal value at today's prices. At the end there is a sheet for the jeweller, a link to share and the 3D files, in English and Dutch.

The details are beads, a bevel or a step along the edges, grooves or a line of beads in the middle, and seven surfaces, from polished and matte to hammered and sparkle. The sheet lists them on a second page, as options to discuss. Each ring has a file as designed, one of the plain band and one for wax, and there are test rings to print in plastic.

## Run it

You need [Node.js](https://nodejs.org) 26. There is nothing to install or build.

```
node tools/serve.mjs     # the app on http://localhost:8030/
npm test                 # every test
node test/check.mjs      # the checks that take longer, or need Chrome or Cura
```

## Where to read more

- [`ARCHITECTURE.md`](ARCHITECTURE.md): the modules and the rules of the code.
- [`docs/brief.md`](docs/brief.md): what the app does, and why.
- [`docs/design/ux-and-architecture.md`](docs/design/ux-and-architecture.md): the design in full.
- [`docs/build-plan-m2.md`](docs/build-plan-m2.md): where the build stands. [`docs/build-plan.md`](docs/build-plan.md) is the plan of the first milestone, the plain band.

## Licence

[GPL-3.0](LICENSE). three.js (MIT) and Inter (SIL Open Font Licence) are in `vendor/`, each with its own licence. Metal prices come from [gold-api.com](https://gold-api.com).
