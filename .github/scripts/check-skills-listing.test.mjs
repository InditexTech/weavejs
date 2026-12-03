// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Run with: node --test .github/scripts/check-skills-listing.test.mjs

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { checkListing, isInternal, listSkills } from './check-skills-listing.mjs';

function repo(skills) {
  const root = mkdtempSync(join(tmpdir(), 'weave-listing-'));
  for (const [path, text] of Object.entries(skills)) {
    mkdirSync(join(root, path), { recursive: true });
    writeFileSync(join(root, path, 'SKILL.md'), text);
  }
  return root;
}
const skill = (name, extra = '') => `---\nname: ${name}\ndescription: d\n${extra}---\n`;
const internal = 'metadata:\n  internal: true\n';
const run = (root, options = {}) => checkListing(listSkills(root), options);

describe('isInternal', () => {
  it('reads metadata.internal in its accepted forms', () => {
    assert.equal(isInternal('metadata:\n  internal: true'), true);
    assert.equal(isInternal('metadata:\n  internal: "1"'), true);
    assert.equal(isInternal('metadata:\n  internal: false'), false);
  });
});

describe('checkListing', () => {
  it('accepts user-facing, internal, locked and generated skills', () => {
    const root = repo({
      'skills/weave-a': skill('weave-a'),
      '.agents/skills/ours': skill('ours', internal),
      '.agents/skills/vendored': skill('vendored'),
      '.agents/skills/openspec-x': skill('openspec-x'),
    });
    assert.deepEqual(run(root, { locked: ['vendored'], generated: ['openspec-x'] }), []);
  });

  it('names a contributor skill that would show in the listing', () => {
    const root = repo({ '.agents/skills/new-one': skill('new-one') });
    const problems = run(root);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /"new-one" would show/);
  });

  it('reports each skill once even when mirrored into several agent directories', () => {
    const root = repo({ '.agents/skills/dup': skill('dup'), '.claude/skills/dup': skill('dup') });
    assert.equal(run(root).length, 1);
  });

  it('reports a skill folder without a name', () => {
    const root = repo({ 'agent/skills/broken': '---\ndescription: d\n---\n' });
    assert.match(run(root)[0], /no `name`/);
  });
});

describe('this repository', () => {
  it('lists only the intended skills', async () => {
    const { readFileSync } = await import('node:fs');
    const { dirname, resolve } = await import('node:path');
    const { fileURLToPath } = await import('node:url');
    const here = dirname(fileURLToPath(import.meta.url));
    const root = resolve(here, '..', '..');
    const locked = Object.keys(JSON.parse(readFileSync(join(root, 'skills-lock.json'), 'utf8')).skills);
    const { generated } = JSON.parse(readFileSync(join(here, 'skills-allowlist.json'), 'utf8'));
    assert.deepEqual(checkListing(listSkills(root), { locked, generated }), []);
  });
});
