# Ringcreator: experience and architecture

This document turns the brief (`docs/brief.md`, decisions D1–D31) and the research (`docs/research/foundation.md`) into a design that the build can be planned from. Part 1 is what a couple sees and does. Part 2 is how the app is built. Part 3 holds the decisions. Parts 1 and 2 describe M1, the plain band. Part 4 describes what M2 changes: details such as grooves, beaded edges and surfaces. New decisions are numbered from D40 and listed in section 23, with the brief decision each one changes or adds to.

A number marked *starting value* is a sensible first choice without a tested source. It lives in a data file and is tuned at the review of its milestone.

## Part 1 · The experience

### 1. Principles

1. **The rings are the screen.** The 3D stage is the brightest and largest thing on every step. The interface is quiet paper around it (D16, D18, D52).
2. **Plain words first.** A sentence anyone understands, then the jeweller's term in italics (D7). Dutch uses "je" and "jullie" (D48).
3. **Nothing is locked, nothing is impossible.** A suggestion marks a range; for thickness it also fills in the value, until the couple sets one themselves (D77). A slider ends where a ring can no longer be made. In between, the couple decides (D8).
4. **The view follows the hand.** Touching a size cuts the band open and draws that size on the metal; letting go returns to the pair (D41).
5. **No account, no tour, no banner.** The first screen is the first step, with a pair of rings already on it.
6. **Honest numbers.** The price is the metal's value, and says so. A size found at home is an estimate, and says so.

### 2. The frame

**Two layouts** (D40). Side by side is the guide: the steps and their controls beside the rings. Stacked is the showroom: the rings on top, the controls under the thumb. In this document "laptop" means the side-by-side layout and "phone" the stacked one.

| | Side by side | Stacked |
|---|---|---|
| When | the window is 900 px wide or more; or lower than 500 px, wider than it is high and at least 560 px wide (a phone held sideways) | every other window |
| Parts | top bar 56 px · rail 140 px · panel 400 px · stage fills the rest | top bar 48 px · stage · dock · bottom bar 64 px |
| Steps | rail at the left: the step's icon, its name, and under each visited step the choice in words | bottom bar: six icons with names |
| Controls | panel beside the stage, "Back" and "Next" at its foot | dock under the stage: the step's controls in a compact form; Width, fine-tuning and Each ring show one control at a time, chosen with chips |

In a window lower than 500 px the side-by-side layout is compact: the rail 56 px wide with icons only, the panel 300 px wide, the top bar 48 px high with the price as a pill. That leaves the stage at least 204 px.

**Symbols and words** (D138, D139). A symbol takes the place of a word where it says the same: an arrow for Next and Back, the share symbol on the laptop, the step's icon for its number, two open circles for "Same for both", a printer for "Print". A sentence stays where it tells something the screen does not show; a line that only repeats the screen goes. The button this document calls "Next: Shape" shows "Shape" and an arrow, and "Back: Start" shows an arrow and "Start". Every symbol keeps its words as its name for a screen reader, and one that stands alone shows them on hover.

**Top bar.** Laptop: logo and name, undo, redo, language (EN · NL), Share as a symbol, and a "more" menu (Start again, About). Phone: logo, price pill, undo, redo, and a "more" menu (Share, language, Start again, About). Share does on every step what the link block on Done does (3.6).

**About** is one small panel: what the app is, that it is free and open source (GPL-3.0) with a link to the source code, that a design is saved in this browser only and nothing is counted or tracked (D78), and the credits (three.js, Inter, the source of the metal prices).

**Rail and bottom bar.** Six steps in M1: Start, Shape, Width, Metal, Each ring, Done (D42, D46). On a first visit a step opens once it has been reached with Next; after that every reached step can be opened in any order (D6). Which steps were reached is kept for the visit only: a visitor who comes back to a saved design, and someone who opens a share link, find every step open. With one ring, the Each ring step is called "Ring size". The words under a visited step on the rail: Start "A pair · Classic" (the design is named for exactly as long as its card shows as chosen, 3.1) · Shape "Rounded all round" · Width "4.0 × 1.7 mm" · Metal "Yellow gold, 14 karat" · Each ring "17.5 and 20.0 mm · width differs" (the sizes, then what differs: one or two things by name, more as "3 things differ"). Shape, Width and Metal give ring A's value; where ring B has its own, the line adds "· B differs" (D102): on Shape for a shape or a fine-tuning of its own, on Width for a width or a thickness, on Metal for a metal or a finish.

**Price.** One figure, always visible from the first screen. Laptop: top right of the stage, "≈ €750" with two small lines under it: "metal value for the pair" and "without the goldsmith's work". Phone: a pill in the top bar, "≈ €750 metal value"; on Each ring it reads "≈ €490 ring B", and the pair's figure is in the details. With one ring the first line is "metal value". A tap opens the details (section 7).

**Stage tools.** Two buttons on every step: Cut open and Real size. Each switches its view on and off, and switching one on switches the other off. Laptop: top left of the stage. Phone: bottom right of the stage, icons only.

**The first second.** A still picture of the rings shows at once, and the 3D takes over when it is ready, without a jump. A still is a picture that the app's own stage has made of the rings and their shadows on a transparent background. It is cut to the frame the camera fits (section 17) and placed in the stage by the same rule, so it lies exactly where the live picture appears. First visit: a shipped still of the Classic pair, one for each layout. Return visit: the still saved with the design, which shows the resting view of the step the visitor left, in the pose the app sets. Where there is no still for this design in this layout (a share link, a turned phone), a line drawing of the rings from the front, an inside and an outside circle for each, stands in until the 3D is ready.

**The first 30 seconds.** The page opens on Start with the Classic pair on the stage and its metal value beside it. Nothing asks for attention first. The couple taps one or two chips, or goes straight to a starting design; the rings and the price change at once. "Next: Shape" leads on. Whoever stops here already has a complete design: every step holds a sensible value, so Next alone leads to a finished sheet, and a later visit starts where this one ended.

**Language.** On a first visit the browser's list of languages decides: the first one in it that is Dutch or English. With neither in the list, English. After a switch the choice is remembered (D19). The switch is in the top bar; on a phone, inside its "more" menu.

### 3. The steps

Start, Shape and Done open with a sentence under the headline; on Width, Metal and Each ring the controls say it themselves (D139). On a phone only Done has the sentence (D131). A step's panel (or dock) is mounted once and never moves.

#### 3.1 Start

*Panel:* headline "Design your wedding rings"; one line "Pick a starting point. You can change everything later."; a switch [A pair | One ring]; Look chips; Feel chips; eight starting designs as cards in two columns; one trust line; Next: Shape.

- **Chips** (D7, D103) are optional. Inside a group they widen the choice (Classic or Vintage); across groups they narrow it (Classic and Slim). They sort and dim, and never hide: the designs that match come first, and the others follow under a divider "Other designs", dimmed. Within each of the two groups the cards keep the order of the table below. A dimmed card can be chosen like any other, and the chosen card is never dimmed. Cards change places only when a chip changes. Where a Look and a Feel together match no card, one line takes the divider's place, "No design matches both choices. Here are all six.", and no card is dimmed. With M1's tags every chip matches at least one card, so a Look together with a Feel is the only way to match nothing. The same chips stand above the Shape cards (3.2): a choice made on one step shows on the other.
- **Starting designs** (D45). A card shows the pair rendered by the app, the name, and two short lines; with one ring chosen it shows one ring. Choosing a design sets shape, width, thickness, metal and finish for both rings and removes everything that differed between them; Soft then makes ring B wider. Every design has its shape's standard fine-tuning, and all six are polished. Sizes, names and the choice between a pair and one ring stay. It is one undo step. A card shows as chosen for as long as the design still has that card's shape with its standard fine-tuning, its widths, thickness, metal and finish; with one ring, ring A alone is compared. A starting design is a designer's pick: its thickness need not be the suggestion of 3.3 (Slim, Flat and Bold sit 0.1 mm under it, and Soft has one thickness for two widths). That does not count as set by hand: choosing a design switches following on (3.3), also where it was off. The one exception is Soft as a pair, whose rings differ in width (D81).

| Design | Shape | Width × thickness | Metal | Tags |
|---|---|---|---|---|
| Classic (default) | court | 4.0 × 1.7 | yellow gold 14 k | Classic, Comfortable |
| Slim | court | 2.5 × 1.5 | rose gold 14 k | Minimal, Classic, Slim |
| Flat | flat | 5.0 × 1.6 | platinum | Modern, Minimal, Comfortable |
| Soft | D-shape | 3.0 (ring A) and 5.0 (ring B) × 1.7 | yellow gold 14 k | Classic, Vintage, Comfortable |
| Bold | half-round | 6.0 × 2.3 | yellow gold 14 k | Vintage, Substantial |
| Ridge | knife-edge | 4.0 × 2.0 | white gold 14 k | Modern, Substantial |

- **A pair or one ring.** One ring uses the same screens with one ring on the stage. Switching to one ring removes ring B and whatever it had of its own. Its size and its name are kept in this browser, because they belong to a person: switching back adds a ring B equal to ring A, with that size and name again. The browser notes them at every change while there is a ring B, so they are also there after an undo has taken ring B away. Opening a link clears the note, because a link brings its own sizes and names. Where there is nothing to give back, ring B starts at the larger average size of 20.0 mm, without a name. Each switch is one undo step.
- *Phone:* stage on top; the dock holds the switch, the chips in one scrolling row, and the designs as a film strip. The strip has no divider: the cards that match come first and the others follow, dimmed. Where nothing matches, the no-match line stands above the strip, in the place of the chosen design's sentence, until a card or a chip is tapped.

#### 3.2 Shape

*Panel:* "The band, cut through. Both rings get this shape."; the Look and Feel chips of Start; six cards; "Fine-tune", with a symbol of two sliders.

- A card shows the band cut through (a render in the metal and finish of ring A, with a hatched cut face), the plain name, one sentence, and the jeweller's term in italics. The chips work as on Start: cards that match come first, the rest follow under "Other shapes", and the chosen shape is never dimmed.
- Choosing a shape changes both rings and starts at that shape's standard fine-tuning. Choosing the shape the rings already have changes nothing, so a tap on its own card does not reset a fine-tuned shape. Where ring B has its own shape, or its own fine-tuning of the same shape, the cards and the fine-tuning sliders change ring A, and the panel says so in place of "Both rings get this shape." (3.5). The view cuts the band open for 1.5 s, then returns to the pair. Width stays. Thickness follows the shape's suggestion while it is allowed to (3.3).
- **Fine-tuning** (D5: no free profile editing; D99) opens in the panel in place of the cards, with "All shapes" to go back. For as long as it is open the stage shows the band cut open, with every size of the shape drawn on it. Each shape has one to three sliders with words at the ends and millimetres beside them, a recommended band, and "Back to the standard shape". Every slider has its own range per shape (section 14), so a shape stays recognisably itself, and nothing impossible can be set: the two curves together never take more than nine tenths of the thickness. The values are stored as proportions, so the shape survives a change of thickness. Edges runs from the crispest edge to the softest that fits on this band (section 16), so that slider always has its whole length to work with.
- **A curve is never higher than half the width** (D99). This cap is applied when the shape is worked out in millimetres, so the stored proportions stay as they are and show again when the band gets wider. The slider shows what is built: its thumb stops at the first step that reaches the cap, the track beyond it is greyed out, and one line says why ("This band is too narrow for a higher curve."). Where the cap lies under a slider's lowest value, the slider cannot move: a High dome of 2.0 × 1.5 mm is a full half circle on a short straight side, and stays one. The ridge of the Ridge shape has no cap.

| Shape (jeweller's term) | Plain name | Sliders | Tags |
|---|---|---|---|
| court | Rounded all round | dome, inside curve, edges | Classic, Comfortable |
| D-shape (low dome, D70) | Rounded outside | dome, edges | Classic, Vintage, Slim |
| flat court | Flat, soft inside | inside curve, edges | Modern, Comfortable |
| flat | Flat | edges | Modern, Minimal, Slim |
| half-round (high, full dome, D70) | High dome | dome, edges | Vintage, Substantial |
| knife-edge | Ridge | ridge height, inside curve, edges | Modern, Substantial |

- **On the drawing** the sizes are named dome (on the Ridge shape: ridge), side (the band's side between the two curves: the thickness less the dome and the inside curve), inside curve and R. R says how far each edge is rounded, measured from the corner along the faces: the r of section 16, as built. On a square corner that is the radius of the rounding. It is shown in millimetres to 0.1, or to 0.01 where it is under 0.1; where the four corners differ, the largest. The dome or ridge, the side and the inside curve are written to 0.01 mm, with one decimal where the second is a zero: 1.75, 0.61, 0.9. The side is written as what the other two, as they are written, leave of the thickness, so that the parts always add up (D145). The same figures stand beside the sliders and on the sheet. The size whose slider is in use is filled blue.
- *Phone:* the cards are a film strip in the dock, with the chosen shape's sentence above it and the chips in one scrolling row under it; the strip sorts and dims as on Start. Fine-tuning shows one slider at a time on the ruler of 3.3, with chips to choose between them (Dome or Ridge height · Inside curve · Edges) and "All shapes" beside the chips.

#### 3.3 Width

*Panel:* a width slider; a thickness slider; one sentence that says what the two numbers mean together; a line that points to Each ring for different widths.

| | Range | Slider step | Typed | Marked on the slider |
|---|---|---|---|---|
| Width | 1.5–10.0 mm | 0.5 mm | 0.1 mm | blue band 3–6 mm: "Most wedding rings are 3 to 6 mm wide." |
| Thickness | 0.8–3.0 mm | 0.1 mm | 0.1 mm | blue band from 1.5 mm up to the top of the recommended range for this shape and width; amber stripes under 1.5 mm |

- **Blue band** = recommended. **Amber stripes** = allowed, with a warning. **The slider ends** where a ring cannot be made. A typed value beyond an end stays in the field, in red, with the message that says why, while the ring takes the nearest possible value; on leaving the field it becomes that value (D8, D56). The ends at 1.5 and 10.0 mm of width and at 3.0 mm of thickness are *starting values*; the 0.8 mm is D56.
- **Between two slider steps.** A typed width such as 4.3 mm stays, and the thumb stands on it: the slider's own input has steps of 0.1 mm. A drag snaps to the nearest 0.5 mm, and an arrow key goes to the next 0.5 mm mark in its direction (from 4.3 mm: to 4.5 or to 4.0).
- **Thickness follows** (D77, D81, D100). Until a thickness is set by hand, every change of shape or width on the shared steps also sets the thickness to the suggestion for that shape and width. Fine-tuning a shape leaves the thickness as it is (D128). Setting a thickness by hand, on this step or for one ring on Each ring, stops that: the thickness stays. Following also stops as soon as ring B has a shape or a width of its own; a fine-tuning of its own counts as a shape of its own. This step's band, stops and suggestion are worked out for ring A; Each ring works them out for the chosen ring. Width never moves by itself. Section 15 lists exactly what switches following on and off.
- **The suggestion stays one tap away.** A thickness equal to the suggestion carries the label "suggested", whether it follows or not. Once following has stopped and the thickness differs from the suggestion, one line offers it: "For this shape and width we suggest 1.7 mm. Use 1.7 mm". On this step, using it sets the thickness and switches following back on, unless ring B has a shape, width or thickness of its own. Where the thickness control changes ring A only (3.5), it sets ring A's thickness and following stays off. On Each ring it changes that ring only, and following is off afterwards.
- **Suggested thickness** *(starting values)*, in mm for width W, rounded to 0.1 (a half rounds up) and kept within 1.5–3.0: flat 1.4 + 0.05 W · court 1.3 + 0.1 W · D-shape 1.2 + 0.1 W · flat court 1.4 + 0.05 W · half-round 0.9 + 0.25 W · knife-edge 1.2 + 0.2 W. The recommended range runs from 1.5 mm to the suggestion plus 0.3 mm, at most 3.0 (court, 4 mm: 1.5–2.0).
- **Three named stops** under the thickness slider, Slim, Comfortable and Substantial, are the bottom of the recommended range, the suggestion and the top of the range (1.5, 1.7 and 2.0 for a 4 mm court). Where two fall on the same value (the suggestion for a narrow band is 1.5 mm), that stop is shown once, as Comfortable. Slim and Substantial set the thickness by hand. Comfortable does what "Use 1.7 mm" does.
- **One sentence in words** for the pair of numbers, chosen from three width classes and three thickness classes: "4 mm wide and 1.7 mm thick: a balanced band that feels solid without being heavy."
- **While dragging** the rings, the drawing and the price follow; the price moves in its rounded steps (section 7). The band is cut open and the size being changed is drawn on the cut. The view returns to the pair 1.5 s after release (D41).
- *Phone:* one size at a time on a ruler under the thumb, with − and + for 0.1 mm and a tap on the number to type. Chips choose between width and thickness.

#### 3.4 Metal

*Panel:* a switch [14 karat | 18 karat] for the three golds, with two lines on the difference; five rows; a switch [Polished | Matte].

- A row shows a picture of the couple's own ring (ring A) in that metal, one honest sentence, and the weight and metal value the pair would have after a tap on that row.
- **The karat switch** sets the three gold rows: their pictures, weights and values. If the chosen metal is a gold, the design changes with it; with platinum or silver chosen, only the rows change. The switch shows the karat of ring A's metal whenever that is a gold; otherwise it shows the position last used, which the browser remembers (14 on a first visit).
- **Where ring B has its own metal**, the rows and the karat switch change ring A only, and the panel says so, as on every shared step (3.5). For as long as they do, each row's weight and value count ring B in the metal it has.
- **Metals** (D4, D53, D54, D55): yellow gold, white gold, rose gold (each 14 or 18 karat; 14 is preselected), platinum 950, silver 925. White gold is palladium white gold, shown rhodium white, with a note that the plating wears. Silver keeps an honest note.
- The same thickness rule holds for every metal (D56).
- **Finish** (D76): Polished or Matte in M1. In M2 a row Details takes the place of this switch, with the other surfaces behind it (section 26).
- *Phone:* the dock shows the chosen metal's name and sentence, then all five metals as small cards in one row, without swiping. Tapping a card changes the rings on the stage and the value in the top bar. Under the cards the karat switch and the finish switch share one row; Next has its own row below them.

#### 3.5 Each ring

*Panel:* a switch [Ring A | Ring B] with "Add names"; the size block; five rows: Width, Thickness, Shape, Metal, Finish; one line of explanation.

- **The stage** brings the chosen ring to the front and keeps the other behind it (D17). Tapping the other ring switches too. A small label under each ring names it.
- **Size first.** Each ring always has its own size (section 5).
- **Five things can differ**: width, thickness, shape (with its fine-tuning, as one thing), metal (with karat) and finish (D9).
- **A row** shows the name, the value and a mark: two open circles where it is the same for both, or one filled and one open, in blue, with the word "Different". It opens in place to the same control as in its own step. One row is open at a time. The karat switch in the Metal row shows the karat of that ring's metal when it is a gold, and otherwise the position last used, as in 3.4.
- **A change here touches one value of one ring. Nothing else moves.**
- **"Match ring A"** (with ring A chosen: "Match ring B") gives this ring the other ring's value. It shows in the open row where the two differ, beside the other ring's value ("Ring A: 4.0 mm wide"). The mark follows the values: equal means the same. There is no hidden lock, so setting ring B to ring A's width by hand counts as the same again (D84).
- **Shape, Width and Metal are for both rings** (D102). Their controls change ring A, and ring B with it wherever ring B has no value of its own. Where ring B has its own value when such a step is opened, that control changes ring A only, and the step says so above it: "Ring B has its own width: 5.0 mm. This slider changes ring A. Make them the same". The control stays that way until the step is left, the button in that line is used, or a change is undone or redone; nothing else ends it. Bringing ring A to ring B's value does not: stepping past that value with the keys, or with − and +, never drags ring B along. While the two values are equal the rings are the same (D84): the mark on Each ring says so at once, and the line reads "Both rings are 5.0 mm wide now. This slider still changes ring A only. Change both". Either button makes the control change both rings from then on; "Make them the same" first gives ring B ring A's value. The step looks again when it is opened, and after an undo or a redo. Each control has its own state: on Width the width slider, and the thickness control with its stops; on Metal the rows with the karat switch, and the finish switch; on Shape the cards and the fine-tuning sliders share one.
- **Ring size and width** (D8, D79). The blue band on this step's width slider is worked out for that ring's size, labelled "recommended for this size": from 0.16 to 0.32 times the inside diameter, each rounded to 0.5 mm *(starting value: the 3 to 6 mm band of 3.3 scaled to the size, which gives 3.0–5.5 mm at 17.5 mm and 3.0–6.5 mm at 20.0 mm)*. Where the two sizes differ and the same look as the other ring asks for another width than the ring has, one line in the open Width row offers it: "On a larger hand a band looks narrower. For the same look as ring A: 4.5 mm. Use 4.5 mm", or on the smaller ring "On a smaller hand a band looks wider. For the same look as ring B: 4.5 mm. Use 4.5 mm" (the other ring's width times the ratio of the two diameters, rounded to 0.5 mm and kept within 1.5–10.0 mm). "Use 4.5 mm" is a button. Nothing is filled in by itself.
- **Names** (D43) are optional and never asked for. "Add names" shows two fields (with one ring: "Add a name" and one field), up to 24 characters each. In the interface a name takes the place of "Ring A": on the switch and the labels it reads "Sam", in a sentence "Sam's ring". On the sheet it stands beside "Ring A". It names the 3D file and travels in the share link.
- **Price on this step:** "≈ €490 metal value of ring B", with "the pair ≈ €840" below it. On a phone the pill reads "≈ €490 ring B".
- **One ring:** the step shows the size block and the name field only.
- *Phone:* the dock holds the ring switch, the control of the chosen property, one line about the other ring, and a row of chips (Size, Width, Thickness, Shape, Metal, Finish). Where the two rings differ in that property, the line gives the other ring's value and the button "Match ring A" ("Ring A: 4.0 mm wide"); where they do not, it reads "Same for both". A chip carries a blue dot when that property differs.

#### 3.6 Done

*Panel:* "Take the sheet to a jeweller. They measure your fingers and make the rings."; three blocks in this order; names for the sheet; a plus with "New design".

| Block | What it says | Button |
|---|---|---|
| Sheet for your jeweller | One page with every size, a drawing of the band and a true-size circle for each ring. | a printer with "PDF" (its name: "Print or save as PDF") |
| Link to this design | Opens it on any phone or computer. The design is in the link itself; nothing is stored on a server. | Copy link (laptop) · Share (phone) |
| 3D file of each ring | A solid model at finished size, in millimetres. No shrinkage allowance, no sprues. (D69) | Ring A · Ring B |

- **The sheet** (D20, D67) is one A4 page, upright, in the language of the interface. The button makes the pictures first, then opens the browser's print dialog; printing from the browser's own menu (Ctrl/Cmd+P) gives the same sheet. From top to bottom:
  - *Head:* logo and name; the title ("Wedding bands for Sam & Robin" when every ring has a name, otherwise "Wedding bands"); "Specification for the jeweller · 21 December 2026 · sizes in millimetres"; a small picture of the pair at the right.
  - *One column per ring* (with one ring: a single column of the same width, in the middle): "Ring A", the name, the shape's plain name with the jeweller's term ("Rounded all round · *court*"); the ring from the front and from the side, with the inside and outside diameters drawn on them; the cross-section with width, thickness, dome, side, inside curve and R drawn on it; then a table: ring size (millimetres first, then Dutch, EU, US and UK, the last two marked *, and one line on how it was found), width, thickness "at the centre", shape, metal with its fineness, finish, details, weight, metal value. In ring B's column a dot marks each of the rows width, thickness, shape, metal and finish that differs from ring A, and one line under the table says what the dot means. Size, weight and metal value belong to one ring and get no dot.
  - *Scales* *(starting values)*. Front and side: 2 : 1 while outside diameter plus width is at most 29 mm for every ring, else 1.5 : 1 up to 38 mm, else 1 : 1. Cross-section: 10 : 1 while every ring is at most 5 mm wide, else 5 : 1. Both rings share a scale, and each caption names it.
  - *Foot:* five notes for the jeweller (finished sizes and what the ring size means; the note that goes with the *: US and UK sizes are approximate; how the weight was calculated, with the density of each metal used; what the metal value is, with the price per gram of every metal that counts, its date and the pair's total; what the files are, by name); the inside of each ring as a circle at true size, with a 50 mm line that shows whether the page was scaled in printing; and a QR code of the share link (D68: in M1 if it fits, else M2).
- **The link**: on a laptop it is copied; on a phone the share sheet opens, and where that is missing the link is copied. One line confirms: "Link copied. It shows the design as it is now."
- **The files** (D21, D69): one binary STL per ring, named `ring-a-size-17.5.stl`: the diameter as stored, with at least one decimal. A ring with a name uses it in place of "ring-a": lower case, the letters and digits of any alphabet kept, every run of other characters one hyphen, none at the ends (`sam-size-17.5.stl`). If nothing is left, the name is not used; if both rings give the same, "-a" and "-b" are added.
- **A size that is not measured** gets a note: "The size of ring B is not measured yet. The sheet asks the jeweller to measure it. Find my size". Where neither size is measured there is one note for both: "The ring sizes are not measured yet. The sheet asks the jeweller to measure them. Find my size". The button opens the size block of that ring on Each ring; for both, ring A's.
- The stage shows the pair. *Phone:* the design is written out in two lines under the rings ("Rounded all round · 4.0 × 1.7 mm · yellow gold, 14 karat / Ring B: 5.0 mm wide"); on a laptop the rail already says it.

### 4. The pair (D9, D84, D102)

- A pair is a shared design plus what differs per ring. On screen every property is in one of two states: the same for both, or different.
- In the design file the shared design is ring A's. A difference is stored as ring B's own value beside it, and an own value is never equal to the shared one. Ring A and a single ring have no own values (D102). One design therefore has one way of being written down.
- The shared steps write the shared value: ring A changes, and ring B with it unless it has its own. A control that opened on a difference changes ring A only until it is released (3.5). Each ring writes one ring's value. For ring B that is its own value, which disappears when it equals the shared one. For ring A the shared value moves, and ring B keeps what it had as its own value. On screen the result is always what was asked for: one value of one ring changed.
- Thickness following (D77) belongs to the design as a whole. It is on only while ring B has no shape, width or thickness of its own (D81, D100).

### 5. Ring size (D10, D62–D66, D85, D86, D101)

**The size block** on Each ring shows the size in the chosen system with the millimetres beside it, one line that says how it was found ("Not measured yet: an average size." · "Measured on this screen" · "Measured with a ruler" · "From the printed sheet" · "Typed in"), and the button "Find my size". The system's name is a button that lists the four systems. On a first visit the system follows the browser's first language *(starting value)*: US for `en-US` and `en-CA`; UK for `en-GB`, `en-IE`, `en-AU`, `en-NZ` and `en-ZA`; Dutch for everything else, plain `en` included.

**Not known** (D65): ring A starts at 17.5 mm and ring B at 20.0 mm, with a switch [Smaller 17.5 | Larger 20.0] per ring, labelled in the chosen size system (US: Smaller 7¼ | Larger 10¼). The flow never waits for a size.

**Find my size** opens a list of ways; on a phone it takes the whole screen, so a card or a ring can lie on it. The list comes from a data file, so M2's test rings slot in.

| Way | How it works |
|---|---|
| I know my size | Dutch, EU, US or UK, with − and + and typing; the other three systems are shown beside it. US and UK are marked "approximate". |
| Lay a ring on this screen | Step 1, once per device: hold a bank card against the screen and make the outline exactly as wide as the card (ID-1 card: 85.60 × 53.98 mm; in the stacked layout the card stands upright and its short side is used). Step 2: lay the ring on a circle and make the circle fill the inside of the ring, in steps of 0.25 mm. "Look straight down, with one eye." |
| Measure a ring with a ruler | The widest reading across the inside, taken twice, a quarter turn apart. The app takes the mean, rounded to 0.25 mm, and asks to measure once more if the two differ by more than 1 mm. |
| Print a sheet | An A4 page with its own check (a box the size of a bank card and a 100 mm line, D63), circles from 14.0 to 24.0 mm in steps of 0.5 for a ring the user owns, and a cut-out strip for the finger as second choice. The user enters the size found in millimetres, as printed in the circle or read at the slot, with − and + in steps of 0.25 mm. If the check fails, the answer is to print again at 100 %; there is no correction factor (D86). |
| I don't know yet | Marks the size as not measured and puts the ring at its average size again (17.5 mm for ring A, 20.0 mm for ring B). The Smaller or Larger switch shows again. |
| *M2:* test rings in plastic | D73–D75. |

- **The promise** (D66) stands under every way of measuring: "An estimate, within about half a millimetre. Your jeweller measures your finger before making the ring." A typed, known size shows only the second sentence. Under the list of ways the first sentence reads "Measuring at home gives an estimate, within about half a millimetre."
- **Sizes** (D62, D85, D101). The design stores the inside diameter in millimetres and how it was found. Dutch size = the diameter, in steps of 0.25 mm, written the Dutch way with a comma in both languages ("NL 17,5"). EU size = the circumference π × d in mm, rounded to a whole number (17.5 mm is 55). US size = (d / 25.4 − 0.458) / 0.032, in quarter sizes (17.5 mm is 7¼). UK size = the letter at step k = (d / 25.4 − 0.474) / 0.008, rounded, on the shops' letter scale A, A½, B … Z½, which has no I½ and no Y½ and on which A is step 0 (17.5 mm is O, 20.0 mm is U). The letters end at Z½, which is 22.0 mm: from 22.1 mm up the UK field reads "over Z½", and a UK size can be typed up to Z½. A typed I½ or Y½, which this scale does not have, is taken as the next size up, J or Z. Measured sizes fall on the 0.25 mm grid, and so does a typed Dutch size (the nearest quarter millimetre, a tie going up); a typed EU, US or UK size is stored at its exact diameter, rounded to 0.01 mm, so US 8 stays US 8. The range is 14.0–24.0 mm *(starting value)*. The system is chosen once and remembered; the millimetres are always shown beside it, with one decimal, or two where the second is not a zero (17.5 mm, 17.25 mm, 18.14 mm).
- **Between two sizes** the larger one is right. The screen, the ruler and the printed sheet say so: "Between two sizes? Take the larger one."
- **Wide rings.** From 6 mm wide *(starting value)* the size block adds: "A wide ring sits tighter. Your jeweller may advise a slightly larger size."
- **The screen set-up** is remembered per device and dropped when zoom, resolution or orientation changes. "Set up the screen again" is always offered. While the page is pinched in, the measuring circle and Real size say so and wait: "The page is zoomed in, so sizes are not true. Zoom out to go on."
- **Real size** (D47), on every step, shows each ring from the front and from the side at true size, with a 10 mm bar: "True size on this screen. Hold your own ring, or a finger, next to them." It needs the screen set-up once; opened from here, the set-up shows without "Step 1 of 2" and ends in the Real size view. On a phone each ring has its own row.

### 6. The printed sizing sheet

A4, in the language of the interface. Top: title and "Print at 100 % ("actual size"). Check the print before you measure." Then the bank-card box (85.60 × 53.98 mm: "Lay a bank card here. If it covers this box exactly, the print is true to size."), three numbered instructions beside it (check the print; a ring that fits; no ring: section 13), and the 100 mm line. Then 21 circles, 14.0 to 24.0 mm, each with its size inside and the EU size under it. Then the strip with a slot and a scale that reads the size directly (the scale mark for size d sits π × d from the slot). Bottom: the promise.

### 7. Price (D11, D57, D58, D94, D98)

- **What it is:** the value of the precious metal in the rings, with VAT: weight × the share of each counted metal in the alloy × today's price per gram, summed, × (1 + margin) × 1.21. Counted are gold, platinum, the palladium in white gold and the silver of a silver ring (D58, section 19). The margin is 0 % and stays a setting (Q20).
- **Where:** one figure in one place (section 2). On Each ring it is the chosen ring's value with the pair below it. On Metal every row shows the value the pair would have with that row chosen.
- **Details**, behind a tap: weight and value per ring, the pair, the sentence "What the gold in your rings is worth today, with 21 % VAT. A jeweller's price is higher: it also covers making the rings.", and the price per gram, before VAT, with its date. The sentence names what is counted in the rings taken together (D58). Where that is one metal it reads "the gold", "the platinum" or "the silver": yellow gold beside rose gold, or 14 beside 18 karat, is gold. Where it is gold and palladium, as in white gold alone or beside another gold, it reads "the gold and palladium" ("What the gold and palladium in your rings are worth today"). Every other mix reads "the metal". The price line gives each counted metal with its price per gram: one, two or three of them. Laptop: a small panel under the figure. Phone: a sheet from the bottom.
- **Rounding** (D98): each ring's value is rounded by itself: to €10 from €100 up, to €5 from €20 to €100, to €1 below €20, a half going up, and never to less than €1. The pair is the sum of the two rounded values, so the figures on screen and on the sheet always add up. Always with "≈". The figure follows a slider live, in the same steps.
- **Weight** is shown in grams to one decimal, a half going up; the pair's weight is the sum of the two rounded weights. The value is worked out from the weight before rounding.
- **Prices:** a dated price file ships with the app, so a figure is there at once. Today's prices replace it quietly. If they cannot be loaded, the figure stays and the details say "Prices of 14 December 2026. Today's prices could not be loaded." Once prices are more than two days old, their date also shows under the figure: "prices of 14 December 2026".
- Euro only. English "€1,080", Dutch "€ 1.080".

### 8. Undo, saving, sharing, and when things go wrong (D22, D44, D87, D88)

- **Two people** (D44). The app is made for two people at one screen. To carry on apart, one sends the other the link; each then has a copy, and a link sent back is compared before it replaces anything. Nothing is synchronised live.
- **Undo and redo.** Every change is one step; a drag is one step. Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z and Ctrl+Y work. A short line says what came back: "Undone: width back to 4.0 mm". A change that leaves everything as it was is not a step. The last 50 steps are saved with the design and survive a reload.
- **Autosave.** The design and where the visitor was (step, chips, size system, language, screen set-up) are kept in the browser. A returning visitor lands in their design, at the step they left. There is no library of designs.
- **Start again** (and "New design" on Done) goes back to the Classic design on Start, with the chips cleared. Ring sizes, names and the choice between a pair and one ring stay: they belong to the people, not to the design. It asks nothing, because it is one undo step.
- **The share link** holds the whole design, with names and sizes, in the part of the address after the #. That part is never sent to a server. It does not hold the step or the language. A link opens on Done with every step open. The address is cleaned as soon as the link has been read, whatever the outcome. A link pasted into a page that is already open is handled the same way.
- **A link over an own design.** If the visitor has a design of their own (at least one saved step of history) and the link differs from it, a dialog shows both as cards: a picture and three lines each (metal, widths, shape), with the parts that differ in blue and, when more differs, a fourth line "also different: finish, sizes". The buttons are "Keep mine" and "Open the link". Undo brings the own design back. With no own design, or an equal one, the link simply opens. There is no live sync: the link is a copy (D44).
- **Old and broken links.** A link from an older version is upgraded step by step and opens. A link from a newer version says "This link was made with a newer version. Reload the page to open it." A damaged link says so and leaves the visitor's own design untouched. A link with values that cannot be made opens with those values corrected, and says so: "Some values in this link could not be made and were changed." Only a correction raises that line: a value moved into its range or onto its step, something unknown or missing replaced by its default, a name cut short, a third ring dropped. Writing the same design down the normal way does not (section 14).
- **A saved design that cannot be read** (damaged, or written by a newer version) is set aside untouched under a second name. The app starts with the Classic pair and says so: "The design saved in this browser could not be read. You are starting with a new one." A saved design that can be read but needed a correction opens corrected, and says so as a link does: "Some values in your design could not be made and were changed."
- **No 3D** (D80). If the browser cannot show 3D, one message takes the place of the steps and the stage, under the top bar: "This browser can't show the rings in 3D. Your design is safe. Open it in another browser, or on your phone, with this link.", the link with a copy button, and a hint about graphics acceleration. If 3D is lost while in use, it comes back by itself; if it is not back within 5 s, the same message appears with "Try again". A drawing mode is parked.
- **Storage blocked or full:** the app works, with a note: "Your design can't be saved in this browser. Use Share to keep it."
- **Clipboard blocked:** the link appears in a field to copy by hand, under the line "The link could not be copied. Copy it here."
- **Old browser:** a browser older than the baseline of section 18 cannot run the app. It gets a plain message in both languages, written in `index.html` and switched on by a small script of the old kind: "This browser is too old for Ringcreator. Please use a current version of Chrome, Edge, Firefox or Safari."
- **Offline:** there is no install in M1. A page that is open keeps working, with the last prices.

### 9. Look and camera (D16, D17, D41, D49–D52)

**Four views.**

| View | Where | What it shows |
|---|---|---|
| The pair | Start, Metal and Done; Shape and Width at rest | both rings standing side by side, each turned about 34° towards the other |
| Cut open | Shape and Width while a control is in use, and Each ring while its width, thickness or shape control is in use; all the time while fine-tuning is open; the Cut open button on every step | one ring cut through: on Each ring the chosen ring, otherwise ring A. The cut face is off-white (the cut colour of section 10) with blue hatching, with the sizes drawn on it |
| Each ring | Each ring | the chosen ring in front, the other behind it |
| Real size | the Real size button on every step | front and side of each ring, flat and at true size |

- A move between views takes about 0.4 s. With "reduce motion" set, views cross-fade.
- **Turning.** A drag to the side turns the rings about the vertical axis, the pair as one; the light stays where it is, so the reflections move over the metal. A drag up or down moves the camera between 5° and 60° above the floor, and the picture follows the hand: pulling it down shows the rings more from above (D130). Pinch or wheel zooms between 0.6 and 2.5 times. A double tap or double click resets. Arrow keys turn and tilt in steps of 10° when the picture has focus; the up arrow raises the camera. *(The angles, the zoom limits and the step are starting values.)*
- **Cut open.** By the button it stays, from step to step, until the button is pressed again or Real size is switched on. By a shape or size control it returns 1.5 s after release; while fine-tuning is open it stays. While Real size is on, a control does not cut the band open: the true-size view stays and follows the values. The sizes are drawn only in the pose the app sets, nearly square-on to the cut; turning hides them.
- **Idle motion.** On Start and Done only, after 6 s of rest, the pair sways 8° each way, once in 12 s *(starting values)*. It stops at any touch, after 60 s, in a hidden tab, and never runs with "reduce motion".
- **Light and material.** Tone mapping Khronos PBR Neutral (D49). A light tent built in code (D50): warm for yellow and rose gold, neutral for white gold, platinum and silver. Two soft shadows under each ring. The canvas is transparent over the page backdrop. Polished has roughness 0.07 and matte 0.34 *(starting values)*.
- **Metal colours** (D51, D132), linear sRGB, measured values but for yellow gold, which was tuned at the M1 review: yellow 14 k 0.976, 0.759, 0.446 · yellow 18 k 0.980, 0.740, 0.380 · rose 18 k 0.962, 0.679, 0.470 · rose 14 k 0.945, 0.648, 0.480 *(the measured value of red gold, standing in: the research found none for 14 karat rose)* · white gold (rhodium) 0.797, 0.762, 0.737 · platinum 0.759, 0.718, 0.668 · silver 0.965, 0.955, 0.925 *(by eye)*. The yellow of 18 karat is the one of the look-development renders and the mockups; with the measured one (0.968, 0.706, 0.459) it could hardly be told from rose. 14 karat lies halfway between that yellow and its own measured value (0.971, 0.777, 0.512).
- **Quality.** A frame is drawn only when something changes. While dragging, the pixel ratio drops and a lighter mesh is used; full quality is back within 0.3 s of letting go (section 17).

### 10. Visual identity (D18, D52)

- **Type:** Inter only (variable, upright, plus an italic subset for the jeweller's term, loaded when first needed). Tabular figures. Body 13 px, small text never under 12 px in running copy, headline 22 px semibold, large values 22–30 px medium.
- **Colour:**

| Token | Value | Use |
|---|---|---|
| tent | `#FDFCFA` | the brightest surface: the middle of the stage, card pictures |
| paper | `#F2F0EC` | the edge of the stage backdrop, quiet surfaces |
| paper-2 | `#E8E5DF` | slider tracks |
| line | `#DAD6CF` | hairlines, card and button borders |
| ink | `#22201D` | text, primary buttons, the active step |
| ink-2 | `#5C5853` | secondary text |
| ink-3 | `#8D8881` | inactive or decorative only; borders that carry meaning |
| drafting blue | `#2F4A78`, wash `#E7ECF4` | the only accent: selection, recommended bands, links, and every drawing |
| amber | `#8A5800`, wash `#F6ECD6` | warnings |
| red | `#A3271F`, wash `#F5E1DE` | what cannot be made |
| cut | `#F6F4EF` | the cut face of the band, on the stage and on the shape cards |

- **Backdrop:** a soft radial gradient from tent in the middle to paper at the edges, in CSS, behind a transparent canvas. No shadows in the interface; the only shadows are under the rings.
- **Signature:** the hatched, dimensioned cross-section in drafting blue. It is the cut-open view, the shape cards, the sheet and the sizing sheet.
- **Controls:** buttons 36 px high with a 10 px radius (44 px and 12 px for the main action); the primary button is ink with near-white text. Chips 28 px, fully rounded; selected chips are blue on blue wash with a check mark. Cards have a 12 px radius and a hairline border; the selected card has a blue border, a blue wash and a check badge. Sliders have a 4 px track, a 10 px recommended band and a 24 px white thumb with an ink border. Icons are line icons with a 1.6 px stroke. Light theme only.

### 11. Accessibility (D95)

Target: WCAG 2.1 AA.

- **Keyboard.** The rail is a tab list, cards are a radio group, chips are toggle buttons. A slider is the browser's own range input with a number field beside it; the ruler on a phone is drawn by the app and behaves like one (the slider role, arrow keys, Page Up and Page Down, Home and End). Every drag has buttons beside it. The focus ring is always visible.
- **Screen reader.** The picture is one image with a sentence describing the design ("Two rings, rounded all round, 4 mm wide, yellow gold"). Everything the picture shows is also in words. Warnings are announced politely; the price is announced on release, not while dragging. The page language follows the switch.
- **Never colour alone.** Every mark has an icon of its own shape, and words beside it or as its name; recommended, warning and impossible differ in pattern as well as colour.
- **Contrast** (calculated): ink on the three surfaces 12.9–15.8 : 1; ink-2 5.6–6.9; blue 7.0–8.6; amber 4.8–5.9; red 5.8–7.1; near-white on ink 15.8 and on blue 8.6. Ink-3 reaches 3.1–3.4 on tent and paper, so it is for inactive or decorative things, and for borders that carry meaning on those two surfaces only. The hairline colour (1.2–1.4) never carries meaning alone.
- **Size and motion.** On a touch screen every target is at least 44 px in both directions; a control that is drawn smaller (a chip, a 36 px button) gets a larger touch area. The app works at 200 % zoom and at 320 px wide. "Reduce motion" is honoured. The sheet is real text.

### 12. Speed budget on the review phone (D72, D93)

Google Pixel 6, Chrome. Checked at every milestone review.

| What | Budget |
|---|---|
| First visit, download | about 0.7 MB compressed: 3D library 0.4 MB, app code at most 200 KB (D105), fonts about 80 KB, first still at most 40 KB, data and styles at most 30 KB |
| Picture and working controls | within 1.2 s |
| 3D takes over | within 3 s on a good 4G connection (9 Mbit/s); within 1 s from cache |
| A touch on a control | at most 4 ms of work on the main thread; the picture follows within 50 ms (95th percentile), or 75 ms on a ring with hammered or sparkle (D149) |
| Dragging | at least 60 frames a second at lowered quality |
| 3D file | about 1 s per ring, in the background; the page never freezes longer than 50 ms |
| Small pictures | one per frame, never all at once |
| Nothing moving | no frames drawn |

Measured on 21 December 2026: three.js r188 is published unminified only (the npm package 0.188.0 holds no minified core build): `three.module.js` 675,006 bytes and `three.core.js` 1,500,994 bytes, together 431 KB with gzip and 378 KB with Brotli at level 5. That is why the first picture is a still (D92).

**How it is measured.** The address ending in `?speed` shows a small readout on the page: the time to the first picture and to the 3D taking over, the frames per second while dragging, the longest task, and the time a 3D file took. The owner opens it on the Pixel 6 at each review, and the numbers go into the review notes.

### 13. Words

English and Dutch. A middle dot separates items in one row. Numbers use a decimal point in English and a comma in Dutch. Sizes, prices, dates and names in the rows are examples; the app fills in the real ones. Where a ring has a name, a label in the interface reads "Sam" and a sentence reads "Sam's ring" (Dutch: "de ring van Sam") in place of "Ring A" and "ring A". The sheet keeps "Ring A" and "ring A", with the name beside the head of the column (3.5). Sentences that are put together from a design (the lines on the rail, the description for screen readers, the lines in the link dialog and on Done, the undo line) come from one function in the core, with their patterns in the language files; the last table of this section gives the patterns. Strings that are not listed here (labels for screen readers, button titles) are written during the build in the same voice, in both languages, and listed for the owner at the M1 review.

**Frame and Start**

| English | Dutch |
|---|---|
| Start · Shape · Width · Metal · Each ring · Done | Start · Vorm · Breedte · Metaal · Per ring · Klaar |
| Ring size (the name of the Each ring step with one ring) | Ringmaat |
| Next · Back · Cut open · Real size · Share | Verder · Terug · Doorsnede · Ware grootte · Delen |
| ≈ €750 metal value for the pair, without the goldsmith's work | ≈ € 750 metaalwaarde voor het paar, zonder het werk van de goudsmid |
| Design your wedding rings | Ontwerp jullie trouwringen |
| Pick a starting point. You can change everything later. | Kies een beginpunt. Alles kan later nog anders. |
| A pair · One ring | Een paar · Eén ring |
| Look: Classic · Vintage · Modern · Minimal | Stijl: Klassiek · Vintage · Modern · Minimalistisch |
| Feel: Slim · Comfortable · Substantial | Gevoel: Slank · Comfortabel · Stevig |
| **Classic.** Softly rounded, 4 mm, yellow gold | **Klassiek.** Zacht gebold, 4 mm, geelgoud |
| **Slim.** Narrow and light, 2.5 mm, rose gold | **Slank.** Smal en licht, 2,5 mm, roségoud |
| **Flat.** Flat and crisp, 5 mm, platinum | **Vlak.** Vlak en strak, 5 mm, platina |
| **Soft.** Low dome, 3 and 5 mm, yellow gold | **Zacht.** Laag gebold, 3 en 5 mm, geelgoud |
| **Bold.** High dome, 6 mm, yellow gold | **Stoer.** Hoog gebold, 6 mm, geelgoud |
| **Ridge.** Two slopes and a ridge, 4 mm, white gold | **Scherp.** Twee schuine vlakken met een rug, 4 mm, witgoud |
| Other designs | Andere ontwerpen |
| No design matches both choices. Here are all eight. | Geen ontwerp past bij beide keuzes. Hier zijn ze alle acht. |
| Free, no account. You leave with a sheet for your jeweller and a 3D file of each ring. | Gratis, zonder account. Jullie krijgen een blad voor jullie juwelier en een 3D-bestand van elke ring. |
| *On the rail:* A pair · Classic · One ring · 17.5 and 20.0 mm · width differs · width and metal differ · 3 things differ · B differs | *Op de rail:* Een paar · Klassiek · Eén ring · 17,5 en 20,0 mm · breedte verschilt · breedte en metaal verschillen · 3 dingen verschillen · B wijkt af |

**Shape**

| English | Dutch |
|---|---|
| The band, cut through. Both rings get this shape. | De ring in doorsnede. Beide ringen krijgen deze vorm. |
| **Rounded all round.** Rounded inside and out, the most comfortable to wear · *court* | **Rondom bol.** Bol van buiten en van binnen, draagt het prettigst · *bol, comfort fit* |
| **Rounded outside.** Rounded outside, flat inside, the classic wedding band · *D-shape* | **Bol van buiten.** Bol van buiten, vlak van binnen, de klassieke trouwring · *D-profiel* |
| **Flat, soft inside.** Flat outside, rounded inside, a modern look that slips on easily · *flat court* | **Vlak, zacht van binnen.** Vlak van buiten, bol van binnen: strak, en schuift makkelijk om je vinger · *flat court* |
| **Flat.** Flat inside and out, crisp and contemporary · *flat* | **Vlak.** Vlak van buiten en van binnen, strak en eigentijds · *vlak* |
| **High dome.** A high, full dome, soft and traditional · *half-round* | **Hoog gebold.** Hoog en vol gebold, zacht en traditioneel · *halfrond* |
| **Ridge.** Two slopes that meet in a ridge, sharp and distinctive · *knife-edge* | **Dakvorm.** Twee schuine vlakken met een rug in het midden, scherp en uitgesproken · *knife-edge* |
| Other shapes · Fine-tune · All shapes · Back to the standard shape | Andere vormen · Verfijnen · Alle vormen · Terug naar de standaardvorm |
| No shape matches both choices. Here are all six. | Geen vorm past bij beide keuzes. Hier zijn ze alle zes. |
| **Dome.** How far the outside rises in the middle. (low, high) | **Bolling.** Hoe ver de buitenkant in het midden omhoogkomt. (laag, hoog) |
| **Inside curve.** A rounded inside slides over the knuckle more easily. (flat, rounded) | **Bolling binnenkant.** Een bolle binnenkant glijdt makkelijker over de knokkel. (vlak, bol) |
| **Edges.** How much the four edges are rounded. (crisp, soft) | **Randen.** Hoe sterk de vier randen zijn afgerond. (scherp, zacht) |
| **Ridge height.** How high the ridge stands. (low, high) | **Hoogte van de rug.** Hoe hoog de rug staat. (laag, hoog) |
| This band is too narrow for a higher curve. | Deze ring is te smal voor een hogere bolling. |
| The band, cut through. The hatched shape is solid metal. | De ring in doorsnede. Het gearceerde vlak is massief metaal. |
| *On the drawing:* width · thickness · dome · ridge · side · inside curve · R · inside, against your finger | *Op de tekening:* breedte · dikte · bolling · rug · zijkant · bolling binnenkant · R · binnenkant, tegen je vinger |

**Width**

| English | Dutch |
|---|---|
| *For a screen reader, on a phone:* How wide and how thick should the band be? | *Voor een schermlezer, op een telefoon:* Hoe breed en hoe dik moet de ring worden? |
| Width · Most wedding rings are 3 to 6 mm wide. | Breedte · De meeste trouwringen zijn 3 tot 6 mm breed. |
| Thickness · 1.5 to 2.0 mm wears well. A thinner ring can bend out of shape. | Dikte · 1,5 tot 2,0 mm draagt goed. Een dunnere ring kan vervormen. |
| suggested · recommended · thin | voorstel · aanbevolen · dun |
| Slim 1.5 · Comfortable 1.7 · Substantial 2.0 | Slank 1,5 · Comfortabel 1,7 · Stevig 2,0 |
| 4 mm wide and 1.7 mm thick: a balanced band that feels solid without being heavy. | 4 mm breed en 1,7 mm dik: een ring in balans, stevig zonder zwaar te zijn. |
| A different width for each of you? You set that in Each ring. | Voor ieder een andere breedte? Dat kan bij Per ring. |
| **Thin.** A ring under 1.5 mm can bend out of shape with daily wear. Make it 1.5 mm | **Dun.** Een ring onder 1,5 mm kan bij dagelijks dragen vervormen. Maak er 1,5 mm van |
| **0.8 mm is the thinnest that can be made.** The ring stays at 0.8 mm. | **0,8 mm is het dunste dat gemaakt kan worden.** De ring blijft 0,8 mm. |
| **3.0 mm is the thickest this app makes.** The ring stays at 3.0 mm. | **3,0 mm is het dikste dat deze app maakt.** De ring blijft 3,0 mm. |
| **1.5 mm is the narrowest this app makes.** The ring stays at 1.5 mm. | **1,5 mm is het smalste dat deze app maakt.** De ring blijft 1,5 mm. |
| **10.0 mm is the widest this app makes.** The ring stays at 10.0 mm. | **10,0 mm is het breedste dat deze app maakt.** De ring blijft 10,0 mm. |
| For this shape and width we suggest 1.7 mm. Use 1.7 mm | Bij deze vorm en breedte stellen we 1,7 mm voor. Gebruik 1,7 mm |

The sentence for the two numbers together. Width is narrow under 3 mm, medium from 3 mm to under 6 mm, and wide from 6 mm. Thickness is light at 0.2 mm or more under the suggestion, balanced within 0.1 mm of it, solid at 0.2 mm or more over it. Under 1.5 mm the warning takes the sentence's place. Narrow and light is therefore rare: only a Ridge of 2.3 to 2.9 mm wide can show it. Each sentence starts with the numbers ("4 mm wide and 1.7 mm thick:" · "4 mm breed en 1,7 mm dik:").

| Width, thickness | English | Dutch |
|---|---|---|
| narrow, light | a fine, light band that you hardly feel. | een fijne, lichte ring die je nauwelijks voelt. |
| narrow, balanced | a slim band with enough body to keep its shape. | een smalle ring met genoeg stevigheid om zijn vorm te houden. |
| narrow, solid | narrow but thick, a band that stands tall on the finger. | smal maar dik, een ring die hoog op de vinger staat. |
| medium, light | a light band that sits low on the finger. | een lichte ring die laag op de vinger ligt. |
| medium, balanced | a balanced band that feels solid without being heavy. | een ring in balans, stevig zonder zwaar te zijn. |
| medium, solid | a sturdy band with real weight to it. | een stevige ring met echt gewicht. |
| wide, light | a wide band, kept light and low. | een brede ring, licht en laag gehouden. |
| wide, balanced | a wide band with the weight to match. | een brede ring met het gewicht dat erbij hoort. |
| wide, solid | a bold, heavy band that is meant to be seen. | een stoere, zware ring die gezien mag worden. |

**Metal**

| English | Dutch |
|---|---|
| 14 karat · 18 karat | 14 karaat · 18 karaat |
| 14 karat is the Dutch standard: harder, and it costs less. 18 karat holds more gold: richer in colour, heavier and a little softer. | 14 karaat is in Nederland de standaard: harder en voordeliger. 18 karaat bevat meer goud: rijker van kleur, zwaarder en iets zachter. |
| **Yellow gold.** Warm and classic. Keeps its colour for life. | **Geelgoud.** Warm en klassiek. Houdt zijn kleur een leven lang. |
| **White gold.** Bright white from a thin coat of rhodium. The coat wears off with time; a jeweller renews it. | **Witgoud.** Helderwit door een dun laagje rhodium. Dat laagje slijt op den duur; een juwelier brengt het opnieuw aan. |
| **Rose gold.** Soft pink, from the copper in the alloy. | **Roségoud.** Zachtroze, door het koper in de legering. |
| **Platinum.** White by nature, heavy and hard-wearing. Scratches turn it softly matte. | **Platina.** Van nature wit, zwaar en slijtvast. Krassen maken het zacht mat. |
| **Silver.** Costs little, but soft: it scratches and bends sooner, and it darkens. | **Zilver.** Kost weinig, maar is zacht: het krast en buigt sneller, en het loopt donker aan. |
| Finish: Polished · Matte | Afwerking: Gepolijst · Mat |

**Each ring**

| English | Dutch |
|---|---|
| Ring A · Ring B · Add names | Ring A · Ring B · Namen toevoegen |
| Ring size · Not measured yet: an average size. · Smaller · Larger · Find my size | Ringmaat · Nog niet gemeten: een gemiddelde maat. · Kleiner · Groter · Mijn maat bepalen |
| Measured on this screen · Measured with a ruler · From the printed sheet · Typed in | Gemeten op dit scherm · Gemeten met een liniaal · Van het geprinte blad · Ingevuld |
| Same for both · Different | Voor beide gelijk · Verschillend |
| *In an open row, where the two rings differ:* Ring A: 4.0 mm wide · Match ring A · Match ring B | *In een open rij, waar de twee ringen verschillen:* Ring A: 4,0 mm breed · Gelijk maken aan ring A · Gelijk maken aan ring B |
| recommended for this size | aanbevolen bij deze maat |
| On a larger hand a band looks narrower. For the same look as ring A: 4.5 mm. Use 4.5 mm | Aan een grotere hand lijkt een ring smaller. Voor hetzelfde beeld als ring A: 4,5 mm. Gebruik 4,5 mm |
| On a smaller hand a band looks wider. For the same look as ring B: 4.5 mm. Use 4.5 mm | Aan een kleinere hand lijkt een ring breder. Voor hetzelfde beeld als ring B: 4,5 mm. Gebruik 4,5 mm |
| Changes here apply to ring B only. To change both rings, go back to Shape, Width or Metal. | Wat je hier verandert, geldt alleen voor ring B. Beide ringen veranderen? Ga terug naar Vorm, Breedte of Metaal. |
| Ring B has its own width: 5.0 mm. This slider changes ring A. Make them the same | Ring B heeft een eigen breedte: 5,0 mm. Deze schuifregelaar verandert ring A. Maak ze gelijk |
| *The same line elsewhere:* Ring B has its own thickness: 2.0 mm. · Ring B has its own shape: Flat. These cards change ring A. · *with fine-tuning open:* These sliders change ring A. · *the same shape, fine-tuned differently:* Ring B has its own fine-tuning of this shape. · Ring B has its own metal: platinum. These rows change ring A. · Ring B has its own finish: matte. This switch changes ring A. | *Dezelfde regel op andere plekken:* Ring B heeft een eigen dikte: 2,0 mm. · Ring B heeft een eigen vorm: Vlak. Deze kaarten veranderen ring A. · *met verfijnen open:* Deze schuifregelaars veranderen ring A. · *dezelfde vorm, anders verfijnd:* Ring B heeft een eigen verfijning van deze vorm. · Ring B heeft een eigen metaal: platina. Deze rijen veranderen ring A. · Ring B heeft een eigen afwerking: mat. Deze schakelaar verandert ring A. |
| *Once ring A has been brought to ring B's value:* Both rings are 5.0 mm wide now. This slider still changes ring A only. Change both · Both rings are 2.0 mm thick now. · Both rings have the same shape now. These cards still change ring A only. · Both rings are the same metal now. These rows still change ring A only. · Both rings have the same finish now. This switch still changes ring A only. | *Zodra ring A op de waarde van ring B staat:* Beide ringen zijn nu 5,0 mm breed. Deze schuifregelaar verandert nog steeds alleen ring A. Beide veranderen · Beide ringen zijn nu 2,0 mm dik. · Beide ringen hebben nu dezelfde vorm. Deze kaarten veranderen nog steeds alleen ring A. · Beide ringen zijn nu van hetzelfde metaal. Deze rijen veranderen nog steeds alleen ring A. · Beide ringen hebben nu dezelfde afwerking. Deze schakelaar verandert nog steeds alleen ring A. |
| ≈ €490 metal value of ring B · the pair ≈ €840 · *on a phone, in the top bar:* ≈ €490 ring B | ≈ € 490 metaalwaarde van ring B · het paar ≈ € 840 · *op een telefoon, in de bovenbalk:* ≈ € 490 ring B |
| *With names:* Sam · Robin · Match Sam's ring · Sam's ring: 4.0 mm wide · Robin's ring has its own width: 5.0 mm. This slider changes Sam's ring. · ≈ €490 metal value of Robin's ring · *in the top bar:* ≈ €490 Robin · *on the rail:* Robin differs | *Met namen:* Sam · Robin · Gelijk maken aan de ring van Sam · De ring van Sam: 4,0 mm breed · De ring van Robin heeft een eigen breedte: 5,0 mm. Deze schuifregelaar verandert de ring van Sam. · ≈ € 490 metaalwaarde van de ring van Robin · *in de bovenbalk:* ≈ € 490 Robin · *op de rail:* Robin wijkt af |
| *Chips on a phone:* Size · Width · Thickness · Shape · Metal · Finish | *Chips op een telefoon:* Maat · Breedte · Dikte · Vorm · Metaal · Afwerking |
| A wide ring sits tighter. Your jeweller may advise a slightly larger size. | Een brede ring zit strakker. Je juwelier kan een iets grotere maat adviseren. |

**Ring size**

| English | Dutch |
|---|---|
| I know my size · Type it in: Dutch, EU, US or UK. | Ik weet mijn maat · Vul hem in: Nederlands, EU, US of UK. |
| Lay a ring on this screen · A ring that fits the right finger. You need a bank card once. | Leg een ring op dit scherm · Een ring die past om de juiste vinger. Je hebt één keer een bankpas nodig. |
| Measure a ring with a ruler · Straight across the inside of a ring that fits. | Meet een ring met een liniaal · Recht over de binnenkant van een ring die past. |
| Print a sheet · Circles for a ring that fits, and a strip for your finger. | Print een blad · Cirkels voor een ring die past, en een strookje voor je vinger. |
| I don't know yet · Use an average size for now. | Ik weet het nog niet · Gebruik voorlopig een gemiddelde maat. |
| An estimate, within about half a millimetre. Your jeweller measures your finger before making the ring. | Een schatting, op ongeveer een halve millimeter nauwkeurig. Je juwelier meet je vinger voordat de ring wordt gemaakt. |
| *Under the list of ways:* Measuring at home gives an estimate, within about half a millimetre. Your jeweller measures your finger before making the ring. | *Onder de lijst:* Thuis meten geeft een schatting, op ongeveer een halve millimeter nauwkeurig. Je juwelier meet je vinger voordat de ring wordt gemaakt. |
| Set up the screen · Step 1 of 2 · Hold a bank card against the screen (on a phone: upright against the screen). Make the outline exactly as wide as the card. · It matches | Scherm instellen · Stap 1 van 2 · Houd een bankpas tegen het scherm (op een telefoon: rechtop tegen het scherm). Maak de omtrek precies zo breed als de pas. · Het klopt |
| Measure the ring · Step 2 of 2 · Lay the ring on the circle. Make the circle fill the inside of the ring exactly. · Look straight down, with one eye. · Use 17.5 mm | Ring meten · Stap 2 van 2 · Leg de ring op de cirkel. Maak de cirkel precies zo groot als de binnenkant van de ring. · Kijk recht van boven, met één oog. · Gebruik 17,5 mm |
| Dutch size: the inside diameter in millimetres · approximate · Use this size | Nederlandse maat: de binnendiameter in millimeters · bij benadering · Deze maat gebruiken |
| NL 17,5 · EU 55 · US 7¼ · UK O · over Z½ | NL 17,5 · EU 55 · US 7¼ · UK O · boven Z½ |
| Sizes run from 14 to 24 mm. The ring stays at 24.0 mm. | De maten lopen van 14 tot 24 mm. De ring blijft 24,0 mm. |
| inside diameter 17.5 mm · circumference 55.0 mm | binnendiameter 17,5 mm · omtrek 55,0 mm |
| *In the outline of the card:* bank card, ID card or driving licence | *In de omtrek van de pas:* bankpas, identiteitskaart of rijbewijs |
| US and UK sizes differ a little from jeweller to jeweller. The millimetres are what counts. | Amerikaanse en Britse maten verschillen een beetje per juwelier. De millimeters tellen. |
| Lay the ruler across the inside of the ring and find the widest reading, in millimetres. Turn the ring a quarter turn and measure again. · First reading · Second reading | Leg de liniaal over de binnenkant van de ring en zoek de grootste afstand, in millimeters. Draai de ring een kwartslag en meet nog een keer. · Eerste meting · Tweede meting |
| The two readings differ by more than 1 mm. Measure once more. | De twee metingen verschillen meer dan 1 mm. Meet nog een keer. |
| Print the sheet at 100 % ("actual size"). Check it with a bank card or the 100 mm line. · Print the sheet · Enter the size you found, in millimetres | Print het blad op 100 % ("werkelijke grootte"). Controleer het met een bankpas of de lijn van 100 mm. · Blad printen · Vul de maat in die je hebt gevonden, in millimeters |
| Between two sizes? Take the larger one. | Tussen twee maten? Neem de grootste. |
| True size on this screen. Hold your own ring, or a finger, next to them. · Set up the screen again | Ware grootte op dit scherm. Houd je eigen ring, of een vinger, ernaast. · Scherm opnieuw instellen |
| *Sheet:* Ring size sheet · Print at 100 % ("actual size"). Check the print before you measure. · Lay a bank card here · If it covers this box exactly, the print is true to size. · This line is 100 mm long. | *Blad:* Ringmaatblad · Print op 100 % ("werkelijke grootte"). Controleer de print voordat je meet. · Leg hier een bankpas · Past hij precies op dit vak, dan klopt de print. · Deze lijn is 100 mm lang. |
| *Sheet, the three numbered instructions:* **1 Check the print.** Lay a bank card on the box, or measure the line under it. · **2 A ring that fits.** Lay it on the circles. The right circle just shows inside the ring, all round. · **3 No ring.** Cut out the strip and wrap it round the finger. Less exact than a ring. | *Blad, de drie genummerde stappen:* **1 Controleer de print.** Leg een bankpas op het vak, of meet de lijn eronder. · **2 Een ring die past.** Leg hem op de cirkels. De juiste cirkel is rondom nog net te zien binnen de ring. · **3 Geen ring.** Knip het strookje uit en leg het om de vinger. Minder nauwkeurig dan een ring. |
| Cut along the dashes and cut the slot. Push the pointed end through the slot, pull it snug and read the size at the slot. | Knip langs de stippellijn en knip de sleuf open. Steek de punt door de sleuf, trek het strookje aan en lees de maat af bij de sleuf. |

**Price and Done**

| English | Dutch |
|---|---|
| Metal value · Ring A · Ring B · The pair | Metaalwaarde · Ring A · Ring B · Het paar |
| What the gold in your rings is worth today, with 21 % VAT. A jeweller's price is higher: it also covers making the rings. | Wat het goud in jullie ringen vandaag waard is, met 21 % btw. De prijs bij een juwelier is hoger: daar zit ook het maken van de ringen in. |
| *White gold:* What the gold and palladium in your rings are worth today, with 21 % VAT. | *Witgoud:* Wat het goud en palladium in jullie ringen vandaag waard zijn, met 21 % btw. |
| Gold €109.47 per gram before VAT, 21 December 2026. | Goud € 109,47 per gram zonder btw, 21 december 2026. |
| the gold · the platinum · the silver · the gold and palladium · the metal (in the sentence above; section 7 says which) | het goud · het platina · het zilver · het goud en palladium · het metaal |
| *The metals in that line: each counted metal once, in the order gold, palladium, platinum, silver.* Gold €109.47 and palladium €27.79 · Platinum €39.98 · Silver €1.28 · Gold €109.47 and platinum €39.98 · Gold €109.47, palladium €27.79 and platinum €39.98 | *De metalen in die regel: elk meegeteld metaal één keer, in de volgorde goud, palladium, platina, zilver.* Goud € 109,47 en palladium € 27,79 · Platina € 39,98 · Zilver € 1,28 · Goud € 109,47 en platina € 39,98 · Goud € 109,47, palladium € 27,79 en platina € 39,98 |
| Prices of 14 December 2026. Today's prices could not be loaded. | Prijzen van 14 december 2026. De prijzen van vandaag konden niet worden geladen. |
| *Under the figure, once prices are more than two days old:* prices of 14 December 2026 | *Onder het bedrag, als de prijzen ouder zijn dan twee dagen:* prijzen van 14 december 2026 |
| Take the sheet to a jeweller. They measure your fingers and make the rings. | Neem het blad mee naar een juwelier. Die meet jullie vingers en maakt de ringen. |
| **Sheet for your jeweller.** One page with every size, a drawing of the band and a true-size circle for each ring. · PDF · *the button's name:* Print or save as PDF | **Blad voor jullie juwelier.** Eén pagina met alle maten, een tekening van de ring en van elke ring een cirkel op ware grootte. · Pdf · *de naam van de knop:* Printen of opslaan als pdf |
| **Link to this design.** Opens it on any phone or computer. The design is in the link itself; nothing is stored on a server. · Copy link · Share | **Link naar dit ontwerp.** Opent het op elke telefoon of computer. Het ontwerp zit in de link zelf; er wordt niets op een server opgeslagen. · Link kopiëren · Delen |
| **3D file of each ring.** A solid model at finished size, in millimetres. No shrinkage allowance, no sprues. | **3D-bestand van elke ring.** Een massief model op eindmaat, in millimeters. Zonder krimptoeslag, zonder gietkanalen. |
| Names on the sheet · optional | Namen op het blad · niet verplicht |
| The size of ring B is not measured yet. The sheet asks the jeweller to measure it. Find my size | De maat van ring B is nog niet gemeten. Op het blad staat dat de juwelier hem meet. Mijn maat bepalen |
| *Neither size measured:* The ring sizes are not measured yet. The sheet asks the jeweller to measure them. Find my size | *Geen van beide gemeten:* De ringmaten zijn nog niet gemeten. Op het blad staat dat de juwelier ze meet. Mijn maat bepalen |
| Start again · New design | Opnieuw beginnen · Nieuw ontwerp |

**The sheet for the jeweller**

| English | Dutch |
|---|---|
| Wedding bands for Sam & Robin · Wedding bands · Wedding band for Sam · Wedding band | Trouwringen voor Sam & Robin · Trouwringen · Trouwring voor Sam · Trouwring |
| Specification for the jeweller · 21 December 2026 · sizes in millimetres | Specificatie voor de juwelier · 21 december 2026 · maten in millimeters |
| Front and side · scale 2 : 1 (or 1.5 : 1, or 1 : 1) · inside · outside | Voor- en zijaanzicht · schaal 2 : 1 (of 1,5 : 1, of 1 : 1) · binnen · buiten |
| Cross-section · scale 10 : 1 (or 5 : 1) | Doorsnede · schaal 10 : 1 (of 5 : 1) |
| Ring size · inside diameter | Ringmaat · binnendiameter |
| Width · Thickness · at the centre · Shape · Metal · Finish · Details · None · Weight · Metal value | Breedte · Dikte · in het midden · Vorm · Metaal · Afwerking · Details · Geen · Gewicht · Metaalwaarde |
| *Shape row:* Court · rounded outside and inside | Bol, comfort fit · bol van buiten en van binnen |
| D-shape · rounded outside, flat inside | D-profiel · bol van buiten, vlak van binnen |
| Flat court · flat outside, rounded inside | Flat court · vlak van buiten, bol van binnen |
| Flat · flat outside and inside | Vlak · vlak van buiten en van binnen |
| Half-round · high dome outside, flat inside | Halfrond · hoog gebold van buiten, vlak van binnen |
| Knife-edge · two slopes that meet in a ridge | Knife-edge · twee schuine vlakken met een rug |
| *On the cross-section:* dome · ridge · side · inside curve · R (each edge is rounded over this length) · inside, against the finger | *Bij de doorsnede:* bolling · rug · zijkant · bolling binnenkant · R (over deze lengte is elke rand afgerond) · binnenkant, tegen de vinger |
| Yellow gold, 14 karat (585) · White gold, 14 karat (585), palladium alloy, rhodium-plated · Rose gold, 14 karat (585) · Platinum (950) · Silver (925) | Geelgoud, 14 karaat (585) · Witgoud, 14 karaat (585), palladiumlegering, gerhodineerd · Roségoud, 14 karaat (585) · Platina (950) · Zilver (925) |
| Measured at home, on a screen. Please measure the finger. | Thuis gemeten, op een scherm. Graag de vinger meten. |
| Measured at home, with a ruler. Please measure the finger. | Thuis gemeten, met een liniaal. Graag de vinger meten. |
| Measured at home, on a printed sheet. Please measure the finger. | Thuis gemeten, met een geprint blad. Graag de vinger meten. |
| Given by the wearer. Please check the finger. | Opgegeven door de drager. Graag de vinger controleren. |
| Not measured: an average size. Please measure the finger. | Niet gemeten: een gemiddelde maat. Graag de vinger meten. |
| *Under the table:* ● differs from ring A. Width, thickness, shape, metal and finish without a dot are the same for both rings. · *with no dot at all:* Both rings have the same width, thickness, shape, metal and finish. | *Onder de tabel:* ● wijkt af van ring A. Breedte, dikte, vorm, metaal en afwerking zonder stip zijn voor beide ringen gelijk. · *zonder stip:* Beide ringen hebben dezelfde breedte, dikte, vorm, metaal en afwerking. |
| For the jeweller | Voor de juwelier |
| All sizes are finished sizes. Ring size is the smallest inside diameter. | Alle maten zijn eindmaten. De ringmaat is de kleinste binnendiameter. |
| * US and UK sizes are approximate; the millimetres count. | * Amerikaanse en Britse maten zijn een benadering; de millimeters tellen. |
| Weight is calculated from the model at 13.7 g/cm³. Expect a few per cent either way. | Het gewicht is berekend uit het model, met 13,7 g/cm³. Reken op een paar procent meer of minder. |
| *Rings of two metals:* Weight is calculated from the model at 13.7 g/cm³ (ring A) and 20.7 g/cm³ (ring B). Expect a few per cent either way. | *Ringen van twee metalen:* Het gewicht is berekend uit het model, met 13,7 g/cm³ (ring A) en 20,7 g/cm³ (ring B). Reken op een paar procent meer of minder. |
| Metal value: the fine gold in the rings at €109.47 per gram (21 December 2026), plus 21 % VAT. The goldsmith's work is not included. The pair: ≈ €840. | Metaalwaarde: het fijngoud in de ringen à € 109,47 per gram (21 december 2026), plus 21 % btw. Het werk van de goudsmid zit er niet in. Het paar: ≈ € 840. |
| *Other metals in that note:* the fine gold and palladium in the rings at €109.47 and €27.79 per gram · the fine platinum · the fine silver · the fine gold and platinum in the rings at €109.47 and €39.98 per gram · the fine gold, palladium and platinum in the rings at €109.47, €27.79 and €39.98 per gram | *Andere metalen in die notitie:* het fijngoud en palladium in de ringen à € 109,47 en € 27,79 per gram · het zuivere platina · het fijnzilver · het fijngoud en platina in de ringen à € 109,47 en € 39,98 per gram · het fijngoud, palladium en platina in de ringen à € 109,47, € 27,79 en € 39,98 per gram |
| Files ring-a-size-17.5.stl and ring-b-size-20.0.stl: solid models at finished size, in mm. No shrinkage allowance, no sprues. | Bestanden ring-a-size-17.5.stl en ring-b-size-20.0.stl: massieve modellen op eindmaat, in mm. Zonder krimptoeslag, zonder gietkanalen. |
| True size · The circles are the inside of each ring. This line is 50 mm: if not, the page was scaled in printing. | Ware grootte · De cirkels zijn de binnenkant van elke ring. Deze lijn is 50 mm: zo niet, dan is de pagina bij het printen geschaald. |
| Open this design · Scan to open and change the design. | Dit ontwerp openen · Scan om het ontwerp te openen en aan te passen. |

**One ring**

With one ring, every sentence that speaks of rings, a pair or both rings has a one-ring form, and a line that only makes sense for two rings is left out (the Width step's pointer to Each ring). These differ by more than a plural:

| English | Dutch |
|---|---|
| ≈ €350 metal value, without the goldsmith's work | ≈ € 350 metaalwaarde, zonder het werk van de goudsmid |
| Design your wedding ring | Ontwerp je trouwring |
| **Soft.** Low dome, 3 mm, yellow gold | **Zacht.** Laag gebold, 3 mm, geelgoud |
| Free, no account. You leave with a sheet for your jeweller and a 3D file of the ring. | Gratis, zonder account. Je krijgt een blad voor je juwelier en een 3D-bestand van de ring. |
| The band, cut through. | De ring in doorsnede. |
| Add a name | Naam toevoegen |
| Take the sheet to a jeweller. They measure your finger and make the ring. | Neem het blad mee naar een juwelier. Die meet je vinger en maakt de ring. |
| **Sheet for your jeweller.** | **Blad voor je juwelier.** |
| One page with every size, a drawing of the band and a true-size circle of the ring. | Eén pagina met alle maten, een tekening van de ring en een cirkel van de ring op ware grootte. |
| **3D file of the ring.** | **3D-bestand van de ring.** |
| Name on the sheet · optional | Naam op het blad · niet verplicht |
| What the gold in your ring is worth today, with 21 % VAT. A jeweller's price is higher: it also covers making the ring. | Wat het goud in je ring vandaag waard is, met 21 % btw. De prijs bij een juwelier is hoger: daar zit ook het maken van de ring in. |
| The size of the ring is not measured yet. The sheet asks the jeweller to measure it. Find my size | De maat van de ring is nog niet gemeten. Op het blad staat dat de juwelier hem meet. Mijn maat bepalen |
| *Sheet:* Metal value: the fine gold in the ring at €109.47 per gram (21 December 2026), plus 21 % VAT. The goldsmith's work is not included. · File ring-a-size-17.5.stl: a solid model at finished size, in mm. No shrinkage allowance, no sprues. · True size · The circle is the inside of the ring. | *Blad:* Metaalwaarde: het fijngoud in de ring à € 109,47 per gram (21 december 2026), plus 21 % btw. Het werk van de goudsmid zit er niet in. · Bestand ring-a-size-17.5.stl: een massief model op eindmaat, in mm. Zonder krimptoeslag, zonder gietkanalen. · Ware grootte · De cirkel is de binnenkant van de ring. |

**Messages**

| English | Dutch |
|---|---|
| Open the design from this link? · You already have a design in this browser. Opening the link replaces it. Undo brings yours back. | Het ontwerp uit deze link openen? · Je hebt al een ontwerp in deze browser. Als je de link opent, wordt dat vervangen. Met Ongedaan maken krijg je het jouwe terug. |
| From the link · Yours · Keep mine · Open the link | Uit de link · Van jou · Het mijne houden · Link openen |
| also different: finish, sizes | ook anders: afwerking, maten |
| Link copied. It shows the design as it is now. | Link gekopieerd. Hij toont het ontwerp zoals het nu is. |
| This link was made with a newer version. Reload the page to open it. | Deze link is gemaakt met een nieuwere versie. Laad de pagina opnieuw om hem te openen. |
| This link is damaged, so the design could not be opened. Your own design is untouched. | Deze link is beschadigd; het ontwerp kon niet worden geopend. Je eigen ontwerp is ongewijzigd. |
| Some values in this link could not be made and were changed. | Sommige waarden in deze link konden niet worden gemaakt en zijn aangepast. |
| Some values in your design could not be made and were changed. | Sommige waarden in je ontwerp konden niet worden gemaakt en zijn aangepast. |
| The link could not be copied. Copy it here. | De link kon niet worden gekopieerd. Kopieer hem hier. |
| The design saved in this browser could not be read. You are starting with a new one. | Het ontwerp dat in deze browser was bewaard, kon niet worden gelezen. Je begint met een nieuw ontwerp. |
| This browser can't show the rings in 3D · Your design is safe. Open it in another browser, or on your phone, with this link. · Copy link · Try again | Deze browser kan de ringen niet in 3D tonen · Je ontwerp is veilig. Open het in een andere browser, of op je telefoon, met deze link. · Link kopiëren · Opnieuw proberen |
| Switched off graphics acceleration in this browser? Switching it on brings the 3D back. | Heb je grafische versnelling in deze browser uitgezet? Zet die aan en de 3D-weergave is terug. |
| This browser is too old for Ringcreator. Please use a current version of Chrome, Edge, Firefox or Safari. | Deze browser is te oud voor Ringcreator. Gebruik een recente versie van Chrome, Edge, Firefox of Safari. |
| Your design can't be saved in this browser. Use Share to keep it. | Je ontwerp kan in deze browser niet worden bewaard. Gebruik Delen om het te bewaren. |
| About · Design a pair of wedding rings and take the result to a jeweller. · Free and open source (GPL-3.0). Source code · Your design is saved in this browser only. Nothing is counted or tracked. · Made with three.js and Inter. Metal prices: gold-api.com. | Over deze app · Ontwerp een paar trouwringen en neem het resultaat mee naar een juwelier. · Gratis en open source (GPL-3.0). Broncode · Je ontwerp wordt alleen in deze browser bewaard. Er wordt niets geteld of gevolgd. · Gemaakt met three.js en Inter. Metaalprijzen: gold-api.com. |
| The page is zoomed in, so sizes are not true. Zoom out to go on. | De pagina is ingezoomd, dus de maten kloppen niet. Zoom uit om verder te gaan. |

**Lines put together from the design**

| Where | English | Dutch |
|---|---|---|
| Done on a phone, first line: ring A's shape, sizes and metal | Rounded all round · 4.0 × 1.7 mm · yellow gold, 14 karat | Rondom bol · 4,0 × 1,7 mm · geelgoud, 14 karaat |
| Done on a phone, second line: what ring B has of its own | Ring B: 5.0 mm wide · 2.0 mm thick · Flat · platinum · matte | Ring B: 5,0 mm breed · 2,0 mm dik · Vlak · platina · mat |
| The same line when ring B has nothing of its own | Ring B: the same design | Ring B: hetzelfde ontwerp |
| A shape that differs in its fine-tuning only | shape fine-tuned differently | vorm anders verfijnd |
| Each ring, the other ring's value in an open row: one of | Ring A: 4.0 mm wide · Ring A: 1.7 mm thick · Ring A: Rounded all round · Ring A: yellow gold, 14 karat · Ring A: polished | Ring A: 4,0 mm breed · Ring A: 1,7 mm dik · Ring A: Rondom bol · Ring A: geelgoud, 14 karaat · Ring A: gepolijst |
| Link dialog, the three lines of a card, with two values where the rings differ | Yellow gold, 14 karat · platinum / 4.0 and 5.0 mm wide / Rounded all round · Flat | Geelgoud, 14 karaat · platina / 4,0 en 5,0 mm breed / Rondom bol · Vlak |
| Link dialog, the fourth line: whatever else differs | also different: thickness, fine-tuning, finish, sizes, names, number of rings | ook anders: dikte, verfijning, afwerking, maten, namen, aantal ringen |
| For screen readers; the second sentence lists what ring B has of its own, in the words of the Done line | Two rings, rounded all round, 4 mm wide, yellow gold. Ring B: 5 mm wide, flat, platinum. · One ring, rounded all round, 4 mm wide, yellow gold. | Twee ringen, rondom bol, 4 mm breed, geelgoud. Ring B: 5 mm breed, vlak, platina. · Eén ring, rondom bol, 4 mm breed, geelgoud. |
| Undo | Undone: width back to 4.0 mm · Undone: width of ring B back to 5.0 mm · Undone: fine-tuning is back · Undone: the name of ring B is as it was · Undone: ring B is back · Undone: one ring again · Undone: your design is back | Ongedaan gemaakt: breedte terug naar 4,0 mm · Ongedaan gemaakt: breedte van ring B terug naar 5,0 mm · Ongedaan gemaakt: verfijning is terug · Ongedaan gemaakt: de naam van ring B is weer zoals hij was · Ongedaan gemaakt: ring B is terug · Ongedaan gemaakt: weer één ring · Ongedaan gemaakt: je ontwerp is terug |
| Redo | Redone: width 4.5 mm · Redone: width of ring B 5.0 mm · Redone: fine-tuning · Redone: the name of ring B · Redone: one ring · Redone: a pair · Redone: the new design | Opnieuw gedaan: breedte 4,5 mm · Opnieuw gedaan: breedte van ring B 5,0 mm · Opnieuw gedaan: verfijning · Opnieuw gedaan: de naam van ring B · Opnieuw gedaan: één ring · Opnieuw gedaan: een paar · Opnieuw gedaan: het nieuwe ontwerp |

The undo line names the property (shape, fine-tuning, width, thickness, metal, finish, size, name), the ring when the change was one ring's, and the value it went back to; fine-tuning and a name get no value. After a starting design, Start again or an opened link it reads "Undone: your design is back". The redo line names the property and its new value in the same way.

## Part 2 · The architecture

The shape of the app follows Vasecreator (research, section 8): plain JavaScript ES modules, no build step, no framework (D23); a pure core; one JSON design document (D24); named operations (D25); library data in JSON (D26); Cloudflare Workers static assets (D27).

### 14. The design document (D24, D9, D84, D85, D99, D102)

One JSON document describes a design completely. The pair from the mockups, with ring B 5 mm wide:

```json
{
  "schema": "ringcreator.design",
  "version": 1,
  "base": {
    "profile": { "type": "court", "dome": 0.36, "inside": 0.22, "edge": 0.6 },
    "width": 4,
    "thickness": 1.7,
    "thicknessFollows": false,
    "metal": "gold-yellow-14k",
    "finish": "polished",
    "details": []
  },
  "rings": [
    { "size": { "diameter": 17.5, "method": "screen" }, "name": "Sam" },
    { "size": { "diameter": 20, "method": "average" }, "own": { "width": 5 } }
  ]
}
```

| Field | Meaning | Values |
|---|---|---|
| `schema`, `version` | what the document is; the version rises whenever the structure of the document changes | `"ringcreator.design"`, whole number from 1 |
| `base` | ring A's design, which ring B shares wherever it has no value of its own (D102) | |
| `base.profile.type` | the shape | `flat`, `court`, `d-shape`, `flat-court`, `half-round`, `knife-edge` |
| `base.profile.dome`, `inside`, `edge` | fine-tuning as proportions: height of the outside curve and rise of the inside curve as a share of the thickness, the rounding of the edges from 0, the crispest edge, to 1, the largest rounding that fits (section 16) | within the shape's ranges (below), in steps of 0.01; a value a shape does not use is 0; knife-edge uses `dome` for its ridge height |
| `base.width`, `base.thickness` | millimetres | steps of 0.1 |
| `base.thicknessFollows` | true while no thickness has been set by hand: a change of shape or width then also sets the suggested thickness (D77, D81, D100). It says nothing about the present value | true or false; always false when ring B has its own `profile`, `width` or `thickness` |
| `base.metal` | metal id | `gold-yellow-14k`, `gold-yellow-18k`, `gold-white-14k`, `gold-white-18k`, `gold-rose-14k`, `gold-rose-18k`, `platinum-950`, `silver-925` |
| `base.finish` | finish id | M1: `polished`, `matte` |
| `base.details` | details as geometry (D13) | empty in M1 |
| `rings` | one or two rings, A first | |
| `rings[].size.diameter` | smallest inside diameter in mm | 14.00–24.00, steps of 0.01 |
| `rings[].size.method` | how the size was found | `average`, `known`, `screen`, `ruler`, `print`; M2 adds `testring` |
| `rings[].name` | optional | up to 24 characters, counted as Unicode code points |
| `rings[1].own` | what ring B has that differs from the base (D102) | any of `profile` (whole), `width`, `thickness`, `metal`, `finish`; ring A and a single ring have none |

- **Normal form.** Only ring B has own values, an own value is never equal to the base (for `profile`: the type and all three proportions equal), and `own` is left out when it is empty. A size with the method `average` is 17.5 or 20.0 mm. Every number is rounded to its step (width and thickness to 0.1, proportions and diameters to 0.01) and written the shortest way: 4, 1.7, 17.5. Keys come in the order of the table above. The text is what `JSON.stringify` gives for an object built that way, without spaces (the example above is spaced out for reading). The same design therefore always gives the same text, byte for byte.
- **The Classic pair**, which a first visit starts with, in normal form: `{"schema":"ringcreator.design","version":1,"base":{"profile":{"type":"court","dome":0.36,"inside":0.22,"edge":0.6},"width":4,"thickness":1.7,"thicknessFollows":true,"metal":"gold-yellow-14k","finish":"polished","details":[]},"rings":[{"size":{"diameter":17.5,"method":"average"}},{"size":{"diameter":20,"method":"average"}}]}`
- **Resolving a shape.** The core turns the proportions into millimetres: dome height d = dome × thickness and inside rise i = inside × thickness, each at most half the width (D99), because a circular curve cannot rise higher than that. The ridge height of a knife-edge has no such cap; its inside curve has. The stored proportions do not change when width or thickness change. The ranges below keep dome and inside together at 0.90 or less, so at least a tenth of the thickness is always left for the band's side (0.08 mm on the thinnest ring), and the rounding of the edges leaves at least a tenth of that side straight (section 16). Every stored shape can therefore be built.
- **Standard proportions and slider ranges** *(starting values)*, written as standard (lowest–highest). A dash is a value the shape does not use; it is stored as 0. The recommended band on a slider runs a fifth of its range to each side of the standard value, cut off at the ends.

| Shape | Dome | Inside | Edge |
|---|---|---|---|
| flat | – | – | 0.20 (0–1) |
| court | 0.36 (0.20–0.55) | 0.22 (0.10–0.35) | 0.60 (0–1) |
| D-shape | 0.55 (0.30–0.65) | – | 0.45 (0–1) |
| flat court | – | 0.26 (0.10–0.40) | 0.30 (0–1) |
| half-round | 0.90 (0.75–0.90) | – | 0.60 (0–1) |
| knife-edge (ridge height) | 0.62 (0.40–0.70) | 0.14 (0–0.20) | 0.70 (0–1) |

- **One cleaner.** `normaliseDesign(input)` handles every document that comes in, from a link or from the browser, and gives one of three answers. *Damaged:* the input is not an object, the schema name is wrong, the version is not a whole number from 1, or there is no ring. *Newer:* the version is higher than the app's. *A design*, with a note for every correction. An old version is upgraded one step at a time. A field that is missing or of the wrong type gets its default and is never converted from another type. The defaults are the Classic pair's values; for a size the average of that ring; and for `thicknessFollows` false, so that a thickness that came in is never replaced by itself. An unknown shape, metal or finish gets the default. A number outside its range moves to the nearest end, and onto its step. A third ring and unknown keys are dropped. `details` is emptied in M1. A name loses the hidden signs that turn the direction of text (Unicode's Bidi_Control) and the spaces at both ends, and is cut to 24 code points; with nothing left it is no name (D136). An own value of the wrong type, or with an unknown shape, metal or finish, is dropped. Own values on ring A are folded in: each becomes the base value, and ring B keeps the old base value as its own unless it has one already; on a single ring they simply become the base. A size with the method `average` that is neither 17.5 nor 20.0 mm moves to the nearer of the two (18.75 mm goes to 20.0). `thicknessFollows` is switched off where ring B has its own shape, width or thickness. A design that has passed the cleaner is in normal form and can always be built. The notes are of two kinds. A *correction* means the design differs from what came in: a number moved into its range or onto its step; a default in the place of something unknown, missing or of the wrong type; a name cut; a third ring dropped; details emptied; an own value dropped as invalid; an average size moved. *Tidying* means the same design written down the normal way: own values of ring A folded in, an own value equal to the base dropped, unknown keys dropped, signs and spaces taken off a name, an old version upgraded, the following switched off. Only a correction is told to the visitor (section 8).
- **Old links keep working.** Every version has an upgrade step to the next and a stored example in the tests. Upgrade steps are never removed. The document stores every value a suggestion produced, so an old link is never recomputed with newer suggestions.
- **A link is untrusted input.** Limits apply before and after unpacking (section 18), types are checked strictly, and names are shown as text only.
- **Schema from code** (D24). A field catalogue in the core is the single source; a script writes `library/design.schema.json`, and a test fails when that file is out of date.
- **Not in the document:** the step, the chips, the size system, the language, the karat shown for the golds, the screen set-up, the saved still, and the size and name that ring B last had (3.1). They form a second object that stays in the browser.

### 15. Operations, rules and suggestions (D25, D8, D91, D100, D102)

**Every change is a named operation**: a pure function that takes a design, its arguments and the library data, and returns the new design with notes on what it corrected. The list of operations is itself data (name, argument types, one-line description), used by the interface, the tests and, later, an AI tool. A setter that is asked for the value the design already has returns the design unchanged, `thicknessFollows` included: `setThickness` or `overrideRing` with a value that is already there does not stop the following. `startFrom` and `followThickness` are not setters in that sense: they switch the following as their rows say, also when no value changes.

| Operation | Arguments | What it does |
|---|---|---|
| `startFrom` | design id | sets shape (at its standard fine-tuning), width, thickness, metal and finish from a starting design; removes every own value, then gives ring B the own values of that design (with one ring: none); keeps sizes, names and the number of rings; afterwards the following is on, unless ring B then has its own shape, width or thickness |
| `setRingCount` | 1 or 2; with 2, optionally a size and a name for ring B | to 1: ring B goes, with its own values, and ring A is unchanged. To 2: adds a ring B without own values, with the size and name passed in (the interface passes what ring B last had in this browser), otherwise at 20.0 mm, not measured and without a name |
| `setProfile` | shape id | sets the base shape, at its standard fine-tuning; the shape the base already has changes nothing; thickness follows if it should |
| `tuneProfile` | dome, inside, edge | changes the base fine-tuning, within the shape's ranges |
| `resetProfile` | – | puts the base shape back at its standard fine-tuning |
| `setWidth` | mm | sets the base width; thickness follows if it should |
| `setThickness` | mm | sets the base thickness and stops the following |
| `followThickness` | – | sets the base thickness to its suggestion; then switches the following on, unless ring B, with the design back in normal form, still has its own shape, width or thickness |
| `setMetal` | metal id | sets the base metal |
| `setFinish` | finish id | sets the base finish |
| `setSize` | ring, diameter, method | sets one ring's size |
| `setName` | ring, name | sets or clears one ring's name |
| `overrideRing` | ring, property, value | sets `profile` (whole), `width`, `thickness`, `metal` or `finish` for one ring and leaves the other ring as it shows. For ring B the value becomes its own. For ring A the base takes the value, and ring B keeps the old one as its own unless it has one already. On thickness it stops the following; on shape or width it stops it when ring B then has its own (D81). With one ring it does what the base setters do (for a shape: `setProfile`, then `tuneProfile`) |
| `linkRing` | ring, property | gives this ring the other ring's value for that property: for ring B its own value goes; for ring A the base takes ring B's value |

M2 replaces `setFinish` by `setEdges`, `setMiddle` and `setSurface` (section 32).

**Base and own** (D102). The base is ring A's design. A base setter changes ring A, and ring B with it wherever ring B has no value of its own. "Thickness follows if it should" means: while `thicknessFollows` is true, the base thickness becomes the suggestion for the base shape and width. After every operation the design is brought back to normal form (section 14): an own value equal to the base is dropped. On the shared steps the interface calls the base setters, and `followThickness` for "Use 1.7 mm" and the stop Comfortable. A control that changes ring A only (3.5) calls `overrideRing` for ring A instead, always with the whole value. A shape card passes that shape at its standard fine-tuning, and does nothing where ring A already has that shape. A fine-tuning slider and "Back to the standard shape" pass ring A's shape with the new proportions. The width slider, the thickness slider, the three stops and "Use 1.7 mm" pass the millimetres. A metal row, the karat switch and the finish switch pass the id.

**Thickness following, exactly.** It goes off through `setThickness`; through `overrideRing` on thickness; and through `overrideRing` on shape or width when ring B then has its own. A setter that changes nothing does not switch it off. It goes on through `startFrom` and `followThickness` only, and only when ring B then has no shape, width or thickness of its own. Nothing else touches it: not `linkRing`, not `setRingCount`, and not a base setter that happens to land on ring B's value.

**Rules.** `checkDesign(design, library)` returns findings, each with a level, a code, the ring and the property. The words come from the language files by code.

| Level | Meaning | In M1 |
|---|---|---|
| Block | cannot be made; never stored: the operation moves the value to the nearest possible one and says so | width 1.5–10.0 mm · thickness 0.8–3.0 mm · size 14.0–24.0 mm · fine-tuning within the shape's ranges (section 14) · name at most 24 characters |
| Warning | unusual; allowed, shown in amber | thickness under 1.5 mm, in every metal (D56) |
| Note | information | silver is soft and darkens · white gold's plating wears · a wide ring sits tighter (from 6 mm) · a size is not measured |

**Suggestions** are pure functions. Their numbers live in the library: what belongs to a shape (its thickness formula, standard proportions and ranges) in `profiles.json`, everything else in `rules.json`.

| Function | Result |
|---|---|
| `suggestThickness(shape, width)` | the formulas of section 3.3 |
| `recommendedThickness(shape, width)` | 1.5 mm to the suggestion plus 0.3 mm, at most 3.0 |
| `thicknessStops(shape, width)` | Slim = bottom of the range, Comfortable = the suggestion, Substantial = top; where two fall on the same value, that stop is Comfortable |
| `recommendedWidth()` | 3–6 mm |
| `recommendedWidthForSize(d)` | 0.16 d to 0.32 d, each rounded to 0.5 mm |
| `sameLookWidth(width, dFrom, dTo)` | width × dTo / dFrom, rounded to 0.5 mm and kept within 1.5–10.0 mm |

Suggestions are worked out in whole numbers (thousandths of a millimetre for the thickness formulas, exact fractions for the widths that depend on a size) and rounded once at the end, a half up, so every browser gives the same answer. Each takes one shape and one width: the shared steps pass ring A's, Each ring passes the chosen ring's.

**Where things live.** Logic in `core/`, every number in `library/`, every word in `i18n/`. The screen only shows. Tuning a range or a sentence never touches code.

### 16. Geometry and the 3D file (D21, D24, D90)

**From numbers to a solid.**

1. *Resolve* the shape to millimetres (section 14).
2. *Outline.* A closed polygon in the plane through the ring's axis: the cross-section, 96 points in the file and at rest, 64 while dragging. Bevels, steps and straight grooves (M2) are part of this polygon.
3. *Turn it round.* The outline is turned round the axis in U steps into one grid of U × 96 (or U × 64) points, addressed with wrap-around in both directions, two triangles per cell. There is no seam to stitch and no point is computed twice.
4. *Preview and file* come from the same builder at different step counts.

**The outline, exactly.** x runs along the finger from −W/2 to W/2 and y outward from the smallest inside radius. W is the width, T the thickness, d the dome height and i the inside rise, all in millimetres (section 14). The sharp outline has four corners and four parts, and runs anticlockwise:

| Part | From, to | Construction |
|---|---|---|
| Right side | C1 (W/2, i) to C2 (W/2, T − d) | straight |
| Outside | C2 to C3 (−W/2, T − d) | the circular arc through C2, (0, T) and C3; a straight line when d = 0; for knife-edge two straight slopes and a ridge (below) |
| Left side | C3 to C4 (−W/2, i) | straight |
| Inside | C4 to C1 | the circular arc through C4, (0, 0) and C1; a straight line when i = 0 |

- **Rounded corners.** Each corner is replaced by a quadratic Bézier curve. The curve starts on the part before the corner, a distance r before it, and ends on the part after the corner, a distance r after it. Distances and the lengths of parts are measured along the sharp outline, from corner to corner: along the arc, where the part is an arc. The control point of the curve is where two tangent lines meet: the tangent to the part before the corner at the point where the curve starts, and the tangent to the part after the corner at the point where the curve ends. Between two straight parts that is the corner itself; where one part is an arc it lies a little off the corner, on the line of the straight side. The curve thus leaves each part without a bend. The rounding r runs from 0.02 mm, the crispest edge, to the largest that fits at that corner: with c = 45 % of the length of the shorter of the two parts that meet there, r = 0.02 mm + edge × (c − 0.02 mm). Should c ever be under 0.02 mm, r = c; within the ranges of section 14 it never is. Each straight side has a corner at both ends, so a tenth of it or more stays straight. A corner is rounded by this rule even where its two parts already meet without a bend (a dome that is a full half circle): that keeps the number of points, and it changes the shape less than rounding a real corner does. The drawings show r as "R", to 0.1 mm, and to 0.01 mm where it is under 0.1 mm; where the four corners differ, the largest. On a square corner between straight faces, r is the radius of the round fillet that touches the faces at the same two points, and the curve stays within about 6 % of r of that fillet. At a blunter corner the same reach gives a gentler curve. *(The 45 % and the 0.02 mm are starting values.)*
- **The ridge of a knife-edge.** The two slopes run from C2 and from C3 towards the point V = (0, T + 0.02 mm) *(starting value)*. They stop where they reach the height T − 0.02 mm; between those two points the ridge is a quadratic Bézier curve with V as its control point, so its top is exactly (0, T). For the corners C2 and C3, the part on the ridge side is the slope, and its length is the length of the slope up to V. The tip of the ridge is thereby rounded with a radius of 0.01 × W² ÷ (d + 0.02)² mm: 0.10 mm on the Ridge design. Within the ranges of section 14 the ridge is at least 0.32 mm high, so the slopes always reach that height.
- **Points.** 96 in the file and at rest, 64 while dragging, in this order, starting with the curve at C1 (which begins on the inside and ends on the right side). The first point has index 0:

| Part | Points (file and rest · dragging) | Index (file and rest · dragging) | Placed |
|---|---|---|---|
| Curve at C1 | 8 · 4 | 0–7 · 0–3 | at equal steps of the curve's parameter, both ends included |
| Right side | 7 · 3 | 8–14 · 4–6 | at equal distances, strictly between the ends of the two curves |
| Curve at C2 | 8 · 4 | 15–22 · 7–10 | as the curve at C1 |
| Outside | 25 · 21 | 23–47 · 11–31 | at equal distances along the arc or the line, strictly between the ends of the two curves. Knife-edge: 9 · 8 on each slope, at equal distances strictly between its corner curve and the ridge curve; between the slopes, 7 · 5 on the ridge curve, at equal steps of its parameter, both ends included |
| Curve at C3 | 8 · 4 | 48–55 · 32–35 | as the curve at C1 |
| Left side | 7 · 3 | 56–62 · 36–38 | as the right side |
| Curve at C4 | 8 · 4 | 63–70 · 39–42 | as the curve at C1 |
| Inside | 25 · 21 | 71–95 · 43–63 | at equal distances along the arc or the line, strictly between the ends of the two curves |

A point at the share t between two points A and B is A + (B − A) × t; on an arc, equal distances are equal angles. A curve point at the parameter t is (1 − t)² P0 + 2 (1 − t) t P1 + t² P2, with P1 the control point. The middle point of the outside (index 35, or 21 while dragging) is set to (0, T) and the middle point of the inside (index 83, or 53) to (0, 0): written down as such, not computed. Every outline therefore holds the points (0, 0) and (0, T) and a stretch of both straight sides, so the solid measures its size, width and thickness exactly (in the file: to the nearest 32-bit float). That was checked by calculation for every shape at the ends of every range while this document was written.

- **Size.** The ring size is the smallest inside diameter: the middle of a comfort-fit curve. A curved inside never makes a ring tighter than its size.
- **Turning it round.** The axis is z and the ring rests on z = 0. Step u of U turns the outline point (x, y) to (ρ cos θ, ρ sin θ, x + W/2), with ρ = D/2 + y, θ = 2π u / U and D the inside diameter. With v counting along the outline, cell (u, v) gives the two triangles (u, v), (u + 1, v + 1), (u + 1, v) and (u, v), (u, v + 1), (u + 1, v + 1), where u + 1 and v + 1 start again at 0 after the last. In this order every normal points outward.
- **Resolution in M1.** U = 192 with the 64-point outline while dragging; U = 360 with the 96-point outline at rest and in the file: 69,120 triangles and 3.5 MB per ring. At 360 steps a flat facet is at most 0.0006 mm away from the true circle, on the largest ring (size 24.0 mm, 3.0 mm thick).
- **Normals.** For the picture each outline point carries the direction square to the outline at that point: that of its arc, its line or its curve. The outline has no bend anywhere, so one direction per point is enough and the picture is smooth. For the file they are computed from the rounded corners of each triangle (below).
- **The file** (D21, D69): binary STL, millimetres, every number little-endian. The 80-byte header is the ASCII text `Ringcreator STL, millimetres`, filled up with zero bytes: it never starts with the word "solid" and holds no date. Then comes the number of triangles as an unsigned 32-bit whole number. Triangles are written cell by cell, u from 0 and within it v from 0, in the order above: the normal, the three corners, and two attribute bytes that are 0. Every coordinate is rounded to a 32-bit float once. A normal is (B − A) × (C − A) for the corners A, B, C as rounded, worked out in double precision, brought to length 1 and then rounded to 32-bit floats, a zero always written as +0. The same design gives the same bytes; the tests keep the hash.
- **Cut-open view.** The same builder over part of the circle, closed with two flat caps (triangulated by ear clipping, so M2's grooves need no change). It is for the picture only.
- **Weight.** The exact volume of the 96-point outline turned round the axis: the area of the polygon × 2π × the distance of its area centroid from the axis (the centroid of the polygon, not the mean of its points), in mm³. Divided by 1,000 and multiplied by the density in g/cm³, that is the weight in grams. The 96-point outline is used even while dragging, so the weight and the price never depend on how fine the picture's mesh is. The mesh volume is checked against it in the tests.
- **Own maths.** Sine, cosine and arctangent come from `core/math.js`, because the language standard lets `Math.sin` and its family differ between engines; `Math.sqrt` is exact and allowed. A test bans the others in `core/`. This document fixes the shape, and the reference volumes of section 20 check it; the exact bytes follow from the code of `core/` and are pinned by the stored hashes.
- **Web Worker: yes, from M1.** One worker builds the light meshes that follow a hand, a second one the meshes at rest and every file (D154). Their client keeps only the latest request per ring and passes the arrays without copying. A plain band would manage on the main thread; M2's details (up to a million triangles) would not, and adding the worker later would change every caller.
- **Details in M2 and M3** use the same grid: bevels, steps and grooves in the outline; beads, hammering, facets and image relief as a height pushed along the surface normal; U a multiple of the pattern count; grid rows dense where details sit. Two cells share every point of the side between them, also where section 33 adds one, so the solid stays closed. M1 builds the plain grid only; section 33 describes what M2 adds.
- **Test rings** (M2, D73–D75) are written by the same file writer.

### 17. Rendering (D16, D49–D52, D92)

- **Renderer.** three.js r188, `WebGLRenderer` on WebGL 2, vendored unminified. `MeshPhysicalMaterial` with metalness 1; colour and roughness per metal and finish from the library. Tone mapping Khronos PBR Neutral. The canvas is transparent over the page backdrop.
- **Light.** A tent built in code (a bright dome, four soft-box cards, three narrow dark cards) is turned into an environment map once at start. Two tents: warm for yellow and rose gold, neutral for white gold, platinum and silver. An experiment in M1 with one neutral tent for every metal, and reflections darkened where the ring faces itself, turned gold paler and greyer; the owner kept the two tents (D133).
- **Shadows.** Two soft blobs under each ring. No shadow maps.
- **The cut face** is drawn unlit: the cut colour of section 10, blue hatching, a blue outline. The sizes on it are an SVG layer, drawn by the interface (`ui/draw`) from the places on screen that the stage reports, and shown only in the pose the app sets.
- **One 3D context** for everything. Small pictures (starting designs, shape cards, metal rows) are drawn by the same scene at the size of their slot times the pixel ratio (at most 2), copied to 2D canvases and kept by content, one per frame. The eight starting-design pictures and the last stage still are kept in the browser for the next visit.
- **Quality ramp** *(starting values)*. A frame only when something changes. The pixel ratio is the device's, at most 2. While moving it is at most 1.5, with multisampling; when the last ten frames took more than 20 ms each on average, it drops by a quarter, to 1 at the least. It is back at rest. At rest: the full mesh, then 8 slightly shifted frames blended, in own code (r188 removed the ready-made pass).
- **Print.** Front and side views are rendered large and placed as images sized in millimetres.
- **Lost context.** Environment maps and code-made textures are rebuilt and the picture is redrawn.
- **The stage contract.** The interface code never touches three.js. `main.js` hands it a small stage object. *Calls:* show this design; set the view and the ring in front; set the quality (moving or at rest); make a small picture of a design in a given view and size; make the print pictures; give a still; give the place on screen of a list of points on the rings. *Events:* ready; 3D lost, back, or failed for good; a ring was tapped; the pose changed (the user turned or zoomed, or the app's own pose is back). A drawing mode (D80) could later be a second such object.

**The values behind the approved pictures** *(starting values, from the look-development scene of the research, section 4.9)*. They live in `library/scene.json`. Scene units are millimetres, y is up, and the rings stand on y = 0.

*The tent.* It is turned into the environment map with `PMREMGenerator.fromScene(tent, 0.02, 0.1, 200)`; environment intensity 1, exposure 1. Each card is a flat rectangle that faces the point (0, 1.5, 0). Radiance is linear.

| Part | Centre (x, y, z) | Size | Radiance |
|---|---|---|---|
| Dome | a sphere of radius 60, seen from inside | | by the angle from the zenith, as a share of the half circle down to the nadir: 0.8 at the zenith, 0.7 at 42 %, 0.6 at the horizon (50 %), (0.6 + n) / 2 at 62 %, n at the nadir, with straight lines between; n = 0.4 in the warm tent and 0.3 in the neutral one |
| Key soft box | −20, 26, 20 | 30 × 22 | 6.5 |
| Fill | 28, 12, 10 | 16 × 30 | 2.73 |
| Top strip | 0, 38, −4 | 44 × 9 | 5.53 |
| Back | 4, 16, −34 | 46 × 16 | 3.25 |
| Dark card, left | −34, 8, 0 | 8 × 44 | 0.10 warm · 0.02 neutral |
| Dark card, right back | 33, 6, −16 | 8 × 36 | 0.10 warm · 0.02 neutral |
| Dark band behind the camera | 0, −4, 34 | 70 × 7 | 0.20 warm · 0.04 neutral |

In the warm tent the dome below the horizon and the three dark parts are tinted (1, 0.80, 0.58). The close-up pictures (cut open, shape cards) were made with a brighter floor: horizon 0.7, nadir 0.6. The app has one map per tent, for the close-ups too: the owner saw both at the M1 review and kept it so (D137).

*Camera and views.* One perspective camera. It looks at the middle of what it shows, from the distance at which the box round the rings and their shadows, times the margin, just fits the picture in both directions. Angles of view are measured from top to bottom.

| View | Rings | Camera |
|---|---|---|
| The pair | ring A at the left turned 34° about the vertical axis, ring B turned −34°, so they face each other; 2.4 mm between them (1.6 mm on a phone) | an angle of view of 20°, 13° above the horizon, straight in front; margin 1.2 (1.1 on a phone) |
| Each ring | the chosen ring turned 34°; the other about 80 mm behind it and 30 mm to the left, where it shows at about two thirds of the size | as the pair, at the distance at which both rings fit (D129) |
| Cut open | half of the ring kept, the cut faces at the top and the bottom | an angle of view of 2° (as good as parallel), 78° round to the side and 8° up, aimed at the cut face at the top; the band's width takes 36 % of the stage's width (44 % on a phone) |
| Real size and the sheet | one ring, from the front and from the side | parallel, level with the ring; on screen at 1 : 1, on the sheet at the scale of 3.6 |
| Shape card | the standard shape at 5 mm wide and its suggested thickness, cut open | an angle of view of 20°, 74° round and 14° up; the picture is twice the band's width across |
| Starting-design card | the pair | as the pair, margin 1.22 |
| Metal row | ring A, turned 32° | as the pair, margin 1.25 |

*Shadows.* Under each standing ring lie two dark patches (`#1A1612`) on the floor. A patch is an ellipse that is darkest in the middle: its darkness is its opacity × exp(−4.2 r²) × (1 − r⁴), with r = 0 in the middle and r = 1 on the edge. The wide one measures 2.3 × the outside radius along the ring's diameter and 3.2 × the width along its axis, at 20 % opacity. The one at the contact point measures 0.9 × the outside radius by 1.5 × the width, at 42 %.

*The cut face.* The cut colour `#F6F4EF` (section 10); hatching in drafting blue at 55 % opacity, at 45°, one line every 0.24 mm; a blue outline. On the cut the drawing shows width and thickness, and while fine-tuning also the dome (on the Ridge shape the ridge), the side, the inside curve and R; the size being changed is filled blue.

*Picture slots* (as in the mockups). Cards in the panel: about 173 × 72 px. Film-strip cards on a phone: 128 × 70 px for starting designs and 104 × 66 px for shapes. Metal rows: 78 × 70 px. The five metal cards on a phone: about 61 × 46 px each on a 360 px screen. A small picture is made for its slot: the view of the table above, fitted to the slot.

### 18. Store, link and interface code (D22, D87–D89)

- **Store.** Three verbs. `change(operation, arguments)` is for dragging: it applies the operation to the design as it was when the drag began, and writes no history. `commit(operation, arguments)` is one undo step with a label; choosing a starting design and Start again are commits of `startFrom`. `open(design, label)` replaces the whole design with one that has passed the cleaner; only an opened link uses it. Undo and redo walk snapshots of the document text, 50 deep. A commit that leaves the text as it was writes no step; one that changes `thicknessFollows` and nothing else is saved without a step.
- **Saved in the browser** (localStorage): the design with its history; the interface state; the last answer of the price Worker; the stage still and the eight starting-design pictures (WebP where the browser can write it, PNG otherwise; the still at most 800 px wide). Written 300 ms after the last commit *(starting value)*, and at once when the page is hidden. With two tabs open, the last write wins.
- **No routing by address.** The step is interface state, not part of the address. The address holds a design only while a share link is being opened. The one switch in the address is `?speed` (section 12).
- **Storage names:** `ringcreator.design` (the document and its history), `ringcreator.ui`, `ringcreator.prices`, `ringcreator.pictures`, and `ringcreator.design.unread` for a saved design that could not be read (section 8).
- **Share link.** `#z.` followed by base64url(deflate-raw(document text)). Measured on 21 December 2026: about 270 characters for the Classic pair, about 300 for the example of section 14, and about 410 for a pair in which everything differs and both rings carry a name of 24 characters. With the site's address in front that is about 320 to 460 characters. Limits: 4,096 characters in, 65,536 bytes out. Opening a link replaces the design through `open`, so it is one undo step; without an own design the history starts empty.
- **QR code** (D68). Made by own code in `core/`, from the same link: byte mode, error correction level L, the smallest version that holds the link. For the links measured above, 320 to 460 characters, that is version 11 to 15: 61 to 77 modules a side. Long names in other alphabets need a higher version. It is printed 26 mm wide, with a clear margin of four modules round it. The build checks on paper that the Pixel 6 reads the largest one, and prints it larger if it does not.
- **Browser baseline** (D89): Chrome and Edge 103+, Firefox 114+, Safari 16.4+. These are the versions with WebGL 2, module workers and `CompressionStream("deflate-raw")`. Anything older gets the message of section 8: `index.html` loads a small script of the old kind, `boot.js`, ahead of the modules, and it shows the message when module workers or `CompressionStream("deflate-raw")` are missing. A browser that cannot start WebGL 2 gets the "No 3D" message of section 8 instead.
- **Interface modules.** A frame (rail or bottom bar, panel or dock, top bar); one module per step, mounted once; controls (slider, ruler dial, switch, chips, cards, rows, notes); the size screens; the two printed sheets; the price; dialogs; SVG drawings made from the core's outlines; words; accessibility helpers. They import `core` and `store` only; the stage, the worker client and the prices are handed in by `main.js`.
- **Words** (D19). `i18n/en.json` and `i18n/nl.json` with flat keys. Library data holds ids only. A test checks that both files have the same keys and that every id has its words.
- **No build step.** Files are served as written. `index.html` carries the two first stills (the layout decides which one is loaded), the old-browser message with `boot.js`, and the name of every module for early loading; a test keeps that list complete. The two stills are made by `tools/stills` with the app's own stage, and committed. `vendor/` is cached for a year, because its folder names carry the version; everything else is re-checked on each visit.

### 19. Prices and hosting (D11, D12, D27, D57–D61, D78, D82)

- **One Cloudflare Worker** serves the files and `GET /api/prices` (`assets.run_worker_first` for `/api/*`).
- **Twice a day** (06:10 and 18:10 UTC) a Cron Trigger asks gold-api.com for gold, silver, platinum and palladium in euro: one request per metal, each answered with a price per troy ounce and the time it was updated. One small adapter turns the four answers into euro per gram of fine metal (one troy ounce is 31.1034768 g) with the oldest of the four times. It is the only code that knows the provider's format; the build records the four live answers once and keeps them as test data. MetalCharts is the documented replacement (D59).
- **The prices are the provider's** (D135). A new set of four is taken as it comes, however far a price has moved. It is refused as a whole only when it cannot be used: an answer is missing or unreadable, is for another metal or currency, or has no price above zero or no time that has passed. A set older than the last one is not taken either. The last set is kept in Workers KV with its date.
- **The answer:** `{ "version": 1, "date": "2026-12-21T06:10:00Z", "currency": "EUR", "perGram": { "au": 109.47, "ag": 1.284, "pt": 39.98, "pd": 27.79 }, "source": "gold-api.com" }`, cacheable for an hour. With an empty store the Worker fetches once; if that fails it answers 503.
- **In the browser** the app starts with the newer of two: the last answer it kept (`ringcreator.prices`) and the dated file `library/prices.json` that ships with the app. It asks the Worker in the background, once more after a minute if that fails, and takes the answer when it is newer. It never waits for prices and never hides the figure. `tools/refresh-prices` rewrites `library/prices.json` through the same adapter; the build session runs it before each review.
- **The formula** (D58) is in `core/price.js`: for each counted metal in the alloy, weight × share × price per gram; the sum × (1 + margin) × (1 + VAT). Counted are gold, platinum, the palladium in white gold and the silver of silver 925. The weight is the one before rounding. Margin 0 and VAT 0.21 are in `library/price-config.json`.
- **Alloys**: density in g/cm³ (research, section 7.3) and the share of each counted metal by mass. Yellow gold 14 k 13.7, Au 58.5 % · 18 k 15.5, Au 75 % · white gold 14 k 14.4, Au 58.5 % + Pd 14 % · 18 k 16.0, Au 75 % + Pd 13 % · rose gold 14 k 13.3, Au 58.5 % · 18 k 15.2, Au 75 % · platinum 950 20.7, Pt 95 % · silver 925 10.4, Ag 92.5 %. The palladium shares are those of two suppliers' alloys; the research found 13 to 19 %. The little silver in yellow and rose gold is not counted: the research found that it adds about €0.21 per gram of alloy and does not matter (section 7.6), and its share differs from one supplier to the next.
- **Settings.** `server/wrangler.jsonc`: the Worker's name (`ringcreator`), the assets folder, the KV binding `PRICES` without an id, the cron times, request logs off. `.assetsignore` keeps everything that is not the app off the site: `server/`, `test/`, `tools/`, `docs/`, `.scratch/`, `.git/`, `.github/`, `node_modules/`, `package.json` and every `*.md`. `_headers` sets caching and a strict content security policy: everything comes from the own site (`default-src 'self'`), pictures may also be `data:` and `blob:`, and the page cannot be framed.
- **Licences.** three.js (MIT) and Inter (SIL Open Font Licence) keep their licence files beside them in `vendor/`. The About panel names both and the price source.
- **Address:** https://ring-creator.com (D157), set in `server/wrangler.jsonc`. The page names it as its one address (`canonical`), so that a search engine does not list the workers.dev address beside it. `robots.txt` lets everyone in and names `sitemap.xml`. No statistics, no cookies (D78); Cloudflare's own error reports from browsers (`NEL`) are switched off for the domain.
- **Going live** (D82): every push to main updates the site, through Cloudflare's connection to the GitHub repository (Workers Builds). It only sees committed files and runs `npx wrangler@4 deploy` in `server/`.
- **What the owner does once**, in a browser, with no command line: create a free Cloudflare account; under Workers & Pages import the GitHub repository; name the Worker `ringcreator` (the name in `server/wrangler.jsonc`; the two must match); set the root directory to `server`; leave the build command empty; set the deploy command to `npx wrangler@4 deploy`; save and deploy. The first deploy creates the price store by itself, because the KV binding carries no id (checked in Cloudflare's documentation on 21 December 2026). If that fails, `npx wrangler kv namespace create PRICES` creates it by hand and prints the id to put in `wrangler.jsonc`.

### 20. Data, layout, rules and tests (D26, D30)

**Library files** (`library/`):

| File | Holds |
|---|---|
| `profiles.json` | the six shapes: standard proportions, which sliders with their ranges, tags, thickness formula |
| `metals.json` | per metal: family, fineness, density, precious shares, colour, tent, notes |
| `finishes.json` | per finish: roughness (later anisotropy); M1 holds polished and matte only |
| `designs.json` | the eight starting pairs with their tags |
| `tags.json` | the Look and Feel chips, in order |
| `rules.json` | limits, recommended bands, thresholds, rounding |
| `sizes.json` | size systems with their constants, the range, the ways of measuring in order, the system per browser language |
| `scene.json` | the tents, the views, the shadows and the cut face (section 17) |
| `price-config.json`, `prices.json` | margin and VAT; the bundled, dated prices |
| `design.schema.json` | generated; never edited by hand |

**Layout.**

```
index.html  boot.js  app.css  print.css  main.js
_headers  .assetsignore  package.json  ARCHITECTURE.md
core/      math  fields  design  migrate  ops  rules  suggest  profile  band
           measure  price  sizes  stl  describe  diff  (qr)
render/    stage  tent  materials  views  cutface  shadows  quality  thumbs  print
store/     store  history  persist  link  prices
worker/    engine  client
ui/        frame  steps/  controls/  size/  sheet  sizesheet  price  dialogs  draw  i18n  a11y
server/    worker  prices  provider-goldapi  wrangler.jsonc
library/   i18n/   vendor/three-r188/   vendor/inter-<version>/
tools/     serve  build-schema  build-preload  stills  screenshots  refresh-prices
test/      *.test.js  golden/
```

The file names are a starting layout; the import rules are what binds. `vendor/inter-<version>/` carries the number of the Inter release that is vendored: the current one in the rsms/inter repository when the build starts.

**`ARCHITECTURE.md`** at the root, in Vasecreator's form and under 2,000 characters:

```markdown
# Architecture

Keep this under 2,000 characters and true. The full design is in `docs/design/ux-and-architecture.md`.

## Modules
Plain JavaScript ES modules: no build step, no framework. Each imports only what its line names.
- `core/`: the design document, operations, rules, suggestions, shape, mesh, grain, STL, weight, price, sizes; pure. Itself.
- `render/`: the three.js stage and every small picture. `core`, three.js.
- `store/`: undo, autosave, share link, price fetch. `core`.
- `worker/`: builds meshes, grain and STL files in Web Workers. `core`.
- `ui/`: steps, controls, sheets, drawings, words. `core`, `store`.
- `main.js`: wires the app. All of the above.
- `server/`: the Cloudflare Worker for `/api/prices`. `core`, `library/prices.json`.
- `tools/`: dev server, generators, screenshots. `core`, `server`, Node.
- `library/`, `i18n/`: data and words, loaded by `main.js` and passed in.

## Rules
- Imports follow the list above, with no cycles. Enforced by `test/architecture.test.js`.
- `core/` gives the same bytes in every engine: it uses `core/math.js`, never `Math.sin`, `cos`, `atan2`, `exp`, `pow`, `**` and the like. Enforced by `test/math.test.js`.
- A design changes only through the named operations in `core/ops.js`.
- The app gains no dependency and loads nothing from another site: three.js and Inter are in `vendor/`.
- STL bytes are pinned by hashes in `test/golden/`; rewrite them only for a change that was asked for.
- `library/design.schema.json` is generated by `npm run schema`, never edited by hand.
- CI keeps the coverage of `core/` at or above its floor.

## Decisions
- One JSON design document. Old versions are upgraded step by step; an upgrade step is never removed.
- A pair is ring A's design as the base, plus ring B's own values.
- A ring is one closed grid, added points shared by its cells: watertight by construction. A set of test rings is many of them.
- Prices: the newest of the Worker's answer, the last one kept and the bundled file.
```

**Tests** (`node --test`, D30):

| Area | What is tested |
|---|---|
| Solid | every edge occurs once in each direction; points − edges + triangles = 0; one piece; no empty triangle after rounding to 32 bits; every normal points outward; the box around the ring equals size, width and thickness within 0.001 mm, for every shape at the ends of its ranges; the volume of each mesh equals the exact volume of its own outline × sin(2π/U) ÷ (2π/U), within one part in a million (the file mesh is 0.005 % under the exact volume) |
| File | length is 84 + 50 × triangles; the header text; the bytes read back give the same solid; the SHA-256 of the file equals the stored one, for each ring of the six starting pairs of M1 (same design, same bytes) |
| Numbers | the exact volumes (section 16, Weight; not the mesh volumes) of the six starting pairs of M1, ring A at 17.5 mm and ring B at 20.0 mm, within 0.02 mm³: Classic 330.44 and 373.60 · Slim 181.42 and 205.35 · Flat 478.97 and 541.66 · Soft 255.63 and 472.33 · Bold 633.21 and 714.76 · Ridge 310.05 and 350.68 (the Classic pair weighs 9.65 g in yellow gold of 14 karat, before rounding); and of two rings the pairs do not cover, at the standard fine-tuning and at the same two sizes: a flat court of 4.0 × 1.7 mm, 376.46 and 425.15, and a half-round of 2.0 × 1.5 mm, where the dome is held at half the width, 151.43 and 171.54; a flat band with the crispest edges against π × ((r + T)² − r²) × W, within 0.1 %; the price formula and its rounding with fixed prices; size conversions both ways; suggestions and ranges |
| Document | every operation and its normal form; the text of the Classic pair (section 14), byte for byte; the rules; every old version upgrades; random input never breaks the cleaner |
| Link | round trip; the limits; damaged and newer links |
| Housekeeping | both languages have the same keys; every library file is valid; import rules; the maths ban; schema and preload list are up to date; the files that would be published are exactly the expected ones |
| Price Worker | the adapter and the sanity checks, with recorded answers |

- **Not unit-tested:** the picture and the screens. Each milestone is reviewed with screenshots of every step on a laptop and a phone (D29), made by a script that drives the installed Chrome without any dependency, and by hand on the Pixel 6 (D72).
- **CI:** GitHub Actions runs the tests on every push, on the Node version named in `package.json` (the active long-term-support release when the build starts), and fails when fewer than 90 % of the lines in `core/` are covered *(starting value)*.

### 21. The door for an AI tool (D25)

Nothing is built for it in M1. Three things keep the door open:

1. Operations are the only way a design changes.
2. The list of operations is data, so a tool list can be generated from it.
3. The core runs without a screen; the tests prove that on every push.

A later server would hold nothing: a design or a link comes in with an operation, and the new design, its link, the findings and the price go out. No rooms, no stored designs.

## Part 3 · The decisions

### 22. Milestones (D28, D46, D75, D76)

- **M1 · the plain band.** Parts 1 and 2. Built and approved on 22 December 2026.
- **M2 · details.** Part 4. Built on 25 December 2026; the owner's review is open.
- **The raised edge,** added to the step of M2 (D211–D218). It is described in Part 4, and built from `docs/build-plan-raised-edge.md`.
- **The depth** of a bevel, a step and a groove as a choice (D219–D226). It is described in Part 4 as well, and built from `docs/build-plan-depth.md`.
- **M3 · image relief** (D28, D71). Faceting has moved to M2, as the surface Sparkle (D115).

How each was built is in `docs/build-plan.md` and `docs/build-plan-m2.md`.

**Review between milestones** (D29): screenshots of every step on laptop and phone, the speed table of section 12 measured on the Pixel 6, and the starting values.

**Reference mockups** (D96). The mockups the owner approved are in `docs/design/mockups/`: the pages as HTML, a picture of every screen, and an index that says what each page shows and where it has been overtaken. They show layout, spacing and tone. Where a mockup and this document differ, this document wins.

### 23. Decisions

Decisions D40–D83, D96 and D97 are the owner's answers in the interview (the question number is in brackets). D84–D95 came out of the design sections, and D98–D103 out of the check of this document; they have no question number. D104 and D105 are the owner's answers to questions of the M1 build, which numbers its questions from Q50. D106–D123 are the owner's answers in the design session of M2, on 22 December 2026 (Q59–Q82 and Q87–Q94); D124–D127 came out of its design sections, which the owner approved as a whole. D128–D140 are the owner's answers at the review of M1, also on 22 December 2026 (Q51, Q52, Q54–Q58, Q96 and Q97, the look and the amount of text). The owner approved M1 that day (D29), and no question of its build is open. D141–D143 are the owner's answers to the plan of the M2 build, on the same day (Q98–Q100). D144 and later are the owner's answers to questions of that build, which numbers them from Q101. D158–D210 are in `docs/design/ring-guide.md`. D211–D218 are the owner's answers about the raised edge, on 29 December 2026 (Q124–Q128, Q130 and Q131); D216 follows from them. D219–D222 are the owner's answers about the depth, on the same day (Q132–Q135); D223 and D224 follow from them. D225 and D226 are the owner's answers to questions of that build, on 30 December 2026 (Q137 and Q138).

| No. | Decision | Changes or adds to |
|---|---|---|
| D40 [Q1] | The guide layout on a laptop, the showroom layout on a phone, the dimensioned drawing as the cut-open view. | |
| D41 [Q2] | The view follows the control: touching a size cuts the band open by itself and returns afterwards. The Cut open button stays. | adds to D17 |
| D42 [Q3] | Rail names: Start, Shape, Width, Metal, Details, Each ring, Done. Dutch: Start, Vorm, Breedte, Metaal, Details, Per ring, Klaar. | D6 |
| D43 [Q4] | Ring names are optional, never asked for, travel in the share link and show on the sheet. | |
| D44 [Q5] | One screen first; a share link hands over a copy, with no live sync. A link over an own design shows what differs and asks first. | adds to D22 |
| D45 [Q6] | Six starting pairs in M1: Classic, Slim, Flat, Soft, Bold, Ridge. | D6, D28 |
| D46 [Q7] | The Details step is hidden in M1. | D6 |
| D47 [Q8] | A Real size view in M1. | |
| D48 [Q9] | Dutch uses "je" and "jullie". | |
| D49 [Q10] | Tone mapping is Khronos PBR Neutral. | D16 |
| D50 [Q11] | A light tent built in code replaces the bundled HDRI. | D16 |
| D51 [Q12] | Metal colours start from measured values and are tuned at the M1 review. | |
| D52 [Q13] | The visual identity of section 10 is locked, with drafting blue as the only accent. | adds to D18 |
| D53 [Q14] | Gold in 14 and 18 karat; 14 is preselected. | Still open: gold purity |
| D54 [Q15] | White gold is palladium white gold, shown rhodium white, with a note that the plating wears. | adds to D4 |
| D55 [Q16] | Silver stays, with an honest note. | adds to D4 |
| D56 [Q17] | One thickness rule for every metal: blocked under 0.8 mm, a warning under 1.5 mm, recommended from 1.5 mm. | D8 |
| D57 [Q18] | The price is called "metal value": "≈ €350 metal value · without the goldsmith's work". | D11, D20 |
| D58 [Q19] | The formula counts the precious metals in the alloy, so the palladium in white gold counts. The little silver in yellow and rose gold is left out, as the research advised (7.6). | D11 |
| D59 [Q21] | Prices from gold-api.com behind a small adapter; MetalCharts is the documented replacement. The margin stays a setting at 0 % (Q20). | D12; Still open: price provider |
| D60 [Q22] | One Worker for the site and `/api/prices`; Workers KV refreshed twice a day by a Cron Trigger; Wrangler; request logs off. | D12, D27 |
| D61 [Q23] | The workers.dev address for now. | D27; Still open: domain |
| D62 [Q24, Q25] | Sizes follow formulas: Dutch in 0.25 mm steps, EU as the circumference, US and UK marked approximate. ISO 8653 is not bought. | D10, D26; Still open: size tables |
| D63 [Q26] | The paper strip stays, on a sheet with a printed check. | D10 |
| D64 [Q26] | Test rings to print in plastic, with sizes above and below and the size on each. | D10 |
| D65 [Q27] | Unknown size: ring A 17.5 mm, ring B 20.0 mm, with a plain smaller or larger choice per ring. | D10 |
| D66 [Q28] | The same promise under every way of measuring: "An estimate, within about half a millimetre. Your jeweller measures your finger before making the ring." | adds to D10 |
| D67 [Q29] | The spec sheet is one A4 page for the pair. | adds to D20 |
| D68 [Q30] | A QR code of the share link on the sheet: in M1 if it fits, else M2. | adds to D20 |
| D69 [Q31] | The 3D file is described as "a solid model at finished size, no shrinkage allowance, no sprues"; the sheet comes first, the file last. | adds to D21 |
| D70 [Q32] | D-shape is the low dome, half-round the high, full dome. | adds to D5 |
| D71 [Q33] | Hammered and facets as geometry, and image relief, are parked until M2 and M3. | Still open: image relief |
| D72 [Q34] | The review phone is a Google Pixel 6. | adds to D29 |
| D73 [Q35] | Test rings: plain rings lying flat, with the real ring's width and inside curve and a flat outside; a fine set (five rings, 0.25 mm apart) and a wide set (nine rings, 0.5 mm apart). | adds to D64 |
| D74 [Q36] | Test rings carry their size as raised digits, 5 mm tall, on a small tab. | adds to D64 |
| D75 [Q37] | Test rings are the first item of M2; M1 prepares for them. | D10, D28 |
| D76 [Q38] | Finish: a Polished or Matte switch in the Metal step from M1; brushed and sandblasted join it in M2; hammered goes to Details. | D6, D13, D28 |
| D77 [Q39] | Thickness follows the suggestion for the shape and width until it is set by hand; then it stays, with the suggestion one tap away. Width never moves by itself. | D8 |
| D78 [Q40] | No visitor statistics in M1: no script, no counter, no cookie banner. | |
| D79 [Q41] | The ring size suggests a width as a suggestion only: a band on the slider for that ring's size and a one-tap "same look" width. Nothing is filled in by itself. | D8 |
| D80 [Q42] | A browser without 3D gets a message with a way out; a drawing mode is parked. | |
| D81 [Q43] | Thickness stops following once the rings differ in shape or width. | D8; adds to D77 |
| D82 [Q44] | Every push to main updates the site. | D27 |
| D83 [Q45] | M1 is built by a separate session that orchestrates and implements. It delivers small commits on main; branches from the first public release. | adds to D29 |
| D84 | On screen a property is the same for both rings or different, and the mark follows the values. In the file a difference is the shared value plus one ring's own value (ring B's: D102). | D9 |
| D85 | A size is stored as the smallest inside diameter in mm with how it was found. A known size can be typed in, as a fourth way beside the three of D10; a typed EU, US or UK size keeps its exact diameter. The range is 14–24 mm. | D10 |
| D86 | The printed sizing sheet checks itself with a bank-card box and a 100 mm line; a failed check means printing again, with no correction factor. | D10; adds to D63 |
| D87 | Undo keeps 50 steps and they are saved with the design. | adds to D22 |
| D88 | A share link opens on Done with every step open; the address is cleaned afterwards. | adds to D22 |
| D89 | Browser baseline: Chrome and Edge 103+, Firefox 114+, Safari 16.4+. | adds to D23 |
| D90 | Meshes and files are built in a Web Worker from M1. | |
| D91 | A design changes only through named operations (opening a link replaces it whole); a value that cannot be made is corrected and reported, never stored. | adds to D8, D25 |
| D92 | three.js r188 is vendored unminified; the first picture is a still. | adds to D23 |
| D93 | The speed budget of section 12, measured on the Pixel 6 at each review. | adds to D29 |
| D94 | The price is one figure. A tap shows weight and value per ring, the pair, and the metal price per gram with its date. It is never split into metal, margin and VAT. | D11 |
| D95 | Accessibility target: WCAG 2.1 AA. | adds to D18 |
| D96 [Q46] | The approved mockups are kept in the repository as a reference, in `docs/design/mockups/`. Where they differ from this document, this document wins. | the brainstorm's rule to keep mockups out of git |
| D97 [Q47] | `docs/build-prompt.md` is the pointer to the build session. It is written with the owner's best-practice guide, by a session in the owner's best-practices repository, from a request that this design session hands over. The owner starts the build session from it. | |
| D98 | Each ring's metal value is rounded by itself: to €10 from €100, to €5 from €20, to €1 below that. The pair is the sum of the two rounded values. | adds to D11 |
| D99 | Fine-tuning has a range per shape. The two curves together take at most nine tenths of the thickness, and a curve is never higher than half the width. The rounding of the edges runs from the crispest edge to the largest that fits. | adds to D5 |
| D100 | A thickness set by hand, shared or for one ring, stops the following. Using the suggestion on the Width step switches it back on, unless ring B has its own shape, width or thickness. | adds to D77, D81 |
| D101 | UK sizes end at Z½ (22.0 mm). Above that the UK field says so. | adds to D62 |
| D102 | Only ring B carries own values: the shared design is ring A's. Shape, Width and Metal change ring A, and ring B with it wherever it has no value of its own. A control on a shared step that opens while ring B has its own value changes ring A only, until the step is left, the button in its line is used, or a change is undone or redone. | D9; adds to D84 |
| D103 | The Look and Feel chips sort and dim; they never hide a card. Where nothing matches, all cards show. | D7 |
| D104 [Q50] | Cloudflare is connected after build step 4a, as soon as the stage renders, so that the owner can open it on the Pixel 6 early. `server/` serves the files only from then on; `/api/prices` follows in build step 7a. Until the M1 review an unfinished app is on the workers.dev address. | adds to D82 |
| D105 [Q53] | The app's own code may take 200 KB of the first download, compressed, instead of 100 KB (section 12). | – |
| D106 [Q67] | M2 has its own part in this document (Part 4). It is built only after the owner has approved M1. | adds to D29 |
| D107 [Q59, Q87] | Six steps stay six. Details is one row on Metal, in place of the finish switch, with a panel of three places behind it: Edges, Middle and Surface. Each starts on none or polished, and Next passes it by. | D6, D42, D46, D76 |
| D108 [Q59, Q68] | On Details, and on Done with a detail, the pair turns further. While a size of an edge or a groove is changed, the band opens and shows the metal that is left. | adds to D41 |
| D109 [Q60, Q61, Q76] | Nothing announces that a ring can be made: no mark, no list, no sentence. Only slight nudges. | adds to D8 |
| D110 [Q62, Q63, Q72] | A choice that does not fit is dimmed, with the reason and one tap to make it fit. A detail that no longer fits is left off with an amber note, remembered, and back when there is room. The three places combine freely. | adds to D77, D91 |
| D111 [Q64, Q75] | An info button beside the sentence of the choice, at most one per screen, with a short fact. Links to articles come later. | – |
| D112 [Q65] | Every shape keeps at least 0.25 mm of side. | D99 |
| D113 [Q69, Q71, Q77] | Edges: beads, bevel or step, always on both edges. Middle: a groove that can stand off the middle, two grooves, or a bead line. No wavy or slanted lines and no relief motifs. | D13 |
| D114 [Q70] | The sizes of details are sliders that move freely and catch at their marks. | – |
| D115 [Q74, Q78, Q88] | Seven surfaces: polished, matte, brushed (along, across or slanted), ice matte, sandblasted, hammered and Sparkle, the faceted surface of the owner's reference ring. | D13, D71, D76 |
| D116 [Q79, Q89] | A surface covers the outside only; the sides and the inside are always polished. Edges and lines stay bright by themselves, with a switch for all of the outside. | D14, D76 |
| D117 [Q73, Q90, Q91] | Three files per ring: as designed, plain, and for wax. Hammered and Sparkle are shaped in the file as designed. Fine surfaces are in the picture and on the sheet only. | D14, D21, D69 |
| D118 [Q81] | Page 1 of the sheet is the plain band, with weight and value. A second page holds the details, as options to discuss. | D20, D67 |
| D119 [Q80, Q82] | The finish is part of Details. The two rings start with the same details and may differ; on Each ring one row Details replaces the row Finish. | D6, D9, D76 |
| D120 [Q93] | Eight starting designs: Classic, Slim, Soft, Edge, Sand, Heirloom, Hammered and Sparkle. | D28, D45 |
| D121 [Q94] | A check ring for a 10 cent coin comes with the test rings. | adds to D73, D75 |
| D122 [Q92] | 22 karat gold is left out for now. | – |
| D123 [Q66] | A page of open questions for a goldsmith is kept in the repository, in both languages. | – |
| D124 | The limits of section 28: what each detail needs in width, side, thickness and room. | adds to D110 |
| D125 | Nothing stands above the plain band: every detail is cut into it. | – |
| D126 | Version 2 of the design document: `edges`, `middle` and `surface` in place of `finish` and `details`, each with its own operation. The document holds the wish, and the core works out what fits. | D25; adds to D24 |
| D127 | The download limits rise to 215 KB for the app's code and 35 KB for data and styles. | D105 |
| D128 [Q51] | Fine-tuning a shape leaves the thickness as it is, also while the thickness follows. | D77, D81, D100 |
| D129 [Q52] | On Each ring both rings are whole in the picture: the chosen one in front, right of and below the middle; the other behind it. | adds to D17 |
| D130 [Q57] | When the rings are dragged up or down, the picture follows the hand. | – |
| D131 [Q58] | On a phone the sentence that says what to do is left out on every step but Done. | – |
| D132 | Yellow gold is richer than the measured colour: 18 karat has the gold of the mockups, 14 karat lies halfway between that and its measured value. The other metals and both finishes keep their starting values. | D51 |
| D133 | The two light tents stay, warm for yellow and rose gold and neutral for the white metals. The experiment with one tent is removed. | – |
| D134 [Q54] | Links between versions are out of scope for now, so that the app can be updated freely. A link from a newer version keeps its message, and its address is cleaned like any other. | – |
| D135 [Q55] | The prices are the provider's, without a check on how far they moved. | D57–D60 |
| D136 [Q56] | Hidden signs that turn the direction of text, and spaces at both ends, are taken off a name; with nothing left it is no name. | D43 |
| D137 | The close-ups keep the light of the other views, without a tent of their own. | – |
| D138 | The app shows less text: a symbol takes the place of words wherever it says the same. | sections 3 and 13 |
| D139 [Q96] | Texts that are useful stay. Only a word that a symbol says as well, and a line that repeats what the screen shows, go. | narrows D138 |
| D140 [Q97] | The info button stays an extra, for more information where it is needed. It does not take the place of a sentence on the screen. | keeps D111 |
| D141 [Q98] | A limit of section 28 that is met exactly counts as met. A Ridge therefore takes beads, a bevel and a step from 6.5 mm. | corrects the table of section 28 |
| D142 [Q99, Q100] | A branch of M2 goes to GitHub at the end of a session, with a draft pull request. It is fine when a part of M2 goes live before the rest. | loosens section 36 |
| D143 | The speed of M2 on the Pixel 6 is measured afterwards, not during build step 5. | D127 |
| D144 [Q101] | The download limits of M2 rise once more: to 240 KB for the app's code and 40 KB for data and styles. | D127 |
| D145 [Q102] | The sizes on the drawing have two decimals where one would not give the real size, also beside the sliders and on the jeweller's sheet. The side is what the other parts leave of the thickness, so that the parts always add up. | section 3.2 |
| D146 [Q105] | The app's own code may be 270 KB in the download of M2. Data and styles stay at 40 KB. | D144 |
| D147 [Q104] | Under beads, a cell of the grid is cut along the shorter of its two diagonals, so that a bead is round from close by too. Every other cell keeps the cut of section 16. | section 16 |
| D148 [Q103] | The info button beside Bevel says something nice about how a ring is made. What a maker lists among its options is not needed there. | the facts of section 35 |
| D149 | On a ring with hammered or sparkle the picture follows a touch within 75 ms instead of 50, and a ring with one of these may miss its speed targets for now. The owner, on 23 December 2026: "its fine if it misses the target for now." and "widen the target a bit". The 75 is how "a bit" was read. | sections 12 and 34 |
| D150 [Q106] | Under hammered and sparkle a cell is cut along the shorter of its two diagonals too, on the screen and in the files, so that the borders of dents and facets are clean. The owner, on 23 December 2026: "make them clean. Especially on files that need exporting and printing, ect later". | section 16, D147 |
| D151 [Q107] | The fact about hammered stays: each dent is made with a hammer. The file as designed holds the dents exactly, so that a ring can be tried on in another material; casting them is possible, but not what they are for. The owner, on 23 December 2026: "the way these rings are made is by hamering, to print test rings out of other material we still want the accurate model, you can cast it but its not intended". | keeps the fact of section 35 |
| D152 [Q108] | Where neither ring has a shaped detail, the sentence under Plain is "The ring as designed.", without the one about the weight and the value. | section 35 |
| D153 [Q109] | The file for wax leaves the dents of hammered out, as it does with sparkle: the goldsmith casts a smooth ring and hammers it afterwards. | D117, sections 30 and 33 |
| D154 [Q110] | At rest and in the file, the triangles of hammered and sparkle follow the borders of the dents and facets: points of the grid move onto them, and at most about 3 % more triangles come in. While a hand drags, D150 stays. What takes long is made in a second worker, so that the hand never waits for it. The owner, on 23 December 2026: "can you launch a seperate agent to research the best methods to build it. So it cleanly follows the borders, with a small triangle increase". | D90, D150, sections 16 and 33 |
| D155 [Q111] | At rest and in every file, the triangles follow the foot of each bead in the way of D154, so that it is round and no longer an octagon. While a hand drags, D147 stays. | D147, D154, section 33 |
| D156 [Q112] | The switch for what stays bright shows exactly where its two positions give another ring: under a fine surface with a bevel, a step or a groove, and under hammered and sparkle with two grooves or a groove off the middle. Where a groove in the middle is the only detail, its first position reads "Both sides of the line". | D116, sections 27 and 35 |
| D157 | The app has a domain of its own: ring-creator.com. The owner chose it on 26 December 2026. It takes the place of the workers.dev address, which keeps working for the designs saved and the links shared there. | D61; D27; Still open: domain |
| D211 [Q124] | The step has two levels, Lowered and Raised, in one choice with a switch. In Dutch the card is called "Getrapte rand". The sentence for raised is the owner's: "raised both edges lie a little higher, liggen iets hoger." | adds to D113; section 35 |
| D212 [Q125] | A raised edge is made by cutting the middle 0.35 mm lower. Nothing stands above the plain band, and weight and value stay those of the plain band. The owner: "cut the middle that is most honest." | D13; keeps D117, D118, D125 |
| D213 [Q126] | At least 0.8 mm of metal stays under the middle that is cut lower, or the raised edge is left off. With a raised edge the warning for a thin band comes under 1.8 mm instead of 1.5. Both are for a goldsmith to correct. | D8; adds to D56, D124 |
| D214 [Q127] | In the file for wax the middle that is cut lower gets the extra 0.1 mm for polishing too. The owner: "yes, give the middle the extra 0.1 mm too". | adds to D117; section 33 |
| D215 [Q128] | Beside the metal value the app says that the weight is that of the plain ring, and what a lowered edge takes off. The owner: "just say weight is calculated base on the plain ring, a lower edge, takes about 15% of the gold of of a 3m mband." | adds to D94, D118; section 7 |
| D216 | Version 3 of the design document: a step carries its `level`. | adds to D126 |
| D217 [Q130] | Domed shapes take a raised edge too. The ring is thinner there than its number says, because its highest part is cut away. So the cut-open view shows the plain band as a dashed line, and it is clear where the thickness is measured. The sentence of D211 stays, also where the middle comes up as high as the edges. | adds to D41, D212 |
| D218 [Q131] | Between raised edges 0.8 mm of metal also stays under the deepest dent of hammered and the deepest facet of sparkle. Where the band is too thin for that, the surface is left off. | adds to D213; section 28 |
| D219 [Q132] | The depth of a detail can be chosen beside its width. The owner, right after the raised edge went live: "can we also implement that you can select the depth, nextto the width". It goes for the step, lowered and raised, the bevel and both kinds of groove: every choice that has a width. A bead is a half ball, so its size is its depth. | adds to D113, D114 |
| D220 [Q133] | The depth runs from 0.30 to 0.60 mm for a step, to 1.00 for a bevel and to 0.50 for a groove, which is also never deeper than it is wide. Each starts where it was before it could be chosen: 0.35, 0.6 and 0.5. The marks are called shallow, medium and deep. | adds to D114; for a goldsmith to correct |
| D221 [Q134] | With a raised edge the warning for a thin band follows the depth: it comes under 1.5 mm plus the depth. At 0.35 mm deep that is the 1.8 mm of D213, at 0.60 it is 2.1. A lowered edge, a bevel and a groove keep the 1.5 mm. | widens D213 |
| D222 [Q135] | The line beside the metal value names the depth its 15 % belongs to: "A lowered edge 0.35 mm deep takes about 15 % of the gold off a 3 mm band." | D215 |
| D223 | Version 4 of the design document: a bevel, a step and a groove carry their `depth`. | adds to D126, D216 |
| D224 | A lowered edge that is deeper than 0.35 mm leaves at least 0.8 mm of the thickness. Without that rule a flat band of 0.8 mm could have edges 0.55 mm deep, with 0.25 mm of metal under them. | adds to D124; for a goldsmith to correct |
| D225 [Q137] | The blue band of the thickness begins where the amber stripes end, so that the app names one thickness under which a ring can bend. With a deep raised edge on a domed band there were two: the stripes went by the depth that the edge has, the blue band by the depth that was asked for. The suggestion still goes by what was asked for. The owner, on 30 December 2026: "Yes, one figure". | adds to D221; section 28 |
| D226 [Q138] | The blue band and Slim begin at a thickness that has room for the raised edge. On Rounded all round wider than 5.6 mm and Rounded outside wider than 6.6 mm Slim was 1.8 mm, where there is none, so that a press on it took the edge off. They never begin above the suggestion. The owner, on 30 December 2026: "Yes, where the edge fits". | adds to D225; section 28 |

### 24. Changes to the brief

`docs/brief.md` changes only where a decision above changes what it says, or settles one of its open items. Each change carries the new number. The last column of section 23 names the decision of the brief that is changed. Decisions that only add to the brief, such as D41 or D67, and new ones, such as D43 or D47, stay in this document.

## Part 4 · Details (M2)

### 25. What M2 adds, and how to read this part

M2 lets a couple add something to a plain band: along its edges, in its middle, or on its surface. The plain route stays as short as it is in M1, and nothing is added unless somebody asks for it.

Parts 1 and 2 describe the app without M2, which is the app of the M1 review (D106). This part describes only what M2 changes. Where the two differ, this part counts from the build step that brings it (section 36). Building starts after the owner has approved M1 (D29).

| Section | What M2 changes | Described in |
|---|---|---|
| 2 | the words under Metal on the rail | 26 |
| 3.1 | eight starting designs | 31 |
| 3.2, 3.3 | an info button beside the sentence; at least 0.25 mm of side | 26, 33 |
| 3.3 | with a raised edge, 1.5 mm plus its depth in the place of 1.5 mm | 28 |
| 3.4 | a row Details takes the place of the switch [Polished / Matte] | 26 |
| 3.5 | a row Details takes the place of the row Finish | 29 |
| 3.6 | a second page of the sheet; three files per ring | 30 |
| 5 | test rings as a way to find a size | 31 |
| 7 | the explanation says whose weight it is | 30 |
| 9, 17 | the pair turns further; a ring is drawn in two materials | 26, 34 |
| 12 | the download budget | 34 |
| 13 | new words | 35 |
| 14, 15 | version 2 of the document and its operations; version 3 for the raised edge; version 4 for the depth | 32 |
| 16 | the side of the band; details; the wax file | 33 |
| 20 | library files and tests | 34 |

Three words have a fixed meaning in this part. A *detail* is any choice other than "none" and polished. A *shaped* detail has a shape of its own in the metal: every choice for the edges and the middle, hammered and sparkle. A *fine surface* is matte, brushed, ice matte or sandblasted.

### 26. Finding Details (D107, D108, D109, D111)

**The row on Metal.** Six steps stay six. Under the five metals stands one row, "Details", where M1 has the finish switch. It reads "Polished, no extras" with the button "Add". Once something is chosen it names the choices in the order edges, middle, surface ("Bevel, matte") with the button "Change"; polished is named only when nothing else is chosen. "Next: Each ring" passes it by. On the rail the choices stand on a second line under the metal. Where ring B differs, both lines add "· B differs", as in section 2.

**The panel** opens in place of the metals, as fine-tuning does on Shape; the rail stays on Metal.

- *From top to bottom:* the headline "Details"; the line "Plain is a fine choice. Or add something in one of three places."; the three places, Edges, Middle and Surface, side by side, each with its present choice; under them the choices of the open place as picture cards; the sentence of the chosen card, with the jeweller's term in italics and an info button; its slider or switch; at the foot "Back to Metal" and "Next: Each ring".
- The first time, Edges is open. After that, the place that was open last during the visit. A step opened from the rail always shows the metals.
- Each place starts on "none" or polished, and choosing that again takes the detail off. A choice is one undo step.
- *Card pictures* show ring A's own shape and metal, close up, with that one choice at its start size. Where a choice does not fit ring A, its picture shows it on a flat band of 5.0 × 1.8 mm.
- *Phone:* on Metal the karat switch keeps a row of its own, and a chip "Details · Polished, no extras" stands beside Next. In the panel the dock shows the sentence, the choices as a film strip, the slider (on the ruler of 3.3) or the switch, and the three places as chips beside Next. The Metal icon in the bottom bar leads back.

**The view** (D108).

- For as long as the panel is open, the pair turns further, so that the outside of the bands shows: 62° instead of 34°, with the camera 16° above the floor *(starting values)*. On Done the pair stands the same way when either ring has a detail.
- While a slider of Edges or Middle is in use, the band is cut open (D41). The drawing shows the size that is changing, filled blue, and what it leaves: the metal under a groove or a bead line, the side under a bevel, a lowered step or a row of beads, and with a raised step the metal left between the two edges, at the foot of their walls: that is the thinnest place, but for a line in the middle, which has a figure of its own. Whenever a band with a raised step is cut open, the plain band stands round the cut as a dashed line, as on page 2 of the sheet, so that the thickness has something to end on (D217). While the depth is in use two sizes stand beside the cut, one above the other: the depth itself, filled blue, and what it leaves (D219). The view goes back 1.5 s after release. Choosing a card, and everything under Surface, leaves the band whole.

**The info button** (D111). At most one shows on a screen, beside the sentence of the choice: on Shape, on Width, on Metal and in the panel. A tap opens a small note with one short fact, mostly about how something is made or how it wears. It never opens by itself. Every fact has a source in the research; a choice without a fact has no button (section 35). A place for a link to an article is kept in the data and stays empty for now.

**Nothing announces that a ring can be made** (D109): no mark, no list of checks, and no sentence on Start. The couple notices it only in small nudges: a slider that ends, a card that is dimmed with its reason.

### 27. The catalogue (D113–D116)

**Edges and middle.** An edge detail is always on both edges. The sizes are in millimetres; all are *starting values*.

| Place | Choice (jeweller's term) | Slider | Marks | Start | Shape |
|---|---|---|---|---|---|
| Edges | None | – | – | – | the edges of the shape |
| Edges | Beads (*milgrain*) | bead size 0.40–0.60 | small 0.4 · medium 0.5 · large 0.6 | 0.5 | a row of half balls in a shallow channel along each edge |
| Edges | Bevel | width 0.50–1.10 | small 0.5 · medium 0.8 · large 1.1 | 0.8 | the edge cut at a slant |
| | | depth 0.30–1.00 | shallow 0.3 · medium 0.6 · deep 1.0 | 0.6 | how far down the side the slant goes, less where the side is low (section 28) |
| Edges | Step, lowered | width 0.50–1.10 | small 0.5 · medium 0.8 · large 1.1 | 0.8 | the edge lies lower |
| | Step, raised | the same | the same | 0.8 | the outside between the two edges lies lower |
| | either | depth 0.30–0.60 | shallow 0.35 · medium 0.45 · deep 0.6 | 0.35 | how much lower, less where the side is low or the metal is thin (section 28) |
| Middle | Nothing | – | – | – | – |
| Middle | Groove | width 0.30–1.20 | fine 0.5 · medium 0.8 · wide 1.2 | 0.5 | a line with a flat floor |
| | | depth 0.30–0.50 | shallow 0.3 · medium 0.4 · deep 0.5 | 0.5 | never deeper than the groove is wide, less where the metal is thin (section 28) |
| | | place, 0.25–0.75 of the free outside | one third · middle · two thirds | middle | |
| Middle | Two grooves | width and depth | as for one groove | 0.5 and 0.5 | the same groove twice, at 0.22 and 0.78 of the free outside |
| Middle | Bead line (*milgrain*) | bead size 0.40–0.60 | small 0.4 · medium 0.5 · large 0.6 | 0.5 | one row of half balls in a channel round the middle |

The *free outside* is the part of the outside between the edge details, or between the two sides of the band where there is no edge detail.

**Depth** (D219, D220). The slider for the depth stands right under the one for the width. It starts where the app was before there was a choice, so no design that was there changes: a step at 0.35, a bevel at 0.6, and a groove at 0.5, which with its width as the limit comes out as deep as it is wide, as ever. Casters advise at most 0.6 mm for what stands up and 0.5 mm for a groove, no deeper than it is wide *(`docs/research/foundation.md`, 5.4 and 5.9)*. For a bevel there is no source: 1.0 mm lets one of every width come near 45°. On a phone one setting is in hand and the others are chips beside it, each with its name and value; a tap on a chip exchanges the two.

**Lowered or raised** (D211, D212). A step is one card with a switch under it, Height: [Lowered | Raised], above the sliders for its width and its depth. It starts on Lowered. Raised is the lowered step the other way round: the edges keep the outside of the plain band, and everything between them is cut lower. So nothing stands above the plain band (D125), and the ring is never thicker than its number says. The card's picture keeps the start value, a lowered step; the sentence under the cards follows the switch. No sentence says that the edges are higher than the middle: on a wide domed band the middle comes up as high as they are.

- *On a domed shape* (D217) the ring comes out thinner than its number, because its highest part is cut away: at 1.8 mm and with an edge 0.35 mm deep, Rounded all round of 4.0 mm wide is 1.58 mm at its thickest, and Rounded outside of 5.0 mm wide 1.45. The thickness stays that of the plain band, everywhere in the app. The drawing shows where it is measured (section 26).
- *The switch* is one undo step, and so is the slider. Changing the level keeps the width and the depth.
- *No room for Raised.* Width and side ask the same of both levels, but a thin band can have too little metal for Raised alone. A tap on Raised then changes nothing. It shows the reason with its button, as a dimmed card does (section 28), and the button also sets the level. A raised step that is left off later, because the band became thinner, keeps its switch beside the amber note wherever a lowered one would fit: a press on Lowered builds that.

**Sliders that snap** (D114). A slider moves freely in steps of 0.05 mm (the place: 0.01) and catches at its marks: within 4 % of its length from a mark, a drag lands on that mark. Where the band has room for a depth between two steps, the slider ends there and asks for the next step; a drag to that end or past it lands on it, also with a mark close beside it. The names of the marks stand under the slider and can be tapped. Arrow keys go one step, Page Up and Page Down go to the next mark.

**Surface.** One surface per ring, on the outside only. The two sides and the inside are always polished (D116).

| Choice (jeweller's term) | Setting | In the 3D file |
|---|---|---|
| Polished | – | – |
| Matte | – | no |
| Brushed | direction: along · across · slanted; starts on along | no |
| Ice matte (*ijsmat*) | – | no |
| Sandblasted | – | no |
| Hammered | size of the marks 1.00–1.60 mm: small 1.0 · medium 1.25 · large 1.6; starts on medium | yes, 0.12 mm deep |
| Sparkle (*diamond-cut*) | – | yes, facets 0.62 mm apart and about 0.17 mm high |

**What stays bright** (D116). A surface stops at the lines by itself. Beads, bevels, steps and grooves stay polished, and so do the strips outside two grooves and the narrower side beside a groove that is off the middle. A switch [Between the edges | All of the outside] changes that. It shows exactly where its two positions give another ring (D156): under a fine surface with a bevel, a step or a groove, and under hammered and sparkle with two grooves or a groove off the middle. Where one groove is the only detail, the first position reads "One side of the line", or "Both sides of the line" when it is in the middle. On "All of the outside" a fine surface also covers bevels, steps, grooves and every strip; hammered and sparkle also cover every strip, but leave bevels, steps and grooves as they are, because a pattern would wipe out their lines. Beads are always bright. A single groove in the middle and a bead line have the surface on both sides. Of a raised step the two edges stay bright and the surface lies on the lower part between them; the switch works as for a lowered step.

**The three places combine freely.** Edges and middle come first; the surface fills what they leave free.

**Left out** (D113, D122): rope, Greek key, leaves, scallops and slanted cuts, which the classic ranges in the research hardly have; the wavy groove and bark, which are sold but are less classic; and 22 karat gold, for now.

### 28. What fits (D110, D112, D124, D125)

**The rules** *(starting values, for a goldsmith to correct)*. They live in `library/rules.json`.

| Detail | Needs |
|---|---|
| every shape | at least 0.25 mm of side between the two curves; a curve that would leave less is built lower (section 33) |
| beads along the edges | a band of 3.0 mm wide or more, and 0.6 mm of side |
| bevel, step | 2.5 mm wide or more, and 0.6 mm of side; 0.25 mm of side always stays under a bevel and a lowered step, and 0.8 mm of the thickness under a lowered step deeper than 0.35 mm (D224) |
| step, raised | the same width and side, and 0.8 mm of metal left underneath, measured straight down to the inside at the thinnest place between the two edges (D213) |
| one groove | 2.5 mm wide or more; not on Ridge |
| two grooves, bead line | 4.0 mm wide or more; not on Ridge |
| groove, two grooves, bead line | 0.8 mm of metal left underneath, measured straight down to the inside |
| two details beside each other, and a detail beside the edge of the band | 0.3 mm of surface between them |
| hammered, sparkle | a band of 1.5 mm thick or more; between raised edges also 0.8 mm of metal under their deepest point (D218) |

Fine surfaces fit every band. The *side* is the straight part of the band's side before rounding: the thickness less the two curves. A limit that is met exactly counts as met (D141).

**Smaller before nothing.** The core places the edges first, then the middle, then the surface. A detail for which there is no room at the chosen size is built at the largest size that fits; one that does not fit at its smallest size is left off. A groove off the middle first moves towards the middle, as far as it must, and only then gets narrower. The design keeps what was asked for, and it shows again when there is room. The slider shows what is built, as in 3.2: the thumb stops there, the track beyond it is greyed out, and one line says why ("This band has room for 0.35 mm.").

**How deep** (D219). A detail is built as deep as was asked for, or as deep as the band has room for:

| Detail | The most there can be |
|---|---|
| bevel | what leaves 0.25 mm of side |
| step, lowered | what leaves 0.25 mm of side; deeper than 0.35 mm only as far as 0.8 mm of the thickness stays (D224) |
| step, raised | what leaves 0.8 mm of metal between the edges; where that is less than 0.30 mm it is left off |
| one groove, two grooves | the width of the groove, and what leaves 0.8 mm of metal; where that is less than 0.30 mm it is left off |

- The rounding of the inside corner does not change (section 33). Where that takes more than 0.25 mm of the side, a bevel and a lowered step end just above it.
- The depth never decides whether its own choice fits, nor how wide it is or where it lies. The slider ends where the room does and says so, as for a width: "This band has room for 0.46 mm." Of a groove that is narrower than 0.5 mm it says: "A groove is never deeper than it is wide."
- Deeper raised edges leave less metal for what comes after them. A line in the middle then gets shallower, and is left off where no 0.30 mm remains; so are hammered and sparkle. Each has its amber note, as everywhere.
- On a domed shape of the suggested thickness there is little room: on Rounded all round of 4.0 × 1.7 mm a bevel and a lowered step go to 0.46 mm, and a raised one of 1.8 mm thick to 0.43. A thicker band has room for more.

**A raised step** (D212, D213) goes as deep as was asked for. Where 0.8 mm would not remain it is less deep, down to 0.30 mm; where that is too deep as well it is left off, because the band is too thin. The metal is measured with the narrowest edge (0.50 mm), whatever width is chosen, so that the slider changes neither whether a raised step fits nor how deep it is. A line in the middle is cut into the lower part: its own 0.8 mm counts from there.

**Hammered and sparkle between raised edges** (D218) take metal off that lower part once more: at the deepest 0.12 mm for hammered and 0.3 mm for sparkle (section 33). 0.8 mm stays under that too, measured where the pattern lies: where it comes up to the edges, with the narrowest edge, as for the step itself; where two grooves keep it away from them, beside those grooves. Where it would not, the surface is left off, because the band is too thin for it; the raised step stays. What the app says is left between the edges is what is left at the foot of their walls, and under the deepest point of the pattern where that comes up to them. At the standard fine-tuning, 4.0 mm wide and with edges 0.35 mm deep, hammered fits from 1.9 mm thick on Rounded all round, 1.8 on Rounded outside and 1.5 on the two flat shapes; sparkle from 2.2, 2.0, 1.7 (Flat with a soft inside) and 1.5 (Flat). Deeper edges ask for more: with 0.60 hammered fits from 2.3, 2.1, 1.8 and 1.6, and sparkle from 2.5, 2.3, 2.0 and 1.7.

**Thin, with a raised edge** (D213, D221). For a ring with a raised edge 1.5 mm plus the depth of that edge takes the place of the 1.5 mm of D56 *(starting value)*, rounded down to a tenth: 1.8 mm for 0.30 and 0.35 deep, 1.9 for 0.40 and 0.45, 2.0 for 0.50 and 0.55, 2.1 for 0.60. The warning, the amber stripes, the blue band, the suggested thickness and the three named stops of 3.3 all start from there, and so does the sentence for the two numbers.

- *Who is warned* goes by what is built: a raised edge that is left off does not count, and of one that is less deep than was asked for the depth counts that it has.
- *One figure* (D225). A thicker band can have room for a deeper edge, or for one that was left off, and that asks for more again. So the warning and its button name the thickness from which the ring is no longer thin, with the edge it has there, and one press is enough. For Rounded all round of 4.0 × 1.7 mm with a raised edge of 0.60 that is 2.0 mm: there it has room for 0.57. The amber stripes end at that thickness, and the blue band, the line under the slider and Slim begin at it. The two can only differ while an edge is left off that a thicker band has: the stripes then go by the band as it is, and the blue band by the one with the edge.
- *Slim keeps the edge* (D226). That thickness has room for the raised edge as well. At the standard fine-tuning Rounded all round wider than 5.6 mm and Rounded outside wider than 6.6 mm have none at 1.8 mm, so for 6.0 and 7.0 mm the figure is 1.9. It never lies above the suggestion: where a High dome or a Ridge has no room for the edge there either, it is the suggestion.
- *The suggestion* goes by what is chosen, on a band wide enough for a step, and with it Comfortable and Substantial: it is 1.5 mm plus the depth that was asked for, where there is more room for it.
- The warning stands beside the thickness, as ever, and also in the panel under the choices of Edges: there its button reads "Make it 1.8 mm thick", with the figure for that edge. On a phone the panel has room for one note: what is left off goes first, then this warning, and it takes the place of the sentence.
- Choosing Raised, or a deeper edge, never changes the thickness by itself, also not while it follows (section 32). The next change of shape or width then follows the new suggestion.
- *Why the depth.* To resist bending as well as a plain band of 1.5 mm, a band of 2.5 to 6 mm wide with a raised edge of 0.8 mm has to be thicker by about as much as the edge is deep: by at most 0.33 mm at 0.35 deep, 0.42 at 0.45, and 0.56 at 0.60 (calculated on 29 December 2026 from the full plastic moment of the cross-section). With a lowered edge that is 0.03 to 0.22 mm at 0.35 deep and 0.05 to 0.34 at 0.60, most of it on the narrowest bands; with a bevel of 1.0 mm deep at most 0.25. There the 1.5 mm stays.

**From which width each detail fits,** alone, at the standard fine-tuning and the suggested thickness (calculated with the core of M1 on 22 December 2026, and for the raised step on 27 December):

| Shape | Beads | Bevel, lowered step | Raised step | One groove | Two grooves, bead line | Any surface |
|---|---|---|---|---|---|---|
| Rounded all round, Rounded outside, Flat with a soft inside, Flat | 3.0 mm | 2.5 mm | 2.5 mm | 2.5 mm | 4.0 mm | always |
| High dome | – | – | – | 2.5 mm | 4.0 mm | always |
| Ridge | 6.5 mm | 6.5 mm | – | – | – | always |

On a much thicker band than the suggestion a raised step fits a High dome too (from 1.9 mm thick) and a Ridge (from 2.5 mm).

**What the couple sees.**

- *A choice that does not fit ring A* is dimmed, and can still be reached and tapped. A tap does not choose it. It shows the reason with one button under the cards: "Beads need a band of at least 3.0 mm. Make it 3.0 mm wide". The button makes the smallest change of width or thickness, in the steps of the slider, that lets the detail fit together with everything else, and chooses it; the two are one undo step. Where no width or thickness helps, the button reads "Choose another shape" and opens Shape.
- *A detail that no longer fits*, because the band became narrower, thinner or another shape, is left off. An amber note says so where the change was made and in the panel, with the same button: "The beads are left off: this band is too narrow for them. They come back from 3.0 mm. Make it 3.0 mm wide". The width never moves by itself (D77).
- *Only ring B has no room:* ring A shows the detail, and the note names ring B. The button then changes ring B only.
- The rail, the sheet and the files give what is built, never what is left off.

### 29. Details on Each ring (D119)

- The two rings start with the same details and may differ. The row Details takes the place of the row Finish, so there are still five things that can differ: width, thickness, shape, metal and details.
- The row names the ring's choices as the row on Metal does, with the mark "Same for both" or "Different". It is the same when edges, middle and surface are all three equal. Where a line names what differs between two rings with the same choice, it names a depth only where another one was asked for on each ring (D219): that the band of one has less room is for the drawing and for page 2. It opens in place to the three places with their cards, sliders and switches, for the chosen ring only.
- "Match ring A" gives this ring all three choices of the other ring, in one undo step.
- While the row is open, the chosen ring stands turned 62° instead of 34°.
- In the panel on Metal, D102 holds for each place by itself: where ring B has its own edges, the choices for the edges change ring A only, and the panel says so: "Ring B has its own edges: beads. This changes ring A. Make them the same".
- *Phone:* the chip Details takes the place of the chip Finish.

### 30. The sheet and the files (D117, D118)

**Page 1 is the plain band.** Weight and metal value belong to it, on the sheet and everywhere else in the app: a detail changes neither.

**Beside the metal value** (D215, D222). Where a ring is built with a shaped detail, the explanation behind the price (section 7) goes on with one line: "Weight is calculated from the plain ring. A lowered edge 0.35 mm deep takes about 15 % of the gold off a 3 mm band." It names the metal as the sentence before it does. The 15 % is that of the start width and the start depth, 0.8 and 0.35 mm, on Rounded all round at the suggested thickness and a size of 17.5 mm (14.8 %); the four shapes that take a step there lie between 12 and 16 %.

**Page 2, "Options to discuss",** is printed when either ring is built with an edge detail, a middle detail, or a surface other than polished and matte. Without it the sheet is one page, as in M1.

- *Page 1 when there is a page 2:* its pictures and drawings show both bands plain and polished. The row Finish reads "Polished" and the row Details "See page 2: options to discuss". The foot says "page 1 of 2".
- *Page 1 without a page 2:* the row Finish reads "Matte on the outside; the sides and the inside polished" for a matte ring.

Page 2, from top to bottom:

1. *Head:* "Options to discuss", the names, "page 2 of 2", the date, "sizes in millimetres".
2. *Text:* "Page 1 is complete: two plain bands. The couple also likes the details below. They are a wish. Please say what you can make, how you would do it, and what it adds."
3. *Two pictures of the pair,* turned as on Details: "As on page 1, plain and polished" and "With the options, as the couple sees them".
4. *A table* with the columns Place, What the couple likes, and Your answer. One row for each place that has a detail, and one for each ring where the two differ. The middle column gives the plain name, the jeweller's term, where it is, its sizes and what stays polished. A step is named by its level: "Lowered edge" or "Raised edge". The last column has "Yes", "Yes, but" with a line, and "Adds €" with a line.
5. *The cross-section with the details,* at the scale of page 1, with the plain band as a dashed line and the sizes drawn on it. It is there only for an edge or a middle detail, and twice where the rings differ in those. With a raised edge it also shows how much metal is left between the edges, at the foot of their walls.
6. *Notes:* a few empty lines.
7. *Foot:* what the three files hold, and "Weight and metal value on page 1 are for the plain bands."

**Three files per ring** (D117). The third block on Done keeps one button per ring and gets a switch [As designed | Plain | For wax], which starts on As designed. One sentence says what the chosen file is.

| File | Holds | Name |
|---|---|---|
| As designed | every shaped detail: edges, grooves, beads, hammering and sparkle | `ring-a-size-17.5-as-designed.stl` |
| Plain | the band of page 1 | `ring-a-size-17.5-plain.stl` |
| For wax | edges, grooves and beads, and no hammering and no sparkle, which are made in the finished ring (D153); 0.1 mm extra on the outside and on the two sides for polishing, also on the lower part between raised edges (D214), the inside as it is; no allowance for shrinkage and no sprues | `ring-a-size-17.5-for-wax.stl` |

- Names, sizes and letters follow section 3.6, with the kind of file at the end.
- Where neither ring has a shaped detail, As designed would equal Plain, so the switch has two positions: Plain and For wax. The sentence under Plain is then "The ring as designed." (D152).
- A fine surface is in no file. The sentence under the switch says so when a ring has one, and page 2 carries it.
- The notes on the sheet name the files that go with it.

### 31. Starting designs and test rings (D120, D121)

**Eight starting designs** take the place of the six. Classic stays the one a first visit starts with. Everything in 3.1 holds, with the details as part of a design: choosing one sets edges, middle and surface too, and the card shows as chosen while they are unchanged.

| Design | Dutch name | Shape | Width × thickness | Metal | Details | Tags |
|---|---|---|---|---|---|---|
| Classic (default) | Klassiek | court | 4.0 × 1.7 | yellow gold 14 k | – | Classic, Comfortable |
| Slim | Slank | court | 2.5 × 1.5 | rose gold 14 k | – | Minimal, Classic, Slim |
| Soft | Zacht | D-shape | 3.0 (ring A) and 5.0 (ring B) × 1.7 | yellow gold 14 k | – | Classic, Vintage, Comfortable |
| Edge | Rand | flat | 5.0 × 1.8 | platinum | bevel 0.8; matte between the edges | Modern, Substantial |
| Sand | Zand | flat | 4.0 × 1.6 | yellow gold 14 k | sandblasted | Modern, Minimal, Comfortable |
| Heirloom | Erfstuk | D-shape | 4.0 × 1.8 | yellow gold 14 k | beads 0.5 along the edges | Vintage, Classic, Comfortable |
| Hammered | Hamerslag | court | 4.0 (ring A) and 6.0 (ring B) × 2.0 | white gold 14 k | hammered, medium | Vintage, Modern, Substantial |
| Sparkle | Fonkeling | half-round | 3.0 × 2.0 | yellow gold 14 k | sparkle | Modern, Vintage, Slim |

- Flat, Bold and Ridge leave Start. Their shapes stay in Shape.
- Every Look and every Feel chip still matches at least one design. The line for no match reads "Here are all eight."
- Soft and Hammered are the two whose rings differ in width, so there the thickness does not follow (D81).
- Card pictures turn the rings 58° *(starting value)*, so that the details show.

**Test rings** (D73–D75, D121) are a new way under "Find my size": "Print test rings in plastic", for whoever has a 3D printer. It stands after "Print a sheet".

- *Two sets,* made for one ring of the pair. The fine set has five rings, 0.25 mm apart, round the ring's present size. The wide set has nine, 0.5 mm apart, round the nearest half millimetre. A set moves up or down where it would leave 14.0–24.0 mm. The wide set is offered first while the size is not measured, otherwise the fine one.
- *A test ring* has the width and the inside curve of the real ring, a flat outside, and 2.0 mm of plastic in the middle *(starting value)*. Its size stands on a small tab, in raised digits of 5 mm (D74).
- *A check ring* comes with every set (D121): 20.0 mm inside, 3.0 mm wide, flat, marked "10 ct". A 10 cent coin is 19.75 mm across and should just drop through. If it sticks, the printer makes holes too tight, and the other rings are too tight as well. The advice is then to print again with the slicer's correction for holes. The app does not correct for it, as with the printed sheet (D86).
- *The screen:* the switch between the sets, one download button, three instructions (print them flat; try the coin; try the rings), and "Which ring fits?" with − and + over the sizes of the set. The size is stored with the method `testring`. After the wide set, one line offers the fine set round the size that was found.
- The promise of D66 stands under it, as under every way of measuring at home.
- *One file per set,* all rings lying flat: `test-rings-a-17.0-to-18.0.stl`.

### 32. The document and its operations (D126)

**Version 2** of the design document replaces `finish` and `details` by three fields, in `base` and in ring B's `own`:

| Field | Values |
|---|---|
| `edges` | `{"type":"none"}` · `{"type":"beads","size":0.5}` · `{"type":"bevel","width":0.8}` · `{"type":"step","width":0.8}`, from version 3 on with the level of a step and from version 4 on with a depth (below) |
| `middle` | `{"type":"none"}` · `{"type":"groove","width":0.5,"place":0.5}` · `{"type":"grooves","width":0.5}` · `{"type":"beads","size":0.5}`, from version 4 on with the depth of a groove |
| `surface` | `{"type":"polished"}` · `matte`, `ice-matte`, `sandblasted`, `sparkle`: `{"type":"matte","where":"between"}` · `{"type":"brushed","direction":"along","where":"between"}` · `{"type":"hammered","size":1.25,"where":"between"}` |

- `where` is `between` or `all`; `direction` is `along`, `across` or `slanted`. Sizes and widths are in millimetres, in steps of 0.05, within the ranges of section 27. `place` is a share of the free outside, counted from the left of the cross-section as it is drawn, 0.25–0.75 in steps of 0.01; one third is 0.33 and two thirds 0.67.
- **The document holds the wish.** What fits is worked out by the core each time and never written back. Opening a design on another band, or a link, therefore loses nothing.
- *Normal form.* The keys come in the order shown, after `metal`; a type carries only its own keys. Each of the three fields is one value: ring B's own edges are whole, and never equal to the base's. The Classic pair in version 2: `{"schema":"ringcreator.design","version":2,"base":{"profile":{"type":"court","dome":0.36,"inside":0.22,"edge":0.6},"width":4,"thickness":1.7,"thicknessFollows":true,"metal":"gold-yellow-14k","edges":{"type":"none"},"middle":{"type":"none"},"surface":{"type":"polished"}},"rings":[{"size":{"diameter":17.5,"method":"average"}},{"size":{"diameter":20,"method":"average"}}]}`
- *The cleaner* works as in section 14. In the base an unknown or missing type becomes `none` or `polished`; as an own value it is dropped. A missing size, place, direction or `where` gets its start value, and a number outside its range moves to the nearest end. All of these are corrections. A key the type does not use is dropped, which is tidying.
- *The upgrade step from version 1:* `finish` becomes `surface`, with `where` as `between` for matte; `details`, always empty in version 1, is dropped; `edges` and `middle` become none; an own `finish` becomes an own `surface`. An old link with matte rings then shows them with polished sides and a polished inside (D116). An upgrade is tidying, so nothing is said about it.
- *The undo steps saved in the browser* are upgraded with their designs: `setFinish` is read as `setSurface`, and `finish` in `overrideRing` and `linkRing` as `surface`. Without that, a saved history would be cut off at such a step.
- `rings[].size.method` gains `testring`.
- **Version 3** (D216) gives a step its level: `{"type":"step","level":"lowered","width":0.8}` or `"level":"raised"`, with the keys in that order. Nothing else changes. Without a version of its own, an app that is still open in the old version would show a raised ring as a lowered one, without a word.
  - *The cleaner:* a missing or unknown `level` becomes `lowered`, its start value, which is a correction. On anything but a step the key is dropped.
  - *The upgrade step from version 2:* every step, in the base and in ring B's `own`, gets the level `lowered`, whatever stood there. It is tidying, so nothing is said about it. The value is written in the step itself and does not come from the library: an old design keeps its ring whatever the start value becomes.
  - *The undo steps saved in the browser:* `setEdges` and `overrideRing` with a step get the level `lowered` where it is missing.
  - The Classic pair of version 3 is that of version 2 with another number.
- **Version 4** (D223) gives a bevel, a step and a groove their depth, right after the width: `{"type":"bevel","width":0.8,"depth":0.6}`, `{"type":"step","level":"lowered","width":0.8,"depth":0.35}`, `{"type":"groove","width":0.5,"depth":0.5,"place":0.5}` and `{"type":"grooves","width":0.5,"depth":0.5}`, in steps of 0.05 within the ranges of section 27. Nothing else changes. Without a version of its own, an app that is still open in version 3 would drop the depth and show another ring, without a word.
  - *The cleaner:* a missing depth gets its start value, and one outside its range moves to the nearest end; both are corrections. On anything without a depth the key is dropped.
  - *The upgrade step from version 3:* every bevel gets 0.6, every step 0.35 and every groove 0.5, in the base and in ring B's `own`, whatever stood there. Those are the depths of version 3: a groove was as deep as it is wide and at most 0.5, and that is what 0.5 gives now. It is tidying, so nothing is said about it. As with the level, the values are written in the step itself and do not come from the library.
  - *The undo steps saved in the browser:* `setEdges`, `setMiddle` and `overrideRing` with one of these get the same depth where it is missing.
  - The Classic pair of version 4 is that of version 3 with another number.
- *Links.* Measured on 22 December 2026 with two short names: 306 characters for a plain pair, 358 with a detail in all three places, 463 where everything differs between the rings. With the site's address and long names the QR code (D68) can need one version more than the largest one of M1. The build checks that one on paper too.

**Operations.** `setEdges`, `setMiddle` and `setSurface` take one whole value and set the base. They replace `setFinish` and the four operations section 15 planned for M2. `overrideRing` and `linkRing` take `edges`, `middle` and `surface` in place of `finish`, and `linkRing` also takes `details`, which means all three. `startFrom` sets all three. None of them touches the following of the thickness.

**One step, two operations.** "Make it 3.0 mm wide" sets a width and chooses a detail. The store's `commit` therefore also takes a list of operations, applied in order as one undo step.

**What fits** is two pure functions, with the numbers of section 28 from the library:

| Function | Result |
|---|---|
| `fitDetails(ring, library)` | what is built: edges, middle and surface with their final sizes in millimetres, the strips that are bright and the strips that carry the surface; and what is left off, with the reason |
| `makeRoom(design, ring, place, value, library)` | nothing when the choice fits; otherwise the reason and the smallest change of width or thickness that makes it fit, or none |

`checkDesign` reports a detail that is left off as a warning, with the ring, the place and the reason. A detail is never blocked: the wish stays stored.

### 33. Geometry and files (D112, D117, D125)

**A quarter of a millimetre of side** (D112). The dome height of section 14 gets a second cap: d = the smallest of dome × T, W/2 and T − i − 0.25 mm. It holds for the ridge of a knife-edge too. The stored proportions stay as they are, and the fine-tuning slider shows the cap as in D99, with the line "This band is too thin for a higher curve." Of the bands M1 pins, only Bold changes (6.0 × 2.3 mm, 0.23 mm of side): its two hashes in `test/golden/` are rewritten, and no others.

**Nothing stands above the plain band** (D125). Every detail is cut into it: the tops of beads and facets lie at the plain surface. So no ring comes out wider, thicker or tighter than page 1 says (the wax file has its extra 0.1 mm), and the weight of the plain band is never less than that of the ring as designed.

**Edges and grooves are part of the outline.** The plain outline of section 16 comes first; details then replace stretches of it, the left edge as the mirror image of the right. Widths are measured along the finger from the side of the band, depths straight down towards the finger.

- *Bevel* of width b: a straight line from the outside at b from the side, to the side at e below its upper corner; e is the depth of section 28, at most side − 0.25 mm. On a court of 4.0 × 1.7 mm that is 0.46 mm at the most, and a bevel at its start value of 0.6 is built so.
- *Step* of width b, lowered: straight down by g at b from the side, then along the outside line moved down by g, to the side; g is the depth of section 28.
- *Step* of width b, raised: the plain outline up to b from the side, then straight down by g, and between the two walls along the outside line moved down by g; g is the depth of section 28. The side and its two corners are those of the plain band. A groove, a bead line and a surface with a shape are cut into this lower outside as they are into a plain one.
- *Groove* of width w: straight down by g, along the outside line moved down by g, and straight up; g is the depth of section 28: at least 0.3 and at most 0.5 mm, never more than w, and less where 0.8 mm would not remain.
- *Corners.* A new corner is rounded by the curve of section 16 with a reach of 0.08 mm *(starting value)*, at most 45 % of the shorter part. The outer corner of a step keeps the rounding of the shape. The two inside corners do not change.
- *Points.* On the new parts at least one every 0.1 mm at rest and in the file, 0.2 mm while dragging, with both ends of every part. The inside and the sides keep the points of section 16.

**Beads, hammering and sparkle are heights** along the direction square to the outline, zero or negative:

| Detail | Height |
|---|---|
| Beads of size s | Their number is the circumference at the row ÷ s, rounded. The row lies 0.17 mm + s/2 from the side, or in the middle. A bead is a half ball: −s/2 + √((s/2)² − r²) at the distance r from its centre. Between and beside the beads the channel lies at −s/2, out to 0.55 s from the row's middle line, and rises smoothly to 0 at 0.95 s. |
| Hammered, mark size m | Dents on a staggered grid, m apart along the band and 0.86 m across, each moved by up to 0.35 m. The height at the distance r from the nearest dent is −0.12 mm × (1 − 3 k (r/m)²), at most 0, with k between 0.8 and 1.3 per dent. The dents meet in soft ridges. |
| Sparkle | Facets 0.62 mm apart along the band, in rows 0.5 mm apart, staggered, each moved by up to 8 %. A facet is a plane that slopes by up to 0.42 both ways, cut off by six flanks with a slope of 0.78. The highest one counts, and the whole pattern is lowered until nothing stands above the plain surface. No point lies more than 0.3 mm deep. |

- *Whole numbers.* The number of beads, dents or facets round the ring is a whole number, so a pattern closes on every size.
- *The random part is fixed.* It comes from a whole-number hash of the row and the place, not from chance: the same design gives the same bytes, and nothing about it is stored.
- *Where a pattern stops.* Hammering and sparkle run out to zero over 0.15 mm beside a bright strip. At the sides, they and the channel of the beads run out along the corner curve. The rows of sparkle are measured along the outline, so they lie evenly on a dome.
- All these figures are *starting values* and live in the library. This table fixes how the shapes are made; the exact bytes follow from the code and are pinned by hashes.

**The grid** stays one closed grid (section 16). Its columns and, under a pattern, its rows lie at most 0.06 mm apart for beads and sparkle and 0.10 mm for hammering, at rest and in the file; twice that while dragging. The number of columns is at least that of section 16, and a multiple of the number of beads in the edge rows (or in the bead line, where there are no edge beads). Rows lie exactly on the border between a bright part and a surface. Every ring the app can make stays under 1,000,000 triangles and 50 MB; a test builds the largest.

How a cell is cut:

- *Under hammering and sparkle, at rest and in the file,* the triangles follow the borders of dents and facets (D154). A point of the grid moves onto the border that runs through its own part of the sheet, which ends just short of halfway to its neighbours, or onto the corner where three dents or flat sides meet. Where a side of a cell still crosses a border, the cells on both sides share a point there, and a corner inside a cell gets a point too. The cell is then cut along lines that each lie on one dent or one flat side.
- *Under beads, at rest and in every file,* they follow the foot of each bead in the same way, so that it is round (D155). Those borders and these feet together add at most about 3 % to the triangles of a ring.
- *Every other cell under beads, and every cell under beads, hammering and sparkle while dragging,* is cut along the shorter of its two diagonals, so that a bead is round from close by; where the directions at the two ends of a diagonal differ, that counts as extra length (D147, D150).
- *A cell without beads or a pattern* is cut as in section 16.

**The three files.** *Plain* is the file of M1, byte for byte, unless the new cap on the dome changes the shape. *As designed* is the outline and the heights above. *For wax* starts from the same parts:

- the outside line and the two sides are moved outward by 0.1 mm, square to themselves, and the inside line is continued to the new sides, so the size stays what it is;
- bevels move with the outside; the floors of grooves, steps and channels and the walls of grooves and steps stay where they are; beads keep their floor and stand 0.1 mm higher;
- the lower outside between raised edges moves outward by 0.1 mm like the rest of the outside, because it is polished or finished like it (D214); only its walls stay, and what is cut into it stays as it does on a plain band;
- hammering and sparkle are left out, so that part is smooth (D153).

All three have the header and the writer of section 16, and pass the same tests for a closed solid.

**Weight** comes from the plain 96-point outline, as in M1.

**Test rings.** A test ring is the app's own flat court: the real ring's width, its inside curve in millimetres, 2.0 mm thick in the middle and 180 steps round. The tab is a plate of 1.5 mm thick and 8 mm deep on the printer's bed. It starts 1.0 mm inside the outside of the ring and is 3 mm wider than its digits. The digits are built from straight strokes 0.9 mm wide and stand 0.6 mm above the tab. The rings lie three to a row, 3 mm apart. Every piece is a closed solid of its own, and the pieces overlap by at least 0.3 mm, which a slicer joins. *(All starting values.)*

**Reference volumes** of the plain bands, in mm³, ring A at 17.5 mm and ring B at 20.0 mm, within 0.02 mm³. They were calculated from section 16 and the new cap by a separate script, which also gives every volume of section 20: Edge 544.36 and 614.87 · Sand 382.96 and 433.09 · Heirloom 358.26 and 405.26 · Hammered 395.52 and 666.85 · Sparkle 303.50 and 342.93 · Bold with the new cap 634.41 and 716.11 (was 633.21 and 714.76). Classic, Slim, Soft, Flat and Ridge do not change.

### 34. Rendering, data, speed and tests (D116, D127)

**Two materials per ring.** The mesh is drawn in two parts: what is polished (the inside, the sides and every bright strip) and what carries the surface. The grid does not change. Hammered and sparkle are polished metal; their shape does the work. For the picture their directions come from the height function itself, so a facet is flat and its ridges are sharp.

| Surface | Roughness | Grain *(all starting values)* |
|---|---|---|
| Polished, hammered, sparkle | 0.07 | none |
| Matte | 0.34 | none |
| Brushed | 0.30, stretched along the lines (anisotropy 0.55) | fine lines, strength 1.1 |
| Sandblasted | 0.46 | a value per dot, strength 1.6 |
| Ice matte | 0.20 | short scratches in every direction, strength 2.4 |

- *The grain* is a height picture of 1,024 × 1,024 dots that covers 8 × 8 mm of metal and repeats. It is made in code, the first time a surface is shown, in a worker, and kept for the visit. No picture files are added.
- *To tune first, in build step 3:* the test of 22 December showed that sandblasted is hard to see when the whole pair is in view, and that flat bands show little difference between matte and polished.

**Views** *(starting values)*, added to the table of section 17:

| View | Rings | Camera |
|---|---|---|
| Details; Done with a detail | the pair, turned 62° and −62° | as the pair, 16° above the horizon, margin 1.12 (1.08 on a phone) |
| Starting-design card | the pair, turned 58° and −58° | as the pair, 16° above the horizon, margin 1.0 |
| Card of a choice | one ring lying down, seen from outside | 20° up and 14° to the side, 12.5 mm of the band in view |

**Library.** `finishes.json` holds the seven surfaces with these values; `details.json` holds the choices with their ranges, marks and start values and the figures of section 33; `rules.json` gets the limits of section 28; `designs.json` the eight designs; `sizes.json` the test rings and the coin. The facts are words, in `i18n/`.

**New modules** *(a starting layout)*: `core/details` (what fits), `core/relief` (the heights), `core/grain`, `core/testrings`, `ui/steps/details`. The import rules of section 20 do not change.

**Budget** (D127, D144, D146). The limits rise with an estimate behind them, and every build step reports the real figures.

| First visit, compressed | M1 | M2 |
|---|---|---|
| App code | 200 KB (D105) | 270 KB (D146) |
| Data and styles | 30 KB | 40 KB (D144) |

The rest of section 12 holds as it is, with one addition: the 60 frames a second while dragging hold with beads on both rings, and with sparkle on both. That is measured on the Pixel 6 afterwards (D143). If it is too slow, the spacing while dragging grows first; if that is not enough, the owner decides. For now a ring with hammered or sparkle may miss its targets (D149).

**Tests,** added to the table of section 20:

| Area | What is tested |
|---|---|
| Solid | the tests of M1 for every detail, every combination of edges and middle, and each surface with a shape, on every shape at the ends of its ranges; no point of the as-designed solid lies outside the plain one; the wax solid measures W + 0.2 and T + 0.1 mm with the same inside diameter |
| Fits | every rule of section 28 on both sides of its limit; the table of widths; smaller before nothing; a wish comes back when there is room; `makeRoom` gives the smallest change that works |
| File | the hashes of the twelve M1 files, of which only the two of Bold change; new hashes for the three files of the four designs with a shaped detail (Edge, Heirloom, Hammered, Sparkle), for the wax file of Classic, and for one fine and one wide set of test rings; the plain file equals the M1 file |
| Document | the Classic pair of version 4, byte for byte; the stored examples of versions 1, 2 and 3 upgrade, and show the same rings; the random input of the cleaner covers the new fields |
| Words | every choice, reason and fact has its words in both languages; every fact names its source |

### 35. Words

As section 13: English and Dutch, figures are examples, and what is not listed here is written during the build in the same voice and listed for the owner at the review.

**Metal and Details**

| English | Dutch |
|---|---|
| Details · Polished, no extras · Add · Change | Details · Gepolijst, geen extra's · Toevoegen · Wijzigen |
| Plain is a fine choice. Or add something in one of three places. | Glad is een prima keuze. Of voeg op één van drie plekken iets toe. |
| Edges · Middle · Surface | Randen · Midden · Oppervlak |
| Back to Metal | Terug naar Metaal |
| **None.** The edges as your shape has them. | **Geen.** De randen zoals de vorm ze heeft. |
| **Beads.** A row of tiny beads along both edges. *milgrain* | **Bolletjes.** Een rij kleine bolletjes langs beide randen. *milgrain* |
| **Bevel.** Both edges are cut at a slant. | **Schuine rand.** Beide randen zijn schuin afgesneden. |
| **Step.** *Lowered:* Both edges lie a little lower. *Raised:* Both edges lie a little higher. | **Getrapte rand.** *Verlaagd:* Beide randen liggen iets lager. *Verhoogd:* Beide randen liggen iets hoger. |
| Height: Lowered · Raised | Hoogte: Verlaagd · Verhoogd |
| *Wherever a line names the edge of a ring (the row, the rail, Done, undo, notes, the drawing, the sheet, a screen reader):* lowered edge · raised edge. *Only the card itself, and the reason why it is dimmed, say:* step | *Overal waar een regel de rand van een ring noemt:* verlaagde rand · verhoogde rand. *Alleen de kaart zelf, en de reden waarom die gedimd is:* getrapte rand |
| **Nothing.** The middle stays as it is. | **Niets.** Het midden blijft zoals het is. |
| **Groove.** One fine line round the ring. | **Groef.** Eén fijne lijn rondom de ring. |
| **Two grooves.** A line near each edge. | **Twee groeven.** Een lijn langs elke rand. |
| **Bead line.** One row of tiny beads round the middle. *milgrain* | **Rij bolletjes.** Eén rij kleine bolletjes rond het midden. *milgrain* |
| **Polished.** Mirror bright. | **Gepolijst.** Glanzend als een spiegel. |
| **Matte.** Soft and even. | **Mat.** Zacht en egaal. |
| **Brushed.** Fine lines in one direction. | **Geborsteld.** Fijne lijntjes in één richting. |
| **Ice matte.** Coarse and sparkling. | **IJsmat.** Grof en glinsterend. |
| **Sandblasted.** A fine, frosted grain. | **Gezandstraald.** Een fijne korrel, als rijp. |
| **Hammered.** Small dents that catch the light. | **Hamerslag.** Kleine deukjes die het licht vangen. |
| **Sparkle.** Tiny cut facets all round. *diamond-cut* | **Fonkeling.** Kleine geslepen vlakjes rondom. *diamond-cut* |
| Size: small · medium · large | Maat: klein · middel · groot |
| Width: fine · medium · wide | Breedte: fijn · middel · breed |
| Depth: shallow · medium · deep | Diepte: ondiep · middel · diep |
| *Where a line tells two depths apart:* lowered edge, 0.45 mm deep · raised edge, 0.6 mm deep | *Waar een regel twee dieptes uit elkaar houdt:* verlaagde rand, 0,45 mm diep · verhoogde rand, 0,6 mm diep |
| Place: one third · middle · two thirds | Plek: een derde · midden · twee derde |
| Direction: Along · Across · Slanted | Richting: In de lengte · Overdwars · Schuin |
| Where: Between the edges · One side of the line · Both sides of the line · All of the outside | Waar: Tussen de randen · Eén kant van de lijn · Beide kanten van de lijn · De hele buitenkant |
| *On the drawing:* groove 0.5 × 0.5 · 1.3 left underneath · bevel 0.8 · side 1.2 · depth 0.6 | *Op de tekening:* groef 0,5 × 0,5 · 1,3 blijft eronder · schuine rand 0,8 · zijkant 1,2 · diepte 0,6 |
| Ring B has its own edges: beads. This changes ring A. Make them the same | Ring B heeft eigen randen: bolletjes. Dit verandert ring A. Maak ze gelijk |

**What fits**

| English | Dutch |
|---|---|
| Beads need a band of at least 3.0 mm. Make it 3.0 mm wide | Voor bolletjes moet de ring minstens 3,0 mm breed zijn. Maak de ring 3,0 mm breed |
| Hammered needs a band of at least 1.5 mm thick. Make it 1.5 mm thick | Voor hamerslag moet de ring minstens 1,5 mm dik zijn. Maak de ring 1,5 mm dik |
| There is no room left between the edges. Make it 3.0 mm wide | Tussen de randen is geen plaats meer. Maak de ring 3,0 mm breed |
| This shape has too little straight side for beads. Choose another shape | Deze vorm heeft te weinig rechte zijkant voor bolletjes. Kies een andere vorm |
| The ridge leaves no room for a line in the middle. Choose another shape | De rug laat in het midden geen plaats voor een lijn. Kies een andere vorm |
| The beads are left off: this band is too narrow for them. They come back from 3.0 mm. Make it 3.0 mm wide | De bolletjes zijn weggelaten: deze ring is er te smal voor. Vanaf 3,0 mm komen ze terug. Maak de ring 3,0 mm breed |
| A raised edge needs a band of at least 1.1 mm thick. Make it 1.1 mm thick | Voor een verhoogde rand moet de ring minstens 1,1 mm dik zijn. Maak de ring 1,1 mm dik |
| **Thin.** With this raised edge, a ring under 1.8 mm can bend out of shape with daily wear. Make it 1.8 mm · *in the panel:* Make it 1.8 mm thick | **Dun.** Met deze verhoogde rand kan een ring onder 1,8 mm bij dagelijks dragen vervormen. Maak er 1,8 mm van · *in het paneel:* Maak de ring 1,8 mm dik |
| This band has room for 0.35 mm. | Op deze ring is plaats voor 0,35 mm. |
| A groove is never deeper than it is wide. | Een groef is nooit dieper dan breed. |
| This band is too thin for a higher curve. | Deze ring is te dun voor een hogere bolling. |

**Done and the sheet**

| English | Dutch |
|---|---|
| Page 1: your bands, plain, with every size. Page 2: what you like, as options to discuss. | Pagina 1: jullie ringen, glad, met alle maten. Pagina 2: wat jullie mooi vinden, als opties om te bespreken. |
| As designed · Plain · For wax | Zoals ontworpen · Glad · Voor was |
| The finished ring, with every edge, groove, bead and facet. | De ring zoals hij wordt, met elke rand, elke groef, elk bolletje en elk vlakje. |
| The same band without details. The weight and the value belong to this one. | Dezelfde ring zonder details. Het gewicht en de waarde horen bij deze. |
| *Where neither ring has a shaped detail:* The ring as designed. | *Als geen van beide ringen een detail met een eigen vorm heeft:* De ring zoals ontworpen. |
| For printing in wax and casting: 0.1 mm extra on the outside and the sides, for polishing. No shrinkage allowance, no sprues. | Om in was te printen en te gieten: 0,1 mm extra aan de buitenkant en de zijkanten, voor het polijsten. Zonder krimptoeslag, zonder gietkanalen. |
| Sparkle is cut into the finished ring, so it is not in this file. | Fonkeling wordt in de afgewerkte ring geslepen en zit dus niet in dit bestand. |
| The dents are hammered into the finished ring, so they are not in this file. | De deukjes worden in de afgewerkte ring gehamerd en zitten dus niet in dit bestand. |
| Matte is a finish, not a shape: it is on the sheet and not in the file. | Mat is een afwerking, geen vorm: het staat op het blad en zit niet in het bestand. |
| Options to discuss · page 2 of 2 | Opties om te bespreken · pagina 2 van 2 |
| Page 1 is complete: two plain bands. The couple also likes the details below. They are a wish. Please say what you can make, how you would do it, and what it adds. | Pagina 1 is compleet: twee gladde ringen. Het stel vindt ook de details hieronder mooi. Ze zijn een wens. Zeg gerust wat je kunt maken, hoe je het zou doen en wat het extra kost. |
| As on page 1, plain and polished · With the options, as the couple sees them | Zoals op pagina 1, glad en gepolijst · Met de opties, zoals het stel ze ziet |
| Place · What the couple likes · Your answer · Yes · Yes, but · Adds € | Plek · Wat het stel mooi vindt · Jouw antwoord · Ja · Ja, maar · Kost extra € |
| on both edges · the edges, the sides and the inside stay polished · dashed: the plain band | op beide randen · de randen, de zijkanten en de binnenkant blijven gepolijst · streeplijn: de gladde ring |
| See page 2: options to discuss · Matte on the outside; the sides and the inside polished | Zie pagina 2: opties om te bespreken · Mat aan de buitenkant; de zijkanten en de binnenkant gepolijst |
| Three 3D files for each ring: "as-designed" has every edge, groove, bead and facet; "plain" is the band of page 1; "for-wax" is for casting, with 0.1 mm extra on the outside and the sides, and no allowance for shrinkage. Weight and metal value on page 1 are for the plain bands. | Drie 3D-bestanden voor elke ring: "as-designed" heeft elke rand, elke groef, elk bolletje en elk vlakje; "plain" is de ring van pagina 1; "for-wax" is om te gieten, met 0,1 mm extra aan de buitenkant en de zijkanten en zonder krimptoeslag. Gewicht en metaalwaarde op pagina 1 horen bij de gladde ringen. |

**The metal value,** where a ring is built with a shaped detail (D215, D222)

| English | Dutch |
|---|---|
| Weight is calculated from the plain ring. A lowered edge 0.35 mm deep takes about 15 % of the gold off a 3 mm band. | Het gewicht is berekend op basis van de gladde ring. Een verlaagde rand van 0,35 mm diep haalt bij een ring van 3 mm ongeveer 15 % van het goud weg. |

**Start and test rings**

| English | Dutch |
|---|---|
| **Edge.** Matte with bright edges, 5 mm, platinum | **Rand.** Mat met glanzende randen, 5 mm, platina |
| **Sand.** Flat and frosted, 4 mm, yellow gold | **Zand.** Vlak met een fijne korrel, 4 mm, geelgoud |
| **Heirloom.** Beaded edges, 4 mm, yellow gold | **Erfstuk.** Bolletjes langs de randen, 4 mm, geelgoud |
| **Hammered.** Small bright dents, 4 and 6 mm, white gold | **Hamerslag.** Kleine glanzende deukjes, 4 en 6 mm, witgoud |
| **Sparkle.** Tiny cut facets, 3 mm, yellow gold | **Fonkeling.** Kleine geslepen vlakjes, 3 mm, geelgoud |
| No design matches both choices. Here are all eight. | Geen ontwerp past bij beide keuzes. Hier zijn ze alle acht. |
| **Print test rings in plastic.** If you have a 3D printer. | **Testringen printen in kunststof.** Als je een 3D-printer hebt. |
| Fine set: 5 rings, 0.25 mm apart · Wide set: 9 rings, 0.5 mm apart | Fijne set: 5 ringen, 0,25 mm verschil · Ruime set: 9 ringen, 0,5 mm verschil |
| Print the file lying flat, at 100 %. | Print het bestand plat liggend, op 100 %. |
| Drop a 10 cent coin through the ring marked 10 ct. If it falls through, the print is true to size. If it sticks, the holes came out too tight: print again with your slicer's correction for holes. | Laat een munt van 10 cent door de ring met "10 ct" vallen. Valt hij erdoor, dan kloppen de maten. Blijft hij steken, dan zijn de gaten te krap: print opnieuw met de gatcorrectie van je slicer. |
| Try the rings. Which one fits? · Use 17.25 mm | Pas de ringen. Welke past? · Gebruik 17,25 mm |
| Want it finer? Print the fine set round 17.5 mm. | Liever preciezer? Print de fijne set rond 17,5 mm. |
| Measured with test rings · *on the sheet:* Found with printed test rings. Please check the finger. | Gemeten met testringen · *op het blad:* Bepaald met geprinte testringen. Graag de vinger controleren. |

**The facts behind the info button** (D111), with their source. "Foundation" is `docs/research/foundation.md`, "details" is `docs/research/m2-details.md`, "conventional" is `docs/research/m2-conventional.md`.

| Beside | English | Dutch | Source |
|---|---|---|---|
| Shape: Rounded all round | Shops often call this shape a comfort fit, because the inside is rounded too. | Winkels noemen deze vorm vaak "comfort fit", omdat ook de binnenkant bol is. | foundation 2.3 |
| Width | 4 mm was the width ordered most at a German ring maker in 2025. | 4 mm was in 2025 de meest bestelde breedte bij een Duitse ringenmaker. | conventional 1 |
| Metal: yellow gold, 14 karat | The stamp inside reads 585: 58.5 % of the metal is pure gold. | Het stempel aan de binnenkant is 585: 58,5 % van het metaal is zuiver goud. | foundation 7.1 |
| Metal: yellow gold, 18 karat | The stamp inside reads 750: three quarters of the metal is pure gold. | Het stempel aan de binnenkant is 750: driekwart van het metaal is zuiver goud. | foundation 7.1 |
| Metal: white gold | On the outside, the coat of rhodium lasts three months to a year. | Aan de buitenkant gaat het laagje rhodium drie maanden tot een jaar mee. | foundation 7.5 |
| Metal: platinum | A scratch in platinum pushes the metal aside. Hardly any is lost. | Een kras in platina duwt het metaal opzij. Er gaat bijna niets verloren. | foundation 7.5 |
| Beads | A jeweller can roll these beads in by hand, with a tiny wheel. They wear down slowly over the years. | Een juwelier kan deze bolletjes met de hand inrollen, met een klein wieltje. Ze slijten langzaam, in de loop van jaren. | foundation 5.3, details 4 |
| Bevel | A rounded ring can start like this too. A goldsmith files bevel after bevel, smaller and smaller, until they disappear. | Ook een bolle ring kan zo beginnen. Een goudsmid vijlt schuine rand na schuine rand, steeds kleiner, tot je ze niet meer ziet. | details 4 |
| Step | A German ring maker names three design elements for wedding bands: steps, grooves and beads. | Een Duitse ringenmaker noemt drie vormelementen voor trouwringen: treden, groeven en bolletjes. | conventional 1 |
| Groove, two grooves | One chain of ring shops offers grooves from 0.3 to 3.4 mm wide. | Een keten van ringenwinkels biedt groeven aan van 0,3 tot 3,4 mm breed. | details 3 |
| Polished | Polished was the finish ordered most at a German ring maker in 2025. Daily wear slowly makes it a little more matte. | Gepolijst was in 2025 de meest bestelde afwerking bij een Duitse ringenmaker. Door dagelijks dragen wordt het langzaam iets matter. | conventional 1, foundation 7.5 |
| Matte | Daily wear slowly makes matte shinier. A jeweller can make it matte again. | Door dagelijks dragen gaat mat langzaam glanzen. Een juwelier kan het weer mat maken. | foundation 7.5, details 4 |
| Brushed | The lines are brushed onto the finished ring, by hand or by machine. | De lijntjes worden op de afgewerkte ring geborsteld, met de hand of met een machine. | details 4 |
| Ice matte | A German ring maker calls ice matte particularly robust. | Een Duitse ringenmaker noemt ijsmat bijzonder robuust. | details 3 |
| Sandblasted | Fine grit is blown at the ring near the end of the work. It scratches easily, and can be blasted again. | Tegen het eind van het werk wordt fijn gruis op de ring geblazen. Het krast makkelijk en kan opnieuw gestraald worden. | details 4 |
| Hammered | Each dent is made with a hammer. Together they hide scratches better than a smooth band does. | Elk deukje wordt met een hamer gemaakt. Samen verbergen ze krassen beter dan een gladde ring. | details 4 |
| Sparkle | Every facet is cut into the finished ring with a diamond tool. | Elk vlakje wordt met een diamant in de afgewerkte ring geslepen. | details 3 and 4 |

### 36. Build order and review of M2

**Before it starts:** the owner has approved M1 (D29). Version 2 creates the first links that an app still open in an older version cannot read; nothing is built for that (D134).

| Step | What | Afterwards the app |
|---|---|---|
| 1 | test rings: the solids, the file, the screen | shows nothing new yet: `testring` exists from version 2 on, which is step 2 |
| 2 | version 2 of the document with its upgrade step, the operations, what fits, and the 0.25 mm of side | has test rings; High dome is a hair fuller |
| 3 | the seven surfaces: two materials per ring, the grain, the pictures tuned | shows matte on the outside only; the other surfaces cannot be chosen yet |
| 4 | the row on Metal, the panel, the info button, Each ring, the views | offers Surface with the five that have no shape |
| 5 | edges and middle: outline, beads, drawings, notes | offers Edges and Middle |
| 6 | hammered and sparkle | offers all seven surfaces |
| 7 | the second page of the sheet and the three files | is complete but for Start |
| 8 | the eight starting designs, their pictures, speed, screenshots, the review | is ready for the review |

M1 is a finished app, so nothing half-built goes live. A step is built on a branch and merged into `main` when it is whole, with the tests green and the `verify` skill run. It is fine when a part goes live before the rest (D142). Two things follow from the order:

- After step 4 the sheet has no second page yet, so until step 7 the row Finish names the surface.
- After step 5 the sheet and the files do not carry the edges and grooves a couple chose, until step 7. Steps 5 and 6 may go live before it all the same (D142).

**Reviews.** The owner reviews at the end of M2 as after M1 (D29): screenshots of every step on laptop and phone in both languages, the speed table measured on the Pixel 6, the starting values that changed, and every new string.

**Starting values to tune at the M2 review:** every size, mark and start value of section 27; the limits of section 28; the figures of section 33 for corners, beads, hammering, sparkle and test rings; the roughness, grain and views of section 34; the thickness and the tags of the starting designs.

**The goldsmith** (D123). `docs/goldsmith-questions.md`, with a Dutch version, asks for the figures no source gives. The owner has no goldsmith yet. The build does not wait: the figures are data, and an answer changes a number in `library/`, not code.

**Mockups.** The approved M2 pages are 17 to 20 in `docs/design/mockups/`; the index says where this document has moved on.
