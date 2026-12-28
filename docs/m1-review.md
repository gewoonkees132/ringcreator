# The review of M1

The owner's walk through M1 (D29), in six parts. Do one part, tell the session what you saw, and go on to the next. The answers are written in this file, so a break or a new session loses nothing. M2 starts after part 6.

What was already checked, and how, is in the lists of [`build-plan.md`](build-plan.md) under "For the M1 review". This file holds what only a person with a phone, a ring and a printer can check.

| Part | What | Needs | Status |
|---|---|---|---|
| 1 | The live site, and speed | Pixel 6 | done on 22 December 2026 |
| 2 | The walk of a couple | Pixel 6, then the computer | done on 22 December 2026 |
| 3 | The look | computer, and the phone beside it | done on 22 December 2026 |
| 4 | Real things | bank card, a ring, printer, Pixel 6 | done on 22 December 2026 |
| 5 | Questions you cannot see | nothing | done on 22 December 2026 |
| 6 | Your verdict | nothing | **M1 is approved**, 22 December 2026 |

## Part 1 · The live site, and speed

| # | Do | Good when | Answer |
|---|---|---|---|
| 1.1 | Find the address: Cloudflare, Workers, `ringcreator`, the button that visits it | the app opens | Yes. The address is not written here, because this repository is public |
| 1.2 | Open the same address with `/api/prices` behind it | a short text with four prices and the date of today or yesterday | Yes. Checked by the session too: the prices of 22 December, 06:10 UTC, so the timed run works |
| 1.3 | Pixel 6, a new incognito tab: the address with `?speed` behind it. Wait until the rings are there. Read First picture, Controls, 3D takes over | at most 1.2 s, 1.2 s and 3 s | "Loaded fast", and later: "speed is fine". Accepted without figures: Chrome allows no screenshot in an incognito tab |
| 1.4 | Load that same page again. Read 3D takes over | at most 1 s | 1.11 s, in a normal tab with a design of their own: 0.11 s over. First picture 0.93 s, Controls 0.60 s. Accepted by the owner |
| 1.5 | Go to Width and drag the ruler back and forth for three seconds. Read Last drag. Do it a second time and read it again | 60 frames a second or more, both times. The first drag may show one long gap: that one is known | 90 frames a second, longest gap 11 ms. That is as fast as this screen goes. One of the two drags was reported |
| 1.6 | Read Picture follows, and the second figure of Longest task | within 50 ms, and about 50 ms or less | 26 ms, and under 50 ms (258 ms while loading) |
| 1.7 | Go on to Done, download the 3D file of ring A, read 3D file | about 1 s or less | 0.04 s, and the file arrived (3.46 MB) |

A photo or a screenshot of the readout is enough for 1.3 to 1.7.

## Part 2 · The walk of a couple

On the phone first, as if you had never seen the app. Do not look for faults: note where you hesitate.

| # | Do | Look at | Answer |
|---|---|---|---|
| 2.1 | Start: tap a Look and a Feel, choose a design, press Next | is it clear what to do, without help? | "Yes its clear" |
| 2.2 | Shape and Width: change both | do the words make sense to somebody who knows nothing about rings? | Yes |
| 2.3 | **Q58.** On a phone the sentence that says what to do is left out on every step but Done, for want of room | did you miss it? Recommended: leave it out | As recommended: left out (D131) |
| 2.4 | **Q57.** Drag the rings up and down with a finger | the picture follows your finger; the design document said it the other way round. Recommended: keep it as it is | As recommended: the picture follows the hand (D130) |
| 2.5 | Each ring: choose ring B, give it another width, then use "Match ring A" | is it clear which ring you are changing? | Yes |
| 2.6 | **Q52.** Each ring: look at the ring behind | it was partly outside the picture. Recommended: both rings whole, the chosen one a little smaller | As recommended: both rings whole (D129), built the same day |
| 2.7 | Done: share the link to your computer and open it there | the same rings | "The linking works nicely" |
| 2.8 | On the computer, start from Slim. **Q51.** Shape, "Fine-tune this shape", move the dome | the thickness stays where it is. The design document could also be read as: it jumps 0.1 mm to its suggestion. Recommended: it stays | As recommended: it stays (D128) |
| 2.9 | On the computer: undo, redo, reload the page, switch to Dutch and back | nothing is lost | Yes |

## Part 3 · The look

| # | Question | Recommended | Answer |
|---|---|---|---|
| 3.1 | **Yellow gold** (D51): the measured colour, paler, or the rich one of the mockups? | look at both beside a real gold ring | Seen beside a proposal, "looks good": 18 karat gets the gold of the mockups, 14 karat lies halfway (D132). With the measured colour 18 karat yellow could hardly be told from rose. Live the same day |
| 3.2 | **White gold, platinum, silver:** can you tell them apart, and is one too grey? | | "Looks good leave it" (D132) |
| 3.3 | **Matte silver** stands out little from the background | | "Leave it" (D132) |
| 3.4 | **The light** (section 17): two light tents, warm for gold and neutral for white metals, or one for all? | two: with one, gold turns paler and greyer | Two, as recommended (D133). The experiment with one is removed |
| 3.5 | **Close-ups:** the side of the band looks dark and even when it is cut open. A lighter light for close-ups? | | Shown: as it is now, with a lighter floor, and with a lighter floor and no dark cards. The answer was "nowlooks good", and asked again: a, leave it as it is now (D137) |

## Part 4 · Real things

| # | Do | Good when | Answer |
|---|---|---|---|
| 4.1 | Phone, Each ring, "Find my size", "Lay a ring on this screen": set up the screen with a bank card | the outline can be made exactly as large as the card | "Yes looks good" |
| 4.2 | Lay a ring on the screen and measure it. Measure the same ring with a ruler too | the two differ by 0.3 mm at the most | "Yes looks good" |
| 4.3 | Real size: hold the ring against the picture | they are equally large | "Yes looks good" |
| 4.4 | Print the sizing sheet at 100 % | the card fits its box, and the line is 100 mm | "Yes works" |
| 4.5 | Lay the ring on its circles, and use the paper strip round a finger | both give about the size of 4.2 | "Yes works" |
| 4.6 | Print the sheet for the jeweller at 100 % | one page, everything readable, the line 50 mm | "Yes looks good" |
| 4.7 | **The QR code (D68):** scan the code of the largest test page with the Pixel 6. The session makes that page as a PDF (names, sizes and fine-tuning of both rings set: version 15, read by an outside decoder down to 200 dots per inch) | the design opens | "Yes looks good": the code stays as it is |
| 4.8 | Read the sheet as a jeweller would | could somebody make this ring? What is missing? | "Yes looks good" |

## Part 5 · Questions you cannot see

| # | Question | Recommended | Answer |
|---|---|---|---|
| 5.1 | **Q54.** Somebody opens a link made by a newer version. The app says "Reload the page to open it", but has already taken the design out of the address, so a reload opens nothing. **M2 needs this answer** | leave the address alone in this one case | "Keep this out of scope, we should be free in updating, for now" (D134). Nothing is built |
| 5.2 | **Q55.** A price that jumps more than 20 % is believed when the next quote says the same. If the provider stands still, the same wrong quote confirms itself | the second quote must also have a later time | "Dont worry about these details. No check, just api based pricing" (D135). The whole check is out, that of 0.25 to 4 times the bundled price included |
| 5.3 | **Q56.** A link made by hand can carry a name of spaces only, or signs that turn the text round. Harmless, but untidy | take them out | As recommended (D136), built the same day |
| 5.4 | The words the build added, under "Strings added" in `build-plan.md`: is there one you would say differently? | | "Text needs to be reduced, mostly symbols were possible" (D138). Shown a version with nearly no sentences: "more text are useful, and should stay" (D139), and the info button "remains nice to have, so we can also include more information when required" (D140) |

## Part 6 · Your verdict

| # | Question | Answer |
|---|---|---|
| 6.1 | What has to change before M1 is good? | Nothing was named; less text, by D138 |
| 6.2 | What may wait? | Not answered |
| 6.3 | Is M1 approved, now or once 6.1 is done? | "m1 is approved", 22 December 2026 |

## Found along the way

What a session saw in the owner's pictures and on the live site, and what became of it.

| # | Found | How bad | Proposal |
|---|---|---|---|
| F1 | On the Pixel 6 the hatching of the cut-open band had a small kink of a pixel, in a straight line down the middle. Cause: a page that is not a whole number of pixels wide (411.43 on the Pixel 6). three.js rounds the size of the picture down in one place and to the nearest in another, so the picture was drawn one pixel wider than it is kept. The windows of the review pictures are 412 wide, where both come out the same | small; you had to look for it | repaired on 22 December 2026, and measured at 411.43 px: no jump left. Seen on the phone by the owner: gone |
| F2 | Next to the cut lies a dark brown streak, and a small dark spot at the lower corner: the light tent's dark card in the metal | belongs to 3.5 | stays (D137) |
| F3 | With `?speed` in Dutch the seconds had a point ("0.93 s") and not a comma | only the owner sees it | repaired on 22 December 2026 |
| F4 | Cloudflare adds headers (`Report-To`, `NEL`) that ask a browser to tell Cloudflare when a page could not be loaded. The app does not ask for it, and About says that nothing is counted or tracked | nothing about visitors is counted by the app; it is Cloudflare's own check of its network | switched off for ring-creator.com on 26 December 2026 (D157); on the workers.dev address it cannot be |
| F5 | The brief said "a solid STL file for each ring", where M2 gives three per ring (Q95) | the brief only | corrected on 22 December 2026, as the owner asked |
| F6 | In the seconds in which a push goes live, Cloudflare can hand out old and new files side by side. A page opened just then, after a file had been removed, found no 3D. Seen once, on 22 December 2026; the next load was right, and all 111 files were those of the commit | small and short: the app then shows its message with Try again, and browsers ask for every file anew | leave it, and keep in mind that a push just before showing the app to somebody is a bad moment |
