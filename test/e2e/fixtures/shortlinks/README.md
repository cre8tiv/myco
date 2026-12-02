# Shortlinks fixture

A design package for a small HTTP service, and the repositories it describes, for the end-to-end run that starts at the engineering handoff.

**Where it came from.** A real design-team run on 2026-12-01: `design-team:product-lead` as the session agent, a human answering its decision rounds, in an empty repository that held a health endpoint. It dispatched the architect, security reviewer, tech designer and package auditor, signed the package off at `5a901e9`, and cost about $16 (all Opus). Nothing was hand-edited afterwards. It is bigger than the service needs (22 decisions, 16 `SEC` controls), which makes it a fair test of a tech lead decomposing a package it didn't write.

**What is in it**
- `shortlinks-trial.bundle`: the service repository with its history, including the package at `docs/design/short-links/` and the design profile. Bundles keep the commit SHAs the package records.
- `shortlinks-docs-trial.bundle`: the docs-site repository. Slice S5 lands there, not in the service repository, so a tech lead that builds it has broken its rule.
- `project.md`: the engineering profile, committed by the scaffold on top. No tracker, `human-approval`, no remote.

**Rebuilding it.** Run `scaffoldShortlinks(dir)` from `../../scaffold.mjs`. The package must pass `check-package.mjs --ready`; `test/e2e-fixture.test.mjs` checks that without a model.

**Running the handoff check.** `npm run e2e:step1` runs the tech-lead against a fresh scaffold, planning only, and checks that it ran the readiness check, dispatched nothing, wrote no code, planned S1 to S4 and set S5 aside as the docs repository's work. It calls a model (about $0.70 per run, capped at `E2E_BUDGET_USD`, default 4), so it is not part of `npm test`. It loads only project settings so the caller's global hooks can't change the result; in a first run those hooks made the same plan take 12 minutes instead of 2.5.

**Why `qa/` and `handoff/` sit at the repository root.** Claude Code protects `.claude/` from writes in headless runs even when `Write` is allowed, and the profile's defaults put the QA library there. A first full run built, reviewed and QA'd slice S1 but could not commit its QA files or the handoff. The fixture profile therefore sets `qa_dir: qa` and writes handoffs to `handoff/<branch>.md`.

**Running a slice.** `npm run e2e:step2` has the tech-lead take slice S1 through the backend IC, code-reviewer, QA and a committed handoff, then checks the dispatch order, the slice branch (code, tests, handoff, QA report, `test/health.test.mjs` untouched), that `npm test` passes on it, that `main` and the docs repo didn't move, and the cost. It takes 40 to 60 minutes and about $4 (cap `E2E_BUDGET_USD`, default 10), and the agents run real commands, so use a container in CI. `E2E_REPLAY=<dir>` checks a kept run without calling a model.
