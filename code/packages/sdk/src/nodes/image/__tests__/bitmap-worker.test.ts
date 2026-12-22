// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WeaveBitmapWorker } from '../bitmap-worker';

type FakeWorkerInstance = {
  postMessage: ReturnType<typeof vi.fn>;
  terminate: ReturnType<typeof vi.fn>;
  onmessage: ((event: MessageEvent) => void) | null;
  onerror: (() => void) | null;
  onmessageerror: (() => void) | null;
};

describe('WeaveBitmapWorker', () => {
  let workers: FakeWorkerInstance[];

  beforeEach(() => {
    workers = [];
    vi.stubGlobal(
      'Worker',
      vi.fn(function (this: FakeWorkerInstance) {
        this.postMessage = vi.fn();
        this.terminate = vi.fn();
        this.onmessage = null;
        this.onerror = null;
        this.onmessageerror = null;
        workers.push(this);
      })
    );
    URL.createObjectURL = vi.fn(() => 'blob:worker');
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('sends the URL and the width to a worker and resolves with the bitmap it returns', async () => {
    const worker = new WeaveBitmapWorker();
    const result = worker.create('https://example.com/a.jpg', 512);

    expect(workers).toHaveLength(2);
    const target = workers.find((w) => w.postMessage.mock.calls.length > 0)!;
    const message = target.postMessage.mock.calls[0][0];
    expect(message).toMatchObject({
      url: 'https://example.com/a.jpg',
      width: 512,
    });

    const bitmap = { close: vi.fn() } as unknown as ImageBitmap;
    target.onmessage?.({
      data: { id: message.id, ok: true, bitmap },
    } as MessageEvent);
    await expect(result).resolves.toBe(bitmap);
  });

  it('sends the same file to the same worker, which keeps it', () => {
    const worker = new WeaveBitmapWorker();
    void worker.create('https://example.com/a.jpg', 256);
    void worker.create('https://example.com/a.jpg', 1024);

    const used = workers.filter((w) => w.postMessage.mock.calls.length > 0);
    expect(used).toHaveLength(1);
    expect(used[0].postMessage).toHaveBeenCalledTimes(2);
  });

  it('resolves with undefined when the worker could not make the bitmap', async () => {
    const worker = new WeaveBitmapWorker();
    const result = worker.create('https://example.com/a.jpg', 256);
    const target = workers.find((w) => w.postMessage.mock.calls.length > 0)!;
    const { id } = target.postMessage.mock.calls[0][0];

    target.onmessage?.({ data: { id, ok: false } } as MessageEvent);

    await expect(result).resolves.toBeUndefined();
    expect(worker.isAvailable()).toBe(true);
  });

  it('stops using workers, and resolves what is pending, when a worker fails to start', async () => {
    const worker = new WeaveBitmapWorker();
    const first = worker.create('https://example.com/a.jpg', 256);
    const second = worker.create('https://example.com/b.jpg', 256);

    workers[0].onerror?.();

    await expect(first).resolves.toBeUndefined();
    await expect(second).resolves.toBeUndefined();
    expect(worker.isAvailable()).toBe(false);
    expect(workers.every((w) => w.terminate.mock.calls.length === 1)).toBe(
      true
    );
    await expect(
      worker.create('https://example.com/c.jpg', 256)
    ).resolves.toBeUndefined();
  });

  it('resolves with undefined when a worker takes too long', async () => {
    vi.useFakeTimers();
    const worker = new WeaveBitmapWorker();
    const result = worker.create('https://example.com/a.jpg', 256);

    await vi.advanceTimersByTimeAsync(31_000);

    await expect(result).resolves.toBeUndefined();
  });

  it('is not available without Worker support', async () => {
    vi.stubGlobal('Worker', undefined);
    const worker = new WeaveBitmapWorker();
    expect(worker.isAvailable()).toBe(false);
    await expect(
      worker.create('https://example.com/a.jpg', 256)
    ).resolves.toBeUndefined();
  });

  it('closes a bitmap that arrives after its request was given up', () => {
    const worker = new WeaveBitmapWorker();
    void worker.create('https://example.com/a.jpg', 256);
    const target = workers.find((w) => w.postMessage.mock.calls.length > 0)!;
    const bitmap = { close: vi.fn() } as unknown as ImageBitmap;

    target.onmessage?.({ data: { id: 999, ok: true, bitmap } } as MessageEvent);

    expect(bitmap.close).toHaveBeenCalled();
  });
});
