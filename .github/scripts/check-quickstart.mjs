#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Type-checks the code of the Quickstart (docs/src/modules/main/examples/quickstart) against the
// Weave.js packages of this workspace, installed the way a user gets them: from packed tarballs.
// It also checks that the pins in the example match what the packages require.
//
//   node .github/scripts/check-quickstart.mjs              # pins, then pack, install and tsc
//   node .github/scripts/check-quickstart.mjs --pins-only  # only the pins (no install)
//   node .github/scripts/check-quickstart.mjs --keep       # also print the project folder, to run it by hand
//
// The packages must be built first (`npm run build` in code/).

import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const EXAMPLE = join(ROOT, 'docs/src/modules/main/examples/quickstart');
const PLACEHOLDER = '{weave-version}';
const WEAVE_PACKAGES = {
  '@inditextech/weave-react': 'react',
  '@inditextech/weave-renderer-konva-base': 'renderer-konva-base',
  '@inditextech/weave-sdk': 'sdk',
  '@inditextech/weave-store-standalone': 'store-standalone',
  '@inditextech/weave-types': 'types',
};

/** `18.3.1` satisfies `>= 18.2.0 && < 19`. Only the shapes used by the Weave.js peer ranges are supported. */
export function satisfies(version, range) {
  const parts = (value) => value.split('.').map((part) => Number(part));
  const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || (a[2] ?? 0) - (b[2] ?? 0);
  const v = parts(version);
  return range.split('&&').every((clause) => {
    const match = /^\s*(>=|<=|>|<|=)?\s*(\d+(?:\.\d+){0,2})\s*$/.exec(clause);
    if (!match) throw new Error(`Unsupported range: ${range}`);
    const bound = parts(match[2]);
    while (bound.length < 3) bound.push(0);
    const result = compare(v, bound);
    return { '>=': result >= 0, '<=': result <= 0, '>': result > 0, '<': result < 0, '=': result === 0, undefined: result === 0 }[match[1]];
  });
}

/** Problems with the pins of the example against the peer dependencies the packages declare. */
export function checkPins(example, peers) {
  const problems = [];
  const all = { ...example.dependencies, ...example.devDependencies };
  for (const [name, range] of Object.entries(peers)) {
    const pinned = all[name];
    if (!pinned) continue;
    if (!/^\d/.test(range)) {
      if (!satisfies(pinned, range)) problems.push(`${name} is ${pinned}, the packages require ${range}`);
    } else if (pinned !== range) {
      problems.push(`${name} is ${pinned}, the packages pin ${range}`);
    }
  }
  for (const name of Object.keys(WEAVE_PACKAGES)) {
    if (example.dependencies?.[name] !== PLACEHOLDER) problems.push(`${name} must use the ${PLACEHOLDER} placeholder`);
  }
  return problems;
}

function peersOf(...packages) {
  const peers = {};
  for (const dir of packages) {
    const pkg = JSON.parse(readFileSync(join(ROOT, 'code/packages', dir, 'package.json'), 'utf8'));
    Object.assign(peers, pkg.peerDependencies);
  }
  return peers;
}

function run(command, args, options) {
  const result = spawnSync(command, args, { encoding: 'utf8', ...options });
  if (result.status !== 0) {
    console.error(`${command} ${args.join(' ')} failed\n${result.stdout}\n${result.stderr}`);
    process.exit(1);
  }
  return result.stdout;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const example = JSON.parse(readFileSync(join(EXAMPLE, 'package.json'), 'utf8'));
  const problems = checkPins(example, peersOf('sdk', 'react', 'store-standalone', 'renderer-konva-base'));
  for (const problem of problems) console.error(problem);
  if (problems.length) process.exit(1);
  console.log('Quickstart pins match the packages.');
  if (process.argv.includes('--pins-only')) process.exit(0);

  const work = mkdtempSync(join(tmpdir(), 'weave-quickstart-'));
  const tarballs = join(work, 'tarballs');
  const project = join(work, 'project');
  run('mkdir', ['-p', tarballs]);
  const overrides = {};
  for (const [name, dir] of Object.entries(WEAVE_PACKAGES)) {
    const packageDir = join(ROOT, 'code/packages', dir);
    if (!existsSync(join(packageDir, 'dist'))) {
      console.error(`${name} is not built. Run \`npm run build\` in code/ first.`);
      process.exit(1);
    }
    const file = run('npm', ['pack', '--silent', '--pack-destination', tarballs], { cwd: packageDir }).trim().split('\n').pop();
    overrides[name] = `file:${join(tarballs, file)}`;
  }
  cpSync(EXAMPLE, project, { recursive: true });
  const manifest = JSON.parse(readFileSync(join(project, 'package.json'), 'utf8'));
  for (const name of Object.keys(WEAVE_PACKAGES)) manifest.dependencies[name] = overrides[name];
  manifest.overrides = overrides;
  writeFileSync(join(project, 'package.json'), JSON.stringify(manifest, null, 2));
  run('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: project });
  run('npx', ['tsc', '--noEmit', '-p', '.'], { cwd: project });
  console.log('Quickstart code type-checks against the workspace packages.');
  if (process.argv.includes('--keep')) console.log(`Project: ${project}`);
}
