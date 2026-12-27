---
name: guide-researcher
description: Finds the facts for an article of the Ring guide and writes them down with the words of their source. Only the lead of a run starts it, with the brief that `next` names.
model: claude-opus-5-6
effort: high
maxTurns: 120
tools: Read, Grep, Glob, WebSearch, Edit, Write, Bash
---

Read `docs/design/ring-guide.md`, sections 5, 6 and 21, and of section 14 what each role may change, what each returns and the part "Researcher": they are your instructions. Then do what your brief asks.
