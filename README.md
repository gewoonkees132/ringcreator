# Ringcreator

A free web app where a couple designs their pair of traditional wedding bands in a 3D scene, without needing to know anything about rings. They leave with a spec sheet to take to a jeweller and a solid STL file for each ring.

Sister project of [Vasecreator](https://github.com/gewoonkees132/Vasecreator): plain JavaScript and three.js, no build step, no dependencies.

## Status

The first milestone, the plain band, is built and waits for its review: six shapes, width and thickness, five metals in polished or matte, a pair whose rings may differ, the ways to find a ring size, the metal value at today's prices, the sheet for the jeweller, a share link and the 3D files, in English and Dutch. Milgrain, grooves and other details come next.

## Run it

You need [Node.js](https://nodejs.org) 26. There is nothing to install or build.

```
node tools/serve.mjs     # the app on http://localhost:8030/
npm test                 # every test
```

## Where to read more

- [`ARCHITECTURE.md`](ARCHITECTURE.md): the modules and the rules of the code.
- [`docs/brief.md`](docs/brief.md): what the app does, and why.
- [`docs/design/ux-and-architecture.md`](docs/design/ux-and-architecture.md): the design in full.
- [`docs/build-plan.md`](docs/build-plan.md): where the build stands.

## Licence

[GPL-3.0](LICENSE). three.js (MIT) and Inter (SIL Open Font Licence) are in `vendor/`, each with its own licence. Metal prices come from [gold-api.com](https://gold-api.com).
