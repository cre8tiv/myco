# design-team

Takes an idea — or an existing PRD or spec — to a decided **design package**: PRD, architecture, security review, tech design, and UX where there's a user surface, ready to hand to an engineering team.

| Agent | Writes | Runs |
| ----- | ------ | ---- |
| `product-lead` | `README.md` (package index), `prd.md` | As the session agent. Owns the conversation and the decision loop. |
| `architect` | `architecture.md` | Dispatched by the lead once positioning and deployment are decided. |
| `ux-designer` | `ux.md`, prototypes under `ux/` | Dispatched when there's a user-facing surface; alongside the architect. |
| `security-reviewer` | `security-review.md` | Dispatched once the architecture exists. |
| `tech-designer` | `tech-design.md` | Dispatched once architecture and security review exist. |
| `package-auditor` | nothing: returns a report | Read-only. Dispatched with a commit SHA once the documents exist, to find where they disagree; re-run until clean. |

Plus one skill, `/init-design`, which profiles where this project's design work lives and goes.

Depends on [`team-ops`](../team-ops), installed automatically, which captures how the team works so `agent-coach` can analyze it alongside any other team.

## Set up

Just start the product lead (below). If the project has no design profile yet, it offers to run setup first, in the same session, and carries straight on afterwards. You can also run `/init-design` yourself at any time, from any session, to refresh the profile.

Setup runs once per project. It detects where design docs already live in the repo, which systems this session can reach (tracker, Confluence, Notion, Linear, Figma), and whether your account offers Claude Design for prototypes. It asks only what it can't infer — where packages are published, who signs off, which design files to use — verifies each destination and source with a read-only call, and writes `.claude/team/design.md`. It also records the documentation and knowledge sources the team should ground in — product docs, API references, knowledge bases, including connectors that exist but aren't authorized yet — in `.claude/team/knowledge.md`, shared with the engineering team. The same file lists the codebases the designs ground in when they aren't this repository: the system being changed, contracts it builds against, references to imitate. Commit both files.

Skipping it works: the product lead asks the minimum as it goes. But it asks again next time, and it won't know about your Confluence space or Figma file unless told.

When setup finishes it ends on one concrete next step — adopting the PRD you mentioned, say. Inside the product lead's session it asks whether to go ahead; from any other session it gives you the command and a first message to paste.

## Start a session

```sh
claude --agent design-team:product-lead
```

The product lead has to run as the session agent rather than being dispatched from another session, because the decision loop needs you in the conversation. It works out which of three situations it's in:

- **A new idea** — describe it.
- **An existing PRD, spec or design** — point it at the file path, link, or paste it. It fetches the whole document, records where it came from, maps it into the package without dropping anything (content that doesn't fit goes to an *Imported — unplaced* appendix for you to place), keeps existing requirement IDs and decisions, and makes the gaps — missing sections, untestable requirements, unresolved "TBD"s, unverified dependencies — your first round of questions. The original is left untouched; the package becomes the working copy and is published back at milestones.
- **A package in progress** — it reads the package, tells you where it stands, and continues from the next step.

## How it works

1. **Frame** — what the thing is, who has the problem, and its positioning. Who has it means named **actors** — people, AI agents and systems — with the context they act in, not a generic "user". Confirmed with you before going further.
2. **Ground** — searches the tracker, wiki, design files and code for what already exists, classifying each dependency as exists-public, exists-internal, planned, or missing, with sources.
3. **Recommend** — a position with named wrinkles, plus which documents this work needs. A small change gets a smaller package.
4. **Draft** — the PRD, with actors, key scenarios told from each actor's point of view, IDed and phased requirements that name their actor, and open questions phrased as decisions.
5. **Dispatch** — each specialist as soon as the questions that would change its output are decided. Independent specialists run in parallel.
6. **Decision loop** — questions from every document, merged into one list, put to you in rounds. Every decision is logged once, in the PRD; a reversed decision is superseded, never rewritten.
7. **Check** — traceability is verified across documents, and each phase-1 scenario is traced through every document to check they agree.
8. **Review and hand off** — the package is published as a readable review page; comments feed further decision rounds until it's signed off and marked **Ready for engineering**.

**Only the product lead talks to you.** Specialists write their document and return questions, missing requirements and consequential decisions to the lead, which puts them to you. You get one conversation and one decision log, not five.

## The package

```
<packages_dir>/<slug>/     (docs/design/ by default)
  README.md            index, readiness checklist, review rounds, engineering handoff
  review.md            the review page's Overview, written for people
  prd.md               actors, scenarios, requirements, phasing, decision log
  architecture.md      components, flows, Mermaid diagrams, ADRs
  security-review.md   threat model, SEC-n controls
  tech-design.md       contracts, data, rollout, test strategy, traceability
  ux.md                flows, surfaces, states, wireframes
  ux/                  prototypes
  facts.md             external facts: APIs, retention, volumes, external tools, config
```

**Each fact has one owner document.** The decision log in `prd.md` is the only place a decision's text is written; the security review holds each control's full text; `facts.md` holds what the team doesn't decide. Every other document cites the ID or links the heading. A later decision then changes one place, and the specialists' cascade edits what each document *specifies* instead of copying the decision into it. Line numbers, test names and per-commit verification notes stay in the code and git; `check-package.mjs` notes any it finds, and any decision text restated outside the log.

The markdown in the repo is the working source of truth. If `design.md` names a destination — Confluence, Notion, Linear — the product lead publishes there at the milestones it records, and checks the published copy for edits made there before overwriting it.

**IDs trace across documents.** Actors are `A-n` and key scenarios `SC-n`: UX flows, architecture sequence diagrams and the tech design's flows and tests each name the actor and scenario they serve, and the security review gives every actor an identity and permissions row. Naming the actor and their context — "a picker at shift start on a shared handheld", "the customer's AI agent" — is what makes a design possible to evaluate. PRD requirements carry area-prefixed IDs (`APR-3`) and name their actor. Security controls are `SEC-n`, and become PRD requirements so they're phased. The tech design's traceability table maps every P0/P1 requirement and every `SEC-n` control to where it's implemented and how it's verified. The readiness checklist is checked against those tables before handoff.

## Review pages

The package is written for engineering. For people, the product lead publishes it as a **review page**: a claude.ai artifact with an Overview written for readers who haven't opened the package (what it is, who it's for, the key scenarios, phase 1, the decisions worth challenging, and the specific questions it wants answered), followed by every document rendered faithfully from the markdown, Mermaid diagrams included. The page is generated by `scripts/render-review.mjs`, never written by hand, so reviewers comment on exactly what engineering will build from.

- **Comment on the page.** When you tell the product lead feedback is in, it reads every thread and sorts each into a decision, a correction, something already decided, or out of scope, then puts them to you as a decision round. A comment is a proposal: nothing changes until you decide it.
- **One link per package, for good.** Each round republishes to the same link, so a link shared early always shows the current design. Artifact links can't be named; titles follow `<product> <initiative> design` so pages are easy to recognize.
- **One link for the project.** The **design hub**, `<product> design packages`, lists every package with its status, owner and review link. Its link is recorded in `design.md`.
- **Replies in threads.** Use **Send to Claude** on a thread to let the product lead reply and resolve it. Threads not sent to Claude stay open, and the lead tells you which ones it addressed.
- **Private until shared.** Pages and the hub are private to whoever published them; share them from claude.ai.
- **Light or dark.** Pages follow the reader's system setting, and a toggle in the header switches between light and dark. The choice is remembered per page in that reader's browser. Mermaid diagrams are drawn by the artifact host and may keep the scheme they were first drawn in until the page reloads.
- **Opened as a file.** A page rendered with `--standalone` (when it isn't published) is a whole HTML document that loads one pinned, integrity-checked Mermaid build from jsdelivr to draw its diagrams. Opened offline, the diagrams show as their source.
- **Interactive sessions only.** Publishing needs the Artifact tool, which a headless `claude -p` run doesn't have; there the page is rendered to a file and left for you to publish.

Run `/publish-review` yourself to publish a draft early, to collect feedback, or to refresh the hub. `review_pages: none` in `design.md` turns review pages off.

## Prototypes

The ux-designer builds prototypes for surfaces where layout or interaction is the question, in the mode `design.md` records:

- **`claude-design`** — a Claude Design canvas of editable artboards, drafted with `/design` in your account's design system. Needs Claude Code v2.1.265+, a claude.ai login, and a one-time `/design consent`, which grants agents access to your Claude Design projects. The consent is tied to your claude.ai login rather than the project, so each teammate grants it once. `/init-design` checks all of this and asks you to consent if needed.
- **`html`** — self-contained HTML under `ux/`, opening straight from disk, with every state reachable. Published as a page when the Artifact tool is available.
- **`wireframes`** — text wireframes only.

`ux.md` always carries the flows, states table and text wireframes, whatever the mode — it's what engineering and QA read. When the ux-designer can't publish a prototype itself, the product lead publishes it from your session.

**Every prototype is linked from the package.** `ux.md`'s *Prototypes* table lists each canvas or page with its claude.ai link, the surfaces and states it shows, and the round it's synced to; each surface in the inventory links to its artboard. The primary prototype also goes in the package index's **Prototype** row, which the review page header and the design hub link to. When a decision changes a surface, the prototype is updated at the same link rather than recreated, so a canvas link shared early stays current. `check-package.mjs` fails a package with an unpublished or stale prototype, or whose index links a different prototype than `ux.md` names as primary, and `/publish-review` publishes any HTML prototype still sitting under `ux/` before the review page goes out.

Published prototypes are private until you share them, and sharing the review page doesn't share the canvas it links to — share both with your reviewers.

`/init-design` also takes stock of the design systems and design artifacts that already exist — claude.ai design systems, earlier Claude Design canvases, the repo's tokens and component library, Figma libraries — and records the relevant ones, and which is canonical, in `design.md`. The ux-designer reads them before designing, applies the canonical tokens even to HTML prototypes, and extends existing Figma frames and components rather than approximating them.

## Choosing models

Each specialist's model is set in its definition, and a plugin update overwrites that. To run one on a different model, add a `## Models` table to `.claude/team/design.md`:

```
## Models

| Agent | Model | Why |
| ----- | ----- | --- |
| package-auditor | sonnet | compare against Opus on one package first |
```

The model is `sonnet`, `opus` or `haiku`. The product lead passes it when it dispatches that agent, and a row for `Explore` replaces the `haiku` it uses for codebase sweeps. An agent with no row keeps the model its definition sets. `/init-design` doesn't ask about this, and a profile written before this option existed doesn't have the section: copy it from the template (`templates/design-profile.md`) or type it in.

- It can't change the product lead, which runs on the model the session started with.
- It applies from the next dispatch. A running agent keeps its model.
- Nothing enforces it. Check what ran in `usage.jsonl`, or with the team-ops `cost-report` skill.
- A cheaper model is only worth keeping if its output holds up on a real package. Compare before you rely on it.

## Handing off to engineering

With the `engineering-team` plugin installed:

```sh
claude --agent engineering-team:tech-lead
> Implement phase 1 of docs/design/<slug>/
```

The tech lead reads the package index first. Requirement IDs become tickets, `SEC-n` controls and UX state tables become acceptance criteria and QA scenarios, and design questions discovered during implementation are routed back to the package rather than quietly diverging: the tech lead adds a row to the index's **Engineering feedback** table (through a docs-only PR), and the product lead takes each open row as a decision round. A package with an open row is not ready for engineering. The two plugins share no code; the package directory is the whole contract.

## Troubleshooting

**`--agent design-team:product-lead` isn't recognized.** Confirm the plugin is installed (`/plugin`) and restart.

**The product lead can't reach Confluence, Figma or another system `design.md` names.** The MCP server isn't connected in this session, or the tool prefix in the profile is wrong. Re-run `/init-design` to re-detect and re-verify.

**An adopted PRD lost a section.** It shouldn't — check the *Imported — unplaced* appendix, where anything that didn't map lands.

**A specialist says its inputs are missing.** Expected ordering: the security reviewer needs `architecture.md`; the tech designer needs both `architecture.md` and `security-review.md`.

**A specialist edited the PRD.** It shouldn't — specialists propose PRD changes to the lead. Revert the edit and ask the lead to apply it as a proposal.

**A shared review page shows an old version.** It was republished to a new link instead of the recorded one. Check the **Review page** row in the package index, and ask the product lead to republish there; then point people at the hub, whose link doesn't change.

**Prototypes are HTML files but you expected Claude Design.** Most often you haven't run `/design consent` yet — it's per person, so a teammate who set the project up doesn't cover you. Run it, then re-run `/init-design`. If the Design type still doesn't appear, your plan or organization doesn't offer it; on Enterprise, an owner enables the Design template under *Organization settings → Artifacts*. `design.md` records what setup found.

## Files

```
agents/           product-lead, architect, security-reviewer, tech-designer, ux-designer
skills/
  init-design/    the setup interview
  publish-review/ review pages, the design hub, and collecting comments
scripts/
  render-review.mjs   renders a package or the hub as one page (standard library only)
  check-package.mjs   counts the mechanical readiness checks for a package (standard library only)
templates/
  prd-template.md
  architecture-template.md
  security-review-template.md
  tech-design-template.md
  ux-template.md
  package-index.md        becomes <packages_dir>/<slug>/README.md
  review-summary.md       becomes <packages_dir>/<slug>/review.md
  design-profile.md       becomes .claude/team/design.md
```
