// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { Weave } from '@/weave';
import type { WeaveDocumentSettledEvent } from '@/types';

export const WEAVE_DOCUMENT_SETTLED_DEFAULTS = {
  debounceMs: 1000,
  maxWaitMs: 10_000,
};

const ASYNC_POLL_MS = 100;

/**
 * Emits `onDocumentSettled` once the document stopped changing and what it
 * holds has loaded.
 */
export class WeaveDocumentSettledManager {
  private timer?: ReturnType<typeof setTimeout>;
  private firstChangeAt?: number;
  private local = false;
  private remote = false;

  constructor(private readonly instance: Weave) {}

  changed(isLocal: boolean): void {
    if (isLocal) {
      this.local = true;
    } else {
      this.remote = true;
    }
    this.firstChangeAt ??= Date.now();
    this.schedule(this.options().debounceMs);
  }

  destroy(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.reset();
  }

  private options() {
    return {
      ...WEAVE_DOCUMENT_SETTLED_DEFAULTS,
      ...this.instance.getConfiguration().documentSettled,
    };
  }

  private reset() {
    this.firstChangeAt = undefined;
    this.local = false;
    this.remote = false;
  }

  private remaining(): number {
    return (
      this.options().maxWaitMs - (Date.now() - (this.firstChangeAt ?? 0))
    );
  }

  private schedule(delay: number) {
    clearTimeout(this.timer);
    this.timer = setTimeout(
      () => this.emit(),
      Math.max(0, Math.min(delay, this.remaining()))
    );
  }

  private emit() {
    if (!this.instance.asyncElementsLoaded() && this.remaining() > 0) {
      this.schedule(ASYNC_POLL_MS);
      return;
    }

    const event = { local: this.local, remote: this.remote };
    this.timer = undefined;
    this.reset();
    this.instance.emitEvent<WeaveDocumentSettledEvent>(
      'onDocumentSettled',
      event
    );
  }
}
