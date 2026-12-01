// A project overrides an agent's model in its profile's Models table, because the model in
// each agent file is overwritten by a plugin update. The leads read the table and pass the
// model on the Agent call; nothing else enforces it, so this pins the wording both ends need.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './helpers.mjs';

const read = (...p) => readFileSync(join(ROOT, 'plugins', ...p), 'utf8');

for (const [plugin, template, lead, profile] of [
  ['engineering-team', ['templates', 'team', 'project.md'], ['agents', 'tech-lead.md'], 'Models'],
  ['design-team', ['templates', 'design-profile.md'], ['agents', 'product-lead.md'], 'Models'],
]) {
  test(`${plugin}: the profile template has a Models table and its lead reads it`, () => {
    const tpl = read(plugin, ...template);
    assert.match(tpl, new RegExp(`^## ${profile}$`, 'm'));
    assert.match(tpl, /\| Agent \| Model \(`sonnet`, `opus` or `haiku`\) \| Why \|/);
    // The example row is a placeholder, so an unfilled template overrides nothing.
    assert.match(tpl, /\| <e\.g\. [a-z-]+> \| <(sonnet|opus|haiku)> \|/);
    const text = read(plugin, ...lead);
    assert.match(text, /\*\*Models\*\* table/);
    assert.match(text, /`model` of the `Agent` call/);
  });
}
