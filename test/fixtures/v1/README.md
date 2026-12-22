# What version 1 of the app made

Eleven examples, made on 22 December 2026 by pressing the buttons of the live app (the files of commit `2fbebfd`) in a browser of its own for each. They prove that a saved design, a link and an undo history of version 1 keep opening, with the same rings.

**Never change these files, and never make them again.** Once the live app writes version 2 it cannot make them any more. When the app of today is meant to do something else with an example, `test/v1.test.js` says so, not the example.

| File | What it is |
|---|---|
| `first-visit` | the Classic pair, nothing changed |
| `matte` | a pair in matte: Flat |
| `matte-ring-b` | a pair of which only ring B is matte: Slim |
| `matte-ring-a` | a pair of which only ring A is matte, so ring B has `polished` of its own: Ridge |
| `every-value` | a pair in which every value differs, with names in other alphabets |
| `soft` | Soft, whose rings differ in width, with names |
| `bold` | Bold in matte. Its side is 0.23 mm, less than the 0.25 mm that M2 keeps (D112): its two files change then on purpose |
| `one-ring` | one ring, in Dutch |
| `history` | every operation of version 1 except `open`, with the last five steps taken back |
| `opened-link` | a link opened over a design of one's own: the operation `open` |
| `fifty-steps` | the longest history the browser keeps (D87) |

Each file holds:

- `presses`: what was pressed, in order.
- `document`: the text of the design on show.
- `link`: the link the app copied, from the `#` on.
- `storage`: the design with its history (`ringcreator.design`) and where the visitor was (`ringcreator.ui`), as the browser kept them.
- `rings`: what version 1 made of each ring: its size, its sizes in mm as section 32 of the design document defines them (`dome`, `side` and `inside` are heights, `rounding` is the largest rounding of the corners), its volume in mm³, its weight in grams, the weight as the app showed it, and the name, the length and the SHA-256 of its STL file.
- `undo`: every line the app said while the whole history was undone, and then done again, after the page was opened anew.
