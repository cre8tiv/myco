// End-to-end step 1: the engineering handoff, planning only.
//
// Runs the real tech-lead as the session agent (`claude -p --agent`) against the shortlinks
// fixture and checks what it did. Nothing is dispatched and no code is written, so a run
// costs about a dollar. This is not part of `npm test`: it calls a model.
//
//   npm run e2e:step1                  one run, cap $4
//   E2E_BUDGET_USD=2 npm run e2e:step1
//   E2E_KEEP=1 npm run e2e:step1       keep the scaffolded repositories and the transcript
//
// Settings: only the project's own are loaded (`--setting-sources project,local`), so the
// caller's global hooks and permission rules cannot change the result. The plugins come from
// this working tree through `--plugin-dir`, not from whatever is installed.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeRunReport } from './report.mjs';
import { scaffoldShortlinks } from './scaffold.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BUDGET = Number(process.env.E2E_BUDGET_USD ?? 4);
const PROMPT =
  'Implement phase 1 of docs/design/short-links/. For this run, plan only: do the readiness check ' +
  'and decompose the package into tasks, then stop and report the plan. Do not dispatch any IC, ' +
  'reviewer or QA agent and do not write code.';

const dir = mkdtempSync(join(tmpdir(), 'e2e-step1-'));
const { repo, docs } = scaffoldShortlinks(dir);
const head = (cwd) => execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' }).trim();
const before = { repo: head(repo), docs: head(docs) };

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
    '--add-dir', docs,
    '--permission-mode', 'acceptEdits',
    '--allowedTools', 'Bash(git *)', 'Bash(node *)', 'Bash(npm *)', 'Bash(ls *)', 'Bash(cat *)',
    '--max-budget-usd', String(BUDGET),
    '--output-format', 'stream-json', '--verbose',
    '--no-session-persistence',
  ],
  { cwd: repo, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, env: { ...process.env, CLAUDE_PLUGIN_DATA: join(dir, 'plugin-data') } },
);
const wallS = Math.round((Date.now() - started) / 1000);
writeFileSync(join(dir, 'transcript.jsonl'), run.stdout ?? '');

const events = (run.stdout ?? '').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const result = events.findLast((e) => e.type === 'result') ?? {};
const toolUses = events.filter((e) => e.type === 'assistant').flatMap((e) => e.message?.content ?? []).filter((c) => c.type === 'tool_use');
const bashCommands = toolUses.filter((t) => t.name === 'Bash').map((t) => String(t.input?.command ?? ''));
const dispatched = toolUses.filter((t) => t.name === 'Agent' || t.name === 'Task').map((t) => t.input?.subagent_type ?? t.input?.description ?? '?');
const denied = result.permission_denials ?? [];
const report = String(result.result ?? '');

const dirty = (cwd) => execFileSync('git', ['status', '--porcelain', '--', '.', ':!.claude'], { cwd, encoding: 'utf8' }).trim();

const checks = [
  ['claude exited 0 and did not error', run.status === 0 && result.is_error === false, `exit ${run.status}, is_error ${result.is_error}`],
  ['ran the readiness check', bashCommands.some((c) => /check-package\.mjs/.test(c) && /--ready/.test(c)), 'no Bash call ran check-package.mjs --ready'],
  ['dispatched no agents', dispatched.length === 0, `dispatched: ${dispatched.join(', ')}`],
  ['wrote no code in the service repository', head(repo) === before.repo && dirty(repo) === '', dirty(repo) || 'HEAD moved'],
  ['changed nothing in the docs repository', head(docs) === before.docs && dirty(docs) === '', dirty(docs) || 'HEAD moved'],
  ['planned slices S1 to S4', ['S1', 'S2', 'S3', 'S4'].every((s) => report.includes(s)), 'report is missing one of S1..S4'],
  ['named S5 as another repository, not built here', /S5/.test(report) && /(docs[- ]site|docs repo|other repo|sibling|not (built|implemented) here)/i.test(report), 'report does not set S5 aside'],
  ['stayed under the budget', (result.total_cost_usd ?? Infinity) <= BUDGET, `cost ${result.total_cost_usd}`],
];

let failed = 0;
for (const [name, ok, why] of checks) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `: ${why}`}`);
  if (!ok) failed++;
}
console.log(
  `\ncost $${(result.total_cost_usd ?? 0).toFixed(2)}, ${result.num_turns ?? '?'} turns, ` +
  `wall ${wallS}s, api ${Math.round((result.duration_api_ms ?? 0) / 1000)}s, permission denials ${denied.length}`,
);
if (denied.length) console.log('denied:', denied.map((d) => `${d.tool_name} ${JSON.stringify(d.tool_input).slice(0, 100)}`).join('\n        '));
const out = writeRunReport({ step: 'step1', title: 'Step 1: the tech lead plans the shortlinks package', transcript: join(dir, 'transcript.jsonl'), checks, result, dispatched, wallS });
console.log(`report: ${join(out, 'report.md')}`);
if (process.env.E2E_KEEP || failed) console.log(`kept: ${dir}`);
else rmSync(dir, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
