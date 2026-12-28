# Design mockups

The mockups the owner approved during the design sessions, kept as a reference for the build (D96). Pages 04 to 16 are for M1, the plain band. Pages 17 to 20 are for M2, the details (Part 4 of the design document). They show layout, spacing and tone. [`guide/`](guide/README.md) holds those of the Ring guide, with a README of its own.

**Where a mockup and [`../ux-and-architecture.md`](../ux-and-architecture.md) differ, the document wins.** The known differences are listed below.

## How to use them

- **Pictures:** `screens/` holds a picture of every screen. Laptop screens are 1280 × 800 at their real size. Phone screens are 360 × 740, saved at double size. The laptop screens of M2 (18 and 19) are 1000 px wide, saved at one and a half times that. The A4 sheets and the details are saved larger than on the page. The build's own screenshots (D29) can be laid beside them.
- **Pages:** open an `.html` file in a browser. No server is needed. The pages are static: nothing can be clicked. Their styles are a sketch, not code to copy.
- **`assets/`** holds the ring pictures and the Inter font the pages use. Inter comes under the SIL Open Font Licence (`assets/inter-LICENSE.txt`). The ring pictures were rendered for the design sessions; those of M2 begin with `m2-`.

The three early concept pages (01 to 03) are not kept. Page 04 is the combination that was chosen.

## Pages

| Page | Shows | Document | Status |
|---|---|---|---|
| `04-recommended.html` | the chosen concept: guide on a laptop, showroom on a phone, the drawing as the cut-open view (D40) | section 2 | background; overtaken in its details by pages 07 to 15 |
| `05-look.html` | AgX against Neutral tone mapping, a studio HDRI against the light tent (D49, D50) | sections 9 and 17 | background: the evidence for two decisions |
| `06-spec-sheet.html` | the sheet for the jeweller (D67) | section 3.6 | screen reference |
| `07-start.html` | the frame and the Start step | sections 2 and 3.1 | screen reference |
| `08-shape.html` | the Shape step and fine-tuning | section 3.2 | screen reference |
| `09-width.html` | the Width step and what the thickness control says | section 3.3 | screen reference |
| `10-metal.html` | the Metal step | section 3.4 | screen reference; drawn before the finish switch (D76) |
| `11-round2.html` | test rings in plastic (D73 to D75) and the matte finish (D76) | sections 5, 16 and 22 | background; test rings are M2 |
| `12-each-ring.html` | the Each ring step and a ring with its own width | sections 3.5 and 4 | screen reference |
| `13-ring-size.html` | the ways to find a ring size | section 5 | screen reference |
| `13b-real-size-sheet.html` | the Real size view and the printed sizing sheet | sections 5 and 6 | screen reference |
| `14-price-done.html` | the price details and the Done step | sections 7 and 3.6 | screen reference |
| `15-states-camera.html` | a link over an own design, a browser without 3D, the four camera views | sections 8 and 9 | screen reference; the drawing mode on it is parked (D80) |
| `16-architecture.html` | the modules, one touch from start to finish, the design document, from numbers to file | sections 14 to 20 | background |
| `17-catalogue.html` | M2: every choice for the edges, the middle and the surface, and what stays bright | section 27 | the look of each detail |
| `18-details.html` | M2: the row Details on Metal, and the panel behind it | section 26 | screen reference |
| `19-each-ring-sheet-files.html` | M2: the row Details on Each ring, the second page of the sheet, the three files on Done | sections 29 and 30 | screen reference |
| `20-starts-test-rings.html` | M2: the eight starting designs, and a set of test rings | section 31 | the look of the designs; the test rings are a sketch |

## Where the document has moved on

Everywhere:

- **Figures are examples.** Prices and weights were worked out early. With the rounding of section 7, the pair with a 5 mm ring B reads ≈ €490 for ring B and ≈ €840 for the pair, where the mockups say ≈ €500 and ≈ €850.
- **The yellow gold is richer** than the measured starting colour of section 9. The M1 review decides between the two (D51).
- **The top bar on a laptop** has a "more" menu (Start again, About) that the mockups do not show (section 2).
- **On the drawings** the straight part of the band's side is labelled "edge" and the inside curve "curve". They are now "side" and "inside curve"; "R" says how far each edge is rounded (sections 3.2 and 13).
- **Words:** the tables in section 13 are the source, in both languages.

Per page:

- **04** shows seven steps with Details (hidden in M1, D46), the price as "the pair · indicative" (now "metal value", D57), a thickness hint about gold (now one rule for every metal, D56), a width band of 3 to 5 mm (now 3 to 6) and the stage tools at the bottom of the stage (on a laptop they are now at its top left).
- **05** was rendered with three.js r187. Nothing is built from it.
- **06** names the files `ring-a.stl` and `ring-b.stl` (now with the size, section 3.6). The head of each column reads "Rounded inside and out"; it carries the plain name of the shape, "Rounded all round". The Shape row, the line under the table that explains the dot, and the notes for the jeweller follow section 13. The sheet writes "≈ € 350"; in English that is "≈ €350". Ring A weighs 4.5 g, not 4.6 g.
- **08**: the positions of the sliders and their bands are a sketch. The ranges are in section 14. Fine-tuning on a phone is not drawn: it shows one slider at a time (section 3.2). In the phone picture the third card does not match the chosen chip; it should be dimmed, as on Start.
- **09**: the line under a thickness that was set by hand begins "You set this yourself."; that sentence is gone (section 3.3).
- **10** has no Polished or Matte switch yet. On a laptop it sits under the five rows. On a phone it shares a row with the karat switch, and Next gets its own row below. The phone shows a shorter sentence for white gold than section 13; section 13 counts.
- **11**: the test rings are built in M2, not M1.
- **12**: the line that offers the same look as the other ring ends in a button, "Use 4.5 mm" (section 3.5). The line about the other ring reads "Ring A is 4.0 mm"; it is now "Ring A: 4.0 mm wide".
- **13**: the sentence under the list of ways begins "Every way gives an estimate"; it now begins "Measuring at home gives an estimate" (section 5).
- **13b**: the first instruction on the printed sheet says "the blue box"; it is now "the box", because a sheet may be printed in black (section 13).
- **14**: the sheet block says "both rings at true size" and the link block "nothing is stored anywhere". They now say "a true-size circle for each ring" and "nothing is stored on a server" (section 3.6). The price per gram in the details is marked "before VAT" (section 13). On the phone, the second line under the rings reads "Ring B is 5.0 mm wide"; it is now "Ring B: 5.0 mm wide".
- **15**: of the two answers to a browser without 3D, the message on the left was chosen; the drawing mode on the right is parked (D80). Its Real size picture shows the rings from the front only; the view shows front and side, as on page 13b.
- **17 to 20** (M2):
  - *Beads* stand a little above the band in these pictures. They now lie level with it, in a shallow channel: nothing stands above the plain band (D125).
  - *The cards in the panel* show each choice on a band that suits it. In the app they show ring A's own shape and metal (section 26).
  - *17*: the names and sentences follow section 35.
  - *18*: the numbers under the sliders are examples; the ranges and marks are in section 27. Ring B's own details add "· B differs" to the row and the rail, which is not drawn. The dimmed card, the amber note and the open info button are not drawn either (sections 26 and 28).
  - *19*: the sheet has one row for each place. Where the two rings differ, it has one for each ring (section 30).
  - *20*: the five test rings are drawn as circles with a tab. The real tab, the digits and the wide set of nine are in sections 31 and 33.

## Pictures

| Picture | Shows |
|---|---|
| `04-recommended-1-laptop.webp` | the chosen concept on a laptop: Width, with Thickness in use |
| `04-recommended-2-phone.webp` | the chosen concept on a phone: Shape |
| `04-recommended-3-phone.webp` | the chosen concept on a phone: Width, with Thickness in use |
| `05-look-1-detail.webp` | tone mapping: AgX against Khronos PBR Neutral |
| `05-look-2-detail.webp` | lighting: a studio HDRI against the light tent |
| `06-spec-sheet-1-a4.webp` | the sheet for the jeweller, A4 |
| `07-start-1-laptop.webp` | Start on a laptop: rail, panel, rings |
| `07-start-2-phone.webp` | Start on a phone, on arrival |
| `07-start-3-phone.webp` | Start on a phone, after tapping Modern and then Flat |
| `08-shape-1-laptop.webp` | Shape on a laptop: choosing a shape |
| `08-shape-2-laptop.webp` | Shape on a laptop: fine-tuning, with the dome marked on the cut |
| `08-shape-3-phone.webp` | Shape on a phone |
| `09-width-1-laptop.webp` | Width on a laptop, with Thickness in use |
| `09-width-2-detail.webp` | the thickness control: a warning, a blocked value, a value set by hand |
| `09-width-3-phone.webp` | Width on a phone: Thickness on a ruler under the thumb |
| `10-metal-1-laptop.webp` | Metal on a laptop, white gold chosen |
| `10-metal-2-phone.webp` | Metal on a phone: five metals in one row |
| `11-round2-1-detail.webp` | test rings: one print with five rings |
| `11-round2-2-detail.webp` | a test ring, and two ways to put the size on it |
| `11-round2-3-detail.webp` | polished and matte, close up |
| `12-each-ring-1-laptop.webp` | Each ring on a laptop: ring B chosen, its width made different |
| `12-each-ring-2-phone.webp` | Each ring on a phone, the same moment |
| `12-each-ring-3-detail.webp` | what the Width step says once a ring has its own width |
| `13-ring-size-1-phone.webp` | ring size: choosing a way |
| `13-ring-size-2-phone.webp` | ring size: typing a known size |
| `13-ring-size-3-phone.webp` | a ring on the screen, step 1: setting up the screen with a bank card |
| `13-ring-size-4-phone.webp` | a ring on the screen, step 2: measuring the ring |
| `13b-real-size-sheet-1-stage.webp` | the Real size view |
| `13b-real-size-sheet-2-detail.webp` | the printed sizing sheet, A4 |
| `14-price-done-1-detail.webp` | the price details: today, and when today's prices could not be loaded |
| `14-price-done-2-laptop.webp` | Done on a laptop |
| `14-price-done-3-phone.webp` | Done on a phone |
| `15-states-camera-1-detail.webp` | opening a share link over an own design |
| `15-states-camera-2-detail.webp` | a browser without 3D: the message, and the parked drawing mode |
| `15-states-camera-3-detail.webp` | the four camera views |
| `16-architecture-1-detail.webp` | who may import whom |
| `16-architecture-2-detail.webp` | from numbers to the 3D file |
| `17-catalogue-1-detail.webp` | M2: the three edges |
| `17-catalogue-2-detail.webp` | M2: the three choices for the middle |
| `17-catalogue-3-detail.webp` | M2: the seven surfaces, brushed in three directions |
| `17-catalogue-4-detail.webp` | M2: four pairs on which edges and lines stay bright |
| `18-details-1-laptop.webp` | M2: Metal on a laptop, with the row Details |
| `18-details-2-laptop.webp` | M2: the panel on a laptop, Surface open |
| `18-details-3-laptop.webp` | M2: the panel on a laptop, Middle open, with the band cut open while a slider is in use |
| `18-details-4-phone.webp` | M2: Metal on a phone |
| `18-details-5-phone.webp` | M2: the panel on a phone, Surface open |
| `19-each-ring-sheet-files-1-laptop.webp` | M2: Each ring on a laptop, the row Details open for ring B |
| `19-each-ring-sheet-files-2-a4.webp` | M2: the second page of the sheet, A4 |
| `19-each-ring-sheet-files-3-detail.webp` | M2: the switch between the three files |
| `20-starts-test-rings-1-detail.webp` | M2: the eight starting designs |
| `20-starts-test-rings-2-detail.webp` | M2: the fine set of test rings, and the check ring for a 10 cent coin |
