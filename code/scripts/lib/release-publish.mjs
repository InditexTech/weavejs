// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

export const NPM_REGISTRY = 'https://registry.npmjs.org/';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function lookupVersion(
  name,
  version,
  {
    fetchFn = fetch,
    registry = NPM_REGISTRY,
    attempts = 4,
    delayMs = 2000,
    wait = sleep,
  } = {}
) {
  const url = `${registry}${encodeURIComponent(name)}/${version}`;
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetchFn(url, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(30000),
      });
      if (response.status === 200) {
        const body = await response.json();
        return { published: true, gitHead: body.gitHead };
      }
      if (response.status === 404) {
        return { published: false };
      }
      lastError = new Error(`HTTP ${response.status} from ${url}`);
    } catch (error) {
      lastError = error;
    }
    if (attempt < attempts) {
      await wait(delayMs * attempt);
    }
  }
  throw new Error(`Could not check ${name}@${version}: ${lastError.message}`);
}

export async function publishWithRetry(
  pkg,
  {
    lookup,
    publish,
    attempts = 3,
    delayMs = 30000,
    wait = sleep,
    log = console.log,
  }
) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const code = await publish(pkg);
    if (code === 0) {
      return 'published';
    }
    // The upload may have gone through even though npm reported a failure.
    if ((await lookup(pkg)).published) {
      log(
        `${pkg.name}@${pkg.manifest.version} is on npm after a failed publish, continuing`
      );
      return 'published';
    }
    if (attempt === attempts) {
      throw new Error(
        `Publish failed for ${pkg.name}@${pkg.manifest.version} after ${attempts} attempts`
      );
    }
    log(
      `Publish of ${pkg.name} failed (attempt ${attempt}/${attempts}), retrying`
    );
    await wait(delayMs * attempt);
  }
}

export async function publishRelease(
  packages,
  { lookup, publish, head, attempts, delayMs, wait, log = console.log }
) {
  const summary = { published: [], skipped: [] };
  for (const pkg of packages) {
    const id = `${pkg.name}@${pkg.manifest.version}`;
    const found = await lookup(pkg);
    if (found.published) {
      if (head && found.gitHead && found.gitHead !== head) {
        log(
          `warning: ${id} was published from ${found.gitHead.slice(
            0,
            9
          )}, current commit is ${head.slice(0, 9)}`
        );
      }
      log(`skip ${id}: already on npm`);
      summary.skipped.push(id);
      continue;
    }
    log(`publish ${id}`);
    await publishWithRetry(pkg, {
      lookup,
      publish,
      attempts,
      delayMs,
      wait,
      log,
    });
    summary.published.push(id);
  }
  return summary;
}
