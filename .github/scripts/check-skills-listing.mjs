#!/usr/bin/env node
// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Guards what `npx skills add InditexTech/weavejs --list` shows. Every skill found in the
// directories the skills CLI scans must be one of:
//   - a user-facing skill, i.e. one in the root `skills/` directory,
//   - hidden: marked `metadata.internal: true`, or recorded in `skills-lock.json`
//     (the CLI hides lock-managed skills),
//   - a generated skill named in `skills-allowlist.json` (`openspec update` rewrites those
//     files, so a flag would be lost).
// A skill folder without a valid `name` is reported too: the CLI skips it with a warning.
//
//   node .github/scripts/check-skills-listing.mjs

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');
export const SCANNED = ['skills', '.agents/skills', '.claude/skills', '.opencode/skills', 'agent/skills'];

export function frontmatter(text) {
  const match = /^---\n([\s\S]*?)\n---/.exec(text);
  return match ? match[1] : '';
}

export function isInternal(front) {
  return /^\s+internal:\s*("?)(true|1)\1\s*$/m.test(front);
}

export function listSkills(root, scanned = SCANNED) {
  const found = [];
  for (const rel of scanned) {
    const dir = join(root, rel);
    if (!existsSync(dir)) continue;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
      const file = join(dir, entry.name, 'SKILL.md');
      if (!existsSync(file)) continue;
      const front = frontmatter(readFileSync(file, 'utf8'));
      const name = /^name:\s*(.+)$/m.exec(front)?.[1].trim();
      found.push({ dir: `${rel}/${entry.name}`, name, internal: isInternal(front), userFacing: rel === 'skills' });
    }
  }
  return found;
}

export function checkListing(skills, { locked = [], generated = [] }) {
  const problems = [];
  const seen = new Set();
  for (const skill of skills) {
    if (!skill.name) {
      problems.push(`${skill.dir}: SKILL.md has no \`name\`; the skills CLI skips it with a warning`);
      continue;
    }
    if (skill.userFacing || seen.has(skill.name)) continue;
    seen.add(skill.name);
    if (skill.internal || locked.includes(skill.name) || generated.includes(skill.name)) continue;
    problems.push(`${skill.dir}: "${skill.name}" would show in the skills listing. Mark it \`metadata.internal: true\`, or add it to .github/scripts/skills-allowlist.json if a tool generates it`);
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const lockFile = join(ROOT, 'skills-lock.json');
  const locked = existsSync(lockFile) ? Object.keys(JSON.parse(readFileSync(lockFile, 'utf8')).skills ?? {}) : [];
  const { generated } = JSON.parse(readFileSync(join(HERE, 'skills-allowlist.json'), 'utf8'));
  const problems = checkListing(listSkills(ROOT), { locked, generated });
  for (const problem of problems) console.error(problem);
  if (problems.length) process.exit(1);
  console.log('Skills listing shows only the intended skills.');
}
