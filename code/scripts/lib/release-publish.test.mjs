// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  lookupVersion,
  publishRelease,
  publishWithRetry,
} from './release-publish.mjs';

const pkg = (name) => ({ name, manifest: { name, version: '1.0.1' } });
const noWait = async () => {};
const quiet = () => {};
const reply =
  (status, body = {}) =>
  async () => ({ status, json: async () => body });

test('lookupVersion reports published with the gitHead on 200', async () => {
  const result = await lookupVersion('@a/b', '1.0.1', {
    fetchFn: reply(200, { gitHead: 'abc' }),
  });
  assert.deepEqual(result, { published: true, gitHead: 'abc' });
});

test('lookupVersion reports missing on 404', async () => {
  const result = await lookupVersion('@a/b', '1.0.1', { fetchFn: reply(404) });
  assert.deepEqual(result, { published: false });
});

test('lookupVersion retries a 5xx and then succeeds', async () => {
  const statuses = [503, 200];
  const fetchFn = async () => ({
    status: statuses.shift(),
    json: async () => ({}),
  });
  const result = await lookupVersion('@a/b', '1.0.1', {
    fetchFn,
    wait: noWait,
  });
  assert.equal(result.published, true);
});

test('lookupVersion throws instead of guessing on persistent errors', async () => {
  await assert.rejects(
    lookupVersion('@a/b', '1.0.1', {
      fetchFn: reply(500),
      wait: noWait,
      attempts: 2,
    }),
    /Could not check @a\/b@1\.0\.1/
  );
});

test('publishRelease skips published packages and publishes the rest in order', async () => {
  const done = new Set(['types']);
  const order = [];
  const summary = await publishRelease(
    [pkg('types'), pkg('sdk'), pkg('react')],
    {
      lookup: async (p) => ({ published: done.has(p.name) }),
      publish: async (p) => {
        order.push(p.name);
        done.add(p.name);
        return 0;
      },
      log: quiet,
    }
  );
  assert.deepEqual(order, ['sdk', 'react']);
  assert.deepEqual(summary.skipped, ['types@1.0.1']);
  assert.deepEqual(summary.published, ['sdk@1.0.1', 'react@1.0.1']);
});

test('publishRelease stops at the first failure', async () => {
  const order = [];
  await assert.rejects(
    publishRelease([pkg('types'), pkg('sdk'), pkg('react')], {
      lookup: async () => ({ published: false }),
      publish: async (p) => {
        order.push(p.name);
        return p.name === 'sdk' ? 1 : 0;
      },
      attempts: 2,
      wait: noWait,
      log: quiet,
    }),
    /Publish failed for sdk@1\.0\.1/
  );
  assert.deepEqual(order, ['types', 'sdk', 'sdk']);
});

test('publishWithRetry retries a failed publish and then succeeds', async () => {
  const codes = [1, 0];
  const result = await publishWithRetry(pkg('sdk'), {
    lookup: async () => ({ published: false }),
    publish: async () => codes.shift(),
    wait: noWait,
    log: quiet,
  });
  assert.equal(result, 'published');
});

test('publishWithRetry accepts a failed publish whose version reached npm', async () => {
  let calls = 0;
  const result = await publishWithRetry(pkg('sdk'), {
    lookup: async () => ({ published: true }),
    publish: async () => {
      calls++;
      return 1;
    },
    wait: noWait,
    log: quiet,
  });
  assert.equal(result, 'published');
  assert.equal(calls, 1);
});

test('publishRelease warns when a skipped package came from another commit', async () => {
  const logs = [];
  await publishRelease([pkg('types')], {
    head: 'bbbbbbbbbbbb',
    lookup: async () => ({ published: true, gitHead: 'aaaaaaaaaaaa' }),
    publish: async () => 0,
    log: (line) => logs.push(line),
  });
  assert.ok(logs.some((line) => line.startsWith('warning:')));
});
