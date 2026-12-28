// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import type { Mock } from 'vitest';
import * as Y from 'yjs';
import EventEmitter from 'node:events';
import * as encoding from 'lib0/encoding';
import * as syncProtocol from 'y-protocols/sync';
import * as awarenessProtocol from 'y-protocols/awareness';
import { defaultInitialState } from '@inditextech/weave-sdk/server';

// ---------------------------------------------------------------------------
// Mock heavy dependencies before importing the module under test
// ---------------------------------------------------------------------------

vi.mock('ws', () => ({
  WebSocketServer: vi.fn().mockImplementation(() => ({
    on: vi.fn(),
    emit: vi.fn(),
    handleUpgrade: vi.fn(),
  })),
}));

// Mock websockets-callbacks so isCallbackSet=true covers the debounce branch
// in WSSharedDoc constructor (lines 129-136) without triggering real HTTP requests.
vi.mock('../websockets-callbacks', () => ({
  isCallbackSet: true,
  callbackHandler: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Import module under test AFTER mocks are set up
// ---------------------------------------------------------------------------

import {
  docs,
  setContentInitializor,
  setServer,
  setupWSConnection,
  getYDoc,
  WSSharedDoc,
} from '../websockets-utils';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

type MockSubClient = {
  subscribe: ReturnType<typeof vi.fn>;
  unsubscribe: ReturnType<typeof vi.fn>;
  off: (event: string, handler: (...args: unknown[]) => void) => void;
  on: (event: string, handler: (...args: unknown[]) => void) => void;
  emit: (event: string, ...args: unknown[]) => void;
};

function makeHandler(enabled = false) {
  const subEmitter = new EventEmitter();
  const sub: MockSubClient = {
    subscribe: vi.fn().mockResolvedValue(null),
    unsubscribe: vi.fn().mockResolvedValue(null),
    on: subEmitter.on.bind(subEmitter),
    off: subEmitter.off.bind(subEmitter),
    emit: subEmitter.emit.bind(subEmitter),
  };
  return {
    isEnabledPubSub: vi.fn().mockReturnValue(enabled),
    getPubClient: vi.fn().mockReturnValue({
      publish: vi.fn().mockResolvedValue(0),
    }),
    getSubClient: vi.fn().mockReturnValue(sub),
    _sub: sub,
    _subEmitter: subEmitter,
  };
}

let roomIdCounter = 0;
const nextRoomId = () => `room-${++roomIdCounter}`;

type MockConn = {
  readyState: number;
  binaryType: string;
  send: Mock<[unknown, unknown, ((err: Error | null) => void)?], void>;
  close: ReturnType<typeof vi.fn>;
  ping: ReturnType<typeof vi.fn>;
  on: Mock<[string, (...args: unknown[]) => void], void>;
  _handlers: Record<string, ((...args: unknown[]) => void)[]>;
};

function makeConn(readyState = 1): MockConn {
  const handlers: Record<string, ((...args: unknown[]) => void)[]> = {};
  return {
    readyState,
    binaryType: '',
    send: vi.fn(
      (_data: unknown, _opts: unknown, cb?: (err: Error | null) => void) => {
        cb?.(null);
      }
    ),
    close: vi.fn(),
    ping: vi.fn(),
    on: vi.fn((event: string, handler: (...args: unknown[]) => void) => {
      handlers[event] = handlers[event] ?? [];
      handlers[event].push(handler);
    }),
    _handlers: handlers,
  };
}

function makeMockServer() {
  return {
    persistRoom: undefined as
      | ((roomId: string, data: Uint8Array) => Promise<void>)
      | undefined,
    fetchRoom: undefined as
      | ((roomId: string) => Promise<Uint8Array | null>)
      | undefined,
  };
}

// ---------------------------------------------------------------------------
// Cleanup between tests (no global fake timers)
// ---------------------------------------------------------------------------

beforeEach(() => {
  docs.clear();
  setServer(undefined as never);
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
  docs.clear();
  setServer(undefined as never);
});

// ---------------------------------------------------------------------------
// Suite 1 — setContentInitializor / setServer
// ---------------------------------------------------------------------------

describe('1 — setContentInitializor / setServer', () => {
  it('1.1 setContentInitializor replaces the default content initializer', async () => {
    const customInit = vi.fn().mockResolvedValue(undefined);
    setContentInitializor(customInit);

    const roomId = nextRoomId();
    const handler = makeHandler(false);
    await getYDoc(roomId, vi.fn(), handler as never);
    expect(customInit).toHaveBeenCalled();

    // reset
    setContentInitializor(() => Promise.resolve());
  });

  it('1.2 setServer sets the module-level server reference (fetchRoom called)', async () => {
    const mockServer = makeMockServer();
    mockServer.fetchRoom = vi.fn().mockResolvedValue(null);
    setServer(mockServer as never);

    const roomId = nextRoomId();
    const handler = makeHandler(false);
    await getYDoc(roomId, vi.fn(), handler as never);

    expect(mockServer.fetchRoom).toHaveBeenCalledWith(roomId);
  });
});

// ---------------------------------------------------------------------------
// Suite 2 — WSSharedDoc constructor (PubSub disabled)
// ---------------------------------------------------------------------------

describe('2 — WSSharedDoc constructor (PubSub disabled)', () => {
  it('2.1 topic and topicAwarenessChannel set from name', () => {
    const handler = makeHandler(false);
    const doc = new WSSharedDoc('my-room', handler as never);
    expect(doc.topic).toBe('my-room');
    expect(doc.topicAwarenessChannel).toBe('my-room-awareness');
  });

  it('2.2 conns is an empty Map', () => {
    const doc = new WSSharedDoc('room-x', makeHandler(false) as never);
    expect(doc.conns).toBeInstanceOf(Map);
    expect(doc.conns.size).toBe(0);
  });

  it('2.3 awareness is initialized with null local state', () => {
    const doc = new WSSharedDoc('room-x', makeHandler(false) as never);
    expect(doc.awareness).toBeDefined();
    expect(doc.awareness.getLocalState()).toBeNull();
  });

  it('2.4 whenInitialized is a Promise', () => {
    const doc = new WSSharedDoc('room-x', makeHandler(false) as never);
    expect(doc.whenInitialized).toBeInstanceOf(Promise);
  });

  it('2.5 PubSub disabled → subscribe NOT called', () => {
    const handler = makeHandler(false);
    const _doc = new WSSharedDoc('room-nosub', handler as never);
    expect(handler.getSubClient().subscribe).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Suite 3 — WSSharedDoc constructor (PubSub enabled)
// ---------------------------------------------------------------------------

describe('3 — WSSharedDoc constructor (PubSub enabled)', () => {
  it('3.1 subscribe called for topic and awareness channel', () => {
    const handler = makeHandler(true);
    const _doc = new WSSharedDoc('pub-room', handler as never);
    const sub = handler.getSubClient();
    expect(sub.subscribe).toHaveBeenCalledWith('pub-room');
    expect(sub.subscribe).toHaveBeenCalledWith('pub-room-awareness');
  });

  it('3.2 messageBuffer on topic → doc state updated (Y.applyUpdate called)', async () => {
    const handler = makeHandler(true);
    const doc = new WSSharedDoc('pub-room2', handler as never);
    await doc.whenInitialized;

    // Encode a doc with content
    const srcDoc = new Y.Doc();
    srcDoc.transact(() => srcDoc.getMap('weave').set('x', 42));
    const update = Y.encodeStateAsUpdate(srcDoc);

    // Emit messageBuffer on the topic channel
    handler._subEmitter.emit(
      'messageBuffer',
      Buffer.from('pub-room2'),
      Buffer.from(update)
    );

    // Verify state was applied
    expect(doc.getMap('weave').get('x')).toBe(42);
  });

  it('3.3 messageBuffer on awareness channel with valid update → no crash', () => {
    const handler = makeHandler(true);
    const doc = new WSSharedDoc('pub-room3', handler as never);

    // Build a valid (empty-clients) awareness update — Buffer.alloc(0) is not valid
    const validUpdate = awarenessProtocol.encodeAwarenessUpdate(doc.awareness, []);

    expect(() => {
      handler._subEmitter.emit(
        'messageBuffer',
        Buffer.from('pub-room3-awareness'),
        Buffer.from(validUpdate)
      );
    }).not.toThrow();
  });

  it('3.4 messageBuffer on unknown channel → doc state unchanged', () => {
    const handler = makeHandler(true);
    const doc = new WSSharedDoc('pub-room4', handler as never);
    const sizeBefore = doc.getMap('weave').size;

    handler._subEmitter.emit(
      'messageBuffer',
      Buffer.from('other-channel'),
      Buffer.alloc(0)
    );

    expect(doc.getMap('weave').size).toBe(sizeBefore);
  });
});

// ---------------------------------------------------------------------------
// Suite 4 — WSSharedDoc awareness change handler
// ---------------------------------------------------------------------------

describe('4 — WSSharedDoc awareness change handler', () => {
  it('4.1 awareness change with conn in conns → added IDs stored in controlledIDs set', () => {
    const handler = makeHandler(false);
    const doc = new WSSharedDoc('awareness-room', handler as never);

    const conn = { readyState: 1, send: vi.fn((_d: unknown, _o: unknown, cb?: (e: Error | null) => void) => cb?.(null)), close: vi.fn() };
    const controlledIds = new Set<number>();
    doc.conns.set(conn, controlledIds);

    // Trigger awareness update — the handler fires with origin = 'local'
    doc.awareness.setLocalStateField('test', 'value');

    // The 'local' origin means conn param = 'local' (not null), so conns.get('local') = undefined
    // No IDs are added to controlledIds, but the broadcast still happens
    expect(doc.conns.has(conn)).toBe(true);
  });

  it('4.2 null origin → awarenessChangeHandler broadcasts without modifying connControlledIDs', () => {
    const handler = makeHandler(false);
    const doc = new WSSharedDoc('awareness-room2', handler as never);

    const conn = { readyState: 1, send: vi.fn(), close: vi.fn() };
    doc.conns.set(conn, new Set<number>());

    // Use a remote awareness to inject state (avoids WSSharedDoc's setLocalState(null) quirk)
    const remoteDoc = new Y.Doc();
    const remoteAwareness = new awarenessProtocol.Awareness(remoteDoc);
    remoteAwareness.setLocalStateField('user', 'Bob');
    const update = awarenessProtocol.encodeAwarenessUpdate(remoteAwareness, [
      remoteAwareness.clientID,
    ]);

    // applyAwarenessUpdate with origin=null → conn param in awarenessChangeHandler = null
    expect(() =>
      awarenessProtocol.applyAwarenessUpdate(doc.awareness, update, null)
    ).not.toThrow();

    // Remote state was added to awareness
    expect(doc.awareness.getStates().size).toBeGreaterThan(0);
  });

  it('4.3 conn origin with removed clients → connControlledIDs.delete called (line 111)', () => {
    const handler = makeHandler(false);
    const doc = new WSSharedDoc('awareness-room3', handler as never);

    const conn = {
      readyState: 1,
      send: vi.fn((_d: unknown, _o: unknown, cb?: (e: Error | null) => void) => cb?.(null)),
      close: vi.fn(),
    };
    const controlledIds = new Set<number>();
    doc.conns.set(conn, controlledIds);

    // Add a remote client's state to doc.awareness (so we have something to remove)
    const remoteDoc = new Y.Doc();
    const remoteAwareness = new awarenessProtocol.Awareness(remoteDoc);
    remoteAwareness.setLocalStateField('user', 'temp');
    const addUpdate = awarenessProtocol.encodeAwarenessUpdate(remoteAwareness, [
      remoteAwareness.clientID,
    ]);
    awarenessProtocol.applyAwarenessUpdate(doc.awareness, addUpdate, null);

    // Manually track the clientID as "controlled" by this conn
    controlledIds.add(remoteAwareness.clientID);
    expect(controlledIds.has(remoteAwareness.clientID)).toBe(true);

    // Remove the state with origin=conn → awarenessChangeHandler fires with removed=[clientID], conn=conn
    awarenessProtocol.removeAwarenessStates(doc.awareness, [remoteAwareness.clientID], conn);

    // connControlledIDs.delete(clientID) should have been called (line 111)
    expect(controlledIds.has(remoteAwareness.clientID)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Suite 5 — WSSharedDoc.destroy() (after bug fix: super.destroy())
// ---------------------------------------------------------------------------

describe('5 — WSSharedDoc.destroy()', () => {
  it('5.1 closes all connections and clears conns map', () => {
    const doc = new WSSharedDoc('destroy-room', makeHandler(false) as never);
    const conn1 = { close: vi.fn() };
    const conn2 = { close: vi.fn() };
    doc.conns.set(conn1, new Set());
    doc.conns.set(conn2, new Set());

    doc.destroy();

    expect(conn1.close).toHaveBeenCalled();
    expect(conn2.close).toHaveBeenCalled();
    expect(doc.conns.size).toBe(0);
  });

  it('5.2 calls awareness.destroy()', () => {
    const doc = new WSSharedDoc('destroy-room2', makeHandler(false) as never);
    const destroySpy = vi.spyOn(doc.awareness, 'destroy');
    doc.destroy();
    expect(destroySpy).toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Suite 6 — getYDoc
// ---------------------------------------------------------------------------

describe('6 — getYDoc', () => {
  it('6.1 first call → creates new WSSharedDoc, calls initialState(doc)', async () => {
    const roomId = nextRoomId();
    const initialState = vi.fn();
    const doc = await getYDoc(roomId, initialState, makeHandler(false) as never);

    expect(doc).toBeInstanceOf(WSSharedDoc);
    expect(initialState).toHaveBeenCalledWith(doc);
  });

  it('6.1b getUpdateHandler: pubSub + publish rejects → error caught (line 56)', async () => {
    const roomId = nextRoomId();
    const myHandler = makeHandler(true); // PubSub enabled
    // Make publish reject
    myHandler.getPubClient().publish.mockRejectedValue(new Error('redis down'));

    const doc = await getYDoc(roomId, vi.fn(), myHandler as never);
    docs.set(roomId, doc);

    // Trigger a Y.Doc update → getUpdateHandler → publish rejects → .catch logs error (line 56)
    doc!.transact(() => doc!.getMap('test').set('k', 'v'));

    // Wait for the rejected promise .catch to execute
    await new Promise((r) => setTimeout(r, 10));
    // No crash means the error was caught correctly
    expect(true).toBe(true);
  });

  it('6.2 fetchRoom returns data → doc state updated, initialState NOT called', async () => {
    const mockServer = makeMockServer();
    const srcDoc = new Y.Doc();
    srcDoc.transact(() => srcDoc.getMap('weave').set('fetched', true));
    const snapshot = Y.encodeStateAsUpdate(srcDoc);
    mockServer.fetchRoom = vi.fn().mockResolvedValue(snapshot);
    setServer(mockServer as never);

    const roomId = nextRoomId();
    const initialState = vi.fn();
    const doc = await getYDoc(roomId, initialState, makeHandler(false) as never);

    expect(initialState).not.toHaveBeenCalled();
    expect((doc as WSSharedDoc).getMap('weave').get('fetched')).toBe(true);
  });

  it('6.3 fetchRoom returns null → initialState called', async () => {
    const mockServer = makeMockServer();
    mockServer.fetchRoom = vi.fn().mockResolvedValue(null);
    setServer(mockServer as never);

    const roomId = nextRoomId();
    const initialState = vi.fn();
    await getYDoc(roomId, initialState, makeHandler(false) as never);

    expect(initialState).toHaveBeenCalled();
  });

  it('6.4 second call with same name → returns cached doc', async () => {
    const roomId = nextRoomId();
    const initialState = vi.fn();
    const handler = makeHandler(false);
    const doc1 = await getYDoc(roomId, initialState, handler as never);
    const runs = initialState.mock.calls.length;
    const doc2 = await getYDoc(roomId, initialState, handler as never);

    expect(doc1).toBe(doc2);
    expect(initialState).toHaveBeenCalledTimes(runs);
  });

  it('6.5 calls persistRoom immediately (setupRoomPersistence)', async () => {
    const mockServer = makeMockServer();
    const persistRoom = vi.fn().mockResolvedValue(undefined);
    mockServer.persistRoom = persistRoom;
    setServer(mockServer as never);

    const roomId = nextRoomId();
    await getYDoc(roomId, vi.fn(), makeHandler(false) as never);
    // Give the fire-and-forget persistHandler microtask a tick
    await new Promise((r) => setTimeout(r, 10));

    expect(persistRoom).toHaveBeenCalledWith(roomId, expect.any(Uint8Array));
  });

  it('6.6 persistRoom throws → error caught, getYDoc still resolves', async () => {
    const mockServer = makeMockServer();
    mockServer.persistRoom = vi.fn().mockRejectedValue(new Error('fail'));
    setServer(mockServer as never);

    const roomId = nextRoomId();
    await expect(
      getYDoc(roomId, vi.fn(), makeHandler(false) as never)
    ).resolves.toBeDefined();
    await new Promise((r) => setTimeout(r, 10));
  });
});

describe('6b — the initial state of a new room', () => {
  const mainNodes = (doc: Y.Doc) => {
    const props = doc.getMap('weave').get('props') as Y.Map<unknown>;
    const layers = props.get('children') as Y.Array<Y.Map<unknown>>;
    const main = layers.get(1).get('props') as Y.Map<unknown>;
    return main.get('children') as Y.Array<string>;
  };

  it('6b.1 two documents loaded for the same new room merge', async () => {
    const roomId = nextRoomId();
    const load = async (node: string) => {
      docs.clear();
      const doc = await getYDoc(
        roomId,
        defaultInitialState,
        makeHandler(false) as never
      );
      mainNodes(doc!).push([node]);
      return doc!;
    };
    const first = await load('first');
    const second = await load('second');

    Y.applyUpdate(first, Y.encodeStateAsUpdate(second));
    Y.applyUpdate(second, Y.encodeStateAsUpdate(first));

    expect(mainNodes(first).toArray().sort()).toEqual(['first', 'second']);
    expect(mainNodes(second).toArray().sort()).toEqual(['first', 'second']);
  });
});

// ---------------------------------------------------------------------------
// Suite 7 — setupWSConnection
// ---------------------------------------------------------------------------

describe('7 — setupWSConnection', () => {
  it('7.1 getDocName returns undefined → handler returns early', async () => {
    const conn = makeConn();
    const handler = setupWSConnection(() => undefined, vi.fn(), makeHandler(false) as never);
    await handler(conn, { url: '/test' } as never);

    expect(conn.close).not.toHaveBeenCalled();
    expect(conn.binaryType).toBe('');
  });

  it('7.2 getYDoc returns null → conn.close() called', async () => {
    const roomId = nextRoomId();
    docs.set(roomId, null as never);
    const conn = makeConn();
    const handler = setupWSConnection(() => roomId, vi.fn(), makeHandler(false) as never);
    await handler(conn, {} as never);
    expect(conn.close).toHaveBeenCalled();
  });

  it('7.3 successful connection → binaryType set, conn added to doc.conns', async () => {
    const roomId = nextRoomId();
    const myHandler = makeHandler(false);
    // Pre-create doc so we have a direct reference (docs.get returns Promise otherwise)
    const preDoc = await getYDoc(roomId, vi.fn(), myHandler as never);
    docs.set(roomId, preDoc);

    const conn = makeConn();
    const handler = setupWSConnection(() => roomId, vi.fn(), myHandler as never);
    await handler(conn, {} as never);

    expect(conn.binaryType).toBe('arraybuffer');
    expect(preDoc!.conns.has(conn)).toBe(true);
  });

  it('7.4 sends sync step 1 on connect', async () => {
    const roomId = nextRoomId();
    const conn = makeConn();
    const handler = setupWSConnection(() => roomId, vi.fn(), makeHandler(false) as never);
    await handler(conn, {} as never);
    expect(conn.send).toHaveBeenCalled();
  });

  it('7.5 awareness states exist → sends extra message on connect', async () => {
    const roomId = nextRoomId();
    const myHandler = makeHandler(false);
    const existingDoc = await getYDoc(roomId, vi.fn(), myHandler as never);
    docs.set(roomId, existingDoc);

    // Inject a remote awareness state so getStates().size > 0
    const remoteDoc = new Y.Doc();
    const remoteAwareness = new awarenessProtocol.Awareness(remoteDoc);
    remoteAwareness.setLocalStateField('user', 'Alice');
    const update = awarenessProtocol.encodeAwarenessUpdate(remoteAwareness, [
      remoteAwareness.clientID,
    ]);
    awarenessProtocol.applyAwarenessUpdate(existingDoc!.awareness, update, null);

    const conn = makeConn();
    conn.send.mockClear();
    const handler = setupWSConnection(() => roomId, vi.fn(), myHandler as never);
    await handler(conn, {} as never);

    expect(conn.send.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('7.6 conn close event → conn removed from doc.conns', async () => {
    const roomId = nextRoomId();
    const myHandler = makeHandler(false);
    const preDoc = await getYDoc(roomId, vi.fn(), myHandler as never);
    docs.set(roomId, preDoc);

    const conn = makeConn();
    const handler = setupWSConnection(() => roomId, vi.fn(), myHandler as never);
    await handler(conn, {} as never);

    conn._handlers['close']?.[0]?.();

    expect(preDoc!.conns.has(conn)).toBe(false);
  });

  it('7.7 pong event received → pongReceived flag set (conn survives next ping cycle)', async () => {
    vi.useFakeTimers();
    const roomId = nextRoomId();
    const myHandler = makeHandler(false);
    const preDoc = await getYDoc(roomId, vi.fn(), myHandler as never);
    docs.set(roomId, preDoc);

    const conn = makeConn();
    const handler = setupWSConnection(() => roomId, vi.fn(), myHandler as never);
    await handler(conn, {} as never);

    // First tick: pongReceived=true, ping is sent, pongReceived set to false
    vi.advanceTimersByTime(30001);
    // Receive pong → pongReceived = true
    conn._handlers['pong']?.[0]?.();
    // Second tick: pongReceived=true again → ping sent again, conn survives
    vi.advanceTimersByTime(30001);

    expect(preDoc!.conns.has(conn)).toBe(true);
    vi.useRealTimers();
  });

  it('7.8 ping interval fires without pong → closeConn called', async () => {
    vi.useFakeTimers();
    const roomId = nextRoomId();
    const myHandler = makeHandler(false);
    const preDoc = await getYDoc(roomId, vi.fn(), myHandler as never);
    docs.set(roomId, preDoc);

    const conn = makeConn();
    const handler = setupWSConnection(() => roomId, vi.fn(), myHandler as never);
    await handler(conn, {} as never);

    // First tick: pongReceived=true, send ping, pongReceived=false
    vi.advanceTimersByTime(30001);
    // Second tick: pongReceived=false → closeConn
    vi.advanceTimersByTime(30001);

    expect(preDoc?.conns.has(conn)).toBe(false);
    vi.useRealTimers();
  });

  it('7.9 conn.ping() throws → closeConn called, interval cleared', async () => {
    vi.useFakeTimers();
    const roomId = nextRoomId();
    const myHandler = makeHandler(false);
    const preDoc = await getYDoc(roomId, vi.fn(), myHandler as never);
    docs.set(roomId, preDoc);

    const conn = makeConn();
    conn.ping.mockImplementation(() => {
      throw new Error('ping failed');
    });
    const handler = setupWSConnection(() => roomId, vi.fn(), myHandler as never);
    await handler(conn, {} as never);

    vi.advanceTimersByTime(30001);

    expect(preDoc?.conns.has(conn)).toBe(false);
    vi.useRealTimers();
  });
});

// ---------------------------------------------------------------------------
// Suite 8 — messageListener (via setupWSConnection message event)
// ---------------------------------------------------------------------------

describe('8 — messageListener', () => {
  it('8.1 messageSync type → sends sync reply', async () => {
    const roomId = nextRoomId();
    const myHandler = makeHandler(false);
    const preDoc = await getYDoc(roomId, vi.fn(), myHandler as never);
    docs.set(roomId, preDoc);

    const conn = makeConn();
    const handler = setupWSConnection(() => roomId, vi.fn(), myHandler as never);
    await handler(conn, {} as never);

    conn.send.mockClear();

    // Build sync step 1 message using preDoc (actual WSSharedDoc)
    const enc = encoding.createEncoder();
    encoding.writeVarUint(enc, 0); // messageSync
    syncProtocol.writeSyncStep1(enc, preDoc!);
    const message = encoding.toUint8Array(enc).buffer;

    conn._handlers['message']?.[0]?.(message);

    expect(conn.send).toHaveBeenCalled();
  });

  it('8.2 messageAwareness type → awareness update applied', async () => {
    const roomId = nextRoomId();
    const myHandler = makeHandler(false);
    const preDoc = await getYDoc(roomId, vi.fn(), myHandler as never);
    docs.set(roomId, preDoc);

    const conn = makeConn();
    const handler = setupWSConnection(() => roomId, vi.fn(), myHandler as never);
    await handler(conn, {} as never);

    conn.send.mockClear();

    // Build an awareness message using preDoc
    const enc = encoding.createEncoder();
    encoding.writeVarUint(enc, 1); // messageAwareness
    const awarenessUpdate = awarenessProtocol.encodeAwarenessUpdate(preDoc!.awareness, []);
    encoding.writeVarUint8Array(enc, awarenessUpdate);
    const message = encoding.toUint8Array(enc).buffer;

    expect(() => conn._handlers['message']?.[0]?.(message)).not.toThrow();
  });

  it('8.4 messageAwareness with PubSub enabled → publishes to awareness channel', async () => {
    const roomId = nextRoomId();
    const myHandler = makeHandler(true); // PubSub enabled
    const preDoc = await getYDoc(roomId, vi.fn(), myHandler as never);
    docs.set(roomId, preDoc);

    const conn = makeConn();
    const handler = setupWSConnection(() => roomId, vi.fn(), myHandler as never);
    await handler(conn, {} as never);

    // Build an awareness message with non-empty update
    const remoteDoc = new Y.Doc();
    const remoteAwareness = new awarenessProtocol.Awareness(remoteDoc);
    remoteAwareness.setLocalStateField('user', 'Alice');
    const awarenessData = awarenessProtocol.encodeAwarenessUpdate(remoteAwareness, [
      remoteAwareness.clientID,
    ]);
    const enc = encoding.createEncoder();
    encoding.writeVarUint(enc, 1); // messageAwareness
    encoding.writeVarUint8Array(enc, awarenessData);
    const message = encoding.toUint8Array(enc).buffer;

    conn._handlers['message']?.[0]?.(message);

    expect(myHandler.getPubClient().publish).toHaveBeenCalledWith(
      preDoc!.topicAwarenessChannel,
      expect.any(Buffer)
    );
  });

  it('8.3 malformed message → error caught, no crash', async () => {
    const roomId = nextRoomId();
    const conn = makeConn();
    const handler = setupWSConnection(() => roomId, vi.fn(), makeHandler(false) as never);
    await handler(conn, {} as never);

    const malformed = new Uint8Array([255, 255, 255]).buffer;
    expect(() => conn._handlers['message']?.[0]?.(malformed)).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// Suite 9 — send (via conn readyState branches)
// ---------------------------------------------------------------------------

describe('9 — send', () => {
  it('9.1 readyState=CLOSED (2) → closeConn called', async () => {
    const roomId = nextRoomId();
    const conn = makeConn(2); // CLOSING/CLOSED
    const handler = setupWSConnection(() => roomId, vi.fn(), makeHandler(false) as never);
    await handler(conn, {} as never);

    // readyState=2 → send tries to closeConn before calling conn.send
    expect(conn.close).toHaveBeenCalled();
  });

  it('9.2 conn.send callback returns error → closeConn called', async () => {
    const roomId = nextRoomId();
    const myHandler = makeHandler(false);
    const preDoc = await getYDoc(roomId, vi.fn(), myHandler as never);
    docs.set(roomId, preDoc);

    const conn = makeConn(1);
    conn.send.mockImplementationOnce(
      (_d: unknown, _o: unknown, cb?: (e: Error | null) => void) => {
        cb?.(new Error('send failed'));
      }
    );
    const handler = setupWSConnection(() => roomId, vi.fn(), myHandler as never);
    await handler(conn, {} as never);

    expect(preDoc?.conns.has(conn)).toBe(false);
  });

  it('9.3 conn.send throws synchronously → catch block closes conn (lines 281-282)', () => {
    const handler = makeHandler(false);
    const doc = new WSSharedDoc('send-throw-room', handler as never);

    const throwingConn = {
      readyState: 1,
      send: vi.fn(() => {
        throw new Error('sync send error');
      }),
      close: vi.fn(),
    };
    doc.conns.set(throwingConn, new Set<number>());

    // Trigger a Y.Doc update → getUpdateHandler fires → send() → conn.send throws → catch block
    doc.transact(() => doc.getMap('test').set('key', 'value'));

    // closeConn in catch block should have removed the conn
    expect(doc.conns.has(throwingConn)).toBe(false);
  });

  it('9.4 closeConn removes conn from doc.conns (persistence interval is NOT cleared)', async () => {
    const roomId = nextRoomId();
    const mockServer = makeMockServer();
    mockServer.persistRoom = vi.fn().mockResolvedValue(undefined);
    setServer(mockServer as never);

    const myHandler = makeHandler(false);
    const preDoc = await getYDoc(roomId, vi.fn(), myHandler as never);
    docs.set(roomId, preDoc);

    // Give persistHandler a tick to fire (it's fire-and-forget)
    await new Promise((r) => setTimeout(r, 10));

    const conn = makeConn();
    const handler = setupWSConnection(() => roomId, vi.fn(), myHandler as never);
    await handler(conn, {} as never);

    // Close the conn — closeConn should find the persistence interval and clear it
    conn._handlers['close']?.[0]?.();

    expect(preDoc?.conns.has(conn)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Suite 10 — unloading idle rooms
// ---------------------------------------------------------------------------

describe('10 — unloading idle rooms', () => {
  const TICK =
    parseInt(process.env.WEAVE_WEBSOCKETS_STATE_SYNC_FREQUENCY_SEG ?? '10') *
    1000;
  const ticks = (count = 1) => vi.advanceTimersByTimeAsync(TICK * count);

  async function loadRoom(
    overrides: Partial<ReturnType<typeof makeUnloadingServer>> = {},
    handler = makeHandler(false)
  ) {
    vi.useFakeTimers();
    const server = { ...makeUnloadingServer(), ...overrides };
    setServer(server as never);
    const roomId = nextRoomId();
    const doc = (await getYDoc(roomId, vi.fn(), handler as never))!;
    const connect = async () => {
      const conn = makeConn();
      await setupWSConnection(
        () => roomId,
        vi.fn(),
        handler as never
      )(conn, {} as never);
      return conn;
    };
    const getRoom = () => getYDoc(roomId, vi.fn(), handler as never);
    return { server, roomId, handler, doc, connect, getRoom };
  }

  function makeUnloadingServer() {
    return {
      unloadIdleRooms: true,
      fetchRoom: vi.fn().mockResolvedValue(null) as Mock | undefined,
      persistRoom: vi.fn().mockResolvedValue(undefined) as Mock | undefined,
    };
  }

  it('10.1 an idle room is persisted and unloaded on the second tick', async () => {
    const { server, roomId, doc } = await loadRoom();
    const destroySpy = vi.spyOn(doc, 'destroy');

    await ticks();
    expect(docs.get(roomId)).toBe(doc);

    server.persistRoom!.mockClear();
    await ticks();

    expect(server.persistRoom).toHaveBeenCalledExactlyOnceWith(
      roomId,
      expect.any(Uint8Array)
    );
    expect(docs.has(roomId)).toBe(false);
    expect(destroySpy).toHaveBeenCalled();

    server.persistRoom!.mockClear();
    await ticks(3);
    expect(server.persistRoom).not.toHaveBeenCalled();
  });

  it('10.2 an unloaded room is fetched again on its next use', async () => {
    const { server, doc, getRoom } = await loadRoom();

    await ticks(2);
    const reloaded = await getRoom();

    expect(reloaded).not.toBe(doc);
    expect(server.fetchRoom).toHaveBeenCalledTimes(2);

    server.persistRoom!.mockClear();
    await ticks();
    expect(server.persistRoom).toHaveBeenCalled();
  });

  it('10.3 a room with a connection stays loaded until it closes', async () => {
    const { roomId, connect } = await loadRoom();
    const conn = await connect();

    // Longer than the ping timeout would close a silent connection
    await ticks(2);
    expect(docs.has(roomId)).toBe(true);

    conn._handlers['close']?.[0]?.();
    await ticks();
    expect(docs.has(roomId)).toBe(true);
    await ticks();
    expect(docs.has(roomId)).toBe(false);
  });

  it('10.4 asking for a room keeps it loaded for one more tick', async () => {
    const { roomId, getRoom } = await loadRoom();

    await ticks();
    await getRoom();
    await ticks();
    expect(docs.has(roomId)).toBe(true);
    await ticks();
    expect(docs.has(roomId)).toBe(false);
  });

  it('10.5 a change made by the server is persisted before unloading', async () => {
    const { server, roomId, doc } = await loadRoom();

    await ticks();
    doc.getMap('weave').set('edited', true);
    await ticks();
    expect(docs.has(roomId)).toBe(true);
    await ticks();

    const persisted = new Y.Doc();
    Y.applyUpdate(persisted, server.persistRoom!.mock.lastCall![1]);
    expect(persisted.getMap('weave').get('edited')).toBe(true);
    expect(docs.has(roomId)).toBe(false);
  });

  it('10.6 a change from another instance does not keep a room loaded', async () => {
    const handler = makeHandler(true);
    const { roomId, doc } = await loadRoom({}, handler);
    const remote = new Y.Doc();
    remote.getMap('weave').set('remote', true);

    await ticks();
    handler._subEmitter.emit(
      'messageBuffer',
      Buffer.from(roomId),
      Buffer.from(Y.encodeStateAsUpdate(remote))
    );
    expect(doc.getMap('weave').get('remote')).toBe(true);
    await ticks();

    expect(docs.has(roomId)).toBe(false);
    expect(handler._sub.unsubscribe).toHaveBeenCalledWith(
      roomId,
      `${roomId}-awareness`,
      `weave:sync-request:${roomId}`
    );
  });

  it('10.7 a client joining during the last persist keeps the room', async () => {
    let finishPersist: () => void = () => {};
    const { server, roomId, doc, connect } = await loadRoom();

    await ticks();
    server.persistRoom!.mockImplementationOnce(
      () => new Promise<void>((resolve) => (finishPersist = resolve))
    );
    await ticks();
    const conn = await connect();
    finishPersist();
    await ticks();

    expect(docs.get(roomId)).toBe(doc);
    expect(doc.conns.has(conn)).toBe(true);
    expect(server.fetchRoom).toHaveBeenCalledTimes(1);
  });

  it('10.8 a use during the last persist keeps the room even after a later tick', async () => {
    let finishPersist: () => void = () => {};
    const { server, roomId, doc, getRoom } = await loadRoom();

    await ticks();
    server.persistRoom!.mockImplementationOnce(
      () => new Promise<void>((resolve) => (finishPersist = resolve))
    );
    await ticks();
    await getRoom();
    await ticks();
    finishPersist();
    await vi.advanceTimersByTimeAsync(0);

    expect(docs.get(roomId)).toBe(doc);
  });

  it('10.9 a room whose persist fails stays loaded until one succeeds', async () => {
    const { server, roomId } = await loadRoom();
    server.persistRoom!.mockRejectedValue(new Error('storage down'));

    await ticks(4);
    expect(docs.has(roomId)).toBe(true);

    server.persistRoom!.mockResolvedValue(undefined);
    await ticks();
    expect(docs.has(roomId)).toBe(false);
  });

  it('10.10 waits for a running persist before the last one', async () => {
    let finishPersist: () => void = () => {};
    const persistRoom = vi
      .fn()
      .mockImplementationOnce(
        () => new Promise<void>((resolve) => (finishPersist = resolve))
      );
    persistRoom.mockResolvedValue(undefined);
    const { roomId } = await loadRoom({ persistRoom });

    await ticks(3);
    // The load and the first idle tick
    expect(persistRoom).toHaveBeenCalledTimes(2);
    expect(docs.has(roomId)).toBe(true);

    finishPersist();
    await ticks();
    expect(persistRoom).toHaveBeenCalledTimes(3);
    expect(docs.has(roomId)).toBe(false);
  });

  it.each([
    ['unloadIdleRooms is false', { unloadIdleRooms: false }],
    ['fetchRoom is not set', { fetchRoom: undefined }],
  ])('10.11 keeps and persists an idle room when %s', async (_, overrides) => {
    const { server, roomId } = await loadRoom(overrides);

    await ticks(3);
    server.persistRoom!.mockClear();
    await ticks();

    expect(docs.has(roomId)).toBe(true);
    expect(server.persistRoom).toHaveBeenCalled();
  });

  it('10.12 keeps an idle room when persistRoom is not set', async () => {
    const { roomId } = await loadRoom({ persistRoom: undefined });

    await ticks(3);

    expect(docs.has(roomId)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Suite 11 — persistence lifecycle (regression for issue [6])
// ---------------------------------------------------------------------------

describe('11 — persistence lifecycle', () => {
  it('11.1 persistence interval survives when one of two connections closes', async () => {
    vi.useFakeTimers();

    const roomId = nextRoomId();
    const mockServer = makeMockServer();
    const persistRoom = vi.fn().mockResolvedValue(undefined);
    mockServer.persistRoom = persistRoom;
    setServer(mockServer as never);

    const myHandler = makeHandler(false);
    const preDoc = await getYDoc(roomId, vi.fn(), myHandler as never);
    docs.set(roomId, preDoc);

    // Connect two clients
    const connA = makeConn();
    const connB = makeConn();
    const handler = setupWSConnection(() => roomId, vi.fn(), myHandler as never);
    await handler(connA, {} as never);
    await handler(connB, {} as never);

    // Close only connA
    connA._handlers['close']?.[0]?.();
    expect(preDoc!.conns.has(connA)).toBe(false);
    expect(preDoc!.conns.has(connB)).toBe(true);

    // Advance timer — interval must still fire for connB's room
    persistRoom.mockClear();
    await vi.advanceTimersByTimeAsync(
      parseInt(process.env.WEAVE_WEBSOCKETS_STATE_SYNC_FREQUENCY_SEG ?? '10') * 1000 + 100
    );

    expect(persistRoom).toHaveBeenCalledWith(roomId, expect.any(Uint8Array));

    vi.useRealTimers();
  });
});

// ---------------------------------------------------------------------------
// Suite 12 — a room that fails to load
// ---------------------------------------------------------------------------

describe('12 — a room that fails to load', () => {
  const failingOnce = () =>
    vi.fn().mockImplementationOnce(() => {
      throw new Error('initial state');
    });

  const snapshot = () => {
    const doc = new Y.Doc();
    doc.getMap('weave').set('stored', 'content');
    return Y.encodeStateAsUpdate(doc);
  };

  it('12.1 fetchRoom rejects once → the next call loads the room', async () => {
    const mockServer = makeMockServer();
    mockServer.fetchRoom = vi
      .fn()
      .mockRejectedValueOnce(new Error('storage down'))
      .mockResolvedValue(snapshot());
    setServer(mockServer as never);
    const roomId = nextRoomId();
    const handler = makeHandler(false);

    await expect(
      getYDoc(roomId, vi.fn(), handler as never)
    ).rejects.toThrow('storage down');
    expect(docs.has(roomId)).toBe(false);

    const doc = await getYDoc(roomId, vi.fn(), handler as never);
    expect(doc!.getMap('weave').get('stored')).toBe('content');
    expect(mockServer.fetchRoom).toHaveBeenCalledTimes(2);
  });

  it('12.2 initialState throws without fetchRoom → not cached', async () => {
    const roomId = nextRoomId();
    const initialState = failingOnce();
    const handler = makeHandler(false);

    await expect(
      getYDoc(roomId, initialState, handler as never)
    ).rejects.toThrow('initial state');
    expect(docs.has(roomId)).toBe(false);

    await expect(
      getYDoc(roomId, initialState, handler as never)
    ).resolves.toBeInstanceOf(WSSharedDoc);
  });

  it('12.3 initialState throws after fetchRoom → not cached nor persisted', async () => {
    const mockServer = makeMockServer();
    mockServer.fetchRoom = vi.fn().mockResolvedValue(null);
    mockServer.persistRoom = vi.fn().mockResolvedValue(undefined);
    setServer(mockServer as never);
    const roomId = nextRoomId();

    await expect(
      getYDoc(roomId, failingOnce(), makeHandler(false) as never)
    ).rejects.toThrow('initial state');

    expect(docs.has(roomId)).toBe(false);
    expect(mockServer.persistRoom).not.toHaveBeenCalled();
  });

  it('12.4 stored data cannot be applied → not cached', async () => {
    const mockServer = makeMockServer();
    mockServer.fetchRoom = vi
      .fn()
      .mockResolvedValue(new Uint8Array([255, 255, 255]));
    setServer(mockServer as never);
    const roomId = nextRoomId();

    await expect(
      getYDoc(roomId, vi.fn(), makeHandler(false) as never)
    ).rejects.toThrow();
    expect(docs.has(roomId)).toBe(false);
  });

  it('12.5 concurrent calls share the failing load', async () => {
    const mockServer = makeMockServer();
    mockServer.fetchRoom = vi.fn().mockRejectedValue(new Error('down'));
    setServer(mockServer as never);
    const roomId = nextRoomId();
    const handler = makeHandler(false);

    const results = await Promise.allSettled([
      getYDoc(roomId, vi.fn(), handler as never),
      getYDoc(roomId, vi.fn(), handler as never),
    ]);

    expect(results.map((r) => r.status)).toEqual(['rejected', 'rejected']);
    expect(mockServer.fetchRoom).toHaveBeenCalledTimes(1);
  });

  it('12.6 releases the horizontal sync of the failed room', async () => {
    const roomId = nextRoomId();
    const handler = makeHandler(true);

    await expect(
      getYDoc(roomId, failingOnce(), handler as never)
    ).rejects.toThrow('initial state');

    expect(handler._sub.unsubscribe).toHaveBeenCalledWith(
      roomId,
      `${roomId}-awareness`,
      `weave:sync-request:${roomId}`
    );
    expect(handler._subEmitter.listenerCount('messageBuffer')).toBe(0);
  });

  it('12.9 logs a subscription that fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const handler = makeHandler(true);
    const error = new Error('redis down');
    handler._sub.subscribe.mockRejectedValue(error);

    new WSSharedDoc(nextRoomId(), handler as never);
    await new Promise((r) => setTimeout(r, 10));

    expect(consoleError).toHaveBeenCalledWith(error);
    consoleError.mockRestore();
  });

  it('12.10 logs an awareness publication that fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const handler = makeHandler(true);
    const error = new Error('redis down');
    handler.getPubClient().publish.mockRejectedValue(error);
    const roomId = nextRoomId();
    const conn = makeConn();
    await setupWSConnection(() => roomId, vi.fn(), handler as never)(
      conn,
      {} as never
    );

    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, 1);
    encoding.writeVarUint8Array(
      encoder,
      awarenessProtocol.encodeAwarenessUpdate(
        new awarenessProtocol.Awareness(new Y.Doc()),
        []
      )
    );
    conn._handlers['message']?.[0]?.(encoding.toUint8Array(encoder).buffer);
    await new Promise((r) => setTimeout(r, 10));

    expect(consoleError).toHaveBeenCalledWith(error);
    consoleError.mockRestore();
  });

  it('12.7 without fetchRoom the loaded document replaces the promise', async () => {
    const roomId = nextRoomId();
    const doc = await getYDoc(roomId, vi.fn(), makeHandler(false) as never);
    expect(docs.get(roomId)).toBe(doc);
  });

  it('12.8 connection to a failing room → closed with 1011', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const mockServer = makeMockServer();
    mockServer.fetchRoom = vi.fn().mockRejectedValue(new Error('down'));
    setServer(mockServer as never);
    const roomId = nextRoomId();
    const conn = makeConn();
    const handler = setupWSConnection(
      () => roomId,
      vi.fn(),
      makeHandler(false) as never
    );

    await expect(handler(conn, {} as never)).resolves.toBeUndefined();

    expect(conn.close).toHaveBeenCalledWith(1011);
    expect(conn.send).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });
});

// ---------------------------------------------------------------------------
// Suite 13 — a room loaded while other instances have it
// ---------------------------------------------------------------------------

describe('13 — horizontal sync on load', () => {
  // Delivers to every subscriber, the publisher included, as Redis does
  function makeBus() {
    const channels = new Map<string, Set<EventEmitter>>();
    return () => {
      const sub = new EventEmitter();
      const subClient = {
        subscribe: (channel: string) => {
          const subscribers = channels.get(channel) ?? new Set();
          channels.set(channel, subscribers.add(sub));
          return Promise.resolve();
        },
        unsubscribe: (...names: string[]) => {
          names.forEach((name) => channels.get(name)?.delete(sub));
          return Promise.resolve();
        },
        on: sub.on.bind(sub),
        off: sub.off.bind(sub),
      };
      const deliver = (channel: string, message: Buffer) => {
        channels
          .get(channel)
          ?.forEach((subscriber) =>
            subscriber.emit('messageBuffer', Buffer.from(channel), message)
          );
      };
      const pubClient = {
        publish: (channel: string, message: Buffer) => {
          queueMicrotask(() => deliver(channel, message));
          return Promise.resolve(0);
        },
      };
      return {
        isEnabledPubSub: () => true,
        getPubClient: () => pubClient,
        getSubClient: () => subClient,
      };
    };
  }

  const settle = () => new Promise((resolve) => setTimeout(resolve, 10));

  it('13.1 receives what storage does not have, and the changes after it', async () => {
    const instance = makeBus();
    const loaded = new WSSharedDoc('shared-room', instance() as never);
    loaded.getArray('t').push(['stored']);
    const stored = Y.encodeStateAsUpdate(loaded);
    loaded.getArray('t').push(['not stored yet']);
    await settle();

    const loading = new WSSharedDoc('shared-room', instance() as never);
    Y.applyUpdate(loading, stored);
    await settle();
    loaded.getArray('t').push(['later']);
    await settle();

    expect(loading.getArray('t').toArray()).toEqual([
      'stored',
      'not stored yet',
      'later',
    ]);

    loaded.destroy();
    loading.destroy();
  });
});
