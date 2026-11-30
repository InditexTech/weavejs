// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { loadIoredis } from '../loader';

const missingModuleError = (id: string, code: string, requireStack: string) =>
  Object.assign(
    new Error(`Cannot find module '${id}'\nRequire stack:\n- ${requireStack}`),
    { code }
  );

const failingRequire = (error: unknown) => () => {
  throw error;
};

describe('loadIoredis', () => {
  it('1.1 returns the ioredis constructor when the package is installed', () => {
    const Redis = loadIoredis();
    expect(typeof Redis).toBe('function');
    expect(Redis.name).toBe('Redis');
  });

  it('1.2 returns the default export when the module has one', () => {
    class FakeRedis {}
    expect(loadIoredis(() => ({ default: FakeRedis }))).toBe(FakeRedis);
  });

  it('1.3 returns the module itself when it has no default export', () => {
    class FakeRedis {}
    expect(loadIoredis(() => FakeRedis)).toBe(FakeRedis);
  });

  it.each(['ERR_MODULE_NOT_FOUND', 'MODULE_NOT_FOUND'])(
    '2.1 explains how to install ioredis when it is missing (%s)',
    (code) => {
      const cause = missingModuleError(
        'ioredis',
        code,
        '/app/node_modules/@inditextech/weave-store-websockets/dist/server.js'
      );

      let thrown: Error | undefined;
      try {
        loadIoredis(failingRequire(cause));
      } catch (error) {
        thrown = error as Error;
      }

      expect(thrown?.message).toContain(
        'Redis horizontal sync requires the "ioredis" package. Install it with `npm install ioredis`'
      );
      expect(thrown?.cause).toBe(cause);
    }
  );

  it('2.2 rethrows the original error when a dependency of ioredis is missing', () => {
    const error = missingModuleError(
      'cluster-key-slot',
      'MODULE_NOT_FOUND',
      '/app/node_modules/ioredis/built/cluster/index.js'
    );

    expect(() => loadIoredis(failingRequire(error))).toThrow(error);
  });

  it('2.3 rethrows errors that are not about missing modules', () => {
    const error = new Error("Cannot find module 'ioredis' binding");

    expect(() => loadIoredis(failingRequire(error))).toThrow(error);
  });
});
