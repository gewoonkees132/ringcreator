# Foundation research

Research for the Ringcreator design, done on 21 December 2026, before any decision beyond the brief. It covers the six questions in `docs/brainstorm-prompt.md`: existing ring configurators, ring-size standards, jewellery rendering in three.js, procedural geometry with watertight output, metal price APIs and their terms, and metal densities and purities. It also records what the sister project Vasecreator teaches.

## How to read this

- **Tags** such as [M12] point to the Sources list at the end. The letter names the topic.
- **✔** after a tag: the claim was checked a second time at the source. Each topic was researched separately from primary sources; the claims that carry the most weight for the design were then re-read. Unmarked claims were read once.
- **UNVERIFIED**: not confirmed at a primary source.
- **(S)**: the page could only be read as a machine summary, so details may be off.
- **(secondary)**: not first-party.
- **Derived**: calculated here from sourced numbers.
- **Measured**: observed here in a test render (section 4.9).
- **Proposals** stand apart from facts, at the end of each section. They are input for the design, not decisions.
- Quotes are in the original language, with a translation where it helps.

Limits. Paid standards (ISO 8653, ISO/IEC 7810) were not bought. The Dutch statute site refused automated reading, so the law is cited from the official gazette as enacted in 2019–2020. The configurator apps of other sellers could not be run; what is said about them comes from the sellers' own pages. The rendering facts were read from the three.js source; only section 4.9 was rendered, on a desktop. Nothing was tested on a phone.

## 1. What the research changes

The findings that touch a decision in the brief, with the section that holds the evidence. Section 9 turns them into questions.

**The look**

1. AgX tone mapping, which D16 names, turns yellow gold beige and rose gold grey-pink in every test. Khronos PBR Neutral keeps the metals' colour. The shader code explains why: AgX shows white at 202 of 255 and pulls every gold towards grey (4.5, measured in 4.9).
2. The bundled studio HDRIs tried put large black reflections on a polished band. A light tent built in code looks like a jewellery catalogue, adds nothing to the download and can be tuned (measured, 4.9).
3. A ring does not shade itself in three.js unless it carries an occlusion texture. The release of 21 December 2026 makes that texture tint blocked reflections with the metal's own colour, which is what gold needs (4.2).
4. The same release removed the ready-made passes for anti-aliasing over several frames, screen-space reflection and ambient occlusion. "Full quality once still" (D16) now takes a few lines of own code (4.1, 4.6).
5. Measured colours exist for the gold colours of ISO 8654, for rhodium plating and for platinum. None was found for silver 925 or 14 karat rose gold (4.3).

**Ring size**

6. The Dutch ring size is the inner diameter in millimetres, as D10 assumed. The EU size is the inner circumference. ISO 8653 became a European standard in 2026. US and UK sizes rest on trade custom, not on a standard, so they can only be shown as approximate (3.1–3.3).
7. Dutch shops' conversion tables contradict each other. The formulas are the safe source (3.2, 3.4).
8. Home measuring is good to about half a millimetre at best. A strip round the finger is discouraged by the trade, a browser may scale a printed page, and a screen needs calibrating again after zoom or rotation (3.7).

**Metals and price**

9. 14 karat is the Dutch standard and 585 the legal floor for the word *goud*; every Dutch seller read also offers 18 karat (7.1, 7.2).
10. "White gold" is three different metals by weight. The Dutch trade uses palladium-white, usually rhodium-plated (7.2, 7.3).
11. Advice on minimum thickness barely depends on the metal: 1.5 to 1.6 mm, and rings of 1.2 mm deform. Only silver is called softer, without a number. D8's "metal sets the minimum thickness" has thin support (7.4).
12. D11's formula understates in three ways: it leaves out the palladium in white gold, it uses spot where a goldsmith pays about 11 % more for fabricated gold, and for a silver ring it yields about €6 (7.6).
13. One price provider needs no key, and two of the four names in D12 fail on their terms for this use (6.1).

**Geometry and file**

14. A revolved profile with details as heights on one closed grid is watertight by construction, needs no library and can be made deterministic. A plain band is about 69,000 triangles and 3.5 MB; a fully detailed wide ring can reach a million triangles and 50 MB (5.2, 5.9).
15. Makers do not cast plain bands; they turn them from seamless blanks. Casters disagree on shrinkage. The spec sheet is therefore the main deliverable and the STL the second (5.4, 7.7).
16. Trade names for profiles overlap: a refiner's "half round" is the UK "D-shape", or a court when it has a comfort fit (2.3, 5.1).

**Experience**

17. D6's step order matches the continental configurators. Two things this app does are unoccupied ground: a specification any jeweller can use, and a real pair (2.2).
18. Research supports starting designs, a needs-first entry, typed values beside sliders, help that does not hide in tooltips, and saved state on phones. Buyers judge scale from pictures, which a scene without a hand (D17) does not give them (2.4).

**Hosting**

19. One Worker can serve the site and the price endpoint. Cloudflare's documentation now steers new projects to a command-line tool that is in beta and brings a build step; Wrangler still deploys a plain folder (6.4).

## 2. Existing ring configurators, and what is known about configurator UX

Fourteen tools were read through the sellers' own landing, guide and help pages. The configurator apps themselves are JavaScript and returned nothing, so what happens inside an app is UNVERIFIED unless a seller's page states it. No seller page describes how its tool behaves on a phone.

### 2.1 What the tools do

| Tool | Steps, in order | Pair | Price | End result |
|---|---|---|---|---|
| 123GOLD, DE/AT/CH and NL [U1][U2][U3] | Shape and profile → Width and height → Partition → Colour → Material → Finish → Groove → Additional design → Stone setting → Engraving | – | "a transparent price calculation", shown at once | Order online or book a shop appointment |
| acredo, NL site [U4] ✔ | Dimensions and shape of the women's ring → colours → surfaces → stones → the men's ring → fitting in a branch | Hers first. His is shown to match: "alleen de maat en de breedte moeten nog worden aangepast" (only size and width still need adjusting) | Price classes shown with the alloy | Try on in a branch and order there |
| Fischer "Konfischerator", DE [U5] | Shape and profile → Material → Surface → Gemstones → Engraving | – | – | A jeweller of your choice gets a message |
| Diamonds & Jewels, NL [U6] | Profiles → Dimensions → Precious metal → Stones → Grooves and edges → Engraving | "design the rings together" (unclear how) | "At every step … the price automatically changes" | A request; the shop contacts you |
| Aller Spanninga, NL maker [U9] | Materials and colours → Shapes, widths and profiles → Stones → Personalisation | – | "de prijs wordt automatisch berekend" (calculated automatically) | Through one of the maker's jewellers |
| Goldsmiths and Mappin & Webb, UK [U12][U13] (S) | Metal → Ring style → Ring weight → Ring width → Finish | Single ring | None shown | Find a store |
| Brilliant Earth, US [U17] (S) | Style → Width → Finish → Metal → Size | Single ring | Shown | Add to bag |
| Shane Co., US [U18] | Metal → profile, dimensions, finish, features → engraving | Single ring | – | Add to bag; no returns |
| Stuller Band Builder, US, for the trade [U16] | Profile, finger size, fit, detail, width, weight, material, finish, engraving | – | The retailer's own mark-up | "Connect With a Retailer" |
| Jweel, DIY with a 3D file [U19] | Pick an app: text ring, embossed-image ring or freestyle ring | Single ring | Ordering is closed | A file; the service has ended |

Four more gave little detail. Juwelier Ploeger (NL) recalculates the price "na elke verandering" (after every change) and sells by appointment [U7]. Royals Trouwringen (NL) sends the visitor to one of three makers' configurators and has them bring a ring code to the shop [U8]. VdB&VR (BE) filters a list of rings and shows the cheapest and the dearest version of the same ring [U10]. Spliedt (DE) takes a request and offers a printable sizer and one free remake [U11]. A small GitHub project sets ring text, material and band shape and exports OBJ and STL; it shows no licence [U20].

### 2.2 Patterns

- **Order.** Continental tools go shape, band dimensions, metal, finish, details, engraving. The UK builders start with metal. D6 matches the continental order.
- **Outcome.** Eight of the fourteen end in a shop visit, a code, a request or a message to a jeweller. Only 123GOLD, Brilliant Earth and Shane Co. state an online order. No page describes a printable specification that could go to any jeweller, and only Jweel and the GitHub demo give a file.
- **Pair.** Only acredo describes one. No page describes linked and unlinked properties, copying, or "match the other ring".
- **Price.** A live price is normal on the continent (123GOLD, Diamonds & Jewels, Ploeger, Aller Spanninga). The UK builders show none (S).
- **Unknown ring size.** Handled with physical aids and shop policy, not software: free multisizers, sample rings, a size set by post [U2][U22]. One Antwerp shop lists "Ik weet mijn ringmaat niet" (I don't know my ring size) as a size option [U22].
- **Saving and sharing.** Codes, wishlists and e-mail. acredo reopens a wishlist with "naam, postcode en geboortedatum" (name, postcode, date of birth) [U4] ✔. No page describes a link that holds the design.
- **Explanations.** 123GOLD gives one sentence and one picture per step [U1]. acredo defines profile, width and height in plain words [U4] ✔. The UK builders explain nothing (S).

### 2.3 Words

Sellers define the profile as the cross-section, then describe the outside and the inside separately: "Het ringprofiel is de doorsnede van de ringband vorm" [U4] ✔.

| English | Plain explanation, in sellers' words | Dutch seen |
|---|---|---|
| court | "curved on both the inside and outside … Often referred to as a comfort fit" [U24] | no single word: *bol* (rounded outside) plus *comfort fit* [U29] |
| D-shape | "a flat interior with a rounded outer surface" [U24] | "een zacht gewelfde buitenzijde en een vlakke binnenzijde"; sold as *Low-Dome*, *D-Profiel* [U22] |
| flat | "a flat interior and flat exterior" [U24] | *vlak*, also *plat* [U29][U31] |
| flat court | "a flat outer surface with a curved interior" [U24] | none found |
| half-round | "A domed exterior" [U27] | *bol (halfrond)* [U31] (secondary) |
| knife-edge | "Two sloping outer surfaces meeting at a central ridge" [U27] | none found; nearest is *facet of schuin* [U31] (secondary) |
| comfort fit | "a rounded or gently domed interior" [U26] | *comfort fit*, "speciaal afgeronde binnenzijde" [U29] |
| thickness | "how far the band protrudes off the finger" (S) [U26] | *hoogte* at the configurators [U1][U4] ✔; *dikte* at a Dutch maker and other sellers [M12] ✔ [U10][U31] |

Names conflict between sellers. One London jeweller writes "The D-shape, also known as the court profile" [U25]. Half-round overlaps with D-shape [U24][U27]. UK builders call thickness "ring weight" [U12]. Customers who were "unsicher wegen den Profilen und der Ringgröße" (unsure about profiles and ring size) had to phone and e-mail [U64].

### 2.4 What research says about configurators

- **Product customisers are hard.** In a study of 24 users on 7 sites, "product customization sites averaged only 66% task completion", against 83% for interface customisation. "Users frequently missed steps or misunderstood what was required to successfully design their own products." [U33] ✔ The study is from 2009.
- **Wizards suit this task.** "Use wizards for novice users or infrequent processes (e.g., configuration or setup)." A wizard that lets users jump between steps but "does not show which steps have been already completed" adds memory load. "Allow users to exit the wizard midway and save state" [U35].
- **Starting designs help.** Nine studies, jewellery among them, found that picking a ready-made product and refining it raised satisfaction and lowered choice complexity [U49].
- **Needs before parameters.** "For novices, the needs-based interface results in better outcomes than the parameter-based interface" [U48].
- **Defaults stick.** Users "rarely utilize fancy customization features, making it important to optimize the default user experience" [U37]. The order in which attributes are shown changes what people accept [U50].
- **Sliders.** "Whenever the exact value matters, sliders are not okay" [U38]. Sliders "should always be accompanied by text input fields acting as a fallback" [U43].
- **Help text.** "Don't use tooltips for information that is vital to task completion." Hover tooltips "are not normally available on touchscreens" [U40].
- **Phones.** "We must design for interruptions: save state for users and allow users to save state", and undo "is even more important on touch devices" [U41]. "Support both the pinch and double-tap gesture" on product images [U46].
- **Scale.** "42% of users will attempt to gauge the overall scale and size of a product from its product images" [U44]. For jewellery: "Show jewelry and watches on people so shoppers can understand their proportions and appearance" [U45].
- **Accounts and hidden totals.** In a checkout survey, 18% abandoned because "The site wanted me to create an account" and 12% because they could not see the total cost up front [U42]. This is checkout evidence, not configurator evidence.

### 2.5 Couples

- A US survey, as reported by the trade press: "90% of couples purchased nonmatching wedding bands" and "60% of couples purchased their bands together at the same retailer" [U51] (secondary; no sample size). No European or Dutch survey was found.
- A Stuttgart goldsmith sees three kinds of couples: those who insist on the same shape, those where each picks a favourite, and those who choose different rings with "ein verbindendes Element … z.B. die Farbe oder die Form" (a linking element such as colour or shape) [U53]. Fischer: if not the same model, "at least the color or alloy should be the same" [U54].
- What differs is mostly width: "Zelfde metaal, andere breedte. Bijvoorbeeld 3 mm voor de een en 5 mm voor de ander" [U31] (secondary); "Jullie ringen hoeven niet even breed te zijn" [U32].
- A Dutch jeweller wants both partners present, "want je past en beslist samen" (because you try on and decide together) [U30].
- No tool clearly describes two people working on one design.

### 2.6 What to copy

1. The order shape → dimensions → metal → finish → details [U1][U4][U5][U6][U9].
2. One plain sentence and one picture per step [U1], with the outside and the inside of the profile described separately [U24][U27].
3. Starting from a ready design, then refining [U49].
4. A price that follows every change [U1][U6][U7].
5. acredo's pair logic: one design, and the second ring differs in size and width [U4] ✔ [U31][U53].
6. "I don't know my ring size" as a normal option [U22].
7. Named thickness classes next to the millimetres [U12][U21].
8. A way to reopen a design later [U5][U8].

### 2.7 What to avoid

1. Showing every option group to someone who wants a plain band [U1][U33][U39].
2. Trade words without a picture, and one word for two things [U12][U14][U25].
3. A hidden price [U12][U13].
4. Accounts, appointments or personal data as the cost of saving [U4][U18][U42].
5. A slider as the only way to set an exact millimetre value [U38][U43].
6. Vital help inside hover tooltips [U40].
7. A phone layout as an afterthought: "Das einzige was uns negativ aufgefallen ist, ist die Darstellung und Bedienbarkeit am Smartphone" (a customer review) [U64].
8. Designs that live only on a server: Jweel closed and told users to "save their models as soon as possible" [U19].
9. A preview that is not the product: "The image may differ. AI-generated." [U3]

## 3. Ring sizes and measuring

### 3.1 ISO 8653

- **Edition.** ISO 8653:2016, "Jewellery — Ring-sizes — Definition, measurement and designation", four pages; it replaced the 1986 edition [S1]. It describes measuring on a ring stick and the designation of the size [S1][S9]. The 2016 revision added "a table with diameters and tolerances for the ring-size" [S2].
- **Definition.** The catalogue abstract of the 1986 edition: "Defines ring-size as inner circumference of the ring measured in mm." [S7] That the 2016 text says the same is UNVERIFIED: the standard is paid, and no free preview shows its clauses. Its table of diameters and tolerances and its exact designation wording were not read.
- **Now a European standard.** CEN adopted it without change as EN ISO 8653:2026; it "supersedes EN 28653:1992" [S2][S4][S5] ✔. National bodies had to adopt it by September 2026, the Netherlands included [S2]. CEN-CENELEC: it "replaces these fragmented approaches with a shared European reference" [S5] ✔.
- **Cost.** NEN sells ISO 8653:2016 for about € 55 [S6].

### 3.2 Dutch practice

- **The Dutch ring size is the inner diameter in millimetres.** "In Nederland gebruiken we daarvoor de binnendiameter: maat 17 betekent dat de ring vanbinnen 17 millimeter breed is." [S18] ✔ A national chain and two Amsterdam jewellers say the same [S17][S22][S23]. This confirms D10.
- **Circumference sizes run beside it.** "De ene ring heeft als maat de diameter, de andere ring de omtrek" [S17]. The German chains' Dutch sites and one Dutch brand sell by circumference [S21][S24][U4] ✔.
- **Step.** 0.5 mm at the chains [S17][S18]; 0.25 mm at wedding-ring specialists [S19][S20][S22]. In Dutch speech one *maat* is 1 mm of diameter and a *halve maat* is 0.5 mm [S18] ✔.
- **Shops' tables disagree.** 18 mm is paired with 56 [S20], 56.5 [S17] or 57 [S18] ✔; 19 mm with 59, 59.7 or 60. One table equals π × d to 0.1 mm, one equals π × d rounded to whole millimetres, and one is a plain sequence (an analysis, not a sourced fact).

### 3.3 Other systems

- **EU / ISO size:** the inner circumference in mm; "Een binnenomtrek van 55 mm komt overeen met ringmaat 55" [S24].
- **US and Canada.** No standards-body document exists. The trade convention is d (inches) = 0.458 + 0.032 × size, in quarter sizes [S16] (secondary); GIA's chart agrees with it to 0.1 mm [S28]. A 1921 government circular already found that gauges from different makers differed [S27].
- **UK.** The British letter standard was withdrawn in 1993; the current British Standard is the ISO one, so circumference [S11][S12]. Letters survive as trade custom, and retail tables differ by up to half a letter [S30][S31][S32]. No authoritative current letter table was found.
- **France and others:** the circumference minus 40 [S24][S26].

### 3.4 Conversion

d is the inner diameter in mm, which is also the Dutch size.

| Column | Rule |
|---|---|
| C | π × d, in mm |
| EU | C rounded to the nearest whole mm |
| US | (d / 25.4 − 0.458) / 0.032, to the nearest ¼ |
| UK | k = round((d / 25.4 − 0.474) / 0.008), read on the retail letter grid A, A½, B … Z½, which has no I½ and no Y½ |

| d | C | EU | US | UK |
|---|---|---|---|---|
| 15.0 | 47.12 | 47 | 4¼ | H½ |
| 16.0 | 50.27 | 50 | 5¼ | K |
| 17.0 | 53.41 | 53 | 6½ | M½ |
| 17.5 | 54.98 | 55 | 7¼ | O |
| 18.0 | 56.55 | 57 | 7¾ | P |
| 19.0 | 59.69 | 60 | 9 | R½ |
| 20.0 | 62.83 | 63 | 10¼ | U |
| 21.0 | 65.97 | 66 | 11½ | W½ |
| 22.0 | 69.12 | 69 | 12¾ | Z½ |

All derived. The full table runs from 14.0 to 24.0 mm. Checks: C equals one chain's printed values [S17]; EU equals a Dutch jeweller's column in 13 of 13 rows and US in 12 of 13; that jeweller's UK letters are half a letter higher in 6 of 13 rows [S18] ✔. On a 0.25 mm grid whole-millimetre rounding collides: 18.0 and 18.25 both give 57 [S19].

### 3.5 Usual sizes

- Netherlands: "Bij dames is maat 17 tot 17,5 het meest voorkomend, bij heren 20 tot 21." [S18] ✔ A wedding-ring shop names 17.5 and 20.0 [S19].
- A German maker's Dutch shop: best-selling women's size 54; most men 57 to 62 [S26]. UK: women O, men T [S30].
- These are sellers' statements; no measured population data was found.

### 3.6 What changes the fit

- **Band width.** A wide ring sits tighter. Advice: half a size larger for a wide ring [S19]; a wider style "may need to size up by half a size" [S34]. No source gives a tested width threshold. In the shop the gauge ring has the width of the ring to be made [S18].
- **Comfort fit.** The advice conflicts: half to a whole size down [S19][S35], or "Do not automatically order a smaller size" [S34]. With callipers a domed inside is read at its smallest diameter, in the centre [S19].
- **Temperature and time.** Cold fingers are about half a size smaller [S30]; measure later in the day [S24][S30]. Left and right hands differ [S19][S24].
- **Between two sizes:** take the larger [S19][S24][S37][S38].
- **Resizing.** "Doorgaans een tot twee maten, in beide richtingen" (usually one to two sizes, either way) for gold; from € 55 to make a gold ring smaller and € 85 to make it larger at one jeweller [S18] ✔.

### 3.7 The measuring methods and how accurate they are

**A ruler across a ring the user owns.** "Meet de doorsnede van de binnenkant van de ring (neem de rand dus niet mee)" [S17]. No source gives an accuracy. "Een halve maat is maar een halve millimeter en dat ziet u op een liniaal bijna niet." [S18] ✔ A ruler that misses the centre reads a chord, so the error is always downward: on a 17 mm ring, 1 mm off-centre reads 16.88 mm (derived).

**A printed sheet.**

- Five of six printables read say to print at 100 % or actual size [S17][S21][S25][S37][S39]. Their scale checks: a 3 cm ruler, a 10 cm line, a rectangle for a bank card [S17][S25][S37].
- Two tools: circles on which the user lays an owned ring [S17][S37], and a cut-out strip wound round the finger [S38].
- **A strip round the finger is discouraged.** GIA: "DON'T use a piece of string or paper to measure ring size" [S28]. A Dutch jeweller: "U meet er hooguit de omtrek van uw vinger mee." [S18] ✔ One millimetre of error in the strip is 0.32 mm of diameter (derived).
- CSS `mm` is meant to print as true millimetres, but a browser may "Scale the page box to fit the page sheet", and the default margin is the browser's choice [S40][S41]. `@page { size }` has worked across browsers only since December 2024 [S42]. Which print dialogs shrink by default is UNVERIFIED.

**A ring against the screen.**

- Several shops offer this: match a bank card with a slider or buttons, then match a circle to the ring's inside [S54][S55][S57][S58]. None publishes test data. Their own claims: "usually within 0.5mm if you calibrate carefully" [S55]; calibration can "shift the result by up to a half-size" [S56].
- **The card.** ISO 7813 requires an ID-1 card to lie between 85.47 × 53.92 mm and 85.72 × 54.03 mm [S51]. The brief's 85.60 × 53.98 mm lies inside these limits; a card's width is good to ±0.15 % (derived).
- **CSS pixels are not millimetres on a screen.** For screens "the physical units might not match their physical measurements" [S40]. The browser reports no physical screen size [S46].
- **Zoom and rotation.** "Page zooming affects the value of `devicePixelRatio`"; pinch-zooming shows as `visualViewport.scale` [S48][S49]. A media-query listener reports a change of resolution, also when a window moves to another display [S48].
- **Error budget (derived).** Matching a card edge within ±0.5 mm is ±0.6 % on the long side (±0.10 mm on a 17 mm ring) and ±0.9 % on the short side (±0.16 mm). A portrait phone is narrower than the card is long, so it must use the short side. One pixel of a 96 dpi monitor is 0.26 mm. Looking 20° off-axis through 1 mm of cover glass shifts the edges about 0.23 mm.

### 3.8 Proposals

- **Store d**, the inner diameter in mm (D10). For a comfort-fit inside, d is the smallest inside diameter, where a domed ring is read [S19].
- **Show** the Dutch size on a 0.25 mm grid with a decimal comma; the EU size as π × d rounded to whole millimetres with the circumference beside it, such as "57 (56,5 mm)"; US and UK from the rules above, labelled "approximate". Follow the formulas and no shop's table. Range 14.0 to 24.0 mm.
- **Unknown size.** Offer 17.5 mm and 20.0 mm, the sellers' averages [S18][S19], worded without assuming who wears which ring.
- **Ruler:** ask for the widest reading across the inside, taken twice at right angles.
- **Print:** circles for an owned ring as the main tool. Print a 100 mm check line, ask for its measured length and correct the reading by it, instead of trusting the printout.
- **Screen:** a card outline that the user resizes; then a circle to match to the ring's inner edge in 0.25 mm steps. Drop the calibration when zoom, resolution or orientation changes.
- **Say the same for every method:** an estimate within about half a millimetre, which the jeweller confirms by measuring the finger. Between two sizes, take the larger.

## 4. Jewellery rendering in three.js

Sections 4.1 to 4.8 come from reading: the three.js source, manual and examples at tag r188, Khronos and Filament documents, a colour standard's preview, patents and the Chromium source. Section 4.9 holds what was rendered and measured for this research.

### 4.1 three.js today

| Release | Published | What matters here |
|---|---|---|
| r160 | December 2023 | AgX tone mapping [R1][R2] |
| r162 | February 2024 | Khronos PBR Neutral tone mapping [R1][R2] |
| r163 | March 2024 | WebGL 1 removed; the stencil buffer is off by default; `Scene.environmentIntensity` [R2] |
| r186 | September 2026 | Minified builds are no longer shipped [R1] |
| r187 | 30 October 2026 ✔ | The prefiltered environment map became a cube render target [R2][R3] ✔ |
| r188 | 21 December 2026 ✔ | The latest release [R1] ✔; several WebGL passes removed (below) |

- **Renderer.** The manual: `WebGLRenderer` "is still maintained and the recommended choice for pure WebGL 2 applications", with "no plans to add larger new features" [R5] ✔. `WebGPURenderer` "is still in an experimental state" and supports neither `EffectComposer` nor `onBeforeCompile` [R5] ✔.
- **Removed in r188 for `WebGLRenderer`:** `TAARenderPass`, `SSRPass`, `GTAOPass`, `SAOPass`, `SSAOPass` [R2][R3] ✔ and `ProgressiveLightMap` [R2]. What remains for anti-aliasing: `SSAARenderPass`, `FXAAPass`, `SMAAPass`, and `OutputPass` [R3] ✔. Screen-space reflection and temporal anti-aliasing now exist for WebGPU only [R4]. The path tracer three-gpu-pathtracer "requires WebGPU" since its last releases [R32].
- **Files.** `three.module.js` (675,006 bytes) imports `three.core.js` (1,500,994 bytes): 2.18 MB together, unminified, before transfer compression [R3] ✔. Vasecreator vendors r187 the same way [V11]. Addons are imported as `three/addons/…` through an import map [R5].

### 4.2 Metal materials

- **Standard or Physical.** `MeshStandardMaterial` is the metalness and roughness model. `MeshPhysicalMaterial` "has a higher performance cost, per pixel"; on a solid metal its only extra that changes the picture is anisotropy [R3]. No measured cost was found.
- **Anisotropy** follows the glTF extension `KHR_materials_anisotropy` [R7]: `anisotropy` from 0 to 1 and `anisotropyRotation` in radians from the tangent. Direct lights get true anisotropic highlights; for the environment the shader only bends the reflection direction. Khronos: "This heuristic can probably be improved upon." [R7] Filament calls the same trick "a rough approximation of anisotropic lighting" [R8]. A brushed finish lit only by an environment map is therefore an approximation.
- **A band does not shade itself.** Without an `aoMap`, a metal surface reflects the environment even where the ring itself is in the way. Filament on missing occlusion: "It usually manifests itself as light leaks." [R8] With an `aoMap`, r188 multiplies the reflection by `computeMultiBounceOcclusion( specularOcclusion, material.specularColorBlended )`, which darkens blocked reflections and tints them with the metal's own colour; r187 only darkened them [R3] ✔.
- **Textures made in code.** `DataTexture` and `CanvasTexture` can feed `normalMap`, `roughnessMap` and `aoMap` [R3].
- `Scene.environmentIntensity` scales the scene's environment; `envMapIntensity` scales only a material's own map [R2][R3].

### 4.3 Metal colours

A metal's base colour is its reflectance seen head-on; Filament says its table values "must be used as the base color" [R8]. Two public tables of pure metals differ visibly, and neither lists an alloy or rhodium [R8][R9].

**Gold alloys.** ISO 8654 "specifies a limited number of colours of gold alloy and the method to measure colours." [R11] Its 2019 amendment gives nominal chromaticities for the 10° observer in Table B.1 [R10] ✔.

| ISO colour | x, y, Y [R10] ✔ | Usual alloy [R12] | Linear sRGB (derived) | On screen (derived) |
|---|---|---|---|---|
| 0N | 0.3497, 0.3715, 83.1 | 14 karat, pale | 0.948, 0.825, 0.543 | #F9EAC3 |
| 1N | 0.3564, 0.3705, 79.9 | 14 karat yellow | 0.971, 0.777, 0.512 | #FCE4BE |
| 2N | 0.3647, 0.3760, 76.7 | 18 karat pale yellow | 0.970, 0.738, 0.452 | #FCDFB3 |
| 3N | 0.3649, 0.3706, 74.4 | 18 karat yellow | 0.968, 0.706, 0.459 | #FBDBB4 |
| 4N | 0.3641, 0.3648, 72.4 | 18 karat rose | 0.962, 0.679, 0.470 | #FBD7B6 |
| 5N | 0.3625, 0.3587, 69.9 | red; fineness UNVERIFIED | 0.945, 0.648, 0.480 | #F9D3B8 |
| 6N | 0.3595, 0.3525, 67.6 | red; fineness UNVERIFIED | 0.921, 0.622, 0.493 | #F6CFBA |

The conversion assumes illuminant D65 and moves the white point from the 10° to the 2° observer by scaling, which is an approximation; the standard's measuring conditions sit in a clause that was not read. The alloy column comes from an older table of same-named colours [R12], not from the standard. The arithmetic was done twice.

**White metals,** from CIELAB values in patents: rhodium plating L* 90.2, a* 1.0, b* 2.1 [R16], which is linear 0.797, 0.762, 0.737 (derived); a platinum 950 alloy L* 88.1, a* 0.7, b* 4.0 [R19], which is 0.759, 0.718, 0.668 (derived). A plating maker's sheet gives L* 90.1 to 91.2 for rhodium [R17]. White gold "is often rhodium plated to confer a bright white colour" [R13]; unplated 18 karat palladium white golds measure L* 79.8 to 82.6 [R16], visibly greyer.

**Gaps.** No measured colour was found for silver 925 or for 14 karat rose gold.

### 4.4 Environment lighting

- **The prefiltered map.** `PMREMGenerator` produces "a cube render target whose mip levels store GGX-filtered radiance" [R3] ✔. From an image, "The cube face size is one quarter of the image width, rounded down to a power of two and at least 256" [R3] ✔, so a 1k image gives 256-pixel faces. `fromScene( scene, sigma, near, far, options )` prefilters any three.js scene [R3] ✔; the built-in `RoomEnvironment` is such a scene and needs no file [R3]. No timing figure was found.
- **Scene controls:** `environment`, `environmentIntensity`, `environmentRotation`, `background` [R3].
- **Image formats.** Radiance `.hdr` needs no extra code. EXR needs a vendored inflate library, KTX2 a transcoder with WebAssembly, and UltraHDR JPEG a conversion step first [R3].
- **Sizes.** Nine Poly Haven studio images are 1.40 to 1.69 MB each at 1k and 5.7 to 6.7 MB at 2k [R21]. They are CC0: "You do not need to give credit"; "You can redistribute them" [R20].
- **What photographers do.** GIA: "Diffused lighting often works well to exhibit soft tonal gradients in the metals", and "White backgrounds also bounce light back at the subject matter" [R22]. A trade book: jewellery "reflects the entire workspace", so one works in a dark studio with small light boxes behind diffusing fabric [R23]. A camera maker suggests a light tent [R24].

### 4.5 Tone mapping and colour

- **Defaults.** The working space is linear sRGB and the output sRGB. `Color.setRGB` takes linear values; `setHex` takes sRGB [R3].
- **AgX** is "based on Filament, which in turn is based on Blender's implementation": a log encoding over 16.5 stops and a contrast curve, in Rec. 2020 primaries [R3] ✔.
- **Khronos PBR Neutral** subtracts a small offset, leaves colours untouched up to a peak of 0.76, then compresses and slightly desaturates the highlights [R3] ✔. Its README: "For all input colors, there are no hue shifts", and for base colours between 0.08 and 0.8 "the guarantee holds that the base color will be exactly reproduced in the output render" [R25] ✔. Khronos states the aim as "faithful reproduction of a product's base color, hue and saturation when using PBR rendering under grayscale lighting" [R26].
- **Its author on the others:** "The primary problem with ACES (and even AgX) tone mapping reported by e-commerce users is their significant loss of saturation." He adds that "metallic highlights must desaturate" and that "a paper-white object must appear dimmer than 255 under diffuse lighting" [R27] ✔.

What the two curves do to a ring, calculated from the r188 shader code at exposure 1 (derived; the calculation was done twice):

| Scene value | No tone mapping | Neutral | AgX |
|---|---|---|---|
| White light, 1.0 | 255 | 240 | 202 |
| 18 karat yellow gold (3N) mirroring that white | 251, 219, 180 | 238, 206, 168 | 201, 188, 173 |
| 14 karat yellow gold (1N) mirroring that white | 252, 228, 190 | 239, 215, 177 | 201, 192, 177 |
| Rose gold (5N) mirroring that white | 249, 211, 184 | 237, 199, 173 | 200, 185, 174 |

Under AgX the three golds land within a few units of one another and of grey. That is the beige seen in the test renders (4.9).

**Where tone mapping is applied** [R3]:

| Setup | What is tone mapped |
|---|---|
| Default 8-bit canvas | Each material. A plain background colour is a clear colour and is not tone mapped (a reading of the source) |
| A float output buffer, or `EffectComposer` ending in `OutputPass` | The whole frame, background included |
| Any render target | Nothing: "When a custom render target is set, the output is not tone mapped." ✔ |

A transparent canvas over a CSS backdrop keeps the backdrop at the exact page colour in every setup.

### 4.6 Anti-aliasing

- **Multisampling.** `antialias: true` is a request; the browser picks the technique [R30]. Chromium prefers 4 samples [R28]. On the tile-based GPUs in phones it is cheap: Khronos measured a "3% bandwidth increase" when the resolve happens inside tile memory [R29].
- **Supersampling.** `SSAARenderPass` renders the scene up to 32 times in one frame, each time shifted by part of a pixel with `camera.setViewOffset`, and averages the results [R3].
- **Over several frames.** `TAARenderPass` did this until r187; r188 removed it [R2][R3] ✔. The same idea can be written in a few lines with `setViewOffset`.
- **Filters.** FXAA and SMAA smooth the finished image and cost one pass [R3]. They cannot bring back a glint that fell between pixels (general graphics knowledge; UNVERIFIED).

### 4.7 Shadow, self-reflection and the cut

- **Contact shadow.** The official example renders depth from under the floor into a 512-pixel target, blurs it twice and shows it on a transparent plane; it re-renders every frame [R4] ✔. The same technique elsewhere is called "a rather expensive effect" and can be rendered once [R31].
- **Self-reflection.** `WebGLRenderer` r188 has no screen-space reflections and no path tracer [R2][R32]. A commercial jewellery viewer relies on both: "Metals look good with `Screen Space Reflection` turned ON, with which we can see self reflections", and it supersamples "when the camera is stopped" [R34]. What WebGL offers instead is the `aoMap` route of 4.2.
- **A capped cut.** The official stencil example draws the geometry twice per cutting plane and needs a renderer created with `stencil: true` [R4] ✔. The alternative is to build the cut ring as geometry: revolve the profile through part of a turn and close both ends with flat caps.

### 4.8 Phones, option cards and print

- **Resolution.** The manual calls `renderer.setPixelRatio(window.devicePixelRatio)` "strongly NOT RECOMMENDED" and advises a cap on the pixel count [R5] ✔.
- **Render on demand:** draw when something changed, not in a loop [R5].
- **Context loss.** "Occurrences such as power events on mobile devices may cause the WebGL rendering context to be lost at any time" [R30]. three.js restores its own state; textures made in code must be made again.
- **First frame.** `compileAsync` compiles shaders without blocking where the browser allows it [R3].
- **Hardware.** Mid-range phones of 2026 carry GPUs such as Xclipse 550, Adreno (Snapdragon 6 Gen 4) and Mali-G615 [R37][R38][R39]. No primary source gives a triangle or fill-rate budget for them; the one number found is a vendor's "<100k triangles is ideal" [R34].
- **Many small pictures.** Chromium allows 8 WebGL contexts on Android and 16 elsewhere [R28], and "WebGL resources can not be shared across contexts" [R5] ✔. So option cards come from the one renderer: draw into a region and copy it to a 2D canvas, which is "slower because a copy has to happen for each area" [R5] ✔ but fine for still cards.
- **Print.** A WebGL canvas clears itself after it is shown, so "call your rendering code just before capturing" [R5] ✔. `canvas.toBlob` writes a PNG [R41][R42]; the printed size comes from CSS [R43]. `camera.setViewOffset` can render a large picture in tiles [R3].

### 4.9 Measured here: tone mapping, lighting and the cut face

Method. A throwaway scene in three.js r187 (the version Vasecreator vendors [V11]), rendered in headless Chrome on a desktop GPU on 21 December 2026. Two plain court bands, 4 mm wide and 1.7 mm thick, `MeshPhysicalMaterial` with metalness 1 and roughness 0.07. The same scene, light and exposure were used for each comparison; only the named setting changed. The images are mockup material and are not in the repository. Everything in this subsection is measured [L1] unless it says otherwise.

**Tone mapping.**

- With AgX, yellow gold renders as a grey beige and rose gold as a dull pink-grey. This held for every exposure tried (0.8 to 1.6) and for all four environments tried. The highlights roll off softly, but the metal no longer reads as gold.
- With Khronos PBR Neutral (`NeutralToneMapping`), the same scene renders gold as gold and rose gold as rose. Platinum looks nearly the same under both.
- ACES Filmic lies between the two: more colour than AgX, but paler and more orange than Neutral.
- The calculation in 4.5 explains it: AgX shows scene white at 202 of 255 and pulls every gold towards grey.
- D16 names AgX. For this product that choice works against D16's own aim, the look.

**Lighting.**

- Three CC0 studio HDRIs from Poly Haven were tried at 1k (1.5–1.7 MB each as `.hdr`). Two give usable light but put large black reflections on a polished band, because a real studio is mostly dark; the third is too dark overall.
- three.js's built-in `RoomEnvironment` gives flat, grey metal.
- A light tent built in code gives the catalogue look: a bright dome that fades towards the floor, four soft-box cards (a key at the upper left, a fill, a top strip, a back card) and three narrow dark cards that draw the edges. It is turned into an environment map once at start-up with `PMREMGenerator.fromScene`. It adds no bytes to the download and every value can be tuned.
- **One tent does not suit every metal.** In a neutral tent the darker reflections on yellow gold turn olive, because a real ring's dark areas mostly reflect the ring itself and a renderer without ray tracing cannot show that. Tinting the tent's lower half and its dark cards warm gives yellow and rose gold a rich, clean colour. The same warm tent makes platinum look muddy. So the warm-coloured metals need a warm tent and the white metals a neutral one: two environment maps, chosen per material.
- White metals in the soft tent look calm but slightly flat next to the HDRI; they gain from narrower, darker cards. This was not tuned to a finish.

**Starting values used** (chosen by eye, not measured from alloys):

| | Base colour, linear sRGB | Environment |
|---|---|---|
| Yellow gold | 0.98, 0.74, 0.38 | warm tent |
| Rose gold | 0.93, 0.66, 0.50 | warm tent |
| White gold, rhodium-plated | 0.84, 0.83, 0.81 | neutral tent |
| Platinum | 0.71, 0.68, 0.64 | neutral tent |
| Silver | 0.965, 0.955, 0.925 | neutral tent |

Against the sourced colours of 4.3: the yellow used here is more saturated than any ISO gold colour (its blue is 0.38, against 0.45 to 0.51), the rose is close to 5N, and the white metals were set lighter and more neutral than the measured rhodium and platinum. A true 14 karat yellow (1N) is paler than what a catalogue shows.

Roughness: polished 0.07, satin 0.34, brushed 0.26 with anisotropy 0.85, sandblasted 0.60. All four read as different finishes at card size.

**The cut face.** A ring cut in half, with the cut faces drawn as an unlit paper-white cap with thin blue 45° hatching and a blue outline, reads as a technical drawing set into the 3D scene. All six profiles are easy to tell apart this way at 400 × 240 px. Seen almost square-on with an orthographic camera, the cut face can carry real dimension lines.

**Shadow and arrangement.** Two soft dark blobs under each standing ring (a wide faint one and a small darker one at the contact point) are enough to seat the rings on the floor. The pair reads well standing side by side, each turned about 34° towards the other.

**Not measured.** Nothing was run on a phone. Frame time, start-up time of the environment maps and the cost of anti-aliasing on a mid-range Android phone are open. The `aoMap` route of 4.2 was not tried; it may give gold its rich dark reflections without a second, warm tent.

### 4.10 Proposals

- **Renderer.** `WebGLRenderer` from three.js r188 or a later release, pinned and vendored unminified, as Vasecreator does. No WebGPU.
- **Tone mapping.** Khronos PBR Neutral, with the exposure set by eye. The backdrop is CSS behind a transparent canvas, so it never passes through the tone curve.
- **Light.** A light tent built in code and prefiltered once with `fromScene` (measured, 4.9). No bundled image, unless the tent fails on some finish.
- **Self-shading.** Try an occlusion texture along the profile first: one small texture per ring, computed from the profile, which r188 turns into darker, metal-tinted reflections where the ring faces itself (4.2). If that works, one neutral tent serves every metal. If not, use the warm and the neutral tent of 4.9.
- **Colours.** Start from the sourced values: 1N for 14 karat yellow, 3N for 18 karat yellow, 5N for rose, the rhodium value for white gold and the platinum value for platinum (4.3). Then tune by eye against real rings, because a catalogue shows gold richer than it measures. Silver and 14 karat rose need a jeweller's sample.
- **Finishes.** Roughness alone for polished, satin and sandblasted. Brushed adds anisotropy and, if environment light leaves it flat, a fine streak texture.
- **Anti-aliasing and the quality ramp.** While moving: multisampling, and on phones a lower pixel ratio. At rest: the full pixel ratio within a pixel cap, then a few extra frames, each shifted by part of a pixel, averaged.
- **Shadow.** Two soft blobs under each ring (measured, 4.9). They need no extra render. The depth technique of 4.7 only if rings ever lie down or shade each other.
- **The cut.** Built as geometry with flat caps, drawn unlit with hatching (4.9). No stencil buffer.
- **Option cards and print.** One renderer. Cards are regions copied to 2D canvases and cached. Before printing, the front and side views are rendered large and placed as images sized in millimetres.
- **Phones.** Render on demand, cap the pixel count, compile shaders before the first frame, and rebuild code-made textures after a lost context. Measure on a real mid-range phone early in the build, because no sourced budget exists.

## 5. Ring geometry and a watertight STL

### 5.1 How the trade dimensions a band

The one dimensioned manufacturer document found is a refiner's specification for seamless wedding-band blanks [G1] ✔. Height H is the radial thickness, width W runs along the finger, and the side wall is the flat side of a domed section. Comfort fit adds an inside curve.

| Gold and silver blanks [G1] ✔ | Regular fit | Comfort fit |
|---|---|---|
| Half round, width | 1.5–10.0 mm | 2.0–10.0 mm |
| Half round, height | 0.8–2.7 mm | 1.25–2.7 mm |
| Rectangular (flat), width | 1.0–15.0 mm | 2.0–10.0 mm |
| Rectangular, height | 0.5–3.0 mm | 1.0–3.0 mm |
| Side wall, minimum | 0.254 mm | 0.254 mm |
| Side wall with millgrain, minimum | 0.625 mm | 0.625 mm |
| Height of the inside curve | none | 0.5 mm |
| Tolerance on all dimensions | ±0.05 mm | ±0.05 mm |

- **The dome is shallow.** The document tabulates the smallest side wall for each width and height. Derived from it, the largest dome height is 0.74 mm on a 2 × 1.5 mm band, 1.11 mm on 4 × 2.0 mm and 1.75 mm on 6 × 2.0 mm: about 0.3 × width. A "half round" blank is never a full semicircle.
- **The inside curve is small.** A rise of 0.5 mm across the full width gives an arc radius of 4.25 mm at 4 mm wide and 9.25 mm at 6 mm (derived from R = (W²/4 + d²)/(2d) [G9]; the document does not state that the curve is a circular arc).
- The comfort-fit flat side is "polished oval" by about 0.254 mm and its edges are broken [G1] ✔.
- Edge and cut options are drawn without dimensions: bevelled edge, facetted edge, V groove, step cut, channel cut. Finishes: shiny, satin, carbide (coarse), hammer [G1] ✔.
- Millgrain is machined on blanks 3.0–10 mm wide and 1.2–3.0 mm high, with a side wall of 0.8–0.9 mm [G1] ✔.

Profile names as the sources use them: court is rounded outside and gently curved inside; D-shape is rounded outside and flat inside; flat court is flat outside and curved inside [G2][G3][G5][G7]. The refiner's "half round, regular fit" is what UK sellers call D-shape, and its "half round, comfort fit" is a court [G1][G2]. Knife edge is two sloping faces meeting at a ridge; no dimensioned drawing was found [G6][G7]. No edge-radius figure was found either.

### 5.2 Ways to build the mesh

| Approach | What it is | Judgement |
|---|---|---|
| Revolve | A closed profile polygon of P points turned in U steps: a grid closed in both directions, U × P vertices, 2 × U × P triangles, with the topology of a torus (derived) | Exact for the plain band and for everything that runs straight round: bevels, steps, straight grooves |
| Height field | A height h(angle, position along the profile) that moves each grid vertex along the surface normal | Natural for milgrain as caps, relief, image relief, hammering and diagonal grooves. One height per point, so no undercuts; folds over where the depth exceeds the local radius of curvature (an analysis, not a sourced fact) |
| Booleans (CSG) | Cutting and joining solids. Manifold claims manifold output from manifold input [G10]; its WASM build is about 0.6 MB [G12]; no cross-engine determinism is documented [G13]. three-bvh-csg warns that its result may not be two-manifold [G14] | A dependency against D23, and no determinism promise against D24 |
| Signed distance field | A volume grid turned into a surface by Marching Cubes or Dual Contouring [G16][G17] | A 0.3 mm bead on a 20 mm ring needs a 0.0375 mm cell: at least 1.6 million triangles, equally fine everywhere, and softened edges (derived) |
| Stitched patches | Fine meshes for details joined to a coarse band | STL forbids a vertex on another triangle's edge [G36]; unequal sampling at a seam is an open edge |

Prior art for the height-field route: BOSL2 textures a revolved sweep with a 2D array of heights and whole-number repeats, and warns that tiles whose edges do not match give an invalid solid [G15]. In three.js a displacement map moves vertices only at draw time and a normal map changes lighting only; neither produces geometry to export [G62].

### 5.3 Real features and their sizes

- **Milgrain by hand** is rolled with a wheel of cup-shaped cutters [G20][G21]. One maker's wheels run from 0.27 mm (number 1) to 0.65 mm (number 15) across the bead row [G20].
- **Milgrain in CAD** is spheres run along a curve, set by diameter and overlap [G23]. A trade article reports 0.6 mm as the smallest bead its wax mill could cut and advises adding finer milgrain by hand [G24] (trade press, 2005).
- **Setting-bead rules** from a casting house: beads 0.4–0.5 mm across, 70 % above the surface, not touching [G26].
- **Diamond-cut facets** are cut into the finished band at high speed with a diamond tool [G25] (trade press). Their brightness comes from cutting the metal, not from the casting.
- **Hammering** is offered as a finish on blanks [G1] ✔; subtle textures are better made at the bench than in the model [G24]. No source gives dimple sizes.
- **Relief.** Raised letters at least 0.3 mm thick and at most 0.6 mm high; recessed letters at least 0.3 mm wide and no deeper than twice the width [G26]. Polishing removes relief, so exaggerate it [G29].
- **Grooves.** No manufacturer table of groove width and depth was found.

### 5.4 What casting and printing need

| Rule | Shapeways, gold and platinum [G27] ✔ | Materialise [G28] | Stuller [G26] | Cooksongold [U56] ✔ |
|---|---|---|---|---|
| Wall | 0.8 mm | 0.8 mm gold; rings at least 1 mm | 0.8 mm; shank 1.2–1.7 mm advised | 0.8 mm |
| Raised detail | 0.4 mm high and wide | 0.35 mm across, 0.4 mm high | 0.3 mm thick, at most 0.6 mm high | – |
| Engraved detail | 0.35 mm | depth no more than width | 0.3 mm wide | – |
| Gap | 0.3 mm | 0.3 mm | 0.3 mm | – |
| Polishing removes | – | 0.1–0.15 mm from gold | up to 0.2 mm in production | "approximately 0.1mm" |

- **File.** STL; "watertight, meaning it has no naked or non-manifold edges" [U56] ✔; one shell per file [U59]. A Dutch casting house also takes 3DM, OBJ and STEP [U62].
- **Sprues.** Do not add them: "Our team determines the optimal placement for sprues" [U56] ✔.
- **Shrinkage.** Casters disagree, so the file has to say what it holds. One compensates itself: it "applies a scaling increase" [U56] ✔. One states that "the metal shrinks by approximately 1–1.5%" and that finishing brings "an overall size reduction of approximately 3%", while a ring's "inside diameter typically remains within ±0.05–0.10 mm of the original design" [G27] ✔. A Dutch house states "circa 5-8% afhankelijk van de legering" and asks the customer to allow for it [U62].
- **Printers.** A current resin printer has a 50 µm pixel and layers from 25 µm [G30][G31]; wax printers go to 5,000 dots per inch [G33].

### 5.5 Binary STL

- **Layout.** An 80-byte header, a little-endian 32-bit triangle count, then 50 bytes per triangle: a normal and three vertices as twelve little-endian 32-bit floats, and a 2-byte attribute count that should be zero [G35]. Size is 84 + 50 × triangles bytes (derived).
- **Rules.** Normals point outward; vertices run counter-clockwise seen from outside; no vertex may lie on another triangle's edge; coordinates carry no unit [G36].
- **The word "solid".** ASCII STL files start with it, so a binary header that starts with it confuses some readers. three.js's own loader first checks whether the file length equals 84 + 50 × n [G37]. Vasecreator's writer never starts the header with it [V2].
- **What tools reject.** Open or non-manifold edges, flipped normals, zero-area triangles, stray shells [G39][G40][G43].
- **A float hazard.** STL stores 32-bit floats. If one point is computed twice by different expressions, the two results can round to different 32-bit values, and a checker that compares exactly sees an open edge [G40][G46]. The cure is one stored value per vertex.

### 5.6 Determinism in JavaScript

| Operation | Status in the language standard |
|---|---|
| + − × ÷ | exact IEEE 754 result [G45] |
| `Math.sin`, `cos`, `tan`, `atan2`, `exp`, `log`, `hypot`, `pow`, `**` | implementation-approximated: results may differ between engines [G44] |
| `Math.sqrt` | fully defined since a change merged on 17 August 2024 [G47] ✔; engines already agreed before that [G47] ✔ |
| `Math.fround`, `Math.imul` | exact [G44] |
| `Math.random` | not specified |

Vasecreator bans the approximated functions in its core, ships its own sine, cosine, arctangent and exponential, and allows `Math.sqrt` [V7]. A seeded generator built from `Math.imul` and shifts is exact; mulberry32's own author notes that it cannot produce about a third of all 32-bit values and recommends a counter with a stronger hash [G50][G51].

### 5.7 Volume

- For a closed mesh with outward triangles (a, b, c): V = (1/6) Σ a · ((b − a) × (c − a)) [G53].
- Pappus: V = 2π × A × x̄, with profile area A and the distance x̄ of its centroid from the axis [G54][G55].
- A profile turned in U straight steps encloses A × x̄ × U × sin(2π/U), which is short of the Pappus volume by about 0.066 % at U = 100 and 0.010 % at U = 256 (derived). The exported mesh and the exact solid therefore differ by less than any density is known.

### 5.8 Performance facts

- A typed array's buffer can be handed to or from a Web Worker without a copy [G56]. Module workers are in Chrome 80, Safari 15 and Firefox 114 [G57][G58].
- WebGL 2 accepts 32-bit indices without an extension [G61]; three.js dropped WebGL 1 in r163 [G60].
- Memory (derived): an indexed grid costs about 24 MB per million triangles on the GPU; an STL costs 50 MB per million.

### 5.9 Proposals

**Pipeline, with no library beyond three.js.**

1. *Profile curve.* A closed polygon in (radius, axis position), built per profile type from width, thickness, dome height, inside rise and edge radius. Bevels, steps and straight grooves are part of this polygon, so they are exact.
2. *Revolved band.* One vertex array of U × P points, addressed with wrap-around, two triangles per quad. The seam reuses indices, so no point is computed twice.
3. *Details.* A height function moves each vertex along the profile normal: raised features add, cuts take the minimum. Grid lines follow the features: U is a multiple of the pattern's repeat count, and profile rows are dense where details sit and sparse inside the ring. Connectivity never changes, so the mesh stays closed.
4. *Preview and export* come from the same builder at different step counts.

**How each detail is built.**

| Detail | Construction |
|---|---|
| Milgrain | spherical caps on a raised rail, cap height at most half the diameter; whole number of beads round the ring; 8 angular steps per bead |
| Straight grooves, bevel, step | in the profile polygon |
| Diagonal and wavy grooves | a cut as a function of the distance to the groove's centre line |
| Relief motifs | periodic height functions with whole-number repeats, faded to zero near the edges |
| Image relief | a grey image sampled smoothly, wrapped round the ring, filtered to the grid, depth clamped |
| Faceting | cutting planes; U a multiple of the facet count |
| Hammered | cap-shaped dimples at seeded, evenly spread positions that wrap round the ring |

**Resolution** (derived: triangles = 2 × U × P, bytes = 84 + 50 × triangles).

| Export case | U | P | Triangles | STL size |
|---|---|---|---|---|
| Plain band, any size | 360 | 96 | 69,120 | 3.5 MB |
| 18 mm ring, 4 × 2 mm, two milgrain rows of 0.5 mm beads | 1,104 | 120 | 264,960 | 13.2 MB |
| The same plus relief on the outer face at a 0.04 mm grid | 1,656 | 140 | 463,680 | 23.2 MB |
| 22 mm ring, 8 × 2.2 mm, relief everywhere | 2,080 | 240 | 998,400 | 49.9 MB |

At U = 360 the gap between a chord and the true circle is 0.0005 mm on the outside of a large ring, far below a printer's 50 µm pixel [G30] and inside the 0.001–0.005 mm that a CAD maker advises for jewellery [G42].

**Watertightness: guaranteed by construction, then tested.** The grid has no boundary and no stitching. Export rounds each stored vertex to a 32-bit float once, computes the normal from the rounded vertices and writes little-endian. Tests: every directed edge occurs once and its reverse once; V − E + T = 0; one connected piece; no zero-area triangle after rounding; every normal points outward; the signed volume matches the closed formula; the bounding box returns inner diameter, width and thickness; the bytes are parsed back and re-tested; a hash of the bytes equals a stored value.

**A Web Worker for building**, as in Vasecreator [V9]: an export of up to a million triangles would freeze the page otherwise.

**Limits to enforce** (the last three have no source and need a jeweller's eye):

| Limit | Proposed value | Basis |
|---|---|---|
| Metal left under the deepest cut | 0.8 mm | [G26][G27][G28] |
| Dome height | at most 0.3 × width | derived from [G1] |
| Inside rise (comfort fit) | 0.5 mm | [G1] |
| Milgrain bead | 0.4–0.8 mm, default 0.5 mm | inferred from setting-bead and blank rules [G26][G20][G1]; no source gives a minimum for milgrain |
| Raised relief | at least 0.4 mm wide, 0.3–0.6 mm high, 0.3 mm gaps | [G26][G27] |
| Grooves | at least 0.4 mm wide; depth at most the width and 0.5 mm | [G27][G28] |
| Edge radius | at least 0.2 mm | no source |
| Knife-edge slope and ridge | – | no source |
| Hammered dimples | about 1 mm wide, 0.15–0.3 mm deep | no source |

## 6. Metal prices, their terms, and hosting

### 6.1 Providers

D12 expected that every provider needs a key. One does not.

| Provider | Key | Gold, silver, platinum in EUR | Free tier | Terms for this use | Fit |
|---|---|---|---|---|---|
| gold-api.com [P7][P8] ✔ | None for the price endpoint | Yes, one call per metal, per troy ounce; palladium too | "limited to 6 requests per second"; prices change every 30 seconds | Commercial use allowed; credit "not required but it's appreciated"; silent on caching time and redistribution | Yes |
| MetalCharts [P4] ✔ | Yes; account, no card | Yes, every metal in one call, per gram | 200 weight a month, 10 a minute; a spot call costs 1 | Commercial use, caching and display allowed; a visible link is required | Yes, with a credit link |
| GoldAPI.io [P2] | Yes | Yes, one call per metal; per ounce and per gram | "Up to 150/month" | Display to the app's end users allowed; no credit clause | Yes |
| Metals.dev [P5] | Yes | Yes, per gram | "100 requests per month" | Publishing needs an "active subscription"; unclear whether Free counts | Unclear |
| MetalpriceAPI [P1] | Yes | Base USD on Free | "100 Requests / month", daily updates | "Free plan may only be used for non-commercial purposes and requires attribution" | Weak |
| Open Exchange Rates [P9] | Yes | In a USD-based table | 1,000 requests a month, hourly | Free for "personal, small-scale and open source use" | Reserve |
| API Ninjas [P3] | Yes | Yes | 3,000 calls a month, last daily close | Free plan: no commercial use, no caching, no output to third parties | No |
| Metals-API [P6] | Yes | Paid plans | None listed | "The Free plan cannot be used for any commercial or public use" | No |

Also ruled out: a community currency file dropped platinum without an error [P10]; Alpha Vantage and Twelve Data limit their free plans to personal or non-display use [P11][P12]; the LBMA benchmark needs a licence [P15]; central banks publish no usable metal feed [P17].

**The deciding sentences.**

- gold-api.com, section 9: "Commercial use of the API is always permitted, including use in web applications, mobile apps, and third-party websites" [P7] ✔. Its FAQ: "Not for real-time prices. The /price and /symbols endpoints need no key or sign up." [P7] ✔
- MetalCharts, section 2: "Commercial use is permitted on every plan, the free tier included." "Wherever you show free-plan data to the public, on a website, in an app or in a post, put a visible link to metalcharts.org next to or under it." "cache responses for as long as is reasonable to operate your product." [P4] ✔
- GoldAPI.io, section 2: "You may receive, process and display GoldAPI.io Data to end users of Your application" [P2].

**Risks of the best two.**

- *gold-api.com.* No operator is named; the terms cite Utah law only. The service is provided "as is", and it "does not warrant that the Service will be uninterrupted" [P7] ✔. Limits and bans are per IP address: "your IP address may be temporarily or permanently banned" [P7] ✔. A Worker calls out from addresses it shares with other Cloudflare customers, so it could be throttled through no fault of its own (inference). How the euro rate is made is not documented. The terms define the data as gold and silver prices; platinum and palladium are served but not named [P7].
- *MetalCharts.* The operator is named (Uptime Holdings LLC) and the terms are the clearest, but every dated page is from late 2026, so there is no track record. The terms forbid to "proxy our endpoints as your own" [P4] ✔, so `/api/prices` must stay a small endpoint for the app alone. On service level: "Free has none." [P4] ✔

### 6.2 Units and how far prices move

- **Troy ounce.** One troy ounce is 31.1034768 g [P18][P20]. Price per gram is the price per ounce divided by that number.
- **Spot, not benchmark.** The APIs deliver the spot price ("The API returns the spot price" [P7]), not the LBMA auction benchmark [P15][P16]. One mid price is enough for an estimate.
- **Volatility.** Gold's annualised volatility has mostly been 10–18 %; in 2026 it "rose to 29%" [P21][P22]. Converted (derived): gold normally moves about 0.6–1.1 % a day, and about 1.8 % a day at 29 %. "Silver's volatility is roughly twice that of gold." [P23] Gold "jumped 3.15%" between two auctions in January 2026 [P24].
- On the access date two sources differed by 0.4 % for gold and 0.9 % for silver [P8][P10]; a dealer and a feed differed by 0.1 % for gold (section 7.6).

### 6.3 Dutch price and VAT rules

- "Het algemene btw-tarief is 21%." Jewellery is not on the list of goods at 9 % [P25].
- "Beleggingsgoud is vrijgesteld van btw, ander goud niet." Investment gold means bars of at least 995/1,000 and certain coins [P25][P26]. A ring is neither (a reading of the text, not a sourced fact).
- A trader's consumer price must be complete: "Een verkoopprijs voor consumenten vermeldt u inclusief btw en bijkomende kosten." [P27] The app sells nothing, so these duties do not bind it directly (a reading of the text, not a sourced fact). Wrong information about "the price or the manner in which the price is calculated" is misleading under EU law [P29].
- The Dutch statutes themselves could not be read (automated access refused); the directive quotes come from an archived copy.

### 6.4 Cloudflare, December 2026

- **One Worker can serve the files and the API.** "By default, if a requested URL matches a file in the static assets directory, that file will be served — without invoking Worker code." [P31] ✔ `assets.run_worker_first` takes `true` or a list of patterns such as `["/api/*"]`, with at most 100 entries, from Wrangler 4.20.0 [P31][P40] ✔.
- **Free plan.** 100,000 Worker requests a day, 10 ms of CPU per request (waiting on `fetch()` does not count), 5 Cron Triggers per account [P34]. "Requests to static assets are free and unlimited." [P33]
- **Keeping a value.** The Cache API is per data centre and does nothing on `*.workers.dev` [P36]. Workers KV on the free plan allows 100,000 reads and 1,000 writes a day [P35]; a change can take a minute to reach other locations [P38]. Cron Triggers run on UTC and call `scheduled()` [P39].
- **Headers.** `_headers` rules "are not applied to responses generated by your Worker code" [P32], so the API sets its own.
- **Secrets** are set with `wrangler secret put` and read as `env.KEY` [P40].
- **Logs** are on by default for new Workers and "can retain client IP addresses"; `observability.enabled: false` turns them off. Requests answered from static assets "do not generate Worker logs" [P44].
- **Custom domain.** Needs "An active Cloudflare zone" [P43].
- **Tooling.** Cloudflare's docs now say "Use `cf` for new projects"; `cf init` creates a typed config file and a Vite setup [P45][P46] ✔. The same docs call `cf` a beta: "Commands, configuration, and Build Output can change before the stable release." [P46] ✔ Wrangler remains documented and takes a plain JSON config.
- **Deploying.** Workers Builds deploys on a push to GitHub; a build command is optional [P42].

### 6.5 How providers fail

| Failure | Signal |
|---|---|
| Provider down or slow | Network error, timeout, 500 or 503 [P2][P12] |
| Quota used up | 429 (gold-api.com, MetalCharts); 403 at GoldAPI.io, which also means a bad key [P2][P4][P7] |
| Error hidden in the body | Some providers answer 200 with an error flag in the JSON [P1][P5] |
| Body is not JSON | A per-IP 429 "may use a plain-text response" [P2] |
| Stale or wrong values | A `stale` flag [P4]; an `updatedAt` time [P7]; a metal that silently disappears [P10]; ounces mistaken for grams, or inverted rates [P1] |
| Our own limits | The Worker's daily limit, KV limits, a missed cron run, an empty store after the first deploy [P33][P34][P35][P39] |

### 6.6 Proposals

- **Provider.** gold-api.com first, because it needs no account, no secret and no credit; MetalCharts as the documented runner-up. Hide the provider behind one small adapter that returns euros per gram of fine metal plus a timestamp.
- **One Worker.** Static files plus one short script: `GET /api/prices` reads a stored value; a Cron Trigger refreshes it twice a day. The last good value is kept until a better one arrives, and its date travels with it.
- **Sanity bounds.** Accept an update only if it is valid JSON in euros, every metal is a finite number above zero, each lies between 0.25 and 4 times the bundled value (this catches ounces for grams), and each is within 20 % of the last accepted value unless the next run confirms it.
- **Fallback.** One bundled file with the same shape and its own date, refreshed at each release.
- **When the feed is down.** Never block and never hide the price. Use the newest of the live answer, the last answer kept in the browser, and the bundled file. Show the price date once it is older than two days.
- **Rounding.** Round to the nearest €10; that hides the 1–2 % a day-old price can be off.
- **Palladium.** Fetch it too, so white gold can be valued by its alloy (section 7.6).

## 7. Metals, purities and jewellers' practice

### 7.1 Dutch law

- *Gehalte* (fineness) is the amount of precious metal in thousandths of the alloy's mass [M1] ✔.
- The lowest fineness a hallmark guarantees: platinum 850, gold 585, silver 800 (article 7) [M1] ✔. Higher standards: platinum 950 and 900; gold 916, 833 and 750; silver 925 and 835 [M2]. An object between two standards is marked at the next lower one [M1].
- A trader may not put an object on the market as platinum, gold or silver below those minima (article 31), nor advertise it with those words (article 33) [M1] ✔. A Dutch maker puts it this way for 9 karat: it "mag … officieel geen 'goud' genoemd worden (dat mag pas vanaf 14 karaat)" [M11] ✔.
- A platinum, gold or silver object must be hallmarked "voordat het in Nederland in de handel wordt gebracht" (article 2) [M1] ✔. Objects with less than 0.5 g platinum, 1 g gold or 8 g silver are exempt [M3].
- On the official hallmark chart 585 is 14 *karaat* and 750 is 18 *karaat* [M4].
- EU law limits nickel release from articles in prolonged skin contact, rings included ([M35], read through a summary, so UNVERIFIED in its wording).

The law was read as enacted in 2019–2020; later amendments were not checked.

### 7.2 What Dutch sellers offer

- **14 karat is the Dutch default.** "In Nederland is 14 karaat (585) de standaard voor een trouwring." [M11] ✔ Every Dutch seller read also offers 18 karat [M6][M17][M18][M19]. No sales statistics were found. The same maker: 14 karat is "sterker en slijtvaster dan een variant van 18 of 24 karaat"; 18 karat "heeft een nog rijkere kleur" and is "iets zachter en gevoeliger voor krasjes" [M11] ✔.
- **White gold** in the Dutch supply chain is palladium-white and nickel-free; the Dutch supplier marks its nickel-white alloys as not conforming to the nickel standard [M5][M6]. It is normally rhodium-plated: *witgoud* is "gerhodineerd", and the same alloy left bare is sold as *grijsgoud* (grey gold) [M20].
- **Platinum** is sold as 950 [M6][M16]. Platinum 600 appears only at German makers [M20][M21]; with a legal minimum of 850 it cannot be sold as *platina* in the Netherlands (a reading of the law; UNVERIFIED).
- **Silver.** A Dutch maker calls silver 935 "zeer zacht; vooral symbolisch" (very soft; mainly symbolic) [M13]. One chain makes silver only as sample rings [M20]. Another Dutch jeweller says silver wedding rings are not uncommon and can turn black [M18]. A German goldsmith calls silver "zu weich" for a wedding ring [U53].
- **Palladium 950** is stocked by the Dutch supplier [M6] but is not in D4.

### 7.3 Densities

Four suppliers' datasheets were read [M5][M7][M8][M9], plus one for platinum and palladium [M10]. HV is Vickers hardness in the soft state; cold work roughly doubles it [M7].

| Menu item | Fineness | Density range, g/cm³ | Proposed | HV, soft |
|---|---|---|---|---|
| Yellow gold 14 k | 585 | 12.8–14.1 | 13.7 | 100–170 |
| Rose gold 14 k | 585 | 12.9–13.4 | 13.3 | 105–160 |
| White gold 14 k, palladium | 585 | 14.4–14.9 | 14.4 | 75–170 |
| Yellow gold 18 k | 750 | 15.2–15.6 | 15.5 | 110–145 |
| Rose gold 18 k | 750 | 14.9–15.4 | 15.2 | 130–180 |
| White gold 18 k, palladium | 750 | 15.6–16.3 | 16.0 | 70–170 |
| Platinum 950 | 950 | 20.0–21.4 | 20.7 | 80–155 |
| Silver 925 | 925 | 10.3–10.4 | 10.4 | 75 |

- The proposed values follow the Dutch supplier's own table [M5]; 13.7 for 14 k yellow is the mean of its two alloys (13.5 and 13.8), and 20.7 for platinum is the middle of the range and equals the platinum-ruthenium alloy [M10].
- Against the full range, a proposed value is off by at most 3.5 %, except 14 k yellow, which can be 7 % low (derived).
- **"White gold" is three metals by weight.** At 14 k the density is 12.7–12.9 with nickel, 13.7 with manganese and 14.4–14.9 with palladium [M5][M7][M9]. Nickel-white is 12 % lighter than palladium-white (derived).
- Not in the menu, for reference: palladium 950 is 11.7–12.0 [M7][M8][M10].
- Pure metals: gold 19.32, platinum 21.45, palladium 12.02, silver 10.49 g/cm³ [M7].

### 7.4 Thickness and width

No standard sets a minimum thickness. What makers and jewellers say:

| Source | Guidance |
|---|---|
| Aller Spanninga, NL maker [M12] ✔ | Advises "een minimale dikte van 1,6 millimeter"; 1.5 mm "kan bij bepaalde modellen ook een prima keuze zijn". Budget rings of 1.0, 1.1 or 1.2 mm exist; its workshop shows one of 1.2 mm "die volledig uit vorm is geraakt" (that lost its shape completely) |
| Harper Tait, UK [M26] | 1.4 mm is their lightest class; shallower rings "risk being easily damaged or bent" |
| Aide-mémoire, US [M30] | At least 1.5 mm for people who work with their hands |
| A casting article (secondary) [M32] | A cast shank of at least 1.5 mm; softer metals such as silver need more |
| Print-and-cast services [M33][U56] ✔ | A wall of at least 0.8 mm. This is a production floor, not wear advice |

- **Classes.** UK jewellers sell depth as light, medium and heavy: 1.4 / 1.7 / 2.3 mm [M26] or 1.3 / 1.7 / 2.1 mm [M27]. "There's no industry standard for what is considered 'light' or 'heavy'." [M26] A US maker's five fits run from 1.15 to 2.25 mm [U21].
- **Where it is measured.** At the centre, where the ring is thickest; court profiles are thinner at the edges [M26][M28].
- **Metal.** The sources give one floor for gold and platinum alike. Only silver is called out as softer, and no source gives silver a number.
- **Width.** Classic widths are 4 to 6 mm, with configurators running from 2 to 10 mm [M23]. Women mostly 2–4 mm and men 4–7 mm [M26][M29]; "2 tot 4 mm voor vrouwen, 4 tot 6 mm voor mannen" [U31] (secondary). By finger: slim 2–3.5 mm, average 3.5–5 mm, broad 5 mm and up [U32]. A plain band of 1.5 mm is "very narrow" [M26].
- **Width and fit.** "Brede ringen zitten strakker om de vingerkootjes" (wide rings sit tighter) [M20]; a wider band may need half a size more [M31][U26]. A comfort fit "draagt ongeveer een halve maat groter" (wears about half a size larger) [U22].
- **Width and thickness together.** No source publishes a pairing table. A shallow ring in a large width can feel sharp [M26].

### 7.5 Colour and care

- **Rhodium** on white gold is at most 0.5 µm thick [M5][M7]. On outer surfaces it lasts "tussen de 3 maanden en 1 jaar" (three months to a year) [M14].
- **Platinum** is naturally white. When scratched, "metal is displaced, rather than flaked and lost"; the surface turns satiny, a patina [M34] (secondary). A Dutch maker: PT950 is "tot wel 60% zwaarder dan goud" [M16]; derived, 20.7 / 13.7 = 1.51 against 14 k yellow.
- **Finishes wear.** "A matte finish will become shinier, and a polished finish will become more matte." [M30]
- **Rose and red gold** get their colour from copper [M18][M20].
- **Silver** darkens; polishing solves it [M14][M18].
- **Colour names.** Suppliers name gold colours on a scale from 0N to 5N: 2N pale yellow, 3N yellow, 4N rose, 5N red [M5][M8]. No measured colour values were collected.

### 7.6 Weight and price

Prices on 21 December 2026, in euros per gram of fine metal:

| | Gold | Palladium | Platinum | Silver |
|---|---|---|---|---|
| Spot (mid), bullion dealer [M37] | 109.47 | 27.79 | 39.98 | 1.284 |
| A refiner's sales price for fabricated metal [M38] | 121.50 | 30.50 | 42.65 | 1.516 |
| Premium over spot (derived) | 11.0 % | 9.8 % | 6.7 % | 18.1 % |

A second feed gave gold at €3,409.33 per troy ounce the same morning [P8] ✔, which is €109.61 per gram (derived).

**A worked ring (derived).** Flat band, 4 mm wide, 1.7 mm thick, inner circumference 54 mm: volume (54 + π × 1.7) × 1.7 × 4 = 403.5 mm³. Weight: 14 k yellow 5.53 g, 18 k yellow 6.25 g, 14 k palladium-white 5.81 g, platinum 8.35 g, silver 4.20 g. D11 at 0 % margin: 14 k yellow 5.53 × 0.585 × 109.47 × 1.21 = €428; silver 4.20 × 0.925 × 1.284 × 1.21 = €6.

**Where D11's formula is off (all derived).**

- *Palladium is not counted.* D11 values a gram of alloy at purity × gold spot. With 13–19 % palladium in the alloy [M7][M9], white gold comes out 4.5–7.6 % low. For yellow and rose gold the silver in the alloy adds about €0.21 per gram, which does not matter.
- *Density.* Using the yellow density for 14 k palladium-white understates weight by 4.9 %.
- *Spot against the trade price.* A goldsmith buying fabricated gold paid about 11 % over spot that day.
- *Metal value per cm³* (density × fineness × spot): 18 k yellow €1,273; 14 k yellow €877; platinum €786; silver €12. Platinum now holds less metal value than 14 k gold, which matches the maker's remark that platinum is "doorgaans goedkoper dan 14 karaat goud" [M16].

**How jewellers price.** No Dutch jeweller read publishes a formula. A US trade survey of about 200 jewellers (2016, secondary): 74 % reported a gross margin on wedding bands of 41–50 % or more [M39]. A gross margin of 41–50 % equals a mark-up on cost of 69–100 % (derived). No Dutch figure was found.

### 7.7 How plain bands are really made

- **Makers do not cast plain bands.** Aller Spanninga: a cast (*gegoten*) ring has a "minder compacte structuur"; they mill rings from "geplet en gewalst buismateriaal", "volledig naadloos" (fully seamless) [M13]. Fischer casts a strand, rolls it, punches blanks and turns the profile on CNC machines [M24]. Breuning turns and mills each blank [M25].
- **Suppliers sell the blanks.** "Onze basisringen worden gemaakt uit naadloze buis" (ring blanks from seamless tube) [M6]. UK jewellers buy semi-finished blanks by profile, width, weight class and size (S) [U58].
- **Casting from a file** means a wax print and lost-wax casting. Section 5 lists what casters ask of the file.
- **What a jeweller will do with the STL.** Either print it in wax and cast it, or treat it as a drawing and make the ring from a seamless blank. The second is the trade's normal route for a plain band (a conclusion from the points above).
- **Who accepts a customer's file.** A Dutch casting house that takes STL "werkt uitsluitend B2B" (works for the trade only) [U62]. No source states whether retail jewellers accept a customer's STL. UNVERIFIED.

### 7.8 Dutch vocabulary

| English | Dutch | Source |
|---|---|---|
| wedding ring; ring size | *trouwring*; *ringmaat* | [M11][M20] |
| width; thickness | *breedte*; *dikte* (configurators also say *hoogte*) | [M12] ✔ [U4] ✔ |
| profile; inside; outside | *profiel*; *binnenkant*; *buitenkant* | [M20] |
| domed; straight | *gebold*, *bol*; *recht*, *vlak* | [M20][U29] |
| alloy; fineness; karat | *legering*; *gehalte*; *karaat* | [M1][M4][M20] |
| yellow, white, grey, rose, red gold | *geelgoud*, *witgoud*, *grijsgoud*, *roségoud*, *roodgoud* | [M17][M20] |
| platinum; silver | *platina*; *zilver* | [M1][M20] |
| rhodium-plated | *gerhodineerd* | [M14][M20] |
| nickel-free | *nikkelvrij* | [M5][M21] |
| polished | *gepolijst*, *glanzend*, *hoogglans* | [M15][M20][U29] |
| matt; satin | *mat*, *gematteerd*; *zijdemat* | [M15][M20][U31] |
| brushed lengthwise, across, diagonally | *in de lengte*, *overdwars*, *schuin gematteerd*; also *geborsteld* | [M20][U31] |
| sandblasted | *zandmat*; also *gezandstraald* | [M20][U31] |
| hammered | *hamerslag*, *gehamerd* | [M15][U4] |
| milgrain | "een rand van piepkleine bolletjes langs de zijkanten" | [U31] (secondary) |
| groove | *groef* | [M14][M15] |
| seamless; cast | *naadloos*; *gegoten* | [M6][M13] |

No Dutch source was found for court, flat court or knife-edge as profile names, nor for bevel.

## 8. What Vasecreator teaches

Vasecreator is the sister project. Its rules and documents were read from its repository on 21 December 2026. Its AI co-design, rooms and MCP server are out of scope here (brief, "Out of scope"), but D25 keeps the door open for an MCP server.

### 8.1 Reuse

- **Import rules that a test enforces.** `core` imports only itself; `render` imports `core` and three.js; `store` imports `core`; the worker imports `core`; `ui` imports `core` and `store`; `main.js` wires everything. A test reads every import statement and fails on a breach [V1][V6].
- **A pure, deterministic core.** `core/` has no DOM, no three.js, no clock and no randomness. Trigonometry and exponentials go through its own `core/math.js`, because `Math.sin` and friends may differ between JavaScript engines; `Math.sqrt` is allowed because the language standard fixes its result. A test bans the unsafe calls in `core/` [V1][V7].
- **One JSON design document** with a schema name and a version. A single `normaliseDesign` fills missing fields, clamps values, migrates old versions and reports what it corrected: "the core corrects a value and says so" [V2].
- **A schema generated from code.** A field catalogue is the single source; a script writes the JSON Schema file, and a test fails when the file is out of date [V2][V10].
- **An engine in a Web Worker** with a small client that keeps only the latest request and passes typed arrays without copying [V2][V9].
- **A store** with `change` (while dragging), `commit` (one history step per gesture) and `apply` (replace the design), snapshot undo, and autosave [V2].
- **The share link.** The whole design as `'z.' + base64url(deflate-raw(JSON))` in the URL fragment, with a size limit and a bounded inflate against decompression bombs. Opening a link shows what was opened before it replaces anything [V2][V8].
- **The step frame.** A tab list; each step's section is mounted once and never moved; on a desktop the step row sits above the panel; on a phone a bottom bar carries the steps and a dock under the stage carries one control at a time [V3][V4].
- **The stage on a phone.** The first phone layout gave half the screen to a form and was replaced by a full stage with a dock and a ruler dial. Touch targets are at least 44 px; the target is WCAG 2.1 AA [V4].
- **The renderer contract.** Render on demand, not in a loop; the canvas fills the window and the object is fitted into the free region; a WebGL 2 check runs before any module loads; thumbnails come from the same renderer [V2].
- **The solid test.** A mesh is a closed solid when every directed edge has exactly one opposite partner, the volume is positive and the Euler characteristic fits. A binary STL header must not start with the word "solid" [V2].
- **Phone budgets.** At most 4 ms of main-thread work per input event, a preview update within 50 ms at the 95th percentile on a mid-range Android phone, and a cold load within 2.5 s on 4G [V2][V4].
- **Hosting and CI.** Cloudflare Workers static assets with an `.assetsignore` file and a `_headers` file; `node --test` with a coverage floor in CI; three.js r187 and the Inter variable font vendored, nothing loaded from another site [V11].

### 8.2 Avoid

- **The size and density of its architecture document.** It grew into a text that is hard to read in one sitting. This project's design document should stay short enough to plan from.
- **Its first phone layout**, for the reason above.
- **Patching the design with partial objects from outside.** Vasecreator's server changes a design by applying a partial design. D25 asks for named operations instead, which are easier to validate, to undo and to describe to a later MCP client.
- **Scope creep into co-design.** Rooms, presence and server-side state stay out.

### 8.3 Differences that matter

- A vase is one object; a pair of rings is two objects that share most of their values (D9). The store, the share link and the price all have to handle that.
- A vase is judged by its silhouette; a ring is judged by its surface. Lighting, materials and tone mapping carry far more weight here (D16).
- Vasecreator ships an upright Inter only; D7's example sets the jeweller's term in italics, which the bundled font file cannot do without a second file or a synthesised slant.

## 9. Conflicts with the brief, and open questions

Each row names a decision in `docs/brief.md`, what the research found, and a proposal. Nothing here changes the brief: the owner decides each point.

### 9.1 Settled decisions the research speaks against

| Decision | The brief says | The research says | Proposal |
|---|---|---|---|
| D16, tone mapping | AgX | AgX greys yellow and rose gold at every exposure tried (4.9) | Khronos PBR Neutral |
| D16, reflections | A bundled CC0 studio HDRI | The HDRIs tried put large black reflections on a polished band and weigh 1.5–1.7 MB each; a tent built in code gives the catalogue look (4.9) | A light tent built in code (4.10) |
| D11, formula | weight × purity × spot price | It leaves out the palladium in white gold, which comes out 4.5–7.6 % low (7.6) | Value every precious metal in the alloy |
| D11, wording | "≈ €…, indicative, excluding workmanship" | The figure is metal value only: about €6 for a silver ring, and far below a shop price for gold (7.6) | Say "metal value" in the label |
| D12, providers | "Every provider found … needs a key", with four names | One provider needs no key; MetalpriceAPI and API Ninjas do not allow this use on their free plans (6.1) | gold-api.com behind an adapter, MetalCharts as runner-up |
| D12, cache | "caches prices for a day" | The Cache API works per data centre and not on `*.workers.dev`; gold moves 0.6–1.8 % a day (6.2, 6.4) | Workers KV, refreshed by a Cron Trigger twice a day |
| D8, minimum thickness | "The metal sets the minimum thickness" | Makers give one floor for gold and platinum, 1.5–1.6 mm; silver is called softer without a number (7.4) | One floor for every metal, and a plain warning for silver |
| D10 (b) | "a printable paper strip" | The trade discourages a strip round the finger, and a printed page may be scaled (3.7) | Printed circles for a ring the user owns, with a check line; the strip second, or dropped |
| D10, systems | Dutch, EU, US and UK sizes | US and UK sizes have no current standard; tables differ by a quarter size or half a letter (3.3, 3.4) | Label US and UK "approximate" |
| D17, no hand | No hand or finger model | Buyers judge size from pictures, and a ring alone gives no scale (2.4) | A true-size view on a calibrated screen; still no hand |
| D21, wording | "ready for wax printing and casting" | Makers turn plain bands from seamless blanks, and casters disagree on shrinkage (5.4, 7.7) | "A solid model at finished size"; the spec sheet is the main deliverable |
| D5, profile list | Half-round and D-shape as two types | In the trade a regular-fit half round is a D-shape (2.3, 5.1) | Define each type by its geometry and say what separates these two |
| D13, D14 | Faceting and hammered texture are geometry in the STL | Diamond-cut facets and subtle hammering are bench work on finished metal; polishing removes 0.1–0.2 mm (5.3, 5.4) | Decide per detail in M2 and M3: geometry, or an instruction on the spec sheet |
| D23, D27 | No build step; Workers static assets | Cloudflare's docs steer new projects to `cf`, a beta that brings Vite (6.4) | Deploy with Wrangler and a plain config file |

### 9.2 Choices the brief leaves implicit

| Decision | Open point | Proposal |
|---|---|---|
| D4, white gold | Three alloys with different weights carry this name (7.3) | Palladium-white, shown rhodium-plated, as the Dutch trade sells it (7.2) |
| D16, metal colours | A catalogue shows gold richer than it measures (4.3, 4.9) | Start from the measured colours, then tune by eye with the owner |
| D16, "full quality once still" | The ready-made pass was removed from three.js (4.6) | A few shifted frames averaged at rest, in own code |
| D23, three.js version | Vasecreator vendors r187; r188 came out on 21 December 2026 (4.1) | r188 or later, pinned |
| D4, silver | Makers call silver too soft for a wedding ring; others sell it (7.2) | Keep it, with an honest note |
| D10, comfort fit | Where the inner diameter of a curved inside is taken (3.6) | The smallest inside diameter |
| D10, unknown size | Sellers' averages are given per sex (3.5) | Two neutral defaults, 17.5 and 20.0 mm |
| D19, D20 | Dutch for thickness: *dikte* at makers, *hoogte* in configurators (2.3, 7.8) | *dikte* |
| D7 | The jeweller's term in italics needs a second font file or a synthesised slant (8.3) | Decide with the visual identity |
| D24 | `Math.sin` and its relatives may differ between engines (5.6) | The core's own maths functions, as in Vasecreator (8.1) |

### 9.3 The brief's "Still open" items

| Item | What the research gives | Proposal |
|---|---|---|
| Margin % | A goldsmith paid about 11 % over spot for fabricated gold on the access date. A US survey puts the gross margin on wedding bands at 41–50 % or more; no Dutch figure was found (7.6) | The owner's call. About 10 % makes the figure "what the metal costs a goldsmith" |
| Gold purity | 14 karat is the Dutch standard; every Dutch seller read also offers 18 karat (7.2) | Both, with 14 karat preselected |
| Price provider | See 6.1 and 6.6 | gold-api.com, with MetalCharts as runner-up |
| Domain | Not researched. A custom domain needs a zone at Cloudflare (6.4) | The owner's call |
| Size tables | Shops' tables disagree; the formulas reproduce the best of them. The ISO text was not bought (3.1, 3.2, 3.4) | Follow the formulas; Dutch sizes in steps of 0.25 mm |
| Image relief | A grey image sampled onto the grid, with depth and line width limited by the casting rules (5.3, 5.4, 5.9) | Settle in the M3 design |

### 9.4 What only a jeweller, a purchase or a test can settle

- The clauses of ISO 8653:2016: its designation and its tolerance table. A copy costs about €55 (3.1).
- From which band width to advise a larger size (3.6).
- A minimum thickness for silver (7.4).
- Edge radius, knife-edge slopes, groove sizes and hammered dimple sizes (5.9).
- Whether a retail jeweller accepts a customer's STL (7.7).
- How the scene performs on a mid-range Android phone (4.8, 4.9).
- Whether an occlusion texture gives gold its dark, rich reflections, so that one tent serves every metal (4.2, 4.9).
- The colour of each alloy on screen, judged against real rings; silver 925 and 14 karat rose have no measured source (4.3).

## Sources

Every web source was accessed on 21 December 2026. Tags follow the research track: U configurators, S ring sizes, R rendering, G geometry, P prices and hosting, M metals, V Vasecreator, L measured here.

### Configurators and configurator UX

- [U1] 123GOLD, "Wedding Ring Configurator" guide (English, German, Dutch): https://www.123gold.at/en/ratgeber/trauringe-eheringe/konfigurator/ ; https://www.123gold.de/ratgeber/trauringe-eheringe/konfigurator/ ; https://www.123gold.nl/raadgever/trouwringen/configurator/
- [U2] 123GOLD, starter package, sample rings, ring sizes, size table, *Ringmaten*: https://www.123gold.de/en/services/start-at-home/ ; https://www.123gold.ch/en/services/individuelle-musterringe/ ; https://www.123gold.ch/en/services/ringgroessen/ ; https://www.123gold.ch/en/ratgeber/ringgroessen/tabelle/ ; https://www.123gold.nl/raadgever/ringmaten/
- [U3] 123GOLD, NL store list, quality page, plain-rings catalogue: https://www.123gold.nl/vestigingen/ ; https://www.123gold.ch/en/ratgeber/trauringe-eheringe/qualitaet/ ; https://www.123gold.de/en/trauringe-eheringe/schlicht/
- [U4] acredo Nederland, "Trouwring configurator": https://www.acredo-trouwringen.nl/trouwringen/configurator/
- [U5] J. Fischer & Sohn KG, "Konfischerator": https://www.fischer1919.com/en/konfischerator-configurator/eheringe/ ; https://fischer1919.com/konfischerator/configurator
- [U6] Diamonds & Jewels, "Use our wedding ring configurator": https://diamondsandjewels.nl/en/pages/wedding-rings-design-yourself-diy-configurator
- [U7] Juwelier Ploeger, "Trouwringen": https://www.juwelierploeger.nl/trouwringen-p6870-nl.html
- [U8] Royals Trouwringen, "Trouwring Configurator": https://royals-trouwringen.nl/trouwring-configurator/
- [U9] Aller Spanninga, "Stel jouw eigen droomring samen" and home page: https://allerspanninga.com/blog/stel-jouw-eigen-droomring-samen ; https://allerspanninga.com/
- [U10] VdB&VR, "Gepersonaliseerde ringen": https://www.vdbvr.com/nl/gepersonaliseerde-ringen
- [U11] Spliedt, "Design your wedding rings easily online": https://www.spliedt.de/en/pages/ringkonfigurator
- [U12] Goldsmiths, "Bespoke Wedding Rings" builder: https://www.goldsmiths.co.uk/Wedding-Ring-Builder
- [U13] Mappin & Webb, "Bespoke Wedding Rings" builder: https://mappinandwebb.com/Wedding-Ring-Builder
- [U14] Beaverbrooks, "Bespoke wedding rings": https://beaverbrooks.co.uk/bespoke-wedding-rings
- [U16] Stuller, "Classic Wedding Bands resources" and blog "Wedding band sales tools for the classic jeweler" (2021): https://www.stuller.com/classic-wedding-bands-resources ; https://blog.stuller.com/wedding-band-sales-tools-for-the-classic-jeweler/
- [U17] Brilliant Earth, custom wedding rings pages: https://www.brilliantearth.com/pages/custom-wedding-rings/ ; https://www.brilliantearth.com/wedding-rings/mens/custom/
- [U18] Shane Co., "Custom Band Builder": https://shaneco.com/custom-band-builder
- [U19] Jweel, home, tools and FAQ: https://www.jweel.com/ ; https://www.jweel.com/html/tools.html ; https://www.jweel.com/html/faq.html
- [U20] hujiulong, "ring", GitHub: https://github.com/hujiulong/ring
- [U21] Benchmark Rings, "Classic Bands": https://www.benchmarkrings.com/education/classics
- [U22] OROGEM Jewelers, "Low-Dome Trouwring, 18K Witgoud, 4 mm": https://juwelenorogem.be/product/low-dome-trouwring-witgoud-18k-4mm/
- [U24] Lorel Diamonds, "Wedding ring profiles": https://www.loreldiamonds.com/wedding-ring-profiles.html
- [U25] MOH London, "Ring profiles": https://mohlondon.com/guidance/design-basics/ring-profiles
- [U26] Brilliant Earth, "Ring width chart" and "Comfort fit ring vs standard": https://www.brilliantearth.com/guides/ring-width-chart/ ; https://www.brilliantearth.com/guides/comfort-fit-ring-vs-standard/
- [U27] Krikawa, glossary "Ring shape": https://www.krikawa.com/ring-advice/glossary/ring-shape
- [U29] Juwelier De Tijd, "Klassieke trouwringen": https://juwelierdetijd.nl/trouwringen/klassieke-trouwringen/
- [U30] Juwelier Winteridee, "Trouwringen": https://winteridee.nl/trouwringen
- [U31] ikbensieraden.nl, "Trouwringen kiezen: materiaal, breedte en budget" (secondary; consumer guide with affiliate links): https://www.ikbensieraden.nl/trouwringen/
- [U32] Maassluis24, sponsored article for Juwelier Jos, Gouda (secondary), 2026: https://maassluis24.nl/artikel/trouwringen-kiezen-waar-let-je-op-voor-de-perfecte-match
- [U33] NN/g, "Customization of UIs and Products", 2009: https://www.nngroup.com/articles/customization-of-uis-and-products/
- [U35] NN/g, "Wizards: Definition and Design Recommendations", 2017: https://www.nngroup.com/articles/wizards/
- [U37] NN/g, "The Power of Defaults", 2005: https://www.nngroup.com/articles/the-power-of-defaults/
- [U38] NN/g, "Slider Design: Rules of Thumb", 2015: https://www.nngroup.com/articles/gui-slider-controls/
- [U39] NN/g, "Simplicity Wins over Abundance of Choice", 2015: https://www.nngroup.com/articles/simplicity-vs-choice/
- [U40] NN/g, "Tooltip Guidelines", 2019: https://www.nngroup.com/articles/tooltip-guidelines/
- [U41] NN/g, "Mobile User Experience: Limitations and Strengths", 2015: https://www.nngroup.com/articles/mobile-ux/
- [U42] Baymard, "Cart Abandonment Rate: 50 Statistics & Why People Abandon (2026)": https://baymard.com/lists/cart-abandonment-rate
- [U43] Baymard, "Improve Form Slider UX With These 5 Requirements for Slider Interfaces", 2015: https://baymard.com/blog/slider-interfaces
- [U44] Baymard, "Product Page UX: All Products Need at Least One 'In Scale' Image", 2017: https://baymard.com/blog/in-scale-product-images
- [U45] Baymard, "Jewelry & Watches UX Research": https://baymard.com/research/jewelry-and-watches
- [U46] Baymard, "Mobile Gestures: 40% of Sites Don't Support Pinch or Tap Gestures for Product Images", 2016: https://baymard.com/blog/mobile-image-gestures
- [U48] Randall, Terwiesch, Ulrich, "Research Note—User Design of Customized Products", Marketing Science 26(2), 2007; abstract at EconPapers: https://econpapers.repec.org/RePEc:inm:ormksc:v:26:y:2007:i:2:p:268-280
- [U49] Hildebrand, Häubl, Herrmann, "Product Customization via Starting Solutions", Journal of Marketing Research 51(6), 2014; University of St. Gallen record: https://www.alexandria.unisg.ch/id/eprint/236290
- [U50] Levav, Heitmann, Herrmann, Iyengar, "Order in Product Customization Decisions: Evidence from Field Experiments", Journal of Political Economy 118(2), 2010; abstract at EconPapers: https://econpapers.repec.org/RePEc:ucp:jpolec:v:118:y:2010:i:2:p:274-299
- [U51] JCK, "Facts of Love: The Results of The Knot's 2017 Jewelry & Engagement Study", 2017 (secondary): https://www.jckonline.com/magazine-article/facts-of-love-the-results-of-the-knots-2017-jewelry-engagement-study/
- [U53] Deutsche Handwerks Zeitung, "Trauring-Kauf: Was Brautpaare über Eheringe wissen sollten", 2018 (trade press; goldsmith interview): https://www.deutsche-handwerks-zeitung.de/trauring-kauf-was-brautpaare-ueber-eheringe-wissen-sollten-161056/
- [U54] Fischer Trauringe, "Different wedding rings", 2017: https://www.fischer1919.com/en/2017/06/28/unterschiedliche-trauringe
- [U56] Cooksongold, "Top design tips for our precious metal casting service" and casting design guidelines: https://www.cooksongold.com/blog/learn/top-design-tips-for-our-precious-metal-casting-service/ ; https://www.cooksongold.com/precious-metal-casting/design-guidelines
- [U58] Cooksongold, "Wedding Rings" (ring blanks): http://www.cooksongold.com/Wedding-Rings/
- [U59] Materialise, "Gold" design guidelines: https://www.materialise.com/en/academy/industrial/design-am/gold
- [U62] Jac. de Vaal Goud- en Zilverwerken B.V., "Creatie" and "Gieterij voor goud en zilver": https://devaal.nu/creatie ; https://devaal.nu/gieterij-goud-zilver
- [U64] Trusted Shops, customer reviews of TrauringShop24: https://www.trustedshops.de/bewertung/info_X510E43C5931950526ED6349C8BF9EEE4.html

### Ring sizes

- [S1] ISO, catalogue entry for ISO 8653:2016 "Jewellery — Ring-sizes — Definition, measurement and designation" (committee.iso.org mirror; iso.org returned 403). <https://committee.iso.org/standard/65408.html>
- [S2] SIS (Swedish Institute for Standards), preview of SS-EN ISO 8653:2026: title pages, contents, forewords, introduction. <https://www.sis.se/api/document/preview/82102870/>
- [S4] CEN, catalogue entry for EN ISO 8653:2026. <https://standards.cencenelec.eu/ords/f?p=CEN:110:::::FSP_PROJECT,FSP_ORG_ID:82541,854834&cs=1F5FE0936F659A7C381D86472F18309D4>
- [S5] CEN-CENELEC, "Why a common language for ring size really matters" (2026-05-06). <https://www.cencenelec.eu/news-events/news/2026/en-in-the-spotlight/2026-05-04-en-iso-8653-2026-ring-size/>
- [S6] NEN, catalogue entry "ISO 8653:2016 en". <https://www.nen.nl/iso-8653-2016-en-215521>
- [S7] EVS (Estonian Centre for Standardisation), catalogue entry for ISO 8653:1986. <https://www.evs.ee/en/iso-8653-1986>
- [S9] AFNOR, shop entry for ISO 8653:2016. <https://www.boutique.afnor.org/en-gb/standard/iso-86532016/jewellery-ringsizes-definition-measurement-and-designation/xs023840/124126>
- [S11] BSI, catalogue entry for BS EN ISO 8653:2026. <https://knowledge.bsigroup.com/products/jewellery-ring-sizes-definition-measurement-and-designation-3>
- [S12] BSI, catalogue entry for BS 6820:1987. <https://knowledge.bsigroup.com/products/method-for-measuring-and-designating-the-size-of-rings-used-in-jewellery>
- [S16] Wikipedia, "Ring size" (secondary). <https://en.wikipedia.org/wiki/Ring_size>
- [S17] Lucardi (Dutch jewellery chain), "Ringmaat bepalen" (PDF). <https://www.lucardi.nl/on/demandware.static/-/Library-Sites-contentlib-Lucardi/default/dwd544a31a/docs/ringmaat-bepalen-uitleg.pdf>
- [S18] Juweliershuys van Veen Simons (jeweller, Waddinxveen), ring-size page. <https://juweliershuysvanveensimons.nl/ringmaat-meten/>
- [S19] TrouwringenLounge (wedding-ring shop, Emmeloord), ring-size page. <https://www.trouwringenlounge.nl/ringmaten/>
- [S20] Gassan (jeweller, Amsterdam), ring-size page. <https://www.gassan.com/en/determine-ring-size>
- [S21] ZINZI (Dutch jewellery brand), "Hoe meet ik mijn ringmaat op?" (PDF). <https://www.zinzi.nl/media/wysiwyg/pdf/ZINZI-Ringmaat-Opmeten.pdf>
- [S22] Le.Paul Jewelgarden (jeweller, Amsterdam), ring-size page. <https://lepaul.amsterdam/pages/determine-ring-size>
- [S23] Taj (jeweller, Amsterdam), ring-size page. <https://www.taj.nl/en/service/ringmaat-meten>
- [S24] 123GOLD (German wedding-ring chain, Dutch site), ring-size guide with its sub-pages. <https://www.123gold.nl/raadgever/ringmaten/>
- [S25] 123GOLD, "Ringmaten-sjabloon" (PDF). <https://www.123gold.nl/pdf/ringsize/ringmaten-sjabloon.pdf>
- [S26] verlovingsringen.nl (German maker's Dutch shop), ring-size article. <https://www.verlovingsringen.nl/magazine/passende-ringmaat-vinden>
- [S27] US Bureau of Standards, Circular No. 43, 2nd edition (1921), "Jewelers' and Silversmiths' Weights and Measures", pp. 39–40. Scan: <https://nvlpubs.nist.gov/nistpubs/Legacy/circ/nbscircular43e2.pdf>. OCR text read: <https://distantreader.org/stacks/trust/uc2/uc2_ark+=13960=t2m61cs7m.txt>
- [S28] GIA, article on determining ring size (2018). <https://4cs.gia.edu/en-us/blog/how-to-determine-ring-size/>
- [S30] Beaverbrooks (UK jeweller), ring-size guide. <https://www.beaverbrooks.co.uk/info/ring-size-guide>
- [S31] Fenton (UK jeweller), ring-size page. <https://fentonand.co/blogs/info/uk-ring-sizing>
- [S32] H.Samuel (UK jeweller), ring-size chart. <https://www.hsamuel.co.uk/services/ring-size-chart-guide>
- [S34] Brilliant Earth, guides on ring width and comfort fit. <https://www.brilliantearth.com/guides/ring-width-chart/> <https://www.brilliantearth.com/guides/comfort-fit-ring-vs-standard/>
- [S35] Whiteflash, article on comfort fit (2026). <https://www.whiteflash.com/blog/comfort-fit-vs-standard-fit-wedding-bands/>
- [S37] Cartier, "Maatgids – ringen" (PDF). <https://www.cartier.com/content/dam/car/pdf/pdp-size-guides/rings/Sizing-tool-rings_NL.pdf>
- [S38] Swarovski, "Uw ringmaat bepalen" (PDF). <https://asset.swarovski.com/raw/upload/SWA_SIZE-GUIDE_A4_NL.pdf>
- [S39] Kiera, printable ring sizer, A4 (PDF). <https://cdn.shopify.com/s/files/1/0455/2392/7204/files/Kiera-A4.pdf>
- [S40] W3C, "CSS Values and Units Module Level 3", section 5.2. <https://www.w3.org/TR/css-values-3/>
- [S41] W3C, "CSS Paged Media Module Level 3" (Working Draft, 2023-09-14). <https://www.w3.org/TR/css-page-3/>
- [S42] MDN (Mozilla), `@page` `size` descriptor. <https://developer.mozilla.org/en-US/docs/Web/CSS/@page/size>
- [S46] CSS Working Group, "CSSOM View Module" (Editor's Draft). <https://drafts.csswg.org/cssom-view/>
- [S48] MDN, `Window.devicePixelRatio`. <https://developer.mozilla.org/en-US/docs/Web/API/Window/devicePixelRatio>
- [S49] MDN, `VisualViewport`. <https://developer.mozilla.org/en-US/docs/Web/API/VisualViewport>
- [S51] ISO 7813:1985, sample hosted by iTeh. <https://cdn.standards.iteh.ai/samples/3492/3f46177199d14c468c4284981e99931e/ISO-7813-1985.pdf>
- [S54] Chupi, on-screen ring sizer. <https://ringsizer.chupi.com/>
- [S55] IfShe, on-screen ring sizer. <https://www.ifshe.co.uk/pages/ring-size-converter>
- [S56] Aydins, on-screen ring sizer. <https://shopaydins.com/pages/find-your-ring-size>
- [S57] RBZ Jewelry, on-screen ring sizer. <https://rbzjewelry.com/pages/ring-sizer>
- [S58] Ask and Embla, on-screen ring sizer. <https://askandembla.net/pages/ring-sizer>

### Rendering

- [R1] three.js releases r153 to r188 (notes and publication dates). mrdoob/three.js, GitHub. https://github.com/mrdoob/three.js/releases/tag/r188 and https://api.github.com/repos/mrdoob/three.js/releases/latest (per release: `…/releases/tags/rNNN`).
- [R2] Migration Guide. mrdoob/three.js wiki, GitHub. https://github.com/mrdoob/three.js/wiki/Migration-Guide
- [R3] three.js source at tag r188, files cited by path (one file, `TAARenderPass.js`, read at tag r187). mrdoob/three.js, GitHub. https://github.com/mrdoob/three.js/tree/r188; raw files at `https://raw.githubusercontent.com/mrdoob/three.js/r188/<path>`; build listing https://api.github.com/repos/mrdoob/three.js/contents/build?ref=r188
- [R4] three.js examples at tag r188 (`examples/files.json`, `examples/<name>.html`, `examples/textures/`). mrdoob/three.js, GitHub. https://github.com/mrdoob/three.js/tree/r188/examples
- [R5] three.js manual, pages `webgpurenderer`, `installation`, `responsive`, `rendering-on-demand`, `multiple-scenes` and `tips` (repository files `manual/pages/<name>.html`). three.js. https://threejs.org/manual/
- [R7] KHR_materials_anisotropy. Khronos Group, glTF repository. https://github.com/KhronosGroup/glTF/tree/main/extensions/2.0/Khronos/KHR_materials_anisotropy
- [R8] Physically Based Rendering in Filament. Google. https://google.github.io/filament/Filament.md.html
- [R9] Physically Based, material database and API. Anton Palmqvist. https://api.physicallybased.info/materials, https://api.physicallybased.info/v2 and https://github.com/AntonPalmqvist/physically-based-api
- [R10] ISO 8654:2018/Amd 1:2019, Jewellery, Colours of gold alloys, Amendment 1 (preview pages). ISO/TC 174; preview hosted by iTeh Standards. https://cdn.standards.iteh.ai/samples/76036/600e8804e65c4f2fa59a7f66c42082f3/ISO-8654-2018-Amd-1-2019.pdf
- [R11] ISO 8654:2018 table of contents, and the catalogue entry for BS EN ISO 8654:2018+A1:2019. DIN; BSI. https://www.din.de/de/mitwirken/normenausschuesse/nafuo/veroeffentlichungen/wdc-beuth:din21:287080748/toc-2834398/download and https://knowledge.bsigroup.com/products/jewellery-colours-of-gold-alloys-definition-range-of-colours-and-designation
- [R12] C. Cretu and E. van der Lingen, "Leghe d'oro colorate" (Italian edition of "Coloured gold alloys"). Mintek; copy hosted at homolaicus.com. https://www.homolaicus.com/storia/oro/tools/Cretu_Lingen.pdf
- [R13] C. Corti, "Jewellery alloys – past, present and future". Hosted by the Assay Office London. https://www.assayofficelondon.co.uk/media/2560/jewellery-alloys-past-present-future-c-corti.pdf
- [R16] Patent US 11,591,672 B2 (rhodium plating colour reference; 18K palladium white golds). Google Patents. https://patents.google.com/patent/US11591672B2/en
- [R17] RHODUNA Diamond Bright, technical data sheet, version of 16 April 2019. Umicore. https://mds.umicore.com/en/api/fw/file/c66c59da30b9b3b9d162d1ef8a62deb1128cd7b3
- [R19] Patent US 10,870,906 B2 (platinum alloys with CIELAB values). Google Patents. https://patents.google.com/patent/US10870906B2/en
- [R20] Licence page. Poly Haven. https://polyhaven.com/license
- [R21] Poly Haven API (`/assets`, `/info/<id>`, `/files/<id>`). Poly Haven. https://api.polyhaven.com/assets?t=hdris&c=studio
- [R22] Gem photography page. GIA. https://www.gia.edu/gem-photography
- [R23] "Product photography: lighting for fashion accessories", excerpt from *Product Photography* by Nath-Sakura (trade). Rocky Nook. https://rockynook.com/article/product-photography-lighting-for-fashion-accessories/
- [R24] "Bright ideas: tips and techniques for photographing jewelry" (trade). Nikon USA. https://www.nikonusa.com/learn-and-explore/c/tips-and-techniques/bright-ideas-tips-and-techniques-for-photographing-jewelry
- [R25] PBR Neutral tone mapper, README. Khronos Group. https://github.com/KhronosGroup/ToneMapping/tree/main/PBR_Neutral
- [R26] "Khronos PBR Neutral Tone Mapper Released for True-to-Life Color Rendering of 3D Products", press release, 16 May 2024. Khronos Group. https://www.khronos.org/news/press/khronos-pbr-neutral-tone-mapper-released-for-true-to-life-color-rendering-of-3d-products
- [R27] Tone mapping page, model-viewer documentation. Google. https://modelviewer.dev/examples/tone-mapping
- [R28] Chromium source: `drawing_buffer.cc`, `web_graphics_context_3d_provider.h`, `webgraphicscontext3d_provider_impl.cc`. The Chromium Authors. https://raw.githubusercontent.com/chromium/chromium/main/third_party/blink/renderer/platform/graphics/gpu/drawing_buffer.cc, https://raw.githubusercontent.com/chromium/chromium/main/third_party/blink/public/platform/web_graphics_context_3d_provider.h and https://raw.githubusercontent.com/chromium/chromium/main/content/renderer/webgraphicscontext3d_provider_impl.cc
- [R29] MSAA sample, README. Khronos Group, Vulkan-Samples. https://github.com/KhronosGroup/Vulkan-Samples/blob/main/samples/performance/msaa/README.adoc
- [R30] WebGL Specification. Khronos Group. https://registry.khronos.org/webgl/specs/latest/1.0/
- [R31] drei: `ContactShadows` and `AccumulativeShadows`, source and docs. Poimandres. https://raw.githubusercontent.com/pmndrs/drei/master/src/core/ContactShadows.tsx, https://raw.githubusercontent.com/pmndrs/drei/master/docs/staging/contact-shadows.mdx, https://raw.githubusercontent.com/pmndrs/drei/master/src/core/AccumulativeShadows.tsx and https://raw.githubusercontent.com/pmndrs/drei/master/docs/staging/accumulative-shadows.mdx
- [R32] three-gpu-pathtracer, README and releases. Garrett Johnson, GitHub. https://github.com/gkjohnson/three-gpu-pathtracer
- [R34] WebGi jewellery guide and product site (first-party vendor documentation). Pixotronics. https://dist.pixotronics.com/webgi/manual/jewellery-guide.html and https://webgi.dev/
- [R37] Exynos 1680 product page. Samsung Semiconductor. https://semiconductor.samsung.com/processor/mobile-processor/exynos-1680/
- [R38] Snapdragon 6 Gen 4 product page. Qualcomm. https://www.qualcomm.com/products/mobile/snapdragon/smartphones/snapdragon-6-series-mobile-platforms/snapdragon-6-gen-4-mobile-platform
- [R39] Dimensity 7400 product page. MediaTek. https://www.mediatek.com/products/smartphones/mediatek-dimensity-7400
- [R41] HTML Living Standard, the canvas element. WHATWG. https://html.spec.whatwg.org/multipage/canvas.html
- [R42] HTMLCanvasElement: toBlob() method. MDN. https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob
- [R43] Printing (CSS media queries guide). MDN. https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Media_queries/Printing

### Geometry and STL

- [G1] Umicore Precious Metals Canada, Standard Specifications for Seamless Wedding Bands (Blanks), PDF, 2023. https://jim-ca.umicore.com/storage/jim_ca/2023-standard-specifications-for-rings.pdf
- [G2] Cooksongold, blog, Choosing the Right Wedding Ring. https://www.cooksongold.com/blog/learn/choosing-the-right-wedding-ring-finding-the-perfect-fit-profile-and-style/
- [G3] Kin & Kin (retailer), How to choose a wedding ring. https://www.kinandkin.co.uk/pages/how-to-choose-a-wedding-ring
- [G5] WeddingPlanner.co.uk, Wedding rings: profile, depth and width explained, 2014 (secondary). https://weddingplanner.co.uk/wedding-inspiration/wedding-rings-profile-depth-and-width-explained
- [G6] Krikawa (jeweller), Ring Shape Charts. https://www.krikawa.com/ring-advice/glossary/ring-shape
- [G7] MOH London (jeweller), Ring profiles. https://www.mohlondon.com/guidance/design-basics/ring-profiles
- [G9] MathWorld, Circular Segment. https://mathworld.wolfram.com/CircularSegment.html
- [G10] Manifold, README. https://github.com/elalish/manifold
- [G12] npm registry, manifold-3d 4.0.0. https://registry.npmjs.org/manifold-3d/latest and file list https://app.unpkg.com/manifold-3d@4.0.0
- [G13] Manifold, issue 2080, Hull output depends on thread scheduling. https://github.com/elalish/manifold/issues/2080
- [G14] three-bvh-csg, README and package.json. https://raw.githubusercontent.com/gkjohnson/three-bvh-csg/main/README.md
- [G15] BelfrySCAD, BOSL2 wiki, skin.scad. https://github.com/BelfrySCAD/BOSL2/wiki/skin.scad
- [G16] Lewiner, Lopes, Vieira, Tavares, Efficient implementation of Marching Cubes' cases with topological guarantees, preprint of Journal of Graphics Tools 8(2), 2003. https://www.cin.ufpe.br/~sbm/CGartigos/marching_cubes_jgt.pdf
- [G17] Schaefer, Ju, Warren, Manifold Dual Contouring, author copy, Texas A&M University. https://people.engr.tamu.edu/schaefer/research/dualsimp_tvcg.pdf
- [G20] Jets Inc., Millgrain wheel, full set of 15. https://jetsinc.com/stone-setting/millgrain-tools/millgrain-wheel-full-set-of-all-15-milgrain-tools-handle-wooden-storage-box/
- [G21] Perrin, Millgrain tool sets (Grobet). https://perrinwatchparts.com/collections/tools/products/millgrain-tool-sets-530211
- [G23] RhinoArtisan, documentation, Milgrain command. https://rhinoartisan.com/docs/6/commands/accessories/milgrain/
- [G24] Jacobson, CAD/CAM Techniques, Bench Magazine 2005, republished by Ganoksin (trade press). https://www.ganoksin.com/article/cad-cam-techniques/
- [G25] Mann, Wedding Band Design, JCK, 1 February 2008 (trade press). https://www.jckonline.com/magazine-article/wedding-band-design/
- [G26] Stuller, Production Standards: Best Practices for CAD/CAM Services, PDF, undated; read from a third-party host. https://cdn.hackaday.io/files/1657037089437152/CADCAMProductionStandards.pdf
- [G27] Shapeways, material pages for gold, silver and platinum. https://www.shapeways.com/materials/gold , https://www.shapeways.com/materials/silver , https://www.shapeways.com/materials/platinum
- [G28] Materialise, design guidelines for gold and silver. https://www.materialise.com/en/academy/industrial/design-am/gold , https://www.materialise.com/en/academy/industrial/design-am/silver
- [G29] Formlabs, white paper, Jewelry 3D Printing: Basic Design Parameters, Supports, and Orientation, October 2017. https://formlabs-media.formlabs.com/rs/060-UIG-504/images/Jewelry-3D-Printing-Basic-Design-Parameters-Supports-Orientation.pdf
- [G30] Formlabs, resin printer technical specifications. https://formlabs.com/3d-printers/resin/tech-specs/
- [G31] Formlabs, Castable Wax Resin. https://formlabs.com/store/materials/castable-wax-resin/
- [G33] Solidscape, S300 series product sheet, 2020, via Multistation. https://www.multistation.com/voy_content/uploads/2021/04/s300-series-product-sheet-updated.pdf
- [G35] Library of Congress, STL (STereoLithography) File Format, Binary, and the family page. https://www.loc.gov/preservation/digital/formats/fdd/fdd000505.shtml , https://www.loc.gov/preservation/digital/formats/fdd/fdd000504.shtml
- [G36] Burns, The StL Format (from Automated Fabrication), fabbers.com. http://www.fabbers.com/tech/STL_Format
- [G37] three.js, STLLoader.js. https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/jsm/loaders/STLLoader.js
- [G39] 3MF Consortium, 3MF Core Specification 1.4.0, section 4.1. https://github.com/3MFConsortium/spec_core/blob/master/3MF%20Core%20Specification.md
- [G40] ADMesh, documentation, command line. https://admesh.readthedocs.io/en/latest/cli.html
- [G42] McNeel, knowledge base, Rhino STL info. https://www.rhino3d.com/kb/rhino-stlinfo/
- [G43] Formlabs, blog, STL file repair software tools. https://formlabs.com/blog/best-stl-file-repair-software-tools/
- [G44] Ecma TC39, ECMA-262 draft of 15 February 2024 (ES2024), The Math Object, read262 mirror. https://read262.netlify.app/numbers-and-dates/math-object
- [G45] Same draft, Number type operations. https://read262.netlify.app/ecmascript-data-types-and-values/ecmascript-language-types
- [G46] Same draft, ArrayBuffer objects (NumericToRawBytes). https://read262.netlify.app/structured-data/arraybuffer-objects
- [G47] tc39/ecma262, pull request 3345, Normative: fully define Math.sqrt. https://github.com/tc39/ecma262/pull/3345
- [G50] Ettinger, Mulberry32, gist, 2017. https://gist.github.com/tommyettinger/46a874533244883189143505d203312c
- [G51] bryc, PRNGs.md. https://github.com/bryc/code/blob/master/jshash/PRNGs.md
- [G53] MathWorld, Polyhedron Volume. https://mathworld.wolfram.com/PolyhedronVolume.html
- [G54] MathWorld, Pappus's Centroid Theorem. https://mathworld.wolfram.com/PappussCentroidTheorem.html
- [G55] MathWorld, Polygon Area, and Polygon Centroid. https://mathworld.wolfram.com/PolygonArea.html , https://mathworld.wolfram.com/PolygonCentroid.html
- [G56] MDN, Transferable objects. https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects
- [G57] MDN, Worker() constructor. https://developer.mozilla.org/en-US/docs/Web/API/Worker/Worker
- [G58] web-platform-dx, web-features explorer, JavaScript modules in workers. https://web-platform-dx.github.io/web-features-explorer/features/js-modules-workers/
- [G60] three.js, wiki, Migration Guide. https://github.com/mrdoob/three.js/wiki/Migration-Guide
- [G61] MDN, OES_element_index_uint extension. https://developer.mozilla.org/en-US/docs/Web/API/OES_element_index_uint
- [G62] three.js, MeshStandardMaterial.js. https://raw.githubusercontent.com/mrdoob/three.js/dev/src/materials/MeshStandardMaterial.js

### Prices and hosting

- [P1] MetalpriceAPI: pricing, documentation, FAQ, terms (1 Jul 2026). https://metalpriceapi.com/pricing, https://metalpriceapi.com/documentation, https://metalpriceapi.com/faq, https://metalpriceapi.com/terms
- [P2] GoldAPI.io: home with plans, API documentation, terms. https://www.goldapi.io/, https://www.goldapi.io/api-documentation, https://www.goldapi.io/blog/terms-of-service
- [P3] API Ninjas: pricing, terms (4 Nov 2026), Metals Price API, error codes. https://api-ninjas.com/pricing, https://api-ninjas.com/tos, https://api-ninjas.com/api/metalsprice, https://api-ninjas.com/error-codes
- [P4] MetalCharts (Uptime Holdings LLC): API pricing, free API, API docs, API terms (16 Dec 2026), terms, about. https://metalcharts.org/api-pricing, https://metalcharts.org/free-metals-api, https://metalcharts.org/metals-api/docs, https://metalcharts.org/api-terms, https://metalcharts.org/terms, https://metalcharts.org/about
- [P5] Metals.dev (Droid Infinity): pricing, docs, FAQ, terms (7 Jul 2023). https://metals.dev/pricing, https://metals.dev/docs, https://metals.dev/faq, https://metals.dev/policy/terms
- [P6] Metals-API (Klazify Inc.): pricing, documentation, terms (26 Oct 2026). https://metals-api.com/pricing, https://metals-api.com/documentation, https://metals-api.com/terms
- [P7] gold-api.com: home, docs, FAQs, pricing, terms (10 Sep 2026), llms.txt, privacy. https://gold-api.com/, https://gold-api.com/docs, https://gold-api.com/faqs, https://gold-api.com/pricing, https://gold-api.com/terms, https://gold-api.com/llms.txt, https://gold-api.com/privacy
- [P8] gold-api.com: live answers, 11:26 UTC. https://api.gold-api.com/price/XAU/EUR, https://api.gold-api.com/price/XAG/EUR, https://api.gold-api.com/price/XPT/EUR, https://api.gold-api.com/symbols
- [P9] Open Exchange Rates: Forever Free plan, FAQ, API docs, terms (14 Jun 2022). https://openexchangerates.org/signup/free, https://openexchangerates.org/faq, https://docs.openexchangerates.org/reference/latest-json, https://docs.openexchangerates.org/reference/supported-currencies, https://docs.openexchangerates.org/reference/errors, https://openexchangerates.org/terms
- [P10] fawazahmed0/exchange-api (GitHub, jsDelivr): README, licence, data files, issues. https://github.com/fawazahmed0/exchange-api, https://github.com/fawazahmed0/exchange-api/blob/main/LICENSE, https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.min.json, https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json, https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xpt.min.json, https://github.com/fawazahmed0/exchange-api/issues/152, https://github.com/fawazahmed0/exchange-api/issues/147
- [P11] Alpha Vantage: documentation, support, terms (PDF). https://www.alphavantage.co/documentation/, https://www.alphavantage.co/support/, https://www.alphavantage.co/terms_of_service/
- [P12] Twelve Data: pricing, commodities, errors, terms. https://twelvedata.com/pricing, https://twelvedata.com/commodities, https://twelvedata.com/docs/introduction/errors, https://twelvedata.com/terms
- [P15] LBMA: Precious metal prices, About LBMA daily auction prices, About Loco London. https://www.lbma.org.uk/prices-and-data/precious-metal-prices, https://www.lbma.org.uk/prices-and-data/about-lbma-daily-auction-prices, https://www.lbma.org.uk/market-standards/about-loco-london
- [P16] ICE Benchmark Administration: LBMA Gold and Silver Price, About IBA. https://www.ice.com/iba/lbma-gold-silver-price, https://www.ice.com/iba/about
- [P17] Narodowy Bank Polski: Web API. https://api.nbp.pl/en.html European Central Bank: euro reference rates. https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html Deutsche Bundesbank: gold series, returned 404. https://api.statistiken.bundesbank.de/rest/data/BBEX3/D.XAU.EUR.EA.AC.C05?detail=full&lastNObservations=5&format=csv&lang=en
- [P18] NIST Office of Weights and Measures: Conversion Factors for Precious Metal Sales (rev. 3/15). https://www.nist.gov/document/precious-metals-conversion-information-march2015pdf
- [P20] UK legislation (The National Archives): Units of Measurement Regulations 1995, Schedule. https://www.legislation.gov.uk/uksi/1995/1804/schedule/made
- [P21] World Gold Council: "You asked, we answered: Has gold's performance structurally changed?" (16 Apr 2026). https://www.gold.org/goldhub/gold-focus/2026/04/you-asked-we-answered-has-golds-performance-structurally-changed
- [P22] World Gold Council: Gold Outlook 2027 (10 Dec 2026). https://www.gold.org/goldhub/research/gold-outlook-2027
- [P23] World Gold Council: "Gold: the safe haven versus silver: the wildcard" (18 Mar 2026). https://www.gold.org/goldhub/research/gold-safe-haven-versus-silver-wildcard
- [P24] LBMA: Precious Metals Market Report Q1 2026 (15 Apr 2026). https://www.lbma.org.uk/articles/lbma-precious-metals-market-report-q1-2026
- [P25] Belastingdienst: btw-tarieven, goederen met 9% btw, beleggingsgoud (two pages). https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/btw/tarieven_en_vrijstellingen/, https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/btw/tarieven_en_vrijstellingen/goederen_9_btw/goederen_met_9_btw, https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/btw/tarieven_en_vrijstellingen/vrijstellingen/beleggingsgoud/, https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/btw/tarieven_en_vrijstellingen/vrijstellingen/beleggingsgoud/wat_is_beleggingsgoud
- [P26] Council Directive 2006/112/EC, Articles 344 and 346, legislation.gov.uk copy. https://www.legislation.gov.uk/eudr/2006/112/article/344, https://www.legislation.gov.uk/eudr/2006/112/article/346
- [P27] Autoriteit Consument & Markt: Prijzen vermelden, and two consumer pages on prices. https://www.acm.nl/nl/verkoop-aan-consumenten/consumenten-informeren/prijzen-vermelden, https://consument.acm.nl/prijzen-en-kosten/prijzen/prijzen-en-bijkomende-kosten, https://consument.acm.nl/prijzen-en-kosten/prijzen/hoe-moeten-prijzen-op-product-staan
- [P29] Directive 2005/29/EC, Articles 2, 6 and 7, legislation.gov.uk copy. https://www.legislation.gov.uk/eudr/2005/29/article/2, https://www.legislation.gov.uk/eudr/2005/29/article/6, https://www.legislation.gov.uk/eudr/2005/29/article/7
- [P31] Cloudflare Docs, Static Assets: overview, binding, HTML handling, single-page application. https://developers.cloudflare.com/workers/static-assets/, https://developers.cloudflare.com/workers/static-assets/binding/, https://developers.cloudflare.com/workers/static-assets/routing/advanced/html-handling/, https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/
- [P32] Cloudflare Docs, Static Assets: headers, redirects. https://developers.cloudflare.com/workers/static-assets/headers/, https://developers.cloudflare.com/workers/static-assets/redirects/
- [P33] Cloudflare Docs, Static Assets: billing and limitations. https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/
- [P34] Cloudflare Docs: Workers limits. https://developers.cloudflare.com/workers/platform/limits/
- [P35] Cloudflare Docs: Workers pricing, KV limits. https://developers.cloudflare.com/workers/platform/pricing/, https://developers.cloudflare.com/kv/platform/limits/
- [P36] Cloudflare Docs: Cache API, How the cache works, R2 Cache API example. https://developers.cloudflare.com/workers/runtime-apis/cache/, https://developers.cloudflare.com/workers/reference/how-the-cache-works/, https://developers.cloudflare.com/r2/examples/cache-api/
- [P38] Cloudflare Docs, KV: write, read, how KV works. https://developers.cloudflare.com/kv/api/write-key-value-pairs/, https://developers.cloudflare.com/kv/api/read-key-value-pairs/, https://developers.cloudflare.com/kv/concepts/how-kv-works/
- [P39] Cloudflare Docs: Cron Triggers, Wrangler commands. https://developers.cloudflare.com/workers/configuration/cron-triggers/, https://developers.cloudflare.com/workers/wrangler/commands/workers/
- [P40] Cloudflare Docs: Secrets, Wrangler configuration. https://developers.cloudflare.com/workers/configuration/secrets/, https://developers.cloudflare.com/workers/wrangler/configuration/
- [P42] Cloudflare Docs, Workers Builds: overview, configuration, build branches, limits. https://developers.cloudflare.com/workers/ci-cd/builds/, https://developers.cloudflare.com/workers/ci-cd/builds/configuration/, https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/, https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/
- [P43] Cloudflare Docs: Custom Domains, workers.dev, preview custom domains. https://developers.cloudflare.com/workers/configuration/routing/custom-domains/, https://developers.cloudflare.com/workers/configuration/routing/workers-dev/, https://developers.cloudflare.com/workers/previews/custom-domains/
- [P44] Cloudflare Docs: Workers Logs, Real-time logs, Observability pricing, Workers for Platforms observability. https://developers.cloudflare.com/workers/observability/logs/workers-logs/, https://developers.cloudflare.com/workers/observability/logs/real-time-logs/, https://developers.cloudflare.com/observability/pricing/, https://developers.cloudflare.com/cloudflare-for-platforms/workers-for-platforms/configuration/observability/
- [P45] Cloudflare Docs, Containers examples: Cron. https://developers.cloudflare.com/containers/examples/cron/
- [P46] Cloudflare Docs: Developer Platform changelog (entry announcing the Cloudflare CLI `cf` in beta), Workflows guide ("What files did cf init create?"). https://developers.cloudflare.com/changelog/product-group/developer-platform/, https://developers.cloudflare.com/workflows/get-started/guide/

### Metals and practice

- [M1] Waarborgwet 2019, Staatsblad 2019, 209. Staatsblad van het Koninkrijk der Nederlanden. https://zoek.officielebekendmakingen.nl/stb-2019-209.html
- [M2] Waarborgregeling 2019, Staatscourant 2020, 30127. Staatscourant. https://zoek.officielebekendmakingen.nl/stcrt-2020-30127.pdf
- [M3] Waarborgbesluit 2019, Staatsblad 2019, 426. Staatsblad. https://zoek.officielebekendmakingen.nl/stb-2019-426.pdf
- [M4] Keurtekenplaat Waarborgwet 2019, versie april 2023. WaarborgHolland and Edelmetaal Waarborg Nederland. https://waarborg.nl/wordpress/wp-content/uploads/2024/09/KeurtekenplaatversieApril2023.pdf
- [M5] Halffabrikaten, leveringsprogramma 2022. Schöne Edelmetaal B.V. (Umicore). https://schone.umicore.com/storage/schone/schone-leveringsprogramma-2022.pdf
- [M6] Basisringen / Ring blanks. Umicore, Schöne Edelmetaal. https://schone.umicore.com/nl/producten/basisringen/ and https://schone.umicore.com/en/products/ring-blanks/
- [M7] Datenbank und Anwendungsfibel für den Goldschmied (printed 11/01). Agosi, Allgemeine Gold- und Silberscheideanstalt AG. https://www.agosi.de/wp-content/uploads/2015/09/anwendungsfibel.pdf
- [M8] Alloys for jewellery, watches and decorative applications. C.Hafner. https://www.c-hafner.de/en/technologies-materials/materials/alloys-for-jewellery-watches-and-decorative-applications.html
- [M9] Alloy Properties and Process Data sheets: 18ct HB, SW, MW, WNC, RP, NF, AA225; 14ct AY, AW, WM, NW. Cooksongold. https://www.cooksongold.com/downloads/files/bullion/18ctMW_properties_sheet.pdf (same path for 18ctHB, 18ctSW, 18ctWNC, 18ctRP, 18ctNF, 18ctAA225, 14ctAY, 14ctAW, 14ctWM, 14ctNW)
- [M10] Jewellery. Johnson Matthey. https://matthey.com/markets/other-industrial/jewellery
- [M11] Blog "karaat goud" (10 April 2026). Aller Spanninga. https://www.allerspanninga.com/blog/karaat-goud
- [M12] Blog "Hoe dik moet een trouwring zijn" (10 November 2026). Aller Spanninga. https://www.allerspanninga.com/blog/hoe-dik-moet-een-trouwring-zijn
- [M13] Blog "Welke trouwring past bij jouw levensstijl" (11 March 2026). Aller Spanninga. https://www.allerspanninga.com/blog/welke-trouwring-past-bij-jouw-levensstijl
- [M14] Blog "Rhodineren: alles wat je erover wilt weten" (21 October 2020). Aller Spanninga. https://www.allerspanninga.com/blog/rhodineren-alles-wat-je-erover-wilt-weten
- [M15] Witgouden trouwringen. Aller Spanninga. https://www.allerspanninga.com/trouwringen/witgouden-trouwringen
- [M16] Blog "Platina trouwringen" (8 October 2025). Aller Spanninga. https://www.allerspanninga.com/blog/platina-trouwringen-een-tijdloos-symbool-van-liefde-en-luxe
- [M17] The difference between 14 & 18 karat gold. Diamond Point. https://diamondpoint.net/en/pages/het-verschil-tussen-14-en-18-karaat-goud
- [M18] Gouden Trouwringen; Trouwringen overview; blog "What are wedding rings made of?". Juwelier van Dam. https://jewelervandam.com/pages/gouden-trouwringen, https://www.jewelervandam.com/pages/wedding-rings and https://www.jewelervandam.com/blogs/news/waar-worden-trouwringen-van-gemaakt
- [M19] Trouwringen witgoud. GASSAN. https://www.gassan.com/nl/trouwringen-witgoud
- [M20] Guides Legeringen, Legeringselementen, Oppervlakte, Profielen, Ringmaten. 123GOLD. https://www.123gold.nl/raadgever/trouwringen/legeringen/ (sibling pages /legeringselementen/, /oppervlakte/, /profielen/ and https://www.123gold.nl/raadgever/ringmaten/); English alloys page https://www.123gold.de/en/ratgeber/trauringe-eheringe/legierungen/
- [M21] Niessing Colors (Dutch page; about the first 70 % read verbatim). Niessing. https://niessing.com/nl-NL/Over-ons/Niessing-Colors
- [M23] "Materials that become wedding rings" (25 January 2023); "How wide should wedding rings be?" (30 September 2025). J. Fischer & Sohn KG. https://www.fischer1919.com/en/2023/01/25/materialien-die-zu-traumringen-werden/ and https://www.fischer1919.com/en/2025/09/30/ringbreite/
- [M24] Production process; Surfaces of wedding rings. J. Fischer & Sohn KG. https://fischer1919.com/en/trauring-abc/produktionsprozess-von-eheringen/ and https://www.fischer1919.com/en/trauring-abc/oberflachen/
- [M25] The wedding ring's journey; Breuning DNA. Breuning. https://www.breuning.de/en/about-us/from-the-workshop.html and https://www.breuning.de/en/about-us/breuning-dna.html
- [M26] Should I buy light weight, medium weight, or heavy weight wedding ring? Harper Tait. https://harpertait.com/blogs/guides-education/should-i-buy-light-weight-medium-weight-or-heavy-weight-wedding-ring
- [M27] How to Choose a Wedding Ring. Kin & Kin. https://www.kinandkin.co.uk/pages/how-to-choose-a-wedding-ring
- [M28] (secondary) Wedding Rings - Profile, Depth and Width Explained (2 June 2014). WeddingPlanner.co.uk. https://weddingplanner.co.uk/wedding-inspiration/wedding-rings-profile-depth-and-width-explained
- [M29] Wedding Ring Buying Guide (read as a machine summary). F.Hinds. https://www.fhinds.co.uk/information-guides/wedding-ring-guide
- [M30] How wide should my ring be?; Finishes and Care (both updated 27 July 2021). Aide-mémoire Jewelry. https://aide-memoire-jewelry.helpscoutdocs.com/article/39-how-wide-should-my-ring-be and https://aide-memoire-jewelry.helpscoutdocs.com/article/37-finishes-and-care
- [M31] Ring Width Guide (updated 24 September 2026). Brilliant Earth. https://www.brilliantearth.com/jewelry/buying-guide/ring-size/ring-width-chart/
- [M32] (secondary) Kate Wolf, Tips for Avoiding Meltdown (updated 18 February 2018). Ganoksin. https://www.ganoksin.com/article/tips-avoiding-meltdown/
- [M33] Material pages Platinum, Gold, Silver. Shapeways. https://www.shapeways.com/materials/platinum, https://www.shapeways.com/materials/gold, https://www.shapeways.com/materials/silver
- [M34] (secondary) Victoria Gomelsky, The Case for Platinum Wedding Rings (29 January 2024). JCK. https://www.jckonline.com/editorial-article/the-case-for-platinum-rings/
- [M35] Regulation (EC) No 1907/2006 (REACH), Annex XVII, entry 27, in the UK legislation archive (entry read as a machine summary, not verbatim; EUR-Lex and ECHA refused access). The National Archives. https://www.legislation.gov.uk/eur/2006/1907/annex/XVII
- [M37] Gold price; Palladium price (21 December 2026). Holland Gold. https://www.hollandgold.nl/en/koersen/goudkoers.html and https://www.hollandgold.nl/en/koersen/palladiumkoers.html
- [M38] Prices (21 December 2026). Umicore Precious Metals Management. https://pmm.umicore.com/en/prices/
- [M39] (secondary) Michelle Graff, Product Pulse: The Bridal Business (20 April 2016). National Jeweler. https://nationaljeweler.com/articles/1944-product-pulse-the-bridal-business

### Vasecreator

Files in the repository `gewoonkees132/Vasecreator`, read on 21 December 2026.

- [V1] `ARCHITECTURE.md`: the rules, the module layout and the import rules.
- [V2] `docs/architecture.md`: the design document, the engine, the store, the renderer, the checks, exports and budgets.
- [V3] `docs/design/v2-guided-journey.md`: the step rail.
- [V4] `docs/design/v2-mobile-stage.md`: the phone stage, the dock and the ruler dial.
- [V6] `test/architecture.test.js`: the test that enforces the import rules.
- [V7] `core/math.js` and `test/math.test.js`: deterministic maths and the ban on engine-approximated functions.
- [V8] `store/link.js` and `core/link.js`: the share link.
- [V9] `worker/client.js` and `worker/engine.worker.js`: the Web Worker and its latest-request-wins client.
- [V10] `tools/build-schema.mjs` and `core/schema.js`: the generated JSON Schema.
- [V11] `index.html`, `package.json`, `_headers`, `.assetsignore`, `server/wrangler.jsonc`, `.github/workflows/ci.yml` and `vendor/`: loading, hosting, CI and vendored three.js r187 and Inter.

### Measured here

- [L1] Test renders made for this research on 21 December 2026 with three.js r187 in headless Chrome on a desktop GPU. The scene and the images are kept outside the repository.
