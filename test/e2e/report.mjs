// Writes the review copy of an end-to-end run: a readable report plus the files a reviewer
// needs, in `.e2e-runs/<time>-<step>/` (ignored by git) or wherever E2E_OUT points.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

/**
 * @param {object} run
 * @param {string} run.step           'step1' or 'step2'
 * @param {string} run.title
 * @param {string} run.transcript     path of the stream-json transcript
 * @param {Array<[string, boolean, string]>} run.checks  [name, passed, why it failed]
 * @param {object} run.result         the transcript's final `result` event
 * @param {string[]} run.dispatched   subagent types the lead dispatched, in order
 * @param {number|null} run.wallS
 * @param {Array<{title: string, body: string, lang?: string}>} [run.sections]  extra material, such as the handoff file
 * @param {string} [run.note]
 * @returns {string} the directory written
 */
export function writeRunReport({ step, title, transcript, checks, result, dispatched, wallS, sections = [], note }) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const out = resolve(process.env.E2E_OUT ?? join(ROOT, '.e2e-runs'), `${stamp}-${step}`);
  mkdirSync(out, { recursive: true });
  copyFileSync(transcript, join(out, 'transcript.jsonl'));

  const passed = checks.filter((c) => c[1]).length;
  const byModel = Object.entries(result.modelUsage ?? {}).map(([m, v]) => `${m.replace('claude-', '')} $${v.costUSD.toFixed(2)}`).join(', ');
  const denials = result.permission_denials ?? [];
  const fence = (text, lang = '') => `\`\`\`${lang}\n${String(text).trim()}\n\`\`\``;

  const lines = [
    `# ${title}`,
    '',
    `**${passed === checks.length ? 'Passed' : 'FAILED'}: ${passed} of ${checks.length} checks.** ${new Date().toISOString()}`,
    note ? `\n${note}` : '',
    '',
    '## Checks',
    '',
    ...checks.map(([name, ok, why]) => `- ${ok ? 'ok' : '**FAIL**'}: ${name}${ok ? '' : ` (${why})`}`),
    '',
    '## Run',
    '',
    `- Cost: $${(result.total_cost_usd ?? 0).toFixed(2)}${byModel ? ` (${byModel})` : ''}`,
    `- Turns: ${result.num_turns ?? '?'}; wall ${wallS ?? Math.round((result.duration_ms ?? 0) / 1000)} s, API ${Math.round((result.duration_api_ms ?? 0) / 1000)} s`,
    `- Dispatched: ${dispatched.length ? dispatched.join(' > ') : 'nothing'}`,
    `- Permission denials: ${denials.length}`,
    ...denials.slice(0, 25).map((d) => `  - ${d.tool_name}: \`${String(d.tool_input?.command ?? d.tool_input?.file_path ?? '').replace(/\s+/g, ' ').slice(0, 140)}\``),
    '',
    "## The lead's final report",
    '',
    String(result.result ?? '(none)').trim().replace(/^(#{1,4}) /gm, '$1## '),
    ...sections.flatMap((s) => ['', `## ${s.title}`, '', s.lang === undefined ? s.body.trim().replace(/^(#{1,4}) /gm, '$1## ') : fence(s.body, s.lang)]),
    '',
    '## Files',
    '',
    '- `transcript.jsonl`: the whole run, one event per line.',
    '',
  ];
  writeFileSync(join(out, 'report.md'), lines.join('\n'));
  return out;
}
