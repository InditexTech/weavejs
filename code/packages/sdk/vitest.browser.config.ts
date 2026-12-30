// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import path from 'node:path';
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import {
  mouse,
  touch,
} from './src/plugins/nodes-snapping/__tests__/locking.commands';

// Runs the tests that have to give the same result in every browser engine.
// The unit tests run in Node with `vitest.config.ts`.
export default defineConfig({
  resolve: {
    alias: {
      ['@']: path.resolve(__dirname, './src'),
    },
  },
  // found during a run, they make Vite reload the page and lose a test file
  optimizeDeps: {
    include: [
      'emittery',
      'hookable',
      'konva',
      'konva/lib/Stage',
      'konva/lib/types',
      'lodash/isEmpty',
      'lodash/isEqual',
      'lodash/isEqualWith',
      'lodash/orderBy',
      'pino',
      'uuid',
      'yjs',
      'zod',
    ],
  },
  test: {
    globals: false,
    include: [
      'src/**/*.browser.test.ts',
      'src/nodes/image/adjustments/__tests__/reference.test.ts',
    ],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      screenshotFailures: false,
      commands: { mouse, touch },
      instances: [{ browser: 'chromium' }, { browser: 'webkit' }],
    },
  },
});
