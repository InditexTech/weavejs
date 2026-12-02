// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve as resolvePath } from 'node:path';
import type { VersionsFile } from './types';

const SDK = '@inditextech/weave-sdk';
const SDK_PATTERN = SDK.replace('/', String.raw`\/`);

export type DetectedVersion = {
  version: string;
  source: 'lockfile' | 'installed';
};

export type Resolution = {
  /** The version the project uses, or the version of this server when none is installed. */
  requested: string;
  source: 'lockfile' | 'installed' | 'own';
  /** The version whose documentation is served. */
  served: string;
  fallback: boolean;
  /** Present when the served version differs from the requested one. */
  notice?: string;
};

function lockfileVersion(dir: string): string | undefined {
  const npmLock = join(dir, 'package-lock.json');
  if (existsSync(npmLock)) {
    try {
      const lock = JSON.parse(readFileSync(npmLock, 'utf8'));
      const found = lock.packages?.[`node_modules/${SDK}`]?.version ?? lock.dependencies?.[SDK]?.version;
      if (found) return String(found);
    } catch {
      // an unreadable lockfile is treated as absent
    }
  }
  const pnpmLock = join(dir, 'pnpm-lock.yaml');
  if (existsSync(pnpmLock)) {
    const match = new RegExp(String.raw`${SDK_PATTERN}(?:@|\s*:\s*\n\s*specifier:[^\n]*\n\s*version:\s*)([0-9][0-9A-Za-z.+-]*)`).exec(readFileSync(pnpmLock, 'utf8'));
    if (match) return match[1];
  }
  const yarnLock = join(dir, 'yarn.lock');
  if (existsSync(yarnLock)) {
    const match = new RegExp(String.raw`"?${SDK_PATTERN}@[^\n]*:\n\s+version:?\s+"?([0-9][0-9A-Za-z.+-]*)"?`).exec(readFileSync(yarnLock, 'utf8'));
    if (match) return match[1];
  }
  return undefined;
}

function installedVersion(dir: string): string | undefined {
  const file = join(dir, 'node_modules', SDK, 'package.json');
  if (!existsSync(file)) return undefined;
  try {
    return JSON.parse(readFileSync(file, 'utf8')).version;
  } catch {
    return undefined;
  }
}

/** Finds the Weave.js version a project uses: its lockfile first, then the installed SDK, walking up to the repository root. */
export function detectProjectVersion(projectDir: string): DetectedVersion | undefined {
  let dir = resolvePath(projectDir);
  for (;;) {
    const fromLock = lockfileVersion(dir);
    if (fromLock) return { version: fromLock, source: 'lockfile' };
    const fromModules = installedVersion(dir);
    if (fromModules) return { version: fromModules, source: 'installed' };
    const parent = dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

/**
 * Chooses the documentation to serve. A requested version with published documentation is
 * served as is; otherwise the latest stable version is served and the notice says so.
 */
export function resolveVersion(args: { detected: DetectedVersion | undefined; ownVersion: string; versions: VersionsFile | undefined }): Resolution {
  const requested = args.detected?.version ?? args.ownVersion;
  const source = args.detected?.source ?? 'own';
  const published = args.versions?.versions ?? [];
  if (published.some((entry) => entry.version === requested)) {
    return { requested, source, served: requested, fallback: false };
  }
  const latest = published.find((entry) => entry.latest) ?? published.find((entry) => !entry.prerelease);
  if (!latest) {
    throw new Error(`No published documentation was found for Weave.js ${requested} and no stable version is listed. Check the network connection and the docs URL.`);
  }
  return {
    requested,
    source,
    served: latest.version,
    fallback: true,
    notice: `Documentation for Weave.js ${requested} is not published yet; showing the latest stable version, ${latest.version}. Check the release notes for what differs.`,
  };
}
