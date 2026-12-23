// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { build } from 'tsdown';
import { normalizeAdjustmentsSource } from '../kernel';
import { createFakeEnvironment, JPEG, runWorkerSource } from './worker-harness';

const directory = mkdtempSync(path.join(tmpdir(), 'weave-worker-source-'));

afterAll(() => {
  rmSync(directory, { recursive: true, force: true });
});

// The functions of the adjustments are copied as text into the worker. The
// bundler is free to change them, so this builds the module with the bundler
// of the package, as the SDK is built, and runs the text it produces.
describe('the source of the worker, bundled', () => {
  it('still has everything it needs', async () => {
    await build({
      config: false,
      entry: {
        source: path.resolve(__dirname, '../worker-source.ts'),
      },
      outDir: directory,
      format: ['es'],
      target: 'es2023',
      platform: 'browser',
      dts: false,
      clean: false,
      silent: true,
      logLevel: 'silent',
    });

    const bundle = (await import(
      /* @vite-ignore */ pathToFileURL(path.join(directory, 'source.js')).href
    )) as { WEAVE_IMAGE_ADJUSTMENTS_WORKER_SOURCE: string };

    const base = `
      const files = new Map();
      async function getFile(url) {
        const response = await fetch(url);
        return response.ok ? response.blob() : undefined;
      }
      ${bundle.WEAVE_IMAGE_ADJUSTMENTS_WORKER_SOURCE}
      self.onmessage = async (event) => {
        await handleAdjustmentsMessage(event.data);
      };
    `;

    const env = createFakeEnvironment();
    env.files.set('https://example.com/a.jpg', JPEG());
    env.pixels = new Uint8ClampedArray([10, 20, 30, 255, 40, 50, 60, 200]);
    const worker = runWorkerSource(base, env);

    await worker.send({
      id: 1,
      type: 'render',
      url: 'https://example.com/a.jpg',
      adjustments: normalizeAdjustmentsSource({
        brightness: 100,
        sharpness: 50,
        saturation: 150,
        recolor: { type: 'tint', color: '#27466e' },
      }),
      options: { maxPixels: 16_777_216 },
    });

    expect(worker.posted[0].ok).toBe(true);
    expect(env.put).toHaveLength(1);
    expect(env.put[0][3]).toBe(255);
    expect(env.put[0][7]).toBe(200);
  }, 60_000);
});
