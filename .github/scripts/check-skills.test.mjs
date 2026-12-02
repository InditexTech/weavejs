// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Run with: node --test .github/scripts/check-skills.test.mjs

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { MAX_DESCRIPTION, MAX_LINES, citedPages, parseFrontmatter, readSkills, validateSkills } from './check-skills.mjs';

function skillsDir(skills) {
  const dir = mkdtempSync(join(tmpdir(), 'weave-skills-'));
  for (const [name, text] of Object.entries(skills)) {
    mkdirSync(join(dir, name));
    if (text !== null) writeFileSync(join(dir, name, 'SKILL.md'), text);
  }
  return dir;
}
const valid = (name, extra = '') => `---\nname: ${name}\ndescription: Does ${name}.\n---\n\n# ${name}\n${extra}`;
const manifest = { pages: [{ id: 'main:build/server-side-rendering.adoc' }] };

describe('parseFrontmatter', () => {
  it('reads name and description', () => {
    assert.deepEqual(parseFrontmatter(valid('a')), { name: 'a', description: 'Does a.' });
  });
});

describe('validateSkills', () => {
  it('accepts valid skills', () => {
    assert.deepEqual(validateSkills(skillsDir({ a: valid('a'), b: valid('b') })), []);
  });
  it('reports a name that does not match its directory', () => {
    assert.match(validateSkills(skillsDir({ a: valid('other') }))[0], /must match the directory/);
  });
  it('reports a description that is too long and a missing one', () => {
    const long = `---\nname: a\ndescription: ${'x'.repeat(MAX_DESCRIPTION + 1)}\n---\n`;
    assert.match(validateSkills(skillsDir({ a: long }))[0], /over 1024/);
    assert.match(validateSkills(skillsDir({ a: '---\nname: a\n---\n' }))[0], /description is missing/);
  });
  it('reports a description that is invalid YAML because of an unquoted colon', () => {
    const bad = '---\nname: a\ndescription: Diagnose problems: rooms that do not load\n---\n';
    assert.match(validateSkills(skillsDir({ a: bad }))[0], /invalid YAML/);
    const quoted = '---\nname: a\ndescription: "Diagnose problems: rooms that do not load"\n---\n';
    assert.deepEqual(validateSkills(skillsDir({ a: quoted })), []);
  });
  it('reports a skill that is too long and a missing file', () => {
    assert.match(validateSkills(skillsDir({ a: valid('a', 'line\n'.repeat(MAX_LINES)) }))[0], /lines, over 500/);
    assert.match(validateSkills(skillsDir({ a: null }))[0], /SKILL\.md is missing/);
  });
});

describe('cited pages', () => {
  it('extracts docs page citations and ignores placeholders and other spans', () => {
    const text = 'Read `main/build/server-side-rendering.md`, `sdk/api-reference/nodes/<node>.md`, `src/index.ts`, `main/changelog`.';
    assert.deepEqual(citedPages(text), ['main:build/server-side-rendering.adoc']);
  });
  it('passes when every citation is in the manifest', () => {
    const dir = skillsDir({ a: valid('a', 'See `main/build/server-side-rendering.md`.') });
    assert.deepEqual(validateSkills(dir, manifest), []);
  });
  it('fails on a citation that is not in the manifest', () => {
    const dir = skillsDir({ a: valid('a', 'See `main/build/missing-page.md`.') });
    assert.match(validateSkills(dir, manifest)[0], /cites main:build\/missing-page\.adoc/);
  });
});

describe('the skills of this repository', () => {
  const shipped = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'skills');
  it('are all valid', () => assert.deepEqual(validateSkills(shipped), []));
  it('include the existing workflow skills', () => {
    const names = readSkills(shipped).map((skill) => skill.name);
    for (const name of ['weave-custom-node', 'weave-debug-sync', 'weave-ssr-export', 'weave-upgrade']) assert.ok(names.includes(name), name);
  });
});
