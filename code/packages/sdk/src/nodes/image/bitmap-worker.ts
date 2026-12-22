// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// The worker is created from this source, as a Blob, so it does not depend on
// where the bundler or the app serves files from. It downloads the image (from
// the HTTP cache when it can), keeps the files up to a limit, and makes the
// bitmap, so neither the download nor the decode go through the main thread.
const WORKER_SOURCE = `
const LIMIT = ${256 * 1024 * 1024};
const files = new Map();
const downloads = new Map();
let bytes = 0;

async function getFile(url) {
  const cached = files.get(url);
  if (cached) {
    files.delete(url);
    files.set(url, cached);
    return cached;
  }

  let download = downloads.get(url);
  if (!download) {
    download = (async () => {
      try {
        const response = await fetch(url, { mode: 'cors', cache: 'force-cache' });
        if (!response.ok) return undefined;
        const blob = await response.blob();
        if (blob.size <= LIMIT) {
          files.set(url, blob);
          bytes += blob.size;
          for (const [key, stored] of files) {
            if (bytes <= LIMIT) break;
            files.delete(key);
            bytes -= stored.size;
          }
        }
        return blob;
      } catch (error) {
        return undefined;
      } finally {
        downloads.delete(url);
      }
    })();
    downloads.set(url, download);
  }
  return download;
}

self.onmessage = async (event) => {
  const { id, url, width } = event.data;
  try {
    const blob = await getFile(url);
    if (!blob) {
      self.postMessage({ id, ok: false });
      return;
    }
    const bitmap = width
      ? await createImageBitmap(blob, { resizeWidth: width, resizeQuality: 'high' })
      : await createImageBitmap(blob);
    self.postMessage({ id, ok: true, bitmap }, [bitmap]);
  } catch (error) {
    self.postMessage({ id, ok: false });
  }
};
`;

const POOL_SIZE = 2;
const REQUEST_TIMEOUT_MS = 30_000;

type Pending = {
  resolve: (bitmap: ImageBitmap | undefined) => void;
  timer: ReturnType<typeof setTimeout>;
};

const hash = (value: string): number => {
  let result = 0;
  for (const character of value) {
    result = (result * 31 + (character.codePointAt(0) ?? 0)) % 2_147_483_647;
  }
  return result;
};

/**
 * Makes downscaled bitmaps of images in Web Workers: the main thread only sends
 * the URL and receives the finished ImageBitmap (transferred, not copied).
 *
 * `create` resolves with `undefined` when a worker cannot do it (no worker
 * support, a CSP that blocks workers, a download that fails), and the caller
 * falls back to making the bitmap on the main thread.
 */
export class WeaveBitmapWorker {
  private workers: Worker[] = [];
  private objectURL: string | undefined;
  private readonly pending = new Map<number, Pending>();
  private sequence = 0;
  private unavailable = false;

  isAvailable(): boolean {
    return (
      !this.unavailable &&
      typeof Worker === 'function' &&
      typeof Blob === 'function' &&
      typeof URL !== 'undefined' &&
      typeof URL.createObjectURL === 'function'
    );
  }

  create(url: string, width?: number): Promise<ImageBitmap | undefined> {
    if (!this.isAvailable()) {
      return Promise.resolve(undefined);
    }

    const worker = this.pickWorker(url);
    if (!worker) {
      return Promise.resolve(undefined);
    }

    return new Promise((resolve) => {
      const id = ++this.sequence;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        resolve(undefined);
      }, REQUEST_TIMEOUT_MS);
      this.pending.set(id, { resolve, timer });

      try {
        worker.postMessage({ id, url, width });
      } catch {
        this.settle(id, undefined);
      }
    });
  }

  destroy() {
    this.disable();
  }

  private pickWorker(url: string): Worker | undefined {
    if (this.workers.length === 0) {
      try {
        this.objectURL = URL.createObjectURL(
          new Blob([WORKER_SOURCE], { type: 'text/javascript' })
        );
        for (let i = 0; i < POOL_SIZE; i++) {
          const worker = new Worker(this.objectURL);
          worker.onmessage = (event: MessageEvent) => {
            const { id, ok, bitmap } = event.data as {
              id: number;
              ok: boolean;
              bitmap?: ImageBitmap;
            };
            this.settle(id, ok ? bitmap : undefined);
          };
          worker.onerror = () => this.disable();
          worker.onmessageerror = () => this.disable();
          this.workers.push(worker);
        }
      } catch {
        this.disable();
        return undefined;
      }
    }

    // the same file always goes to the same worker, which keeps it
    return this.workers[hash(url) % this.workers.length];
  }

  private settle(id: number, bitmap: ImageBitmap | undefined) {
    const pending = this.pending.get(id);
    if (!pending) {
      bitmap?.close();
      return;
    }
    clearTimeout(pending.timer);
    this.pending.delete(id);
    pending.resolve(bitmap);
  }

  private disable() {
    this.unavailable = true;

    for (const worker of this.workers) {
      worker.terminate();
    }
    this.workers = [];

    if (this.objectURL) {
      URL.revokeObjectURL(this.objectURL);
      this.objectURL = undefined;
    }

    for (const id of Array.from(this.pending.keys())) {
      this.settle(id, undefined);
    }
  }
}
