// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Weave } from '@/weave';
import { WeaveDocumentSettledManager } from '../document-settled';

vi.mock('@/weave', () => ({ Weave: class MockWeave {} }));

describe('WeaveDocumentSettledManager', () => {
  beforeEach(() => vi.useFakeTimers({ now: 1000 }));
  afterEach(() => vi.useRealTimers());

  function setup(loaded = () => true) {
    const emitEvent = vi.fn();
    const manager = new WeaveDocumentSettledManager({
      emitEvent,
      asyncElementsLoaded: loaded,
      getConfiguration: () => ({
        documentSettled: { debounceMs: 500, maxWaitMs: 3000 },
      }),
    } as unknown as Weave);

    return { manager, emitEvent };
  }

  it('emits once after the changes stop, saying who changed', () => {
    const { manager, emitEvent } = setup();
    manager.changed(true);
    vi.advanceTimersByTime(400);
    manager.changed(false);
    vi.advanceTimersByTime(499);
    expect(emitEvent).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(emitEvent).toHaveBeenCalledExactlyOnceWith('onDocumentSettled', {
      local: true,
      remote: true,
    });

    manager.changed(false);
    vi.advanceTimersByTime(500);
    expect(emitEvent).toHaveBeenLastCalledWith('onDocumentSettled', {
      local: false,
      remote: true,
    });
  });

  it('does not wait forever under constant changes', () => {
    const { manager, emitEvent } = setup();
    for (let elapsed = 0; elapsed < 3200; elapsed += 200) {
      manager.changed(false);
      vi.advanceTimersByTime(200);
    }
    expect(emitEvent).toHaveBeenCalledTimes(1);
  });

  it('waits for async elements, up to the maximum', () => {
    let loaded = false;
    const { manager, emitEvent } = setup(() => loaded);
    manager.changed(true);
    vi.advanceTimersByTime(1500);
    expect(emitEvent).not.toHaveBeenCalled();
    loaded = true;
    vi.advanceTimersByTime(100);
    expect(emitEvent).toHaveBeenCalledTimes(1);

    loaded = false;
    manager.changed(true);
    vi.advanceTimersByTime(3000);
    expect(emitEvent).toHaveBeenCalledTimes(2);
  });

  it('emits nothing once destroyed', () => {
    const { manager, emitEvent } = setup();
    manager.changed(true);
    manager.destroy();
    vi.advanceTimersByTime(5000);
    expect(emitEvent).not.toHaveBeenCalled();
  });
});
