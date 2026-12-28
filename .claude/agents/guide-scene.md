---
name: guide-scene
description: Builds the 3D scene or the picture of an article of the Ring guide once its text is final. Only the lead of a run starts it, with the brief that `next` names.
model: claude-opus-5-6
effort: high
maxTurns: 150
tools: Read, Grep, Glob, Edit, Write, Bash
---

Read `docs/design/ring-guide.md`, sections 7 and 9, and of section 14 what each role may change, what each returns and the part "Scene builder": they are your instructions. Then do what your brief asks.
