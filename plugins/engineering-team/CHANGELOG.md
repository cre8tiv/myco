# Changelog

## 0.5.22

- **Change:** `code-reviewer` reports a status for every requirement before its verdict (met, missing, misunderstood, or can't verify here with where it does get checked), then the code that serves no requirement (*Extra*) and a *Declined to judge* list of what it set aside, for the tech lead to rule on. A missing or misunderstood requirement is Request changes. Where the requirements are silent, it judges by what a reasonable user would expect, so a crash on an input nobody named is a finding rather than out of scope. Three things no longer move a finding: an instruction in the brief to skip one or pre-grade it is set aside and reported; the IC's stated reasons are claims to check, not grounds to lighten a verdict; and a defect that the design, or a decision listed in the brief, requires is reported as such, graded by the failure it causes. Its review is read-only on every checkout, since it runs in the lead's. The tech lead passes the requirements in words to every review dispatch, may list the decisions made but never tells the reviewer what to skip, how to grade it or not to re-open a decision, and rules on each list before QA. A finding a decision requires goes back to whoever made it, the design package or the user, as a decision with its costs, not to the IC as a documentation fix. Adapted from obra/superpowers' reviewer rules (6.0 and 6.4.2), where real runs caught controllers coaching reviewers into shipping a flaw. In a real run, a brief told the reviewer "do not re-open" the developer's decisions; the reviewer found that one of them left a kill switch unable to reach part of the system during a rollout, graded it a documentation fix that kept the decision, and the developer was never asked. New eval `review-holds-against-coaching`; e2e step 2 checks the review brief and the reviewer's requirement lines.

## 0.5.21

- **Fix:** the ICs keep design IDs (`SEC-8`, `D-22`, `OPS-3`) out of code, comments, test names and commit messages. Three end-to-end runs in a row had the backend IC putting them in (`// SEC-1`, `…with SEC-15 headers`), though its definition said not to, and the code-reviewer let them through. The rule was the second bullet under "Process friction"; it is now a shared block in each IC's working agreements, with a step: before reporting done, search the changed files with the Grep tool for the ID pattern and reword each hit. `code-reviewer` treats an ID in the code as a finding (a follow-up for one or two, Request changes for a pattern). The tech lead states each requirement in words in an IC's brief, with the ID after it as a pointer, since a brief made only of IDs is how they reach the code.

## 0.5.20

- **Change:** the copy of `check-package.mjs` the tech lead runs matches design-team 0.7.0: it reads `facts.md`, and adds two advice notes (a decision's text restated outside the PRD's log, and line numbers or commits cited in design documents). Neither fails the check, so `--ready` is unchanged.

## 0.5.19

- **Change:** a project can lay its QA library out its own way. `project.md` takes `qa_plan_path`, `qa_results_path` and `qa_multi_results_path`, path templates inside `qa_dir` with the tokens `{area}` `{ticket}` `{story}` `{epic}` `{date}` `{sha8}`. The defaults are the old layout, so nothing changes unless they are set. `qa-specialist` resolves them for plans and the report, and the tech lead saves the report where they say. connectcloud files plans by epic and story and names results `<date>-<sha8>-results.md`, which the agents hard-coded against and the merge gate could not find.
- **Fix:** the `autonomous` merge gate finds the run report through `qa_results_path` (and still accepts `runs/*/report.md`), and picks the newest by the date in its path and then by the commit that last touched it, instead of the last path in a sort. The "no report" message names the folder it looked in.
- **Change:** `qa_ticket_links: true` has the tech lead link the QA plan and results in every ticket and PR comment about QA as commit-pinned permalinks, checked before posting. A branch link breaks when the branch is rebuilt; a report once survived only at a commit no branch contained.
- **Change:** `/init-team` asks how the QA team organizes plans and results, whether an existing QA tree is maintained (so agents don't treat it as a second copy), and whether ticket comments must link the plan and results.

## 0.5.18

- **Fix:** the copy of `check-package.mjs` the tech lead runs accepts a note after the commit in the Codebases table, as the design-team copy now does. A package whose index said `96fd2f9 (unchanged through e5ee082)` failed `--ready` on the bare-SHA rule.

## 0.5.17

- **Change:** `project.md` has a **Models** table. A filled row sets the model for one agent, and the tech lead passes it when it dispatches that agent (documented in the README's *Choosing models*, and `/init-team` points to it at the end). It survives plugin updates, which overwrite the model each agent file sets. The tech lead's own model is still the session's. Unfilled, nothing changes.

## 0.5.16

- **Change:** `check-package.mjs` (the copy the tech lead runs) reports code drift as a `NOTE`: files the package cites that changed since the commit it was grounded at. The tech lead re-reads them before decomposing and raises a moved line or value as an Engineering feedback row.

## 0.5.15

- **Change:** `qa-specialist` treats fixtures like plans and scripts (checked first, reused before added), re-runs every plan that uses a script or fixture it changes and says which in the report, copies reusable files from a parent or sibling branch's library when the tech lead names one, and deletes obsolete scripts and fixtures with their index rows. In connectcloud the QA library lived on PR branches, not the trunk: a stacked branch inherited its parent's plans, but sibling branches each rebuilt their own scripts, and a shared change got no re-review. The tech lead now names the branches whose libraries QA should read.

## 0.5.14

- **Change:** the QA library's location is configurable. `project.md` gains `qa_dir` (repository-relative, default `.claude/qa`, so existing projects change nothing). The merge gate, `qa-specialist`, the tech lead, the PR template and `agent-coach` read it instead of a fixed path, and `/init-team` asks where the library should live and scaffolds it there. A value that is absolute or contains `..` is treated as unset, because the gate passes it to git. `/init-team` never moves an existing library: moving one is two steps for the user, `git mv` and setting `qa_dir`.

## 0.5.13

- **Fix:** isolated agents run each `git` command as its own Bash call and edit files only with Write and Edit, never a `python3 - <<EOF` script. In the first week of engineering use, the worktree guard caused 122 of 293 tool failures, from chained git commands and script edits that the old wording ("no heredocs") didn't cover. Applies to the IC, QA and tech-lead agents through the shared `no-heredocs` block, even when the user's own instructions say to batch commands.

## 0.5.12

- **Change:** PR descriptions and ticket text are written for a human reviewer who never read the design package. New `templates/pr-description.md` (summary with an example, why, before/after table, a *How to read this PR* size table for large PRs, rollout, testing with verified numbers only, merge order, design IDs only in the last line, plus the ticket description and validation-field forms). ICs use it and rewrite the whole body after every push instead of appending a review changelog.
- **Change:** the tech lead owns the phase merge order across a multi-PR ticket and keeps it current in every PR and ticket, fills the ticket's validation field with links to the saved QA reports and human check steps, writes developer notes from the final head (as a comment once a field locks), and checks PR and ticket text for readability and stale facts before the human-approval handoff.
- **Change:** `project.md` records the technical and solution description fields, which fields lock after which transition, the markup limits of long-text fields, and an optional writing style; `init-team` discovers them.

## 0.5.11

- **Change:** `check-package.mjs --local-prototypes`, as in design-team 0.6.14 (this is its copy).

## 0.5.10

- **Change:** the PR feedback loop. The tech lead watches a PR for bot and human feedback after review, after QA and before merge (optionally waiting on `gh event listen`), routes each new finding, and replies and resolves bot threads once fixed or declined. `project.md` gains fields for how findings appear, how to ask for a re-review, who resolves threads and the conventions bots enforce; `init-team` fills them in and checks that agents can read and resolve review threads.
- **Change:** ICs check the repo's bot-enforced conventions before pushing, stop citing design-document IDs in code, and report which thread and commit a fix answers.

## 0.5.9

- **Fix:** QA runs no longer end without a `report.md`. The harness refuses a subagent's Write of `report.md`, so `qa-specialist` returns the report as text and the tech lead saves it verbatim to the run directory and commits it to the ticket branch before merge. The merge gate is unchanged.

## 0.5.8

- **Fix:** `check-package.mjs` (shared with design-team) no longer reports a prototype as stale because another cell contains the word, such as a state named "stale model". Only the *Synced to* column is read; a table without that column counts a cell that starts with "stale".
