// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  REGISTRY,
  SCOPE,
  assertLocalRegistry,
  createIsolation,
  discoverPackages,
  missingBuildOutput,
  rewriteManifest,
  run,
  runNpm,
  snapshotVersion,
  sortByDependencies,
} from './lib/isolated-npm.mjs';
import { ensureRegistry } from './lib/registry.mjs';

const codeDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);
const skipBuild = process.argv.includes('--skip-build');

if (process.argv.includes('--help')) {
  console.log(`Usage: npm run publish:local [-- --skip-build]

Builds and publishes every non-private package to the local Verdaccio at ${REGISTRY}
under a unique <version>.<epoch> version and the "snapshot" dist-tag.
It never reads or edits your npm configuration and never contacts another registry.`);
  process.exit(0);
}

async function assertCleanTree() {
  const result = await run(
    'git',
    [
      'status',
      '--porcelain',
      '--',
      'packages/*/package.json',
      'package-lock.json',
    ],
    { cwd: codeDir },
  );
  if (result.code !== 0) {
    throw new Error(`git status failed.\n${result.stderr}`);
  }
  const dirty = result.stdout.trim();
  if (dirty) {
    throw new Error(
      `Refusing to run: these files have uncommitted changes (commit or discard them first):\n${dirty}`,
    );
  }
}

async function build() {
  const result = await run('npm', ['run', 'build'], {
    cwd: codeDir,
    inherit: true,
  });
  if (result.code !== 0) {
    throw new Error('Build failed.');
  }
}

function printBlocks(packages, version) {
  const names = packages.map((pkg) => pkg.name);
  console.log(
    `\nPublished ${packages.length} packages at version ${version}\n`,
  );
  console.log('Use it in another repository (no npm config changes needed):\n');
  console.log(
    `  npm install ${names.map((name) => `${name}@${version}`).join(' ')} \\\n    --${SCOPE}:registry=${REGISTRY}\n`,
  );
  console.log('Go back to released versions when you are done:\n');
  console.log(
    `  npm install ${names.map((name) => `${name}@<released version>`).join(' ')}\n  grep -c localhost package-lock.json   # must print 0, never commit a lockfile that mentions it\n`,
  );
  console.log(
    'Remove the snapshots from the local registry: npm run local:clean',
  );
}

async function main() {
  const packages = sortByDependencies(
    discoverPackages(codeDir).filter((pkg) => !pkg.private),
  );
  const names = new Set(packages.map((pkg) => pkg.name));

  await ensureRegistry(codeDir);
  await assertCleanTree();

  if (skipBuild) {
    const missing = packages.filter(
      (pkg) => missingBuildOutput(pkg).length > 0,
    );
    if (missing.length > 0) {
      throw new Error(
        `--skip-build used but build output is missing for: ${missing.map((pkg) => pkg.name).join(', ')}`,
      );
    }
  } else {
    await build();
  }

  const isolation = createIsolation();
  const touched = [];
  const restore = () => {
    for (const pkg of touched.splice(0)) {
      try {
        fs.writeFileSync(pkg.manifestPath, pkg.raw);
      } catch (error) {
        console.error(
          `Could not restore ${pkg.manifestPath}, run: git checkout -- ${pkg.manifestPath}\n${error.message}`,
        );
        process.exitCode = 1;
      }
    }
  };
  const onSignal = (signal) => {
    restore();
    isolation.cleanup();
    process.exit(signal === 'SIGINT' ? 130 : 143);
  };
  process.on('SIGINT', onSignal);
  process.on('SIGTERM', onSignal);

  try {
    for (const pkg of packages) {
      await assertLocalRegistry(isolation, pkg.dir);
    }

    const version = snapshotVersion(
      packages[0].manifest.version,
      Math.floor(Date.now() / 1000),
    );

    for (const pkg of packages) {
      touched.push(pkg);
      fs.writeFileSync(
        pkg.manifestPath,
        `${JSON.stringify(rewriteManifest(pkg.manifest, version, names), null, 2)}\n`,
      );
    }

    for (const pkg of packages) {
      console.log(`publishing ${pkg.name}@${version}`);
      const result = await runNpm(
        ['publish', '--tag', 'snapshot', '--access', 'public'],
        isolation,
        { cwd: pkg.dir },
      );
      if (result.code !== 0) {
        throw new Error(`Publish failed for ${pkg.name}\n${result.stderr}`);
      }
    }

    restore();

    for (const pkg of packages) {
      const result = await runNpm(
        ['view', `${pkg.name}@${version}`, 'version'],
        isolation,
        { cwd: codeDir },
      );
      if (result.code !== 0 || result.stdout.trim() !== version) {
        throw new Error(
          `${pkg.name}@${version} was not found in the local registry.`,
        );
      }
    }

    printBlocks(packages, version);
  } finally {
    restore();
    isolation.cleanup();
    process.off('SIGINT', onSignal);
    process.off('SIGTERM', onSignal);
  }
}

try {
  await main();
} catch (error) {
  console.error(`\n${error.message}`);
  process.exitCode = 1;
}
