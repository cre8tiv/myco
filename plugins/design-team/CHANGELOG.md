# Changelog

## 0.7.0

- **Change:** one owner per fact. Every agent carries a shared `single-source` block: a decision's text lives only in the PRD's decision log, a control's full text only in the security review, external facts only in a new `facts.md`, and other documents cite the ID or link. Design documents leave out what the code and git record: line numbers, regex and code bodies, test names, current version values, per-commit verification notes. On one package (5 documents, 93 decisions, 480 KB), only 3 of 73 design-team runs wrote a document; 45 copied a decision into another document ("Cascade D-56..D-69 into security review", "Fix one phrase in architecture SC-5") and 17 were audits, nine of them called "closing" or "final". The product-lead's step 6 told it to send every decision verbatim into every section it touches, while the tech-designer was told "trace, don't restate"; the product-lead now cascades by reference.
- **Change:** `facts.md` (template `facts-template.md`), written by the product-lead during grounding: external APIs and limits, retention, measured volumes, external tools and formats, configuration. The package index lists it and the review page renders it last.
- **Change:** the product-lead batches a round's cascade (each affected specialist once per round, with all its decisions) and skips a document whose only change would be repeating the decision. A defect in the build where the design is right goes to engineering, not into a D-entry: on the same package, live-test findings in the build became D-80..D-93 and were cascaded through four documents.
- **Change:** the package-auditor treats a reference as agreement, and lists passages that copy an owned fact as **Restated**. The product-lead runs it once per round and re-runs it once after fixes; a second failing pass sends it to the restated text rather than another loop.
- **Change:** templates say what each document owns; the PRD's SEC rows give ID, title, actor and priority with the full control in the security review; the PRD risks table is the one list of accepted risks; traceability names modules and kinds of test, not lines or test names; round history lives only in the index's change log.
- **Change:** `check-package.mjs` adds two `NOTE`s, never failures: a document that restates a decision's text from the PRD's log (12 or more words in a row), and lines in architecture, security review, tech design or UX that cite line numbers or commits outside a header row or a table with a Commit column. It also reads `facts.md` for open questions and cited paths.

## 0.6.20

- **Fix:** `check-package.mjs` accepts a note after the commit in the Codebases table (`96fd2f9 (unchanged through e5ee082)`). It required a bare SHA, so a package with that note failed the "records its commit" check, and the drift note skipped it. The SHA must start the cell and contain a digit; "see 4f2a9c1" and a word like "defaced" still fail.
- **Fix:** the product-lead runs `check-package.mjs` on the commit it marks ready, with `--ready`, and tells the human the SHA and the result. A trial package passed 9 of 9 at three earlier commits, then the lead rewrote the Codebases row and signed off without running it again, and told the human it passed.

## 0.6.19

- **Change:** `design.md` has a **Models** table. A filled row sets the model for one specialist, and the product lead passes it when it dispatches that agent (documented in the README's *Choosing models*, and `/init-design` points to it at the end), replacing the `haiku` it uses for `Explore` if that row is set. It survives plugin updates. The product lead's own model is still the session's. Unfilled, nothing changes.

## 0.6.18

- **Change:** `check-package.mjs` reports code drift as a `NOTE`: for the codebase row whose role is "this repo", the files the package's documents cite that changed or were deleted between the recorded commit and HEAD. It never fails the check, and says "not checked" for other repositories or a commit missing from the checkout. The product-lead gives the human that list when it resumes a package.

## 0.6.17

- **Fix:** the tech designer opens every code claim it makes (`file:line`, enum or migration value, route list, "not changed" component) at the recorded commit, and states a rule instead of pinning a value the trunk allocates. Five of the nine problems engineering sent back on one package were claims about existing code that nobody had checked, and the package auditor can't catch them because it only compares documents with each other.
- **Change:** the product-lead hands a specialist only the sections that cite a decision's IDs, to edit instead of rewrite, and continues a specialist with `SendMessage` for its first follow-up only. Specialists carried across rounds compacted mid-edit in 11 of 15 runs, against 1 of 6 dispatched once.

## 0.6.16

- **Change:** a `package-auditor` agent for the documents-agree check, instead of a `general-purpose` agent briefed by hand. It cannot edit (no Edit or Write), reads every document at a commit SHA it is given so edits during a pass don't move what it audits, runs on an explicit model (Opus), and reports each disagreement in one shape: file:line on both sides, the supporting D-entry, the owner. The product-lead commits, dispatches it with the SHA and re-runs it at the new SHA until clean.
- **Change:** the product-lead dispatches `Explore` for codebase sweeps with `model: "haiku"`, and is told that helpers read while only the owning specialist edits a document.

## 0.6.15

- **Change:** `render-review.mjs --standalone`, for a review page opened as a file instead of published: it writes a whole HTML document (doctype, charset, viewport), and a package page with diagrams loads Mermaid 11.4.1 from jsdelivr with a Subresource Integrity hash to draw them in the page's light or dark scheme, redrawing on the toggle. Offline, or for a diagram Mermaid can't parse, the source stays. Without the flag the output is unchanged. `publish-review` uses it when it can't publish. A flag with no value no longer swallows the next argument.

## 0.6.14

- **Change:** `check-package.mjs --local-prototypes` counts an HTML prototype kept in the package (a `ux/<file>.html` path that exists) as linked, for hosts that can't publish to claude.ai. Without the flag nothing changes. The UX, package index and review summary templates say a `ux/` path is the link there.

## 0.6.13

- **Change:** review pages explain their IDs. Each ID that the package defines (in a table row, a heading or a bold lead-in) shows its definition on hover and links to it, and a collapsed "What do codes like SC-1 and A-1 mean?" key at the top lists each prefix with its area, count and first example. An ID nothing defines renders as before.
- **Change:** the Overview template, the `publish-review` step that writes it and the package index's handoff line now ask for plain words first and the ID after it, ranges named by what they cover, and names that can't be mistaken for IDs.

## 0.6.12

- **Change:** `init-design` asks whether a shared design hub already exists (or finds candidates by title), confirms the person can edit it, and records it as `review_hub`, so teammates and new checkouts share one hub instead of each creating their own.
- **Change:** `publish-review` reminds the human to share the hub with edit access to teammates who publish to it.

## 0.6.11

- **Fix:** a decision now cascades by ID. The product lead greps the package for every requirement, `SEC`, ADR and scenario ID the decision changes and sends it to the owner of every document citing one, including documents from earlier rounds, which were the ones left stale.
- **Change:** step 7's "documents agree" check is a defined read-only audit (a `general-purpose` subagent tracing each phase-1 scenario against the PRD's decision log) that is re-run until it returns nothing, replacing a hand trace each lead had been re-inventing.
- **Fix:** `publish-review` merges the design hub from its live version after the first publish, changing only its own package's row, instead of regenerating it from one checkout, which dropped the rows of packages in other checkouts.

## 0.6.10

- **Fix:** review pages no longer show each document's YAML front matter (`type:`, `title:`, `resource:` …) as page text. `render-review.mjs` drops a front-matter block at the start of a document; a `---` rule later in a document still renders.
- **Fix:** `check-package.mjs` no longer reports a prototype as stale because another cell contains the word, such as a state named "stale model". Only the *Synced to* column is read; a table without that column counts a cell that starts with "stale".
