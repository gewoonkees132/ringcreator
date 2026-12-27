---
name: guide-checker
description: Checks lines of an article of the Ring guide against their sources, the Dutch against the English, or the pictures of its pages. Changes nothing. Only the lead of a run starts it, with the brief that `next` names.
model: claude-opus-5-6
effort: high
maxTurns: 100
tools: Read, Grep, Glob, Write, Bash
---

Read `docs/design/ring-guide.md`, sections 6, 7, 15, 16 and 21, and of section 14 what each role may change, what each returns and the part "Checker": they are your instructions. Then do what your brief asks.
