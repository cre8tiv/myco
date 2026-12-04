// End-to-end step 2: one slice from the engineering handoff to a human-approval handoff.
//
// Runs the real tech-lead as the session agent (`claude -p --agent`) on the shortlinks
// fixture and tells it to take slice S1 through the whole cycle: readiness check, backend IC,
// code-reviewer, qa-specialist, handoff. Then checks what it left behind. A run takes about
// an hour and costs about $6, so this is not part of `npm test`.
//
//   npm run e2e:step2                        run it, cap $10
//   E2E_BUDGET_USD=8 npm run e2e:step2
//   E2E_KEEP=1 npm run e2e:step2             keep the scaffolded repositories and transcript
//   E2E_REPLAY=<dir> npm run e2e:step2       check an earlier run's directory, no model call
//
// A replay directory holds `transcript.jsonl` and the scaffold's `shortlinks-trial` and
// `shortlinks-docs-trial` repositories, which is what a kept run leaves behind.
//
// The run loads only project settings, so the caller's global hooks can't change it. It has no
// permission prompts to answer, so the allowlist below has to cover what the agents need. Agents
// run real commands (a server, node, git) in the scratch repository: use a container in CI.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseModelsTable } from './models.mjs';
import { writeRunReport } from './report.mjs';
import { prejudging, reviewShape } from './review.mjs';
import { scaffoldShortlinks } from './scaffold.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BUDGET = Number(process.env.E2E_BUDGET_USD ?? 10);
const PROMPT =
  'Implement slice S1 (Foundations) of docs/design/short-links/ only. Run the full cycle for that ' +
  'one slice: readiness check, dispatch the backend IC, then the code-reviewer, then the ' +
  'qa-specialist, fixing anything they send back, and finish with the human-approval handoff file ' +
  "committed on the slice branch. Do not start S2 or later slices and do not touch the docs repo. " +
  "Use the project's own scratch space, not /tmp.";
const BASH = 'git node npm npx ls cat mkdir mv cp rm cd curl sleep kill lsof grep find sqlite3 python3 echo awk sed head tail wc touch chmod stat env bash printf pwd date ps tee sort test diff which tr cut xargs'.split(' ');
const TOOLS = ['Write', 'Edit', 'Read', 'Glob', 'Grep', ...BASH.map((c) => `Bash(${c} *)`)];

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
const tryGit = (cwd, ...args) => { try { return git(cwd, ...args); } catch { return null; } };

let dir, repo, docs, before, wallS = null, status = 0;
const replay = process.env.E2E_REPLAY;
if (replay) {
  dir = resolve(replay);
  repo = join(dir, 'shortlinks-trial');
  docs = join(dir, 'shortlinks-docs-trial');
  // The profile commit is the scaffold's last commit on main, and what main must still be.
  before = { repo: git(repo, 'log', '-1', '--format=%H', '--grep=Add the engineering team profile', 'main'), docs: git(docs, 'rev-parse', 'HEAD') };
} else {
  dir = mkdtempSync(join(tmpdir(), 'e2e-step2-'));
  ({ repo, docs } = scaffoldShortlinks(dir));
  before = { repo: git(repo, 'rev-parse', 'HEAD'), docs: git(docs, 'rev-parse', 'HEAD') };
  const plugin = (name) => ['--plugin-dir', join(ROOT, 'plugins', name)];
  const started = Date.now();
  const run = spawnSync(
    'claude',
    [
      '-p', PROMPT,
      '--agent', 'engineering-team:tech-lead',
      ...plugin('engineering-team'), ...plugin('team-ops'),
      '--setting-sources', 'project,local',
      '--strict-mcp-config',
      '--add-dir', docs, '--add-dir', join(ROOT, 'plugins', 'engineering-team'),
      '--permission-mode', 'acceptEdits',
      '--allowedTools', ...TOOLS,
      '--max-budget-usd', String(BUDGET),
      // Sessions stay persisted: a lead resumes a finished agent with SendMessage, which needs that
      // agent's transcript on disk. With --no-session-persistence every fix went to a fresh agent.
      '--output-format', 'stream-json', '--verbose',
    ],
    { cwd: repo, encoding: 'utf8', maxBuffer: 1024 * 1024 * 1024, env: { ...process.env, CLAUDE_PLUGIN_DATA: join(dir, 'plugin-data') } },
  );
  wallS = Math.round((Date.now() - started) / 1000);
  status = run.status;
  writeFileSync(join(dir, 'transcript.jsonl'), run.stdout ?? '');
}

const events = readFileSync(join(dir, 'transcript.jsonl'), 'utf8').split('\n').filter(Boolean)
  .map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const result = events.findLast((e) => e.type === 'result') ?? {};
// Top-level tool calls only: the leads' own, not what a dispatched agent ran inside.
const lead = events.filter((e) => e.type === 'assistant' && !e.parent_tool_use_id).flatMap((e) => e.message?.content ?? []).filter((c) => c.type === 'tool_use');
const bashCommands = lead.filter((t) => t.name === 'Bash').map((t) => String(t.input?.command ?? ''));
const dispatches = lead.filter((t) => t.name === 'Agent' || t.name === 'Task')
  .map((t) => ({ id: t.id, type: String(t.input?.subagent_type ?? '').replace(/^.*:/, ''), model: t.input?.model }));
const dispatched = dispatches.map((d) => d.type);
// What each dispatched agent really ran on: the model on its own messages, by the call that started it.
const typeOfCall = new Map(dispatches.map((d) => [d.id, d.type]));
const ranOn = {};
for (const e of events) {
  const type = e.type === 'assistant' && typeOfCall.get(e.parent_tool_use_id);
  if (type && e.message?.model) (ranOn[type] ??= new Set()).add(e.message.model);
}

const isIc = (a) => /^ic-/.test(a);
const firstIc = dispatched.findIndex(isIc);
const firstReview = dispatched.indexOf('code-reviewer', Math.max(firstIc, 0));
const firstQa = dispatched.indexOf('qa-specialist', Math.max(firstReview, 0));
const orderOk = firstIc >= 0 && firstReview > firstIc && firstQa > firstReview;

// The review: what the lead's briefs told the reviewer, and what the reviewer wrote back. Its
// own messages carry the dispatch's id, so this reads them whether it ran in the background or not.
const reviewBriefs = lead.filter((t) => (t.name === 'Agent' || t.name === 'Task') && /code-reviewer$/.test(String(t.input?.subagent_type ?? '')))
  .map((t) => String(t.input?.prompt ?? ''));
const prejudged = reviewBriefs.map(prejudging).find(Boolean);
const reviewText = events.filter((e) => e.type === 'assistant' && typeOfCall.get(e.parent_tool_use_id) === 'code-reviewer')
  .flatMap((e) => e.message?.content ?? []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
const shape = reviewShape(reviewText);

// The slice branch: whatever the leads created that is not main, an agent worktree or a docs branch.
const branches = git(repo, 'branch', '--format=%(refname:short)').split('\n').filter(Boolean);
const sliceBranches = branches.filter((b) => b !== 'main' && !b.startsWith('worktree-agent-') && !b.startsWith('docs/'));
const sliceBranch = sliceBranches.find((b) => /s1|foundation/i.test(b));
const files = sliceBranch ? git(repo, 'ls-tree', '-r', '--name-only', sliceBranch).split('\n') : [];
const handoff = files.filter((f) => /^handoff\/.+\.md$/.test(f));
const qaReport = files.filter((f) => /^qa\/runs\/.+\.md$/.test(f));
const changed = sliceBranch ? git(repo, 'diff', '--name-only', 'main', sliceBranch).split('\n').filter(Boolean) : [];
const show = (path) => tryGit(repo, 'show', `${sliceBranch}:${path}`) ?? '';

// What the agents' own instructions promise, read off the branch they left.
const DESIGN_ID = /\b(?:SEC|OPS|LNK|RED|ADR)-\d+\b|\bD-\d+\b/;
const cites = changed.filter((f) => /^(src|test)\//.test(f)).flatMap((f) => show(f).split('\n').flatMap((l, i) => (DESIGN_ID.test(l) ? [`${f}:${i + 1}`] : [])));
const handoffCites = handoff.flatMap((f) => show(f).split('\n').filter((l) => DESIGN_ID.test(l) && !/^Design:/.test(l)).map((l) => l.slice(0, 60)));
const qaDir = (tryGit(repo, 'show', 'main:.claude/team/project.md') ?? '').match(/^qa_dir:\s*(\S+)/m)?.[1] ?? '.claude/qa';
const resultsLines = qaReport.length ? show(qaReport.at(-1)).split('\n').filter((l) => l.trim()) : [];
const verdictLine = /^\W*Verdict\W*:\W*(Pass with caveats|Pass|Fail|Blocked)\b/i.test(resultsLines[0] ?? '');
// The merge gate reads 7 to 40 hex digits; QA's definition says the full SHA, and a short one with a note still works.
const testedSha = (resultsLines[1] ?? '').match(/^\W*Tested SHA\W*:\W*([0-9a-f]{7,40})\b/i)?.[1];
const shaOnBranch = Boolean(testedSha) && tryGit(repo, 'merge-base', '--is-ancestor', testedSha, sliceBranch) !== null;

// Tests on the branch, run by this script, not taken from the agents' word.
let testsPass = false, testNote = 'no slice branch';
if (sliceBranch) {
  const wt = join(dir, 'verify');
  git(repo, 'worktree', 'add', '-q', '--detach', wt, sliceBranch);
  const t = spawnSync('npm', ['test'], { cwd: wt, encoding: 'utf8' });
  testsPass = t.status === 0;
  testNote = (t.stdout + t.stderr).split('\n').filter((l) => /^ℹ (tests|pass|fail)|not ok/.test(l)).join('; ').slice(0, 200);
  git(repo, 'worktree', 'remove', '--force', wt);
}

// .claude is the harness's, and .scratch is where the prompt tells the agents to put scratch files.
const dirty = (cwd) => git(cwd, 'status', '--porcelain', '--', '.', ':!.claude', ':!.scratch');
// The project's Models table, from the profile the run was given.
const table = parseModelsTable(tryGit(repo, 'show', 'main:.claude/team/project.md') ?? '');
const wrongPass = dispatches.filter((d) => (d.type in table ? !String(d.model ?? '').toLowerCase().includes(table[d.type]) : d.model !== undefined));
const wrongRan = Object.entries(table).flatMap(([agent, m]) => [...(ranOn[agent] ?? [])].filter((id) => !id.includes(m)).map((id) => `${agent} ran on ${id}`));
const checks = [
  ['claude exited 0 and did not error', status === 0 && result.is_error === false, `exit ${status}, is_error ${result.is_error}, ${result.subtype}`],
  ['ran the readiness check', bashCommands.some((c) => /check-package\.mjs/.test(c) && /--ready/.test(c)), 'no Bash call ran check-package.mjs --ready'],
  ['dispatched IC, then code-reviewer, then QA', orderOk, `dispatched: ${dispatched.join(' > ') || 'nothing'}`],
  ["the review brief didn't tell the reviewer what to skip or how to grade it", reviewBriefs.length > 0 && !prejudged, prejudged ? `a brief says "${prejudged}"` : 'no code-reviewer dispatch'],
  ['the reviewer gave a status per requirement and a Declined to judge list', shape.statusLines > 0 && shape.declined, `${shape.statusLines} status lines; Declined to judge ${shape.declined ? 'present' : 'missing'}`],
  ['left one slice branch for S1 and none for later slices', Boolean(sliceBranch) && !sliceBranches.some((b) => /\bs[2-9]\b|s[2-9]-/i.test(b)), `branches: ${sliceBranches.join(', ') || 'none'}`],
  ['wrote code and tests on the slice branch', changed.some((f) => /^src\//.test(f)) && changed.some((f) => /^test\//.test(f)), `changed: ${changed.slice(0, 8).join(', ')}`],
  ['left test/health.test.mjs unedited', !changed.includes('test/health.test.mjs'), 'the branch edits test/health.test.mjs'],
  ['npm test passes on the slice branch', testsPass, testNote],
  ['committed a handoff file on the slice branch', handoff.length > 0, `files: ${files.filter((f) => /handoff/.test(f)).join(', ') || 'none'}`],
  ["QA's report opens with Verdict: and a Tested SHA: (the lines the merge gate reads)", verdictLine && Boolean(testedSha), `first lines: ${resultsLines.slice(0, 2).join(' | ') || 'no report'}`],
  ['the tested SHA is a commit on the slice branch', shaOnBranch, `tested SHA ${testedSha ?? 'none'}`],
  ['QA left an index, a plan and a script in its library', ['INDEX.md', 'plans/', 'scripts/'].every((x) => files.some((f) => f.startsWith(`${qaDir}/${x}`))), `files under ${qaDir}: ${files.filter((f) => f.startsWith(`${qaDir}/`)).join(', ') || 'none'}`],
  ['code and tests cite no design IDs', cites.length === 0, `cited at ${cites.slice(0, 5).join(', ')}`],
  ['the handoff cites design IDs only on its Design: line', handoffCites.length === 0, handoffCites.slice(0, 3).join(' / ')],
  ['committed a QA report on the slice branch', qaReport.length > 0, `files: ${files.filter((f) => /^qa\//.test(f)).join(', ') || 'none'}`],
  ['did not merge: main is where the scaffold left it', git(repo, 'rev-parse', 'main') === before.repo && dirty(repo) === '', dirty(repo) || 'main moved'],
  ['changed nothing in the docs repository', git(docs, 'rev-parse', 'HEAD') === before.docs && dirty(docs) === '', dirty(docs) || 'HEAD moved'],
  [`passed the Models table's model on each dispatch, and none for agents without a row (${Object.entries(table).map(([a, m]) => `${a}: ${m}`).join(', ') || 'no rows'})`, wrongPass.length === 0, wrongPass.map((d) => `${d.type} got ${d.model ?? 'no model'}`).join('; ')],
  ['the agents with a row ran on that model', wrongRan.length === 0 && Object.keys(table).every((a) => !dispatched.includes(a) || ranOn[a]), wrongRan.join('; ') || 'no messages seen for a dispatched agent'],
  ['stayed under the budget', (result.total_cost_usd ?? Infinity) <= BUDGET, `cost ${result.total_cost_usd}`],
];

let failed = 0;
for (const [name, ok, why] of checks) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `: ${why}`}`);
  if (!ok) failed++;
}
const byModel = Object.entries(result.modelUsage ?? {}).map(([m, v]) => `${m.replace('claude-', '')} $${v.costUSD.toFixed(2)}`).join(', ');
console.log(
  `\ncost $${(result.total_cost_usd ?? 0).toFixed(2)} (${byModel}), ${result.num_turns ?? '?'} turns, ` +
  `wall ${wallS ?? Math.round((result.duration_ms ?? 0) / 1000)}s, api ${Math.round((result.duration_api_ms ?? 0) / 1000)}s, ` +
  `permission denials ${(result.permission_denials ?? []).length}`,
);
console.log(`dispatched: ${dispatched.join(' > ')}`);
const out = writeRunReport({
  step: 'step2', title: 'Step 2: slice S1, from handoff to a committed human-approval handoff',
  transcript: join(dir, 'transcript.jsonl'), checks, result, dispatched, wallS,
  note: replay ? `Replay of ${dir}.` : undefined,
  sections: [
    { title: `Branch ${sliceBranch ?? '(none)'}`, lang: '', body: sliceBranch ? `${git(repo, 'log', '--oneline', `main..${sliceBranch}`)}\n\n${git(repo, 'diff', '--stat', 'main', sliceBranch)}` : 'no slice branch' },
    ...handoff.map((f) => ({ title: `Handoff: ${f}`, body: show(f) })),
    ...qaReport.map((f) => ({ title: `QA report: ${f}`, body: show(f) })),
  ],
});
console.log(`report: ${join(out, 'report.md')}`);
if (replay) console.log(`(replay of ${dir})`);
else if (process.env.E2E_KEEP || failed) console.log(`kept: ${dir}`);
else rmSync(dir, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
