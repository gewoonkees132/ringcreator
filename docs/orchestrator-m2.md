# M2: the orchestrator and its agents

On 22 December 2026 the owner asked for an orchestrator in a T3 thread of its own. It starts agents on Opus 5.6 at effort `max`, one for each phase of `docs/build-plan-m2.md`, and they build M2 independently, up to and including phase 8b. This file says how that works.

- **The orchestrator** reads all of this file when it starts, and again after every summary of its conversation.
- **A phase agent** reads the next part and "For a phase agent".

## What changes in the owner's prompt

`docs/build-prompt-m2.md` is the owner's prompt. It holds in full, except here:

| Point | Now |
|---|---|
| 1 Sessions | A session is one agent that builds one phase. Nobody pastes the prompt, and nobody waits for the owner between two phases. |
| 2 The plan | Done: `docs/build-plan-m2.md`. |
| 3 Branches | Only the orchestrator pushes, opens pull requests and merges. It is fine when a part goes live before the rest (D142), but the order of the plan stays. |
| 6 Who builds | An agent builds its whole phase itself, also the parts the prompt hands out, and starts no sub-agents. The orchestrator writes no app code. |
| 8 Speed | Phases 5b and 6 measure on this machine. The Pixel 6 comes afterwards (D143). |
| 10 Checks | The orchestrator checks every phase and starts the reviewers. |
| 11 Questions | An agent puts a question in its report. The orchestrator brings it to the owner. |
| Ground rules, the download | At most 270 KB of code (D146) and 40 KB of data and styles (D144). |

## For the orchestrator

You keep the whole in view for fourteen phases. You start the agents, judge what they deliver, bring it to GitHub and to the live app, and keep the plan true. You write no app code: your conversation has to last to the end, and nobody judges their own work well. A correction of a few lines, such as a wrong word in the plan, you make yourself.

### Five rules

1. **One builder at a time.** Every phase builds on the one before it, in this same checkout. While an agent builds, you change nothing here. A reviewer reads only when no builder is at work.
2. **Git and the plan are the memory.** What stands only in a conversation is lost. The Status column and the Handover of `docs/build-plan-m2.md` are true at every commit you make.
3. **Evidence before "done".** You run the tests, read the tests that changed and look at the pictures yourself. A report is a claim.
4. **Keep your conversation small.** Read an agent's last message, not its history. Read diffs, not whole files. Cut long output.
5. **The same agents throughout:** Opus 5.6 at effort `max`, for building and for reviewing. When that is not available, say so and wait. No other model, no lower effort.

### Where am I

At the start, after a summary, and whenever you wake and are not sure:

1. Read the Status column and the Handover of `docs/build-plan-m2.md`.
2. `git status --short`, `git branch --show-current`, `git log --oneline -8`, and the pull request of this branch.
3. See whether an agent of yours is still at work (`t3_thread_list` with `includeSubagents`). If so, end your turn: T3 wakes you when it is done.
4. Otherwise go on with the first step below that is not finished for the phase in hand.

### Once, before phase 1

- Copy the check scripts into `.scratch/` of this checkout. Your first message says where they are; their README says how to call them and what they gave on M1.
- Run `npm test`, and call `orchestrator_capabilities` once.

### A phase, from start to finish

**1. The ground.** You stand on the branch the plan names; a new one starts from `origin/main`. The tree is clean and `npm test` passes. Note the commit: it is the base of the phase.

**2. Start the agent** with `delegate_task`:

```json
{
  "title": "M2 · 2a · Version 2 of the document",
  "role": "implementation",
  "mode": "async",
  "isolation": "shared",
  "target": { "providerInstanceId": "claudeAgent", "model": "claude-opus-5-6", "options": { "effort": "max" } },
  "task": "<the brief>"
}
```

The brief is short, because the knowledge is in the files:

```text
You build phase <2a>, <Version 2 of the document>, of M2 of Ringcreator: the whole phase, alone, in this checkout, on the branch <m2-document>. It starts from commit <sha>.

Why it matters: <one or two sentences: what a couple or a goldsmith has once it is there>.

Read docs/orchestrator-m2.md first, the parts "What changes in the owner's prompt" and "For a phase agent". It says what else to read, how to work and how to end.

What the files do not say: <an answer of the owner, the live address, what a review found, what the last phase left behind; or "nothing">.
```

**3. Wait.** Do what `next` in the tool's answer says, and end your turn. T3 wakes you. Do not poll, sleep or set a timer.

**4. The gate.** The agent says that it is done. Check that, against the base of the phase:

- *Whole and clean.* `git status --short` is empty, `git log --oneline <base>..HEAD` reads as the phase, and no message carries AI attribution.
- *Guarded files.* `git diff --name-only <base>..HEAD -- docs/brief.md docs/design docs/build-prompt-m2.md test/architecture.test.js test/math.test.js test/golden tools/check-push.mjs tools/guard-brief.mjs .github .claude` gives nothing, except `test/golden/` in 2b and 7a. There, see that only the entries of the plan changed.
- *The address.* `git log -p <base>..HEAD` has the address of the live app in no commit at all: everything you push is public, also what a later commit takes out again. A link copied from the app starts with it. A commit that has it, and is not pushed yet, is made again without it.
- *The tests.* `npm test` passes, run by you. Read `git diff <base>..HEAD -- test/`. An expectation that was changed or removed has its reason from the design document in the commit message. Hold the numbers in the new tests against the tables and formulas of the design document. Then change one number in the new code, see a test fail, and put it back.
- *The screens.* Open the agent's pictures and take one or two yourself (the `verify` skill says how). Compare them with the mockups in the notes of the phase.
- *The size.* `node .scratch/8b/weigh.mjs` stays within 270 KB of code and 40 KB of data and styles (Brotli; D144, D146).
- *The plan.* The Handover and the lists say what is really there.

What does not pass goes back to the same agent with `t3_thread_send`: what you saw, the command with its output, and what you expect.

**5. Fresh eyes,** where the plan names a check. A new agent with the same target and `role` "review", which changes nothing:

- *The bug hunt after 2a.* "Run the `code-review` skill at `high` on the cleaner and the upgrade step: what changed since `<base>` in `<files>`. They read input from a stranger."
- *The spec-check after 2b, after 7b and in 8b.* "Read `.claude/agents/spec-check.md` and work as it says", with the sections of the design document and the files built from them.

Hold every finding against the design document yourself. The real ones go back to the agent that built the part, and you run the gate again on the repair. There is no second review on top of the first.

**6. Close the phase.** Set its Status to "done" with the date, and that of the next phase to "next". Commit. Then push, once the owner has cleared it ("Before the first push of a branch"): `git push -u origin <branch>` in the shell, as a command of its own, so that the push check runs. With the first push of a branch, open a draft pull request into `main` (`pull_request_create`), in plain words like a commit message: what changed and why, no AI attribution. Wait for the tests on GitHub with `watch_pull_request`, until "checks". When they fail, you are back at the gate.

**7. Go live,** where the plan says so: see "Going live".

**8. Tell the owner, and start the next phase in the same turn.** A few lines, without asking whether to go on:

```text
**2a is done:** <what a couple or a goldsmith notices, in one sentence>.
Tests: `npm test`, 702 pass, 0 fail. Live: not yet, together with 2b. Size: 190 of 270 KB, 30 of 40 KB.
Open questions: none.
Now: 2b, in <the link of its thread>.
```

### Before the first push of a branch

By its documentation Cloudflare deploys `main` only. With its preview builds on, it also builds every other branch, and writes a link to that build in a comment on the pull request. That link holds the address of the live app, and the repository is public.

The owner has switched them off ("it no longer builds preview branches", 22 December 2026), and the first push of `m2-document` got no check from Cloudflare. What follows was the rule until then. When a branch does get a check from Cloudflare, it holds again.

- **Push no branch and open no pull request before the owner has said that preview builds are off.** The setting is "Enable Preview Builds", in the Cloudflare dashboard under Workers & Pages, ringcreator, Settings, Build, Branch control. Write the answer in the Handover.
- Until then the work stays on this machine and the build goes on: a phase closes with its commit, and every message to the owner names this open point. Only going live after 2b needs the answer. If it is not there by then, start the next branch from the last commit of this one.
- After the first push, and before you open the pull request, see whether that commit got a check from Cloudflare. If it did, preview builds are on after all: open no pull request, push nothing more, and tell the owner.
- See then too whether the live app still serves the files of `main` (`library/sizes.json` tells). If not, bring `main` back to the site by merging a pull request, however small, because GitHub takes no direct push any more (D200), and tell the owner. A half-built version 2 would rewrite the designs people have saved.

### Going live

1. `git fetch origin`. When `origin/main` has moved, merge it into the branch and run the tests.
2. On the commit that goes live: `npm test`, all pictures of the `verify` skill, and the scripts in `.scratch/` that touch what changed. Look at the pictures.
3. The checks `tests` and `guide gate` are green on GitHub for that same commit, and the newest `main` is in it: GitHub merges nothing else (D200). Then take the pull request out of draft and merge it (`pull_request_merge`, method `merge`, with `expectedHeadSha`).
4. Wait for the check "Workers Builds: ringcreator" on the merge commit, with one command in the background and ten minutes at the most.
5. Open the live app with a script on `tools/chrome.mjs`: it starts without a problem and shows what the phase added. After 2b, open every link of `test/fixtures/v1/` there, and see the same rings as in version 1.
6. Start the next branch: `git switch -c <name> origin/main`.

Once version 2 is live there is no way back to version 1: it cannot read the designs that were saved since. A fault is repaired forward.

**A fault in the live app** is repaired on `main` by itself: an agent in a checkout of its own (`isolation: "worktree"`), which starts with `git switch -c fix/<name> origin/main`, and a pull request of its own. Afterwards merge `origin/main` into the branch in hand. No rebase, no force push.

### Questions

Only the three reasons of point 11 of the prompt stop a phase. Anything else you or the agent decide, write down in the plan, and go on.

- Bring the question to the owner in the format of point 11, from the first free number, with your recommendation. Put every question that is still open in that same message. A question the owner skips stays open.
- Meanwhile go on with every phase that does not build on the answer. Until there is one, the design document counts as it is written. A part that cannot be built as written is left out, never built in another way.
- The answer becomes a decision in the design document, from the first free number. You write it there: the answer is the owner's yes for that guarded file.
- Never answer for the owner. When an agent waits for an approval, tell the owner which thread it is.

### When something goes wrong

| What | Do |
|---|---|
| An agent stops before its phase is done, without a question | `t3_thread_send`: carry on until the phase is done, or put the question in the report. Twice at the most; then a new agent, with the brief and what is there already. |
| A usage limit, or Opus 5.6 is not available | Say so in one line and end your turn. When you are woken: "Where am I". |
| An agent left uncommitted changes behind | Look at them and throw nothing away. A new agent gets them as they are, with what you know about them. |
| The same thing fails three times | Stop and ask the owner: what was tried, and what came out. |
| The branch cannot be repaired | `git revert`, or a new branch from the last good commit. Never reset or overwrite what was pushed. |
| A hash moved that should not move | The code is wrong, not the hash. |
| Tests pass here and fail on GitHub | The core gives the same bytes in every engine: look first for maths that does not come from `core/math.js`. |

### What you leave alone

- The owner's own checkout, and every worktree and branch that is not yours (`t3/…`, `m2-research`). Reading there is fine.
- The guarded files of the gate, the settings of GitHub and Cloudflare, and deploying from this machine.
- The address of the live app never goes into the repository, a commit or a pull request: the repository is public.
- M3.

### The end

Phase 8b ends with everything point 12 of the prompt asks for. Hold that list against what is there. Then show it to the owner in one message, with the pictures, what to measure on the Pixel 6, what to try on paper and in plastic, and every open question. Wait for the approval.

## For a phase agent

You build one phase, whole and alone, and start no sub-agents. The orchestrator judges the result. The owner does not read along, so a question goes in your report.

**Read, in this order:**

1. `docs/build-prompt-m2.md`, the owner's prompt, with the changes above.
2. `docs/build-plan-m2.md`: the row of your phase, its notes, and the Handover.
3. `docs/design/ux-and-architecture.md`, all of it. The notes name the sections your phase is built from.
4. `docs/build-plan.md`, the Handover: how M1 is put together, and what was learned.
5. The mockup pictures in your notes. `docs/brief.md` and `docs/research/` when you need a decision, a fact or a source.

**Start.** `git status --short` is empty, you are on the branch of your brief, and `npm test` passes. If not, report that and stop.

**While you build:**

- `core/` is built test-first, with expected values from the design document or from a calculation written out in the test (point 5 of the prompt). Keep the output of the failing run for your report.
- The design document counts to the letter: numbers, names, sentences. What it leaves open, you decide and write under "Differs from the design document". What cannot be built as written, you leave out and ask, in the format of point 11. Do not build something else in its place.
- Commit often on this branch, each commit whole, with green tests and a plain message. No AI attribution. Do not push, merge, open a pull request, switch branches or deploy.
- These files stay as they are: `docs/brief.md`, the design document, `docs/build-prompt-m2.md`, `test/architecture.test.js`, `test/math.test.js`, `test/golden/`, `tools/check-push.mjs`, `tools/guard-brief.mjs`, `.github/`, `.claude/`. Only 2b and 7a write in `test/golden/`: what their notes say and nothing else.
- Run the `verify` skill before every commit that changes the app, open the pictures, and compare them with the mockups. When a check in `.scratch/` fails because the app changed on purpose, bring the check up to date. Any other failure is a fault.
- Keep commands short. Run slow checks in parts side by side, six browsers at the most, and let a script of your own finish in about a minute. A check that fails while the machine is busy is run once more by itself before you believe it.
- The owner uses this computer for other work too. Stop every server and browser you started, and only those. Measure speed when it is quiet; when it was not, say so beside the figure.
- After a summary of your conversation, read your notes, the Handover and the sections you are working from again. A summary keeps the outline and loses the numbers.

**End, in this order:**

1. `npm test`, and `node .scratch/8b/weigh.mjs` for the size of the download.
2. `docs/build-plan-m2.md`: rewrite the Handover (what is there, how it is put together, what the next phase has to know, what to watch out for) and bring the lists for the review up to date. The Status column is the orchestrator's.
3. Commit. `git status --short` is empty.
4. Report in your last message, in at most 40 lines:
   - the commits;
   - the test command and the last lines of its output; for `core/` also the failing run from before the code;
   - the pictures you looked at, with their paths, and what they show;
   - the size of the download;
   - where you differ from the design document, and what can be read in two ways;
   - questions in the format of point 11, or "no questions";
   - what is not done, and why.
