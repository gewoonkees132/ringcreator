# The review of M1

The owner's walk through M1 (D29), in six parts. Do one part, tell the session what you saw, and go on to the next. The answers are written in this file, so a break or a new session loses nothing. M2 starts after part 6.

What was already checked, and how, is in the lists of [`build-plan.md`](build-plan.md) under "For the M1 review". This file holds what only a person with a phone, a ring and a printer can check.

| Part | What | Needs | Status |
|---|---|---|---|
| 1 | The live site, and speed | Pixel 6 | open |
| 2 | The walk of a couple | Pixel 6, then the computer | open |
| 3 | The look | computer, and the phone beside it | open |
| 4 | Real things | bank card, a ring, printer, Pixel 6 | open |
| 5 | Questions you cannot see | nothing | open |
| 6 | Your verdict | nothing | open |

## Part 1 · The live site, and speed

| # | Do | Good when | Answer |
|---|---|---|---|
| 1.1 | Find the address: Cloudflare, Workers, `ringcreator`, the button that visits it | the app opens | |
| 1.2 | Open the same address with `/api/prices` behind it | a short text with four prices and the date of today or yesterday | |
| 1.3 | Pixel 6, a new incognito tab: the address with `?speed` behind it. Wait until the rings are there. Read First picture, Controls, 3D takes over | at most 1.2 s, 1.2 s and 3 s | |
| 1.4 | Load that same page again. Read 3D takes over | at most 1 s | |
| 1.5 | Go to Width and drag the ruler back and forth for three seconds. Read Last drag. Do it a second time and read it again | 60 frames a second or more, both times. The first drag may show one long gap: that one is known | |
| 1.6 | Read Picture follows, and the second figure of Longest task | within 50 ms, and about 50 ms or less | |
| 1.7 | Go on to Done, download the 3D file of ring A, read 3D file | about 1 s or less | |

A photo or a screenshot of the readout is enough for 1.3 to 1.7.

## Part 2 · The walk of a couple

On the phone first, as if you had never seen the app. Do not look for faults: note where you hesitate.

| # | Do | Look at | Answer |
|---|---|---|---|
| 2.1 | Start: tap a Look and a Feel, choose a design, press Next | is it clear what to do, without help? | |
| 2.2 | Shape and Width: change both | do the words make sense to somebody who knows nothing about rings? | |
| 2.3 | **Q58.** On a phone the sentence that says what to do is left out on every step but Done, for want of room | did you miss it? Recommended: leave it out | |
| 2.4 | **Q57.** Drag the rings up and down with a finger | the picture follows your finger; the design document says it the other way round. Recommended: keep it as it is | |
| 2.5 | Each ring: choose ring B, give it another width, then use "Match ring A" | is it clear which ring you are changing? | |
| 2.6 | **Q52.** Each ring: look at the ring behind | it is partly outside the picture. The other way is built too: both rings whole, the chosen one a little smaller. Recommended: both rings whole | |
| 2.7 | Done: share the link to your computer and open it there | the same rings | |
| 2.8 | On the computer, start from Slim. **Q51.** Shape, "Fine-tune this shape", move the dome | the thickness stays where it is. The design document can also be read as: it jumps 0.1 mm to its suggestion. Recommended: it stays | |
| 2.9 | On the computer: undo, redo, reload the page, switch to Dutch and back | nothing is lost | |

## Part 3 · The look

| # | Question | Recommended | Answer |
|---|---|---|---|
| 3.1 | **Yellow gold** (D51): the measured colour, paler, or the rich one of the mockups? | look at both beside a real gold ring | |
| 3.2 | **White gold, platinum, silver:** can you tell them apart, and is one too grey? | | |
| 3.3 | **Matte silver** stands out little from the background | | |
| 3.4 | **The light** (section 17): two light tents, warm for gold and neutral for white metals, or one for all? | two: with one, gold turns paler and greyer | |
| 3.5 | **Close-ups:** the side of the band looks dark and even when it is cut open. A lighter light for close-ups? | | |

## Part 4 · Real things

| # | Do | Good when | Answer |
|---|---|---|---|
| 4.1 | Phone, Each ring, "Find my size", "Lay a ring on this screen": set up the screen with a bank card | the outline can be made exactly as large as the card | |
| 4.2 | Lay a ring on the screen and measure it. Measure the same ring with a ruler too | the two differ by 0.3 mm at the most | |
| 4.3 | Real size: hold the ring against the picture | they are equally large | |
| 4.4 | Print the sizing sheet at 100 % | the card fits its box, and the line is 100 mm | |
| 4.5 | Lay the ring on its circles, and use the paper strip round a finger | both give about the size of 4.2 | |
| 4.6 | Print the sheet for the jeweller at 100 % | one page, everything readable, the line 50 mm | |
| 4.7 | **The QR code (D68):** scan the code of the largest test page with the Pixel 6 | the design opens | |
| 4.8 | Read the sheet as a jeweller would | could somebody make this ring? What is missing? | |

## Part 5 · Questions you cannot see

| # | Question | Recommended | Answer |
|---|---|---|---|
| 5.1 | **Q54.** Somebody opens a link made by a newer version. The app says "Reload the page to open it", but has already taken the design out of the address, so a reload opens nothing. **M2 needs this answer** | leave the address alone in this one case | |
| 5.2 | **Q55.** A price that jumps more than 20 % is believed when the next quote says the same. If the provider stands still, the same wrong quote confirms itself | the second quote must also have a later time | |
| 5.3 | **Q56.** A link made by hand can carry a name of spaces only, or signs that turn the text round. Harmless, but untidy | take them out | |
| 5.4 | The words the build added, under "Strings added" in `build-plan.md`: is there one you would say differently? | | |

## Part 6 · Your verdict

| # | Question | Answer |
|---|---|---|
| 6.1 | What has to change before M1 is good? | |
| 6.2 | What may wait? | |
| 6.3 | Is M1 approved, now or once 6.1 is done? | |
