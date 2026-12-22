# What can be made: research for M2

Done on 22 December 2026, for the M2 design. It adds to [`foundation.md`](foundation.md), sections 5 and 7, and uses the same marks: **(S)** read as a machine summary only, **Derived** calculated here, **UNVERIFIED** not confirmed at a source. Proposals stand apart, at the end. Nothing here is a decision.

## 1. What makers publish

| Subject | Figure | Source |
|---|---|---|
| Milgrain on a blank | band 3.0–10 mm wide, 1.2–3.0 mm high, side wall 0.8–0.9 mm | [K1] p. 16 |
| Milgrain, side wall at least | 0.625 mm (the same document, footnotes on p. 7) | [K1] p. 7 |
| Side wall without milgrain, at least | 0.254 mm | [K1] p. 7 |
| Edge and cut options on a blank | bevelled edge, facetted edge, V groove, step cut, channel cut; drawn without sizes | [K1] p. 6 |
| Finishes on a blank | shiny, satin (fine), carbide (coarse), hammer; "can typically be added to most ring blanks" | [K1] p. 16 |
| Machine-engraved styles | band at least 1.25 mm high, 1.70 mm with comfort fit | [K1] p. 16 |
| Grooves at a chain of ring shops | 0.3 to 3.4 mm wide; V, U or square; also curved, wave and zig-zag. No depth given | [K2] |
| Raised detail (letters) | at least 0.3 mm wide, at most 0.6 mm high, 0.3 mm apart | [K3] p. 9, [K4] |
| Recessed detail (letters) | at least 0.3 mm wide; depth at most twice the width [K3], or at most 0.5 mm with the width larger than the depth [K4] | |
| Beads for setting stones | 0.4–0.5 mm, 70 % above the surface. Not a rule for milgrain | [K3] p. 5 |
| Walls | at least 0.8 mm | [K4], [K5] (S) |
| Lost in finishing | up to 0.2 mm [K3] p. 2; about 0.1 mm [K5] (S) | |
| File | at most 50 MB, watertight, one piece, no sprues; shrinkage is added by the caster | [K5] (S) |
| Sharp, deep inside corners | a caster calls a deep triangular feature "an immediate red flag" | [K6] |
| Hammered by hand | gold or platinum bar, rolled, soldered into a ring, filed and sanded, then hammered; the inside is rounded last. No depths or thicknesses given | [K7] |

**Not found at any source:** a groove's depth on a band, the size and depth of hammer marks, a smallest milgrain bead, an edge radius, the slope of a knife-edge.

**How configurators speak about making.** No consumer ring configurator was found that tells its user whether a design can be made. Factories' quoting tools for machined parts do: they check on upload, mark the place on the model and suggest a change. (One search and one configurator page read; the ring configurators themselves cannot be read by a machine.)

## 2. The app as it stands, against these figures

Calculated with the app's own core at commit 752e852: every shape at its standard fine-tuning and suggested thickness.

- **High dome is under the refiner's smallest side wall** at every whole width from 3 to 6 mm: 0.20, 0.19, 0.22 and 0.24 mm, against 0.254 mm. The starting design Bold has 0.23 mm. The rule that leaves a tenth of the thickness for the side (design document, section 14) allows this on every shape whose two curves add up to 0.90: court, high dome and ridge at the ends of their sliders.
- **Beads fit four of the six shapes** by the 0.625 mm rule, from 3 mm wide: court, D-shape, flat court and flat. High dome never has the side for them at its standard fine-tuning, and ridge only from 8 mm.
- **The app speaks about making only when something is wrong**: the warning for a thin ring, and the messages at the end of a range. It never says that a ring is fine.
- **The value hides the work.** Beads or hammering hardly change the weight, so the metal value stays the same while the work goes up.

## 3. Proposals

1. A side wall of at least 0.25 mm on every shape, worked out in millimetres as the cap of half the width is.
2. Beads only from 3 mm wide, 1.2 mm thick and 0.625 mm of side.
3. At least 0.8 mm of metal under any cut; relief at least 0.3 mm wide and 0.3–0.6 mm high; grooves at least 0.3 mm wide, and no deeper than they are wide or than 0.5 mm.
4. The figures that no source gives go to a goldsmith on one page before they are fixed.
5. Files stay under 50 MB. The research put a wide ring with relief everywhere at 49.9 MB (foundation, 5.9).

## Sources

- [K1] Umicore, 2023 standard specifications for rings: https://jim-ca.umicore.com/storage/jim_ca/2023-standard-specifications-for-rings.pdf
- [K2] 123GOLD, grooves: https://www.123gold.de/en/ratgeber/trauringe-eheringe/fugen/
- [K3] Stuller, CAD/CAM production standards (a copy, undated): https://cdn.hackaday.io/files/1657037089437152/CADCAMProductionStandards.pdf
- [K4] Cooksongold, 3D precious metal printing design guidelines: https://www.cooksongold.com/downloads/files/Cooksongold%203D%20Precious%20Metal%20Printing%20Design%20Guidelines.pdf
- [K5] Cooksongold, precious metal casting design guidelines: https://www.cooksongold.com/precious-metal-casting/design-guidelines
- [K6] Ganoksin, CAD design problems: https://ganoksin.com/article/cad-design-problems
- [K7] McCaul, the making of our hammered wedding rings: https://eu.mccaul.com/blogs/journal/the-making-of-our-hammered-wedding-rings
