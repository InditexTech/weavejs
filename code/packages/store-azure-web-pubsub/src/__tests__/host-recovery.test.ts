// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment node

// The real sync client and the real sync host, joined by an in-memory
// Web PubSub hub, to check what a room converges to around a host disconnect.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as Y from 'yjs';
import * as decoding from 'lib0/decoding';
import { WeaveStoreAzureWebPubSubSyncClient } from '../client';
import { WeaveStoreAzureWebPubSubSyncHost } from '../server/azure-web-pubsub-host';

type GroupData = { t?: string; f?: string; c?: string; type?: string };
type Sent = { from: string; group: string; data: GroupData };

const { hub, FakeSocket } = vi.hoisted(() => {
  type Listener = (event: unknown) => void;

  const hub = {
    groups: new Map<string, Set<unknown>>(),
    sent: [] as { from: string; group: string; data: object }[],
  };

  class FakeSocket {
    static readonly OPEN = 1;
    readyState = 0;
    binaryType = '';
    retryCount = 0;
    onopen?: Listener;
    onmessage?: Listener;
    onclose?: Listener;
    private readonly listeners = new Map<string, Listener[]>();
    private readonly name: string;

    constructor(url: string | (() => Promise<string>)) {
      this.name = typeof url === 'string' ? 'host' : 'client';
      queueMicrotask(() => {
        this.readyState = 1;
        this.fire('open', {});
      });
    }

    addEventListener(event: string, listener: Listener) {
      this.listeners.set(event, [
        ...(this.listeners.get(event) ?? []),
        listener,
      ]);
    }

    private fire(
      event: 'open' | 'message' | 'close' | 'error',
      value: unknown
    ) {
      if (event !== 'error') this[`on${event}`]?.(value);
      this.listeners.get(event)?.forEach((listener) => listener(value));
    }

    send(payload: string) {
      if (this.readyState !== 1) return;
      const message = JSON.parse(payload);

      if (message.type === 'joinGroup') {
        const members = hub.groups.get(message.group) ?? new Set();
        hub.groups.set(message.group, members.add(this));
        return;
      }

      hub.sent.push({
        from: this.name,
        group: message.group,
        data: message.data,
      });
      for (const peer of (hub.groups.get(message.group) ??
        []) as Set<FakeSocket>) {
        if (peer === this) continue;
        const delivered = JSON.stringify({
          type: 'message',
          from: 'group',
          group: message.group,
          data: message.data,
        });
        queueMicrotask(() => {
          if (peer.readyState === 1) {
            peer.fire('message', { data: delivered });
          }
        });
      }
    }

    close() {
      this.readyState = 3;
      hub.groups.forEach((members) => members.delete(this));
      this.fire('close', { code: 1000 });
    }

    emit(event: 'error', value: unknown) {
      this.fire(event, value);
    }
  }

  return { hub, FakeSocket };
});

vi.mock('ws', () => ({ WebSocket: FakeSocket }));
vi.mock('reconnecting-websocket', () => ({ default: FakeSocket }));

const ROOM = 'room-1';
const RECONNECT_DELAY_MS = 1000;

const settle = () => vi.advanceTimersByTimeAsync(0);
const hostReconnects = () => vi.advanceTimersByTimeAsync(RECONNECT_DELAY_MS);

const content = (doc: Y.Doc) => doc.getMap('weave').toJSON();
const rect = (doc: Y.Doc) =>
  doc.getMap('weave').get('rect') as Y.Map<number> | undefined;

/** Yjs sync message sub-types: 0 is step 1, 1 is step 2 and 2 is an update. */
function syncTypes(from: string, group: string) {
  return (hub.sent as Sent[])
    .filter((m) => m.from === from && m.group === group && m.data.c)
    .flatMap((m) => {
      const decoder = decoding.createDecoder(Buffer.from(m.data.c!, 'base64'));
      return decoding.readVarUint(decoder) === 0
        ? [decoding.readVarUint(decoder)]
        : [];
    });
}

describe('room convergence around a sync host disconnect', () => {
  let host: WeaveStoreAzureWebPubSubSyncHost;
  let hostDoc: Y.Doc;
  let clients: WeaveStoreAzureWebPubSubSyncClient[];

  const connectClient = async (
    setup?: (client: WeaveStoreAzureWebPubSubSyncClient) => void
  ) => {
    const instance = {
      emitEvent: vi.fn(),
      handleConnectionStatusChange: vi.fn(),
    };
    const client = new WeaveStoreAzureWebPubSubSyncClient(
      instance as never,
      'http://unused',
      ROOM,
      new Y.Doc()
    );
    client.fetchConnectionUrl = async () => 'ws://client';
    setup?.(client);
    clients.push(client);
    await client.connect();
    await settle();
    return client;
  };

  const dropHost = async () => {
    host.simulateWebsocketError();
    await settle();
  };

  beforeEach(async () => {
    vi.useFakeTimers();
    hub.groups.clear();
    hub.sent.length = 0;
    clients = [];

    hostDoc = new Y.Doc();
    const node = new Y.Map<number>();
    node.set('x', 10);
    hostDoc.getMap('weave').set('rect', node);

    host = new WeaveStoreAzureWebPubSubSyncHost(
      { emitEvent: vi.fn() } as never,
      {
        isPersistingOnInterval: () => false,
        persistRoomTask: vi.fn(),
      } as never,
      {
        getClientAccessToken: vi.fn().mockResolvedValue({ url: 'ws://host' }),
      } as never,
      ROOM,
      hostDoc
    );
    await host.start();
    await settle();
  });

  afterEach(async () => {
    for (const client of clients) {
      await client.disconnect();
      client.doc.destroy();
    }
    await host.stop();
    vi.useRealTimers();
  });

  it('keeps a value overwritten while the host was away', async () => {
    const a = await connectClient();
    const b = await connectClient();
    const seen: (number | undefined)[] = [];
    hostDoc.on('update', () => seen.push(rect(hostDoc)?.get('x')));

    await dropHost();
    rect(a.doc)!.set('x', 50);
    await hostReconnects();

    expect(content(hostDoc)).toEqual({ rect: { x: 50 } });
    expect(content(b.doc)).toEqual({ rect: { x: 50 } });
    expect(seen).not.toContain(undefined);
  });

  it('recovers content added while the host was away and applies later edits', async () => {
    const a = await connectClient();
    const b = await connectClient();

    await dropHost();
    a.doc.getMap('weave').set('missed', 1);
    await hostReconnects();
    a.doc.getMap('weave').set('later', 2);
    await settle();

    const expected = { rect: { x: 10 }, missed: 1, later: 2 };
    expect(content(hostDoc)).toEqual(expected);
    expect(content(b.doc)).toEqual(expected);
    expect(hostDoc.store.pendingStructs).toBeNull();
  });

  it('gives the room to a client that connected while the host was away', async () => {
    await dropHost();
    const late = await connectClient();
    expect(content(late.doc)).toEqual({});

    await hostReconnects();

    expect(content(late.doc)).toEqual({ rect: { x: 10 } });
    expect(late.synced).toBe(true);
  });

  it('does not make synced clients request the room again', async () => {
    await connectClient();
    await dropHost();
    hub.sent.length = 0;

    await hostReconnects();

    expect(syncTypes('client', `${ROOM}.host`)).not.toContain(0);
    expect(syncTypes('client', `${ROOM}.host`)).toContain(1);
  });

  it('sends server changes made while disconnected', async () => {
    const a = await connectClient();

    await dropHost();
    hostDoc.getMap('weave').set('server', 1);
    hostDoc.getMap('weave').set('server', 2);
    await hostReconnects();

    expect(content(a.doc)).toEqual({ rect: { x: 10 }, server: 2 });
  });

  it('sends no document content on reconnect when nothing changed', async () => {
    await connectClient();
    await dropHost();
    hub.sent.length = 0;

    await hostReconnects();

    expect(syncTypes('host', ROOM)).toEqual([0]);
  });

  it('sends one sync request on connect and causes no error on the room document', async () => {
    const onError = vi.fn();
    hostDoc.on('error' as 'update', onError);

    await connectClient();

    const requests = (hub.sent as Sent[]).filter(
      (m) => m.from === 'client' && m.data.t === 'init'
    );
    expect(requests).toHaveLength(1);
    expect(onError).not.toHaveBeenCalled();
  });

  it('gives the host the awareness state of a connecting client', async () => {
    const a = await connectClient((client) => {
      client.awareness.setLocalStateField('name', 'alice');
    });

    expect(host.awareness?.getStates().get(a.doc.clientID)).toMatchObject({
      name: 'alice',
    });
  });
});
