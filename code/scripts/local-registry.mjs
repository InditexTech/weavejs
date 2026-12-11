// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SNAPSHOT_VERSION_PATTERN,
  assertLocalRegistry,
  createIsolation,
  discoverPackages,
  runNpm,
} from './lib/isolated-npm.mjs';
import { ensureRegistry, stopRegistry } from './lib/registry.mjs';

const codeDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);

async function clean() {
  await ensureRegistry(codeDir);
  const isolation = createIsolation();
  try {
    await assertLocalRegistry(isolation, codeDir);
    let removed = 0;
    for (const pkg of discoverPackages(codeDir)) {
      const view = await runNpm(
        ['view', pkg.name, 'versions', '--json'],
        isolation,
        {
          cwd: codeDir,
        },
      );
      if (view.code !== 0) {
        continue;
      }
      const parsed = JSON.parse(view.stdout || '[]');
      const versions = (Array.isArray(parsed) ? parsed : [parsed]).filter(
        (version) => SNAPSHOT_VERSION_PATTERN.test(version),
      );
      for (const version of versions) {
        const result = await runNpm(
          ['unpublish', `${pkg.name}@${version}`, '--force'],
          isolation,
          { cwd: codeDir },
        );
        if (result.code !== 0) {
          throw new Error(
            `Could not unpublish ${pkg.name}@${version}\n${result.stderr}`,
          );
        }
        removed++;
        console.log(`removed ${pkg.name}@${version}`);
      }
    }
    console.log(
      `Removed ${removed} snapshot version(s) from the local registry.`,
    );
  } finally {
    isolation.cleanup();
  }
}

const commands = {
  up: async () => {
    await ensureRegistry(codeDir);
    console.log('Local registry is up at http://localhost:4873/');
  },
  down: () => stopRegistry(codeDir),
  clean,
};

const command = process.argv[2];
if (!commands[command]) {
  console.error('Usage: local-registry.mjs <up|down|clean>');
  process.exit(1);
}

try {
  await commands[command]();
} catch (error) {
  console.error(`\n${error.message}`);
  process.exit(1);
}
