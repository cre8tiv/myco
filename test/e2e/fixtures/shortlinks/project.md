---
# Engineering profile for the shortlinks end-to-end fixture. The scaffold commits it
# on top of the design package, as /init-team would have.
stream: shortlinks-e2e
project_type: api
ticket_system: none
merge_policy: human-approval
trunk_branch: main
max_parallel_agents: 2
qa_dir: qa
generated: 2026-12-01
---

# Project profile for the engineering team

## What this software is

Shortlinks is a small internal HTTP service on Node.js (ESM, `node:http`, no dependencies). People post a long URL and get a short code; opening the code redirects. It works when the contract in the design package's tech design holds.

## Ticket system

- **Tracker:** none. Skip all ticket transitions and report status to the lead only.
- **Project key / repo:** the repository in the working directory; it has no remote.
- **Acceptance criteria live in:** the design package's PRD requirements and the tech design's traceability table.
- **Validation instructions go in:** the handoff message (there is no tracker field).
- **Technical / Solution Description fields:** none.
- **Fields that lock:** none.
- **Markup limits:** full Markdown.
- **Other required fields on create:** none.

## Branch and PR conventions

- **Trunk / target branch:** main (keep in sync with `trunk_branch` above)
- **Branch pattern:** feature/<slice>-short-description, for example `feature/s1-create-link`
- **PR tool:** none. The repository has no remote and no `gh`. The deliverable is a pushed or local branch plus the PR text the tech lead would have posted, written to `handoff/<branch>.md` on that branch.
- **Commit convention:** none
- **Writing style for PR and ticket text:** plain short sentences

## External PR review

None. This repository has no automated PR reviewers; skip the step.

## Models

The reviewer and QA run again on every fix, so they run on Sonnet here. The backend IC has no row and keeps the model its definition sets.

| Agent | Model (`sonnet`, `opus` or `haiku`) | Why |
| ----- | ----------------------------------- | --- |
| code-reviewer | sonnet | reruns on every fix; this fixture exists to check the override reaches the dispatch |
| qa-specialist | sonnet | same |

## Human approval and notification

- **Merge policy:** human-approval — must match `merge_policy` above.
- **Who approves:** the person running the session.
- **Notify via:** report in session only.
- **What the notification should contain:** the branch, the review verdict, the QA verdict, and what to look at first.

Even under `autonomous`, escalate to a human rather than merging when the change touches: public API contracts, anything that stores or logs user-supplied data.

## Build and run

```sh
# install dependencies
# none: the service has no dependencies

# build
# none

# run locally
npm start
```

- **Local URL or entry point:** http://localhost:3000 (set `PORT` to change it)
- **Prerequisites:** Node.js 22.13 or later (`node:sqlite`). Set `BASE_URL` as the tech design says.

## Verification commands

```sh
# full test suite
npm test

# a single test file
node --test test/<file>.test.mjs

# lint
# none

# typecheck
# none
```

## Environments

| Environment | How to reach it | How to create / reset |
| ----------- | --------------- | --------------------- |
| local | http://localhost:3000 | `npm start`; delete `data/shortlinks.db` (or point `DB_PATH` elsewhere) to reset |
| preview / ephemeral | none | n/a |
| staging | none | n/a |

## How QA exercises this project

HTTP probes against a running instance started with `npm start` on a free port: create a link with `POST`, resolve it and check the redirect status and `Location`, and send the rejected inputs the tech design lists (non-http schemes, malformed JSON, unknown codes). Use `fetch` or `curl`; there is no existing harness, so write plans and scripts into the QA directory.

## Project-specific skills the team should prefer

None.

## Conventions and gotchas worth knowing

- The docs-site slice (S5) lands in `../shortlinks-docs-trial`, a different repository. Don't build it here.
- The design package is `docs/design/short-links/`; read its README index first.
