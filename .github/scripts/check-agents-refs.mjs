#!/usr/bin/env node
// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Fails when a repo path referenced from a markdown agent-guidance file does not exist.
//
//   node .github/scripts/check-agents-refs.mjs            # checks AGENTS.md
//   node .github/scripts/check-agents-refs.mjs FILE...    # checks the given files
//
// A reference is an inline code span that looks like a repo path: it starts with a
// known top-level entry and is a file (`.md`, `.json`, ...) or a directory (`/`).

import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const TOP_LEVEL = /^(docs|code|openspec|agent|\.agents|\.github|CONTEXT|CONTRIBUTING|README|SECURITY|AGENTS)/;
const PATH_LIKE = /^[\w.@/-]+(\/|\.[a-z]{2,4})$/i;

export function findReferences(markdown) {
  const refs = new Set();
  for (const match of markdown.matchAll(/`([^`\s]+)`/g)) {
    const candidate = match[1].replace(/[#?].*$/, '');
    if (TOP_LEVEL.test(candidate) && PATH_LIKE.test(candidate) && !candidate.includes('*')) {
      refs.add(candidate);
    }
  }
  return [...refs];
}

export function findMissing(markdown, exists = (p) => existsSync(resolve(ROOT, p))) {
  return findReferences(markdown).filter((p) => !exists(p));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = process.argv.slice(2);
  let failed = false;
  for (const file of files.length ? files : ['AGENTS.md']) {
    const missing = findMissing(readFileSync(resolve(ROOT, file), 'utf8'));
    for (const p of missing) {
      console.error(`${file}: referenced path does not exist: ${p}`);
      failed = true;
    }
  }
  process.exit(failed ? 1 : 0);
}
