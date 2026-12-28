// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { createRequire } from 'node:module';
import type { WeaveStoreHorizontalSyncRedisConfig } from '@inditextech/weave-types';

export interface WeaveRedisClient {
  on(event: 'error', listener: (error: Error) => void): this;
  on(event: 'reconnecting', listener: (delay: number) => void): this;
  on(
    event: 'messageBuffer',
    listener: (channel: Buffer, message: Buffer) => void
  ): this;
  on(event: 'connect' | 'ready' | 'end', listener: () => void): this;
  off(
    event: 'messageBuffer',
    listener: (channel: Buffer, message: Buffer) => void
  ): this;
  publish(channel: string, message: Buffer): Promise<number>;
  subscribe(...channels: string[]): Promise<unknown>;
  unsubscribe(...channels: string[]): Promise<unknown>;
}

export type WeaveRedisClientConstructor = new (
  options: WeaveStoreHorizontalSyncRedisConfig
) => WeaveRedisClient;

const MODULE_NOT_FOUND_CODES = ['ERR_MODULE_NOT_FOUND', 'MODULE_NOT_FOUND'];

const nodeRequire = createRequire(import.meta.url);

const isMissingPackageError = (error: unknown, packageName: string): boolean =>
  error instanceof Error &&
  MODULE_NOT_FOUND_CODES.includes(
    (error as NodeJS.ErrnoException).code ?? ''
  ) &&
  error.message.includes(`'${packageName}'`);

// ioredis is an optional peer dependency, npm doesn't install it and doesn't
// warn when it is missing, so turn the raw module-not-found error into a clear
// one. It is loaded synchronously so a missing package fails the server at
// construction, instead of leaving it running without horizontal sync.
export const loadIoredis = (
  requireModule: (id: string) => unknown = nodeRequire
): WeaveRedisClientConstructor => {
  try {
    const loaded = requireModule('ioredis') as WeaveRedisClientConstructor & {
      default?: WeaveRedisClientConstructor;
    };
    return loaded.default ?? loaded;
  } catch (error) {
    if (isMissingPackageError(error, 'ioredis')) {
      throw new Error(
        'Redis horizontal sync requires the "ioredis" package. Install it with `npm install ioredis`, using the version required by @inditextech/weave-store-websockets. It is an optional peer dependency, so npm does not install it for you.',
        { cause: error }
      );
    }
    throw error;
  }
};
