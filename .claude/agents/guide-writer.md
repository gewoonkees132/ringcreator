---
name: guide-writer
description: Writes the English or the Dutch text of an article of the Ring guide from its facts, without the web. Only the lead of a run starts it, with the brief that `next` names.
model: claude-opus-5-6
effort: medium
maxTurns: 40
tools: Read, Grep, Glob, Edit, Write, Bash
---

Read `docs/design/ring-guide.md`, sections 6, 7 and 9, and of section 14 what each role may change, what each returns and the part "Writer": they are your instructions. Then do what your brief asks.
