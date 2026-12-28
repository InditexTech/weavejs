// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { beforeEach, describe, expect, it, vi } from 'vitest';
import EventEmitter from 'node:events';

// ---------------------------------------------------------------------------
// Mock heavy server-side dependencies before importing the module under test
// ---------------------------------------------------------------------------

// Mock the ioredis loader so Redis constructor never opens a real connection
vi.mock('../horizontal-sync-handler/redis/loader', () => {
  const Redis = vi.fn().mockImplementation(function () {
    const emitter = new EventEmitter();
    return {
      on: emitter.on.bind(emitter),
      emit: emitter.emit.bind(emitter),
      publish: vi.fn().mockResolvedValue(0),
      subscribe: vi.fn().mockResolvedValue(null),
    };
  });
  return { loadIoredis: vi.fn(() => Redis) };
});

// Mock ws so WebSocketServer never opens a real socket
const wssListeners: Record<string, ((...args: unknown[]) => void)[]> = {};
const mockWssOn = vi.fn((event: string, handler: (...args: unknown[]) => void) => {
  wssListeners[event] = wssListeners[event] ?? [];
  wssListeners[event].push(handler);
});
const mockWssEmit = vi.fn((event: string, ...args: unknown[]) => {
  (wssListeners[event] ?? []).forEach((h) => h(...args));
});
const mockHandleUpgrade = vi.fn((_req: unknown, _socket: unknown, _head: unknown, cb: (ws: unknown) => void) => {
  cb({ mockWs: true });
});

vi.mock('ws', () => ({
  WebSocketServer: vi.fn().mockImplementation(function () {
    return {
      on: mockWssOn,
      emit: mockWssEmit,
      handleUpgrade: mockHandleUpgrade,
    };
  }),
}));

// Mock websockets-utils so getYDoc and setServer can be inspected
vi.mock('../websockets-utils', () => ({
  getYDoc: vi.fn().mockResolvedValue({ name: 'room-1' }),
  setServer: vi.fn(),
  setupWSConnection: vi.fn().mockReturnValue(vi.fn()),
  docs: new Map(),
  destroyWSConnection: vi.fn(),
  WSSharedDoc: vi.fn(),
}));

import { WeaveWebsocketsServer } from '../websockets-server';
import { getYDoc, setServer } from '../websockets-utils';
import { loadIoredis } from '../horizontal-sync-handler/redis/loader';
import http from 'node:http';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeServer(overrides: Partial<ConstructorParameters<typeof WeaveWebsocketsServer>[0]> = {}) {
  return new WeaveWebsocketsServer({
    performUpgrade: vi.fn().mockResolvedValue(true),
    extractRoomId: vi.fn().mockReturnValue('room-1'),
    ...overrides,
  });
}

function makeSocket() {
  return Object.assign(new EventEmitter(), {
    destroy: vi.fn(),
    write: vi.fn(),
  });
}

function upgrade(server: WeaveWebsocketsServer) {
  const httpServer = new http.Server();
  server.handleUpgrade(httpServer);
  const socket = makeSocket();
  httpServer.emit(
    'upgrade',
    { headers: {}, url: '/room-1' },
    socket,
    Buffer.alloc(0)
  );
  return socket;
}

const flush = () => new Promise((r) => setTimeout(r, 10));

// ---------------------------------------------------------------------------
// Suite 1 — Module re-exports (index.server.ts)
// ---------------------------------------------------------------------------

describe('1 — Module re-exports (index.server.ts)', () => {
  it('1.1 WeaveWebsocketsServer is exported from server entry', async () => {
    const serverEntry = await import('../../index.server');
    expect(serverEntry.WeaveWebsocketsServer).toBe(WeaveWebsocketsServer);
  });

  it('1.2 WEAVE_STORE_WEBSOCKETS is exported from server entry', async () => {
    const serverEntry = await import('../../index.server');
    expect(serverEntry.WEAVE_STORE_WEBSOCKETS).toBe('store-websockets');
  });
});

// ---------------------------------------------------------------------------
// Suite 2 — Constructor
// ---------------------------------------------------------------------------

describe('2 — Constructor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.keys(wssListeners).forEach((k) => delete wssListeners[k]);
  });

  it('2.1 stores performUpgrade and extractRoomId', () => {
    const performUpgrade = vi.fn().mockResolvedValue(true);
    const extractRoomId = vi.fn().mockReturnValue('r1');
    const server = makeServer({ performUpgrade, extractRoomId });
    expect(server).toBeDefined();
  });

  it('2.2 stores persistRoom and fetchRoom when provided', () => {
    const persistRoom = vi.fn();
    const fetchRoom = vi.fn().mockResolvedValue(null);
    const server = makeServer({ persistRoom, fetchRoom });
    expect(server.persistRoom).toBe(persistRoom);
    expect(server.fetchRoom).toBe(fetchRoom);
  });

  it('2.9 unloads idle rooms unless told not to', () => {
    expect(makeServer().unloadIdleRooms).toBe(true);
    expect(makeServer({ unloadIdleRooms: false }).unloadIdleRooms).toBe(false);
  });

  it('2.3 horizontalSyncHandlerConfig type="redis" → creates sync handler', () => {
    const server = makeServer({
      horizontalSyncHandlerConfig: { type: 'redis', config: { host: 'localhost', port: 6379, keyPrefix: 'weave:' } },
    });
    expect(server.getHorizontalSyncHandler()).toBeDefined();
    expect(server.getHorizontalSyncHandler().isEnabledPubSub()).toBe(true);
    expect(loadIoredis).toHaveBeenCalled();
  });

  it('2.4 horizontalSyncHandlerConfig undefined → creates a disabled sync handler without loading ioredis', () => {
    const server = makeServer();
    expect(server.getHorizontalSyncHandler()).toBeDefined();
    expect(server.getHorizontalSyncHandler().isEnabledPubSub()).toBe(false);
    expect(loadIoredis).not.toHaveBeenCalled();
  });

  it('2.8 horizontalSyncHandlerConfig with ioredis not installed → the constructor throws', () => {
    const error = new Error('Redis horizontal sync requires the "ioredis" package.');
    vi.mocked(loadIoredis).mockImplementationOnce(() => {
      throw error;
    });
    expect(() =>
      makeServer({
        horizontalSyncHandlerConfig: { type: 'redis', config: { host: 'localhost', port: 6379, keyPrefix: 'weave:' } },
      })
    ).toThrow(error);
  });

  it('2.7 horizontalSyncHandlerConfig non-redis type with config → default branch with defined config', () => {
    const server = makeServer({
      horizontalSyncHandlerConfig: {
        type: 'other' as never,
        config: { host: 'redis.example.com', port: 6380, keyPrefix: 'test:' },
      },
    });
    expect(server.getHorizontalSyncHandler()).toBeDefined();
  });

  it('2.5 calls setServer(this)', () => {
    makeServer();
    expect(setServer).toHaveBeenCalled();
  });

  it('2.6 registers connection event on WSS', () => {
    makeServer();
    const events = mockWssOn.mock.calls.map((c) => c[0]);
    expect(events).toContain('connection');
  });
});

// ---------------------------------------------------------------------------
// Suite 3 — getHorizontalSyncHandler()
// ---------------------------------------------------------------------------

describe('3 — getHorizontalSyncHandler()', () => {
  it('3.1 returns the handler instance created in constructor', () => {
    const server = makeServer();
    const handler = server.getHorizontalSyncHandler();
    expect(handler).toBeDefined();
    expect(typeof handler.isEnabledPubSub).toBe('function');
  });
});

// ---------------------------------------------------------------------------
// Suite 4 — emitEvent / addEventListener / removeEventListener
// ---------------------------------------------------------------------------

describe('4 — Event methods', () => {
  it('4.1 emitEvent triggers listeners registered with addEventListener', async () => {
    const server = makeServer();
    const cb = vi.fn();
    server.addEventListener('test-event', cb);

    // Emittery.emit() is async — await via a small promise
    const p = new Promise<void>((resolve) => {
      server.addEventListener('test-event', () => resolve());
    });
    server.emitEvent('test-event', { payload: 42 });
    await p;

    expect(cb).toHaveBeenCalledWith({ payload: 42 });
  });

  it('4.3 logs a listener that throws', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const error = new Error('listener failed');
    const server = makeServer();
    server.addEventListener('test-event', () => {
      throw error;
    });

    server.emitEvent('test-event', {});
    await flush();

    expect(consoleError).toHaveBeenCalledWith(error);
    consoleError.mockRestore();
  });

  it('4.2 removeEventListener stops listener from being called', () => {
    const server = makeServer();
    const cb = vi.fn();
    server.addEventListener('test-event', cb);
    server.removeEventListener('test-event', cb);
    server.emitEvent('test-event', {});
    expect(cb).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Suite 5 — getRoomDocument()
// ---------------------------------------------------------------------------

describe('5 — getRoomDocument()', () => {
  it('5.1 calls getYDoc and returns the result', async () => {
    const server = makeServer();
    const doc = await server.getRoomDocument('room-1');
    expect(getYDoc).toHaveBeenCalledWith(
      'room-1',
      expect.any(Function),
      expect.anything()
    );
    expect(doc).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// Suite 6 — handleUpgrade()
// ---------------------------------------------------------------------------

describe('6 — handleUpgrade()', () => {
  it('6.1 performUpgrade returns true → wss.handleUpgrade called', async () => {
    const server = makeServer({ performUpgrade: vi.fn().mockResolvedValue(true) });
    const httpServer = new http.Server();
    server.handleUpgrade(httpServer);

    // Simulate 'upgrade' event on the http server
    const req = { headers: {}, url: '/room-1' };
    const socket = makeSocket();
    const head = Buffer.alloc(0);
    httpServer.emit('upgrade', req, socket, head);

    // Give async performUpgrade a tick to resolve
    await new Promise((r) => setTimeout(r, 10));

    expect(mockHandleUpgrade).toHaveBeenCalled();
    httpServer.removeAllListeners();
  });

  it('6.2 performUpgrade returns false → wss.handleUpgrade NOT called and socket is destroyed', async () => {
    mockHandleUpgrade.mockClear();
    const server = makeServer({ performUpgrade: vi.fn().mockResolvedValue(false) });
    const httpServer = new http.Server();
    server.handleUpgrade(httpServer);

    const req = { headers: {}, url: '/room-1' };
    const socket = makeSocket();
    const head = Buffer.alloc(0);
    httpServer.emit('upgrade', req, socket, head);

    await new Promise((r) => setTimeout(r, 10));

    expect(mockHandleUpgrade).not.toHaveBeenCalled();
    expect(socket.destroy).toHaveBeenCalled();
    httpServer.removeAllListeners();
  });

  it('6.3 performUpgrade returns false → HTTP 401 error is written to socket before destroy', async () => {
    mockHandleUpgrade.mockClear();
    const server = makeServer({ performUpgrade: vi.fn().mockResolvedValue(false) });
    const httpServer = new http.Server();
    server.handleUpgrade(httpServer);

    const req = { headers: {}, url: '/room-1' };
    const socket = makeSocket();
    const head = Buffer.alloc(0);
    httpServer.emit('upgrade', req, socket, head);

    await new Promise((r) => setTimeout(r, 10));

    expect(socket.write).toHaveBeenCalledWith(
      expect.stringContaining('401')
    );
    expect(socket.write).toHaveBeenCalledWith(
      expect.stringContaining('Connection: close')
    );
    // write must precede destroy
    const writeOrder = socket.write.mock.invocationCallOrder[0];
    const destroyOrder = socket.destroy.mock.invocationCallOrder[0];
    expect(writeOrder).toBeLessThan(destroyOrder);
    httpServer.removeAllListeners();
  });

  it('6.4 upgrades only once the room is loaded', async () => {
    mockHandleUpgrade.mockClear();
    let loaded: (doc: never) => void = () => {};
    vi.mocked(getYDoc).mockReturnValueOnce(
      new Promise((resolve) => {
        loaded = resolve;
      })
    );

    upgrade(makeServer());
    await flush();
    expect(mockHandleUpgrade).not.toHaveBeenCalled();

    loaded({} as never);
    await flush();
    expect(mockHandleUpgrade).toHaveBeenCalledTimes(1);
  });

  it('6.5 room fails to load → 503, socket destroyed, no upgrade', async () => {
    mockHandleUpgrade.mockClear();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const error = new Error('storage down');
    vi.mocked(getYDoc).mockRejectedValueOnce(error);

    const socket = upgrade(makeServer());
    await flush();

    expect(socket.write).toHaveBeenCalledWith(
      'HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n'
    );
    expect(socket.destroy).toHaveBeenCalled();
    expect(mockHandleUpgrade).not.toHaveBeenCalled();
    expect(consoleError).toHaveBeenCalledWith(error);
    consoleError.mockRestore();
  });

  it('6.6 denied connection → the room is not loaded', async () => {
    vi.mocked(getYDoc).mockClear();

    upgrade(makeServer({ performUpgrade: vi.fn().mockResolvedValue(false) }));
    await flush();

    expect(getYDoc).not.toHaveBeenCalled();
  });

  it('6.7 no room id → upgrades without loading', async () => {
    mockHandleUpgrade.mockClear();
    vi.mocked(getYDoc).mockClear();

    upgrade(makeServer({ extractRoomId: vi.fn().mockReturnValue(undefined) }));
    await flush();

    expect(getYDoc).not.toHaveBeenCalled();
    expect(mockHandleUpgrade).toHaveBeenCalledTimes(1);
  });

  it('6.8 handles socket errors while the room loads', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    let loaded: (doc: never) => void = () => {};
    vi.mocked(getYDoc).mockReturnValueOnce(
      new Promise((resolve) => {
        loaded = resolve;
      })
    );

    const socket = upgrade(makeServer());
    await flush();
    expect(() => socket.emit('error', new Error('ECONNRESET'))).not.toThrow();

    loaded({} as never);
    await flush();
    expect(socket.listenerCount('error')).toBe(0);
    consoleError.mockRestore();
  });

  it('6.9 handles socket errors while performUpgrade is pending', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    let allow: (value: boolean) => void = () => {};
    const performUpgrade = vi.fn().mockReturnValue(
      new Promise<boolean>((resolve) => {
        allow = resolve;
      })
    );

    const socket = upgrade(makeServer({ performUpgrade }));
    expect(() => socket.emit('error', new Error('ECONNRESET'))).not.toThrow();

    allow(true);
    await flush();
    expect(socket.listenerCount('error')).toBe(0);
    consoleError.mockRestore();
  });

  it('6.10 performUpgrade rejects → 503, socket destroyed, no upgrade', async () => {
    mockHandleUpgrade.mockClear();
    vi.mocked(getYDoc).mockClear();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const error = new Error('auth service down');

    const socket = upgrade(
      makeServer({ performUpgrade: vi.fn().mockRejectedValue(error) })
    );
    await flush();

    expect(socket.write).toHaveBeenCalledWith(
      'HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n'
    );
    expect(socket.destroy).toHaveBeenCalled();
    expect(getYDoc).not.toHaveBeenCalled();
    expect(mockHandleUpgrade).not.toHaveBeenCalled();
    expect(consoleError).toHaveBeenCalledWith(error);
    consoleError.mockRestore();
  });
});
