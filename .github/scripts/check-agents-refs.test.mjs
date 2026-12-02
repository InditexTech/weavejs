// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Run with: node --test .github/scripts/check-agents-refs.test.mjs

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findMissing, findReferences } from './check-agents-refs.mjs';

describe('findReferences', () => {
  it('extracts repo-path code spans and ignores other code', () => {
    const md = 'See `docs/agents/domain.md`, `code/packages/sdk/` and `npm run build`, `foo.md`.';
    assert.deepEqual(findReferences(md), ['docs/agents/domain.md', 'code/packages/sdk/']);
  });

  it('skips globs and strips anchors', () => {
    assert.deepEqual(findReferences('`docs/**/*.adoc` `docs/x.md#top`'), ['docs/x.md']);
  });
});

describe('findMissing', () => {
  it('reports paths that do not exist', () => {
    const exists = (p) => p === 'docs/a.md';
    assert.deepEqual(findMissing('`docs/a.md` `docs/b.md`', exists), ['docs/b.md']);
  });
});
