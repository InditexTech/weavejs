// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  discoverPackages,
  run,
  sortByDependencies,
} from './lib/isolated-npm.mjs';
import { lookupVersion, publishRelease } from './lib/release-publish.mjs';

const codeDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
);

async function main() {
  const packages = sortByDependencies(
    discoverPackages(codeDir).filter((pkg) => !pkg.private)
  );
  const head = (
    await run('git', ['rev-parse', 'HEAD'], { cwd: codeDir })
  ).stdout.trim();

  const summary = await publishRelease(packages, {
    head,
    lookup: (pkg) => lookupVersion(pkg.name, pkg.manifest.version),
    publish: async (pkg) => {
      const result = await run(
        'npm',
        ['publish', '--access', 'public', '--verbose'],
        {
          cwd: pkg.dir,
          inherit: true,
        }
      );
      return result.code;
    },
  });

  console.log(`\nPublished: ${summary.published.join(', ') || 'none'}`);
  console.log(`Already on npm: ${summary.skipped.join(', ') || 'none'}`);
}

try {
  await main();
} catch (error) {
  console.error(`\n${error.message}`);
  process.exitCode = 1;
}
