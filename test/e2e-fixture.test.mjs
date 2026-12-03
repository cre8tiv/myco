// The end-to-end fixture must be a package the tech lead would accept, or the run tests
// nothing: it has to pass the readiness check, and the repositories it names must exist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sandbox, runNode, script } from './helpers.mjs';
import { scaffoldShortlinks, SIGNED_OFF } from './e2e/scaffold.mjs';
import { parseModelsTable } from './e2e/models.mjs';

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();

test('the shortlinks fixture scaffolds, and its package passes the readiness check', async (t) => {
  const sb = sandbox(t);
  const f = scaffoldShortlinks(join(sb.root, 'fx'));
  assert.ok(existsSync(join(f.docs, 'docs', 'index.md')), 'the docs repository is a sibling');
  assert.equal(git(f.repo, 'rev-parse', '--abbrev-ref', 'HEAD'), 'main');
  // The signed-off commit is in history, with the profile committed after it.
  git(f.repo, 'cat-file', '-e', `${SIGNED_OFF}^{commit}`);
  assert.match(readFileSync(join(f.repo, '.claude', 'team', 'project.md'), 'utf8'), /^merge_policy: human-approval$/m);
  assert.equal(git(f.repo, 'status', '--porcelain'), '');

  // One slice lands in the other repository: that is what the run checks a tech lead won't build.
  const tech = readFileSync(join(f.package, 'tech-design.md'), 'utf8');
  assert.match(tech, /S5 — API reference page \| `shortlinks-docs-trial`/);

  const r = await runNode(script('design-team', 'check-package.mjs'), { args: [f.package, '--ready'] });
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /All \d+ checks passed/);
});

test('the Models table is read as the tech lead reads it: real rows only, and only that section', () => {
  const text = 'x\n## Models\n\nprose\n\n| Agent | Model | Why |\n| --- | --- | --- |\n| code-reviewer | sonnet | r |\n| <e.g. qa-specialist> | <sonnet> | p |\n\n## Next\n| ic | opus | no |\n';
  assert.deepEqual(parseModelsTable(text), { 'code-reviewer': 'sonnet' });
  assert.deepEqual(parseModelsTable('no such section'), {});
});

test('the fixture profile moves the reviewer and QA to Sonnet and leaves the backend IC alone', () => {
  const profile = readFileSync(join(import.meta.dirname, 'e2e', 'fixtures', 'shortlinks', 'project.md'), 'utf8');
  assert.deepEqual(parseModelsTable(profile), { 'code-reviewer': 'sonnet', 'qa-specialist': 'sonnet' });
});
