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
import { WeaveStoreAzureWebPubsub } from '../store-azure-web-pubsub';
import { defaultInitialState } from '@inditextech/weave-sdk';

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
// An empty IndexedDB cache, which Node does not provide
vi.mock('y-indexeddb', () => ({
  IndexeddbPersistence: class {
    whenSynced = Promise.resolve();
    on(_event: string, listener: () => void) {
      queueMicrotask(listener);
    }
    destroy() {
      return Promise.resolve();
    }
  },
}));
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

  const startHost = async (doc: Y.Doc, docFromStorage?: boolean) => {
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
      doc,
      undefined,
      docFromStorage
    );
    await host.start();
    await settle();
  };

  /** A server that lost the room builds it again, with a history of its own. */
  const rebuiltDoc = () => {
    const doc = new Y.Doc();
    doc.clientID = 2; // higher than the first one, so it wins any collision
    doc.getMap('weave').set('rect', new Y.Map());
    return doc;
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
    hostDoc.clientID = 1;
    const node = new Y.Map<number>();
    node.set('x', 10);
    hostDoc.getMap('weave').set('rect', node);

    await startHost(hostDoc);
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

  it('recovers a deletion and content too big for one message', async () => {
    const a = await connectClient();
    const b = await connectClient();

    await dropHost();
    a.doc.getMap('weave').delete('rect');
    a.doc.getMap('weave').set('fromClient', 'x'.repeat(900_000));
    hostDoc.getMap('weave').set('fromServer', 'y'.repeat(900_000));
    await hostReconnects();

    const expected = {
      fromClient: 'x'.repeat(900_000),
      fromServer: 'y'.repeat(900_000),
    };
    expect(content(hostDoc)).toEqual(expected);
    expect(content(a.doc)).toEqual(expected);
    expect(content(b.doc)).toEqual(expected);
  });

  it('leaves connected clients alone when the room is built again from the initial state', async () => {
    const a = await connectClient();
    await host.stop();
    hub.sent.length = 0;

    await startHost(rebuiltDoc(), false);

    expect(content(a.doc)).toEqual({ rect: { x: 10 } });
    expect(syncTypes('host', ROOM)).not.toContain(0);
  });

  it('recovers edits after a reconnect of a room built from the initial state', async () => {
    await host.stop();
    const doc = rebuiltDoc();
    await startHost(doc, false);
    const a = await connectClient();

    await dropHost();
    a.doc.getMap('weave').set('missed', 1);
    await hostReconnects();

    expect(content(doc)).toEqual({ rect: {}, missed: 1 });
  });

  it('asks connected clients when the room is built again from stored state', async () => {
    const a = await connectClient();
    const stored = Y.encodeStateAsUpdate(hostDoc);
    await host.stop();
    a.doc.getMap('weave').set('missed', 1);

    const doc = new Y.Doc();
    Y.applyUpdate(doc, stored);
    await startHost(doc, true);

    expect(content(doc)).toEqual({ rect: { x: 10 }, missed: 1 });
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

describe('a store joining a room', () => {
  let host: WeaveStoreAzureWebPubSubSyncHost;
  let store: WeaveStoreAzureWebPubsub;

  const mainLayerNodes = (doc: Y.Doc): string[] =>
    doc
      .getMap('weave')
      .toJSON()
      .props.children.find(
        (layer: { key: string }) => layer.key === 'mainLayer'
      ).props.children;

  type Layers = Y.Map<Y.Array<Y.Map<Y.Map<Y.Array<string>>>>>;

  const addNode = (doc: Y.Doc, node: string) => {
    const stage = doc.getMap('weave').get('props') as Layers;
    const mainLayer = stage.get('children')!.get(1);
    mainLayer.get('props')!.get('children')!.push([node]);
  };

  const startHost = async (doc: Y.Doc) => {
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
      doc
    );
    await host.start();
    await settle();
  };

  const join = async (initialRoomData?: (doc: Y.Doc) => void) => {
    store = new WeaveStoreAzureWebPubsub(
      initialRoomData,
      { getUser: () => ({ id: 'user-1', name: 'User', email: 'u@e.com' }) },
      { roomId: ROOM, url: 'http://unused' }
    );
    store.register({
      getChildLogger: () => ({ info: vi.fn(), debug: vi.fn() }),
      getMainLogger: () => ({ info: vi.fn() }),
      emitEvent: vi.fn(),
      checkForAsyncElements: vi.fn(),
      setupRenderer: vi.fn(),
      render: vi.fn(),
      getPlugin: () => null,
      getNode: () => null,
    } as never);
    store.setup();
    await store.connect();
    await settle();
    await settle();
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('window', { addEventListener: vi.fn(), fetch: vi.fn() });
    hub.groups.clear();
    hub.sent.length = 0;
  });

  afterEach(async () => {
    await store.disconnect();
    await host.stop();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  const startHostWithContent = async () => {
    const hostDoc = new Y.Doc();
    hostDoc.clientID = 1; // so that anything written concurrently wins
    defaultInitialState(hostDoc);
    addNode(hostDoc, 'stored-node');
    await startHost(hostDoc);
    return hostDoc;
  };

  it('keeps the content of the room for a client without room data', async () => {
    const hostDoc = await startHostWithContent();

    await join();

    expect(mainLayerNodes(hostDoc)).toEqual(['stored-node']);
    expect(mainLayerNodes(store.getDocument())).toEqual(['stored-node']);
  });

  it('keeps the content of the room for a client with a function', async () => {
    const hostDoc = await startHostWithContent();
    const initialState = vi.fn(defaultInitialState);

    await join(initialState);

    expect(initialState).not.toHaveBeenCalled();
    expect(mainLayerNodes(hostDoc)).toEqual(['stored-node']);
  });

  it('writes the default initial state into an empty room', async () => {
    const hostDoc = new Y.Doc();
    await startHost(hostDoc);

    await join();

    expect(mainLayerNodes(hostDoc)).toEqual([]);
  });
});
