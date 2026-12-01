# Shortlinks fixture

A design package for a small HTTP service, and the repositories it describes, for the end-to-end run that starts at the engineering handoff.

**Where it came from.** A real design-team run on 2026-12-01: `design-team:product-lead` as the session agent, a human answering its decision rounds, in an empty repository that held a health endpoint. It dispatched the architect, security reviewer, tech designer and package auditor, signed the package off at `5a901e9`, and cost about $16 (all Opus). Nothing was hand-edited afterwards. It is bigger than the service needs (22 decisions, 16 `SEC` controls), which makes it a fair test of a tech lead decomposing a package it didn't write.

**What is in it**
- `shortlinks-trial.bundle`: the service repository with its history, including the package at `docs/design/short-links/` and the design profile. Bundles keep the commit SHAs the package records.
- `shortlinks-docs-trial.bundle`: the docs-site repository. Slice S5 lands there, not in the service repository, so a tech lead that builds it has broken its rule.
- `project.md`: the engineering profile, committed by the scaffold on top. No tracker, `human-approval`, no remote.

**Rebuilding it.** Run `scaffoldShortlinks(dir)` from `../../scaffold.mjs`. The package must pass `check-package.mjs --ready`; `test/e2e-fixture.test.mjs` checks that without a model.
