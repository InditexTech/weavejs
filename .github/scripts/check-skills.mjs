#!/usr/bin/env node
// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Validates the Weave.js skills in the root `skills/` directory.
//
//   node .github/scripts/check-skills.mjs                       # frontmatter and size
//   node .github/scripts/check-skills.mjs --manifest FILE       # also check cited docs paths
//
// A cited docs path is an inline code span like `main/build/server-side-rendering.md` or
// `sdk/api-reference/nodes/node.md`. It must exist in the built `manifest.json`
// (`module:path.adoc`). Spans with a placeholder (`<node>`) are skipped.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const MAX_DESCRIPTION = 1024;
export const MAX_LINES = 500;

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CITED_PAGE = /^(main|sdk|react|types|store-[a-z-]+)\/[A-Za-z0-9_./-]+\.md$/;

export function parseFrontmatter(text) {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(text);
  const values = {};
  if (!match) return values;
  for (const line of match[1].split('\n')) {
    const pair = /^([A-Za-z-]+):\s*(.*)$/.exec(line);
    if (pair) values[pair[1]] = pair[2].trim();
  }
  return values;
}

export function readSkills(skillsDir) {
  if (!existsSync(skillsDir)) return [];
  return readdirSync(skillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const file = join(skillsDir, entry.name, 'SKILL.md');
      const text = existsSync(file) ? readFileSync(file, 'utf8') : '';
      return { name: entry.name, description: parseFrontmatter(text).description ?? '', text };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Documentation pages a skill cites, as manifest ids (`module:path.adoc`). */
export function citedPages(text) {
  const ids = new Set();
  for (const match of text.matchAll(/`([^`\s]+)`/g)) {
    const span = match[1];
    if (span.includes('<') || !CITED_PAGE.test(span)) continue;
    const slash = span.indexOf('/');
    ids.add(`${span.slice(0, slash)}:${span.slice(slash + 1).replace(/\.md$/, '.adoc')}`);
  }
  return [...ids];
}

export function validateSkills(skillsDir, manifest) {
  const problems = [];
  const pageIds = manifest ? new Set(manifest.pages.map((page) => page.id)) : undefined;
  for (const { name, text } of readSkills(skillsDir)) {
    if (!text) {
      problems.push(`${name}: SKILL.md is missing`);
      continue;
    }
    const front = parseFrontmatter(text);
    if (front.name !== name) problems.push(`${name}: frontmatter name "${front.name ?? ''}" must match the directory`);
    if (/^description:\s*[^"'\s>|][^\n]*(: | #)/m.test(text.split('\n---')[0])) problems.push(`${name}: description has an unquoted ": " or " #", which is invalid YAML (the skills CLI skips the skill); wrap it in quotes`);
    if (!front.description) problems.push(`${name}: frontmatter description is missing`);
    else if (front.description.length > MAX_DESCRIPTION) problems.push(`${name}: description is ${front.description.length} characters, over ${MAX_DESCRIPTION}`);
    const lines = text.split('\n').length;
    if (lines > MAX_LINES) problems.push(`${name}: ${lines} lines, over ${MAX_LINES}`);
    if (pageIds) for (const id of citedPages(text)) if (!pageIds.has(id)) problems.push(`${name}: cites ${id}, which is not in the manifest`);
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const manifestIndex = process.argv.indexOf('--manifest');
  const manifest = manifestIndex > -1 ? JSON.parse(readFileSync(resolve(process.argv[manifestIndex + 1]), 'utf8')) : undefined;
  const skillsDir = join(ROOT, 'skills');
  const problems = validateSkills(skillsDir, manifest);
  for (const problem of problems) console.error(problem);
  if (problems.length) process.exit(1);
  console.log(`${readSkills(skillsDir).length} skills valid${manifest ? ' (citations checked)' : ''}.`);
}
