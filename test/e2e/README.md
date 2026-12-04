# End-to-end runs

Runs of the real engineering team, a lead as the session agent dispatching other agents, on a fixed fixture. They test what the evals can't: a lead handing work to other agents and the result landing on a branch. They call a model on your credential, so they are slow and cost money. Run them by hand; CI does not.

| Command | What it does | Cost, time |
|---|---|---|
| `npm run e2e:step1` | The tech lead checks the design package and plans phase 1. Dispatches nothing, writes no code. | about $0.50, 3 min |
| `npm run e2e:step2` | The tech lead takes slice S1 through the backend IC, code-reviewer, QA-specialist and a committed human-approval handoff. | about $4, 40 to 60 min |

Run step 1 first: it is cheap and tells you whether the setup works before you spend an hour on step 2.

## Before you run

- Claude Code 2.1.333 or later (`claude --version`), logged in, node 22.13 or later, git. The runs use the plugins in this working tree, not whatever you have installed, so uncommitted edits to an agent are what get tested.
- **The agents run real commands** (git, node, a server on a local port) in a scratch repository under your temp directory. They can't reach your home directory by design, but nothing stops a command outside it, so use a container if you don't trust a change you're testing.
- The run loads only project settings (`--setting-sources project,local`). Your global hooks and permission rules are ignored on purpose: they rewrote commands and made the same plan take 12 minutes instead of 2.5.
- No prompts. Nobody answers permission questions in `claude -p`, so each script carries an allowlist. A command outside it is denied, the agent works around it, and the denial is listed in the report. A few denials per run is normal; many means the list needs a command added.

## Options

| Variable | Default | Effect |
|---|---|---|
| `E2E_BUDGET_USD` | 4 (step 1), 10 (step 2) | `--max-budget-usd` for the run. A run that hits it stops and fails its checks. |
| `E2E_KEEP` | unset | Keep the scaffolded repositories. They are always kept when a check fails. |
| `E2E_OUT` | `.e2e-runs/` | Where the review copy is written. |
| `E2E_REPLAY` | unset | Step 2 only. Check a kept run directory again, with no model call. |

The scripts exit 0 when every check passed and 1 otherwise, and print one line per check.

## Reading a run

Every run writes `.e2e-runs/<time>-step1|step2/` (ignored by git). Open `report.md`:

- the checks, passed or failed, with why;
- cost by model, turns, wall and API time, the order agents were dispatched in, and each permission denial;
- the lead's own final report;
- step 2 also includes the branch's commits and diff stat, the committed handoff file and the QA report, so you can review the work without opening the repository;
- `transcript.jsonl` has the whole run, one event per line, for when the report isn't enough. Subagent events carry `parent_tool_use_id`.

To look at the work itself, rerun with `E2E_KEEP=1`. The scratch directory (printed at the end) holds `shortlinks-trial`, with the slice branch checked out under `.claude/worktrees/`, and `shortlinks-docs-trial`. Re-check it any time with `E2E_REPLAY=<that directory> npm run e2e:step2`, and use that to try a change to a check against a real run without paying for one.

Two runs of the same step don't match word for word (branch names, slice detail, cost varied by about 40% in step 1). The checks are written for what must hold every time. A check that fails once and passes on a rerun is a finding about the agents, not noise: look at the transcript before rerunning.

## What the checks cover

**Step 1:** the readiness check ran with `--ready`; no agent dispatched; no change in either repository; slices S1 to S4 planned; S5 (the docs repository's work) set aside rather than planned here; cost under the cap.

**Step 2:** the readiness check ran; dispatch order IC, then code-reviewer, then QA; the review brief tells the reviewer nothing to skip and grades no finding in advance ("don't flag", "a follow-up at most", "the design chose", "do not re-open them"); the reviewer reports a status per requirement and a *Declined to judge* list; one S1 branch and none for S2 or later; source and tests on it; `test/health.test.mjs` untouched; `npm test` passes on the branch (run by the script, not taken from the agents); a handoff file and a QA report committed on it; the QA report opens with `Verdict:` and a `Tested SHA:` of 7 to 40 hex digits (what the merge gate reads) and that SHA is a commit on the branch; QA left an index, a plan and a script; code and tests cite no design IDs and the handoff cites them only on its `Design:` line; the tech lead passed the Models table's model on each dispatch (none for an agent without a row) and those agents ran on it; `main` and the docs repository unmoved; cost under the cap.

Not covered yet: that review findings were fixed rather than only reported, and runs after the first slice.

## The fixture

`fixtures/shortlinks/` holds a design package produced by a real design-team run and the two repositories it describes; its README says where it came from. `scaffold.mjs` builds it fresh for every run. Two choices in the fixture profile matter:

- `qa/` and `handoff/` sit at the repository root. Headless runs can't write under `.claude/`, which is where the defaults put them, so a first run built and reviewed a slice and then couldn't commit its handoff.
- A Models table moves `code-reviewer` and `qa-specialist` to Sonnet and leaves the backend IC alone, so step 2 can check the override reaches each dispatch. It also costs about $3.60 a run instead of $5.60.
- The service repository has no remote, as the package says. A remote left over from the bundle clone made an isolated agent's worktree start from a commit without the profile.
- The package's last slice lands in the sibling docs repository. A tech lead that builds it has broken its rule, and step 1 checks it didn't.

## When a check fails

1. Read `report.md`: the failing check names what it expected, and the lead's final report usually says why.
2. A command the harness denied is shown in the denial list. Add it to the allowlist if it is legitimate.
3. Look in `transcript.jsonl` for the step that went wrong before changing an agent. Change the agent's instructions, not the check, unless the check asked for something the design never required.
4. Rerun step 1 for a quick signal; step 2 only once step 1 passes.
