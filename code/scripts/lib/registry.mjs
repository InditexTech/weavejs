// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { REGISTRY, run } from './isolated-npm.mjs';

const PING_URL = `${REGISTRY}-/ping`;

export const START_HINT =
  'Start it with `docker compose up -d verdaccio` (or `docker start verdaccio`) from code/, then run the command again.';

export async function ping() {
  try {
    const response = await fetch(PING_URL, {
      signal: AbortSignal.timeout(2000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function dockerAvailable() {
  try {
    const result = await run('docker', ['info']);
    return result.code === 0;
  } catch {
    return false;
  }
}

export async function ensureRegistry(codeDir) {
  if (await ping()) {
    return;
  }

  if (!(await dockerAvailable())) {
    throw new Error(
      `Local registry is not answering at ${PING_URL}. ${START_HINT}`,
    );
  }

  console.log('Local registry is down, starting it with docker compose...');
  const result = await run('docker', ['compose', 'up', '-d', 'verdaccio'], {
    cwd: codeDir,
    inherit: true,
  });
  if (result.code !== 0) {
    throw new Error(
      `docker compose could not start the registry. ${START_HINT}`,
    );
  }

  for (let attempt = 0; attempt < 30; attempt++) {
    if (await ping()) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(
    `Local registry did not answer at ${PING_URL} after starting.`,
  );
}

export async function stopRegistry(codeDir) {
  const result = await run('docker', ['compose', 'stop', 'verdaccio'], {
    cwd: codeDir,
    inherit: true,
  });
  if (result.code !== 0) {
    throw new Error('docker compose could not stop the registry.');
  }
}
