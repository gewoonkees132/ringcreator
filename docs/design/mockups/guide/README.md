# Three layouts for an article of the Ring guide

Step 3 of the build order in [`../../ring-guide.md`](../../ring-guide.md) (section 25, D167): one article, "14 or 18 karat gold?", in three layouts. **Where a mockup and the document differ, the document wins.**

**The owner chose on 27 December 2026 (D204):** B on a laptop, A on a phone, and the small pictures that C has under "Read next". The examples to hold a page against are `screens/b-laptop….webp` and `screens/a-phone….webp`; the pictures under "Read next" are near the end of `screens/c-laptop-whole.webp`.

| Page | On a laptop | On a phone |
|---|---|---|
| `a-under-the-answer` | one column, as wide as the text: question, answer, rings, switch | the same order |
| `b-beside-the-answer` | question and answer on the left, the rings on the right. Further down each heading stands on the left of its section, and stays in view while that section is read | question, rings, switch, answer |
| `c-on-a-stage` | the rings fill the first screen, under the question. The answer stands below them on the left, the switch on the right. "Read next" has pictures | question, rings, answer, switch, together on the first screen |

The rest is the same in all three: the colours and the font of the app, the blue line along the part that is gold, the numbers of the sources, the card with the button.

- **Pages:** open an `.html` file in a browser. No server is needed. The switch under the rings and the numbers of the sources work; the other links lead nowhere yet. `….nl.html` is the Dutch page. The styles are a sketch, not code to copy.
- **The text** is that of the article after its check, of 27 December 2026. The article itself is made in its own thread.
- **The rings** are pictures from the app's own 3D engine, one for each position of the switch. The scene of step 5 takes their place.
- **Pictures:** `screens/` holds the first screen of each page with "Only the gold" pressed, on a laptop (1280 × 800) and on a phone (412 × 915, saved at double size). `-rings` is the position in which the page opens, `-nl` the Dutch page, `-whole` the whole page at 60 %.
- **`assets/`** holds the pictures and the Inter font of the pages. Inter comes under the SIL Open Font Licence (`../assets/inter-LICENSE.txt`).

Not chosen: the rings above the answer on a phone (B and C), and the stage across the first screen (C).
