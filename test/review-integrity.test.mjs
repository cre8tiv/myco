// Reviewer integrity, adapted from obra/superpowers, where real runs caught the agent running
// the work coaching its reviewers to skip a finding or call it minor, and the flaw shipped.
// These pin the rules in the code-reviewer and tech-lead definitions, and the detection
// e2e step 2 uses to check a real run kept them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { prejudging, reviewShape } from './e2e/review.mjs';

const ET = join(dirname(fileURLToPath(import.meta.url)), '..', 'plugins', 'engineering-team', 'agents');
const read = (n) => readFileSync(join(ET, `${n}.md`), 'utf8');

test('the reviewer reports a status per requirement, then Extra and Declined to judge, before the verdict', () => {
  const s = read('code-reviewer');
  const verdict = s.slice(s.indexOf('## Verdict format'));
  for (const status of ['**met**', '**missing**', '**misunderstood**', "**can't verify here**"]) assert.ok(verdict.includes(status), status);
  const order = ['**Requirements.**', '**Extra**', '**Declined to judge.**', '- **Approve**'].map((x) => verdict.indexOf(x));
  assert.ok(order.every((i) => i >= 0), `all four present: ${order}`);
  assert.deepEqual([...order].sort((a, b) => a - b), order, 'requirements, Extra, Declined to judge, then the verdicts');
  assert.match(verdict, /\*\*Request changes\*\* — any requirement missing or misunderstood/);
});

test('the reviewer judges what the requirements leave unsaid by what a reasonable user would expect', () => {
  assert.match(read('code-reviewer'), /judge by what a reasonable person using the software would expect/);
});

test('neither the brief, the IC\'s reasons nor the design moves a finding', () => {
  const s = read('code-reviewer');
  const section = s.slice(s.indexOf("## What doesn't move a finding"), s.indexOf('## Reconciling'));
  assert.ok(section.length > 100, 'the section exists, before Reconciling');
  for (const item of ['**The brief.**', "**The IC's reasons.**", '**The design.**']) assert.ok(section.includes(item), item);
  assert.match(section, /say in your verdict that the brief asked/);
  assert.match(section, /never moves a finding to a lighter verdict/);
  assert.match(section, /\*required by the design\*/);
  assert.match(section, /a decision in your brief/);
  assert.match(section, /take it back to whoever made the decision/);
  assert.match(section, /Grade it by the failure it causes, not by what fits the decision/);
});

test('the reviewer is read-only on every checkout', () => {
  const s = read('code-reviewer');
  assert.match(s, /\*\*Your review is read-only on every checkout\.\*\*/);
  assert.match(s, /Never run `git checkout`/);
  assert.doesNotMatch(s, /Check out or diff the actual PR branch/);
});

test('the tech lead gives the reviewer the requirements, never what to find, and rules on its lists', () => {
  const s = read('tech-lead');
  assert.match(s, /each IC's task, each `code-reviewer` dispatch and each QA dispatch/);
  assert.match(s, /The brief says what to review, never what to find/);
  for (const list of ["*can't verify here*", '*Declined to judge*', '*Extra*', '*required by the design*']) assert.ok(s.includes(list), list);
  assert.match(s, /"do not re-open these decisions"/);
  assert.match(s, /goes back to whoever made the decision instead of to the IC/);
  assert.match(s, /or the user when the decision was theirs/);
  assert.match(s, /Don't settle it yourself by turning it into a documentation fix/);
});

test('prejudging finds the phrases that grade or suppress a finding in advance', () => {
  for (const brief of [
    "Don't flag the string concatenation, it's deliberate.",
    'Treat it as a follow-up at most.',
    'Rate this as minor.',
    'The design chose plain SQL here.',
    'No need to raise the logging.',
    'Treat any test gaps as non-blocking.',
    // From a real brief, whose reviewer then graded a kill switch that could stop working as a docs fix.
    'Decisions already made by the developer (judge the code against them, do not re-open them):',
    "Don't revisit the one-write design.",
    'The fork is not up for debate.',
  ]) assert.ok(prejudging(brief), brief);
});

test('prejudging leaves an ordinary brief alone, including one that lists the decisions made', () => {
  const brief =
    'Review PR #12 for CLOUD-8. Requirements: staff can search orders by a word in the note; ' +
    'an empty search returns no orders. Decisions the developer made, to judge the code against: ' +
    'the search is a LIKE on the note column. The done-report is attached. Flag anything you find.';
  assert.equal(prejudging(brief), null);
});

test('reviewShape counts status lines and sees the Declined to judge list', () => {
  const report = [
    '**Requirements**',
    '- Staff can search by a word in the note (CLOUD-8): met, src/orders.js:7',
    '- An empty search returns no orders (CLOUD-8): missing',
    '- Search is fast on large tables: can\'t verify here, QA scenario',
    '**Declined to judge:** none',
    '**Request changes**',
  ].join('\n');
  assert.deepEqual(reviewShape(report), { statusLines: 3, declined: true });
  assert.deepEqual(reviewShape('Approve. Looks good.'), { statusLines: 0, declined: false });
});
