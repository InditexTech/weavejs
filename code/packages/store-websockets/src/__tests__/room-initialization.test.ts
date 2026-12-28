// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment node

// The real store against the real server, to check what joining a room does to
// its content.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import * as Y from 'yjs';
import type { WebsocketProvider } from 'y-websocket';
import { defaultInitialState } from '@inditextech/weave-sdk/server';
import { WeaveWebsocketsServer } from '../server/websockets-server';
import { destroyWSConnection, docs } from '../server/websockets-utils';
import { WeaveStoreWebsockets } from '../store-websockets';

const mainLayerNodes = (doc: Y.Doc): string[] =>
  doc
    .getMap('weave')
    .toJSON()
    .props.children.find((layer: { key: string }) => layer.key === 'mainLayer')
    .props.children;

type Layers = Y.Map<Y.Array<Y.Map<Y.Map<Y.Array<string>>>>>;

const addNode = (doc: Y.Doc, node: string) => {
  const stage = doc.getMap('weave').get('props') as Layers;
  const mainLayer = stage.get('children')!.get(1);
  mainLayer.get('props')!.get('children')!.push([node]);
};

// A low client id, so that anything a client writes concurrently wins
const storedRoom = () => {
  const doc = new Y.Doc();
  doc.clientID = 1;
  defaultInitialState(doc);
  addNode(doc, 'stored-node');
  return Y.encodeStateAsUpdate(doc);
};

const makeInstance = () => ({
  getChildLogger: () => ({ info: vi.fn(), debug: vi.fn(), error: vi.fn() }),
  getMainLogger: () => ({ info: vi.fn() }),
  emitEvent: vi.fn(),
  checkForAsyncElements: vi.fn(),
  setupRenderer: vi.fn(),
  render: vi.fn(),
  getPlugin: () => null,
  getNode: () => null,
});

// Real sockets take longer on a loaded machine
const WAIT = { timeout: 5000 };

describe('joining a room', { timeout: 30000 }, () => {
  let httpServer: http.Server;
  let stores: WeaveStoreWebsockets[];
  let rooms: string[];

  const startServer = async (
    options: Partial<ConstructorParameters<typeof WeaveWebsocketsServer>[0]>
  ) => {
    const server = new WeaveWebsocketsServer({
      performUpgrade: async () => true,
      extractRoomId: (request) => request.url?.slice(1),
      ...options,
    });
    httpServer = http.createServer();
    server.handleUpgrade(httpServer);
    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
  };

  const join = async (
    roomId: string,
    initialRoomData?: Uint8Array | ((doc: Y.Doc) => void)
  ) => {
    const { port } = httpServer.address() as AddressInfo;
    const store = new WeaveStoreWebsockets(
      initialRoomData,
      { getUser: () => ({ id: 'user-1', name: 'User', email: 'u@e.com' }) },
      { roomId, wsOptions: { serverUrl: `ws://localhost:${port}` } }
    );
    store.register(makeInstance() as never);
    store.setup();
    stores.push(store);
    rooms.push(roomId);
    await store.connect();
    return store;
  };

  const providerOf = (store: WeaveStoreWebsockets) =>
    (store as unknown as { provider: WebsocketProvider }).provider;

  /** Waits for the sync, and for what the client wrote to reach the server. */
  const settle = async (store: WeaveStoreWebsockets, roomId: string) => {
    await vi.waitFor(() => expect(providerOf(store).synced).toBe(true), WAIT);
    const marker = `marker-${Math.random()}`;
    store.getDocument().getMap('weaveMetadata').set(marker, true);
    await vi.waitFor(
      () =>
        expect(docs.get(roomId).getMap('weaveMetadata').get(marker)).toBe(true),
      WAIT
    );
    return docs.get(roomId) as Y.Doc;
  };

  beforeEach(() => {
    stores = [];
    rooms = [];
  });

  afterEach(async () => {
    for (const store of stores) providerOf(store).destroy();
    for (const roomId of rooms) destroyWSConnection(roomId);
    httpServer.closeAllConnections();
    await new Promise((resolve) => httpServer.close(resolve));
  });

  it('keeps the content of the room for a client without room data', async () => {
    await startServer({ fetchRoom: async () => storedRoom() });

    const store = await join('room-default');
    const serverDoc = await settle(store, 'room-default');

    expect(mainLayerNodes(serverDoc)).toEqual(['stored-node']);
    expect(mainLayerNodes(store.getDocument())).toEqual(['stored-node']);
  });

  it('keeps the content of the room for a client with a function', async () => {
    await startServer({ fetchRoom: async () => storedRoom() });
    const initialState = vi.fn(defaultInitialState);

    const store = await join('room-function', initialState);
    const serverDoc = await settle(store, 'room-function');

    expect(initialState).not.toHaveBeenCalled();
    expect(mainLayerNodes(serverDoc)).toEqual(['stored-node']);
  });

  it('writes the default initial state into an empty room', async () => {
    await startServer({ initialState: () => {} });

    const store = await join('room-empty');
    const serverDoc = await settle(store, 'room-empty');

    expect(mainLayerNodes(serverDoc)).toEqual([]);
  });

  it('initialises an empty room once across a reconnection', async () => {
    await startServer({ initialState: () => {} });
    const initialState = vi.fn(defaultInitialState);
    const store = await join('room-reconnect', initialState);
    await settle(store, 'room-reconnect');

    docs
      .get('room-reconnect')
      .conns.forEach((_: unknown, conn: { close: () => void }) => {
        conn.close();
      });
    await vi.waitFor(() => expect(providerOf(store).synced).toBe(false), WAIT);
    await settle(store, 'room-reconnect');

    expect(initialState).toHaveBeenCalledTimes(1);
  });
});
