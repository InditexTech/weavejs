// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const REGISTRY = 'http://localhost:4873/';
export const SCOPE = '@inditextech';

const DEPENDENCY_FIELDS = [
  'dependencies',
  'devDependencies',
  'peerDependencies',
  'optionalDependencies',
];

export function discoverPackages(codeDir) {
  const packagesDir = path.join(codeDir, 'packages');
  return fs
    .readdirSync(packagesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(packagesDir, entry.name))
    .filter((dir) => fs.existsSync(path.join(dir, 'package.json')))
    .map((dir) => {
      const manifestPath = path.join(dir, 'package.json');
      const raw = fs.readFileSync(manifestPath, 'utf8');
      const manifest = JSON.parse(raw);
      return {
        name: manifest.name,
        dir,
        manifestPath,
        raw,
        manifest,
        private: manifest.private === true,
      };
    });
}

export function internalDependencies(manifest, names) {
  const found = new Set();
  for (const field of DEPENDENCY_FIELDS) {
    for (const dep of Object.keys(manifest[field] ?? {})) {
      if (names.has(dep)) {
        found.add(dep);
      }
    }
  }
  return [...found];
}

export function sortByDependencies(packages) {
  const names = new Set(packages.map((pkg) => pkg.name));
  const byName = new Map(packages.map((pkg) => [pkg.name, pkg]));
  const sorted = [];
  const state = new Map();

  const visit = (pkg) => {
    const current = state.get(pkg.name);
    if (current === 'done') {
      return;
    }
    if (current === 'visiting') {
      throw new Error(`Dependency cycle through ${pkg.name}`);
    }
    state.set(pkg.name, 'visiting');
    for (const dep of internalDependencies(pkg.manifest, names).sort()) {
      visit(byName.get(dep));
    }
    state.set(pkg.name, 'done');
    sorted.push(pkg);
  };

  [...packages]
    .sort((a, b) => a.name.localeCompare(b.name))
    .forEach((pkg) => visit(pkg));

  return sorted;
}

export function snapshotVersion(current, epochSeconds) {
  return `${current}.${epochSeconds}`;
}

export const SNAPSHOT_VERSION_PATTERN =
  /^\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+)?\.\d{9,11}$/;

export function rewriteManifest(manifest, version, names) {
  const next = structuredClone(manifest);
  next.version = version;
  for (const field of DEPENDENCY_FIELDS) {
    for (const dep of Object.keys(next[field] ?? {})) {
      if (names.has(dep)) {
        next[field][dep] = version;
      }
    }
  }
  return next;
}

export function missingBuildOutput(pkg) {
  const files = Array.isArray(pkg.manifest.files) ? pkg.manifest.files : [];
  return files.filter(
    (entry) =>
      !entry.includes('*') && !fs.existsSync(path.join(pkg.dir, entry)),
  );
}

export function createIsolation() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'weave-local-npm-'));
  const userconfig = path.join(dir, 'npmrc');
  const globalconfig = path.join(dir, 'global-npmrc');
  const host = new URL(REGISTRY).host;

  fs.writeFileSync(
    userconfig,
    [
      `registry=${REGISTRY}`,
      `${SCOPE}:registry=${REGISTRY}`,
      `//${host}/:_authToken=local-dummy-token`,
      '',
    ].join('\n'),
  );
  fs.writeFileSync(globalconfig, '');

  // npm scripts export every resolved setting as npm_config_*, which would
  // otherwise leak the real registry and token into the child processes.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([key]) => !key.toLowerCase().startsWith('npm_config_'),
    ),
  );
  env.NPM_CONFIG_USERCONFIG = userconfig;
  env.NPM_CONFIG_GLOBALCONFIG = globalconfig;

  return {
    dir,
    env,
    flags: [
      `--registry=${REGISTRY}`,
      `--${SCOPE}:registry=${REGISTRY}`,
      `--userconfig=${userconfig}`,
      `--globalconfig=${globalconfig}`,
    ],
    cleanup() {
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

export function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env ?? process.env,
      stdio: options.inherit ? 'inherit' : ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout?.on('data', (chunk) => (stdout += chunk));
    child.stderr?.on('data', (chunk) => (stderr += chunk));
    child.on('error', reject);
    child.on('close', (code, signal) =>
      resolve({ code: code ?? 1, signal, stdout, stderr }),
    );
  });
}

export function runNpm(args, isolation, options = {}) {
  return run('npm', [...args, ...isolation.flags], {
    ...options,
    env: isolation.env,
  });
}

export async function assertLocalRegistry(isolation, cwd) {
  const checks = [
    ['registry', REGISTRY],
    [`${SCOPE}:registry`, REGISTRY],
  ];
  for (const [key, expected] of checks) {
    const result = await runNpm(
      ['config', 'get', key, '--workspaces=false'],
      isolation,
      {
        cwd,
      },
    );
    const resolved = result.stdout.trim();
    if (result.code !== 0 || resolved !== expected) {
      throw new Error(
        `Refusing to publish: npm resolves "${key}" to "${resolved}" in ${cwd}, expected "${expected}".`,
      );
    }
  }
}
