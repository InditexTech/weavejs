// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  REGISTRY,
  SNAPSHOT_VERSION_PATTERN,
  assertLocalRegistry,
  createIsolation,
  discoverPackages,
  rewriteManifest,
  run,
  runNpm,
  snapshotVersion,
  sortByDependencies,
} from './isolated-npm.mjs';

const codeDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);

const fake = (name, dependencies = {}) => ({
  name,
  manifest: { name, version: '1.0.0', dependencies },
});

test('orders packages so dependencies come first', () => {
  const sorted = sortByDependencies([
    fake('@inditextech/weave-react', { '@inditextech/weave-sdk': '1.0.0' }),
    fake('@inditextech/weave-sdk', { '@inditextech/weave-types': '1.0.0' }),
    fake('@inditextech/weave-types'),
  ]).map((pkg) => pkg.name);

  assert.deepEqual(sorted, [
    '@inditextech/weave-types',
    '@inditextech/weave-sdk',
    '@inditextech/weave-react',
  ]);
});

test('orders the real workspace with types before sdk', () => {
  const sorted = sortByDependencies(discoverPackages(codeDir)).map(
    (pkg) => pkg.name,
  );
  assert.ok(
    sorted.indexOf('@inditextech/weave-types') <
      sorted.indexOf('@inditextech/weave-sdk'),
  );
});

test('rejects a dependency cycle', () => {
  assert.throws(() =>
    sortByDependencies([fake('a', { b: '1' }), fake('b', { a: '1' })]),
  );
});

test('builds a unique snapshot version', () => {
  const version = snapshotVersion('5.14.0-SNAPSHOT', 1765432100);
  assert.equal(version, '5.14.0-SNAPSHOT.1765432100');
  assert.match(version, SNAPSHOT_VERSION_PATTERN);
  assert.doesNotMatch('5.13.0', SNAPSHOT_VERSION_PATTERN);
  assert.doesNotMatch('5.14.0-SNAPSHOT', SNAPSHOT_VERSION_PATTERN);
});

test('rewrites only internal dependencies', () => {
  const manifest = {
    name: '@inditextech/weave-sdk',
    version: '1.0.0',
    dependencies: { '@inditextech/weave-types': '1.0.0', yjs: '^13.0.0' },
    peerDependencies: { konva: '10.0.2' },
  };
  const next = rewriteManifest(
    manifest,
    '1.0.0.1765432100',
    new Set(['@inditextech/weave-types', '@inditextech/weave-sdk']),
  );

  assert.equal(next.version, '1.0.0.1765432100');
  assert.equal(
    next.dependencies['@inditextech/weave-types'],
    '1.0.0.1765432100',
  );
  assert.equal(next.dependencies.yjs, '^13.0.0');
  assert.equal(next.peerDependencies.konva, '10.0.2');
  assert.equal(manifest.version, '1.0.0');
});

test('does not let npm_config_* from the parent leak into the isolation', () => {
  process.env.npm_config_registry = 'https://registry.npmjs.org/';
  const isolation = createIsolation();
  try {
    assert.equal(isolation.env.npm_config_registry, undefined);
    assert.ok(isolation.env.NPM_CONFIG_USERCONFIG.startsWith(isolation.dir));
  } finally {
    delete process.env.npm_config_registry;
    isolation.cleanup();
  }
});

async function hostileSetup() {
  let hits = 0;
  const server = http.createServer((req, res) => {
    hits++;
    res.statusCode = 500;
    res.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const hostile = `http://127.0.0.1:${server.address().port}/`;
  const rc = [
    `registry=${hostile}`,
    `@inditextech:registry=${hostile}`,
    `//127.0.0.1:${server.address().port}/:_authToken=real-looking-token`,
    '',
  ].join('\n');

  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'weave-hostile-'));
  const home = path.join(root, 'home');
  const project = path.join(root, 'project');
  fs.mkdirSync(home);
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(home, '.npmrc'), rc);
  fs.writeFileSync(path.join(project, '.npmrc'), rc);
  fs.writeFileSync(
    path.join(project, 'package.json'),
    JSON.stringify({ name: 'hostile', version: '1.0.0' }),
  );

  return {
    project,
    home,
    hits: () => hits,
    close: () => {
      server.close();
      fs.rmSync(root, { recursive: true, force: true });
    },
  };
}

test('resolves to the local registry despite hostile user and project config', async () => {
  const hostile = await hostileSetup();
  const previousHome = process.env.HOME;
  process.env.HOME = hostile.home;
  const isolation = createIsolation();
  try {
    await assertLocalRegistry(isolation, hostile.project);

    const view = await runNpm(
      ['view', '@inditextech/weave-types', 'version', '--fetch-retries=0'],
      isolation,
      {
        cwd: hostile.project,
      },
    );
    assert.equal(hostile.hits(), 0, view.stderr);
  } finally {
    process.env.HOME = previousHome;
    isolation.cleanup();
    hostile.close();
  }
});

test('the hostile setup really is hostile without the isolation', async () => {
  const hostile = await hostileSetup();
  try {
    const env = { ...process.env, HOME: hostile.home };
    for (const key of Object.keys(env)) {
      if (key.toLowerCase().startsWith('npm_config_')) delete env[key];
    }
    await run(
      'npm',
      ['view', '@inditextech/weave-types', 'version', '--fetch-retries=0'],
      {
        cwd: hostile.project,
        env,
      },
    );
    assert.ok(hostile.hits() > 0);
  } finally {
    hostile.close();
  }
});

test('refuses when the registry does not resolve to the local one', async () => {
  const isolation = createIsolation();
  isolation.flags = isolation.flags.filter(
    (flag) => !flag.startsWith('--registry'),
  );
  isolation.flags.push('--registry=https://registry.npmjs.org/');
  try {
    await assert.rejects(
      () => assertLocalRegistry(isolation, codeDir),
      /Refusing to publish/,
    );
    assert.equal(REGISTRY, 'http://localhost:4873/');
  } finally {
    isolation.cleanup();
  }
});

test('resolves inside a workspace package despite the live project .npmrc', async () => {
  const isolation = createIsolation();
  try {
    for (const pkg of discoverPackages(codeDir)) {
      await assertLocalRegistry(isolation, pkg.dir);
    }
  } finally {
    isolation.cleanup();
  }
});
