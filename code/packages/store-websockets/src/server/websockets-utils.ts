// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Y from '../yjs';
import * as syncProtocol from 'y-protocols/sync';
import * as awarenessProtocol from 'y-protocols/awareness';

import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';
import * as map from 'lib0/map';
import debounce from 'lodash.debounce';
import { applyServerInitialState } from '@inditextech/weave-sdk/server';

import { isCallbackSet, callbackHandler } from './websockets-callbacks';
import { type ExtractRoomId, type FetchInitialState } from '../types';
import { IncomingMessage } from 'node:http';
import { WeaveWebsocketsServer } from './websockets-server';
import { WeaveHorizontalSyncHandlerRedis } from './horizontal-sync-handler/redis/client';

let actualServer: WeaveWebsocketsServer | undefined = undefined;

const CALLBACK_DEBOUNCE_WAIT = parseInt(
  process.env.CALLBACK_DEBOUNCE_WAIT || '2000'
);
const CALLBACK_DEBOUNCE_MAXWAIT = parseInt(
  process.env.CALLBACK_DEBOUNCE_MAXWAIT || '10000'
);

const wsReadyStateConnecting = 0;
const wsReadyStateOpen = 1;

// disable gc when using snapshots!
const gcEnabled = process.env.GC !== 'false' && process.env.GC !== '0';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const docs: Map<any, any> = new Map();

const persistenceMap: Map<string, NodeJS.Timeout> = new Map();
const messageSync = 0;
const messageAwareness = 1;

const getUpdateHandler =
  (horizontalSyncHandler: WeaveHorizontalSyncHandlerRedis) =>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (update: any, origin: any, doc: any) => {
    // Changes from other instances don't keep a room loaded
    if (
      !horizontalSyncHandler.isEnabledPubSub() ||
      origin !== horizontalSyncHandler.getPubClient()
    ) {
      doc.useCount++;
    }

    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, messageSync);
    syncProtocol.writeUpdate(encoder, update);
    const message = encoding.toUint8Array(encoder);

    if (horizontalSyncHandler.isEnabledPubSub() && update.length > 0) {
      horizontalSyncHandler
        .getPubClient()
        .publish(doc.topic, Buffer.from(update))
        .catch((err: Error) => {
          console.error(err);
        });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    doc.conns.forEach((_: any, conn: any) => send(doc, conn, message));
  };

let contentInitializor = () => Promise.resolve();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const setContentInitializor = (f: any): void => {
  contentInitializor = f;
};

export class WSSharedDoc extends Y.Doc {
  topic: string;
  topicAwarenessChannel: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  name: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  conns: Map<any, any>;
  awareness: awarenessProtocol.Awareness;
  whenInitialized: Promise<void>;
  // Grows each time the room is asked for or changed on this instance
  useCount = 0;
  private readonly stopHorizontalSync: (() => void) | undefined;

  constructor(
    name: string,
    horizontalSyncHandler: WeaveHorizontalSyncHandlerRedis
  ) {
    super({ gc: gcEnabled });
    this.name = name;
    this.topic = name;
    this.topicAwarenessChannel = `${name}-awareness`;
    this.conns = new Map();
    this.awareness = new awarenessProtocol.Awareness(this);
    this.awareness.setLocalState(null);

    const awarenessChangeHandler = (
      {
        added,
        updated,
        removed,
      }: { added: number[]; updated: number[]; removed: number[] },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      conn: any
    ) => {
      const changedClients = added.concat(updated, removed);
      if (conn !== null) {
        const connControlledIDs =
          /** @type {Set<number>} */ this.conns.get(conn);
        if (connControlledIDs !== undefined) {
          added.forEach((clientID: number) => {
            connControlledIDs.add(clientID);
          });
          removed.forEach((clientID: number) => {
            connControlledIDs.delete(clientID);
          });
        }
      }
      // broadcast awareness update
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, messageAwareness);
      encoding.writeVarUint8Array(
        encoder,
        awarenessProtocol.encodeAwarenessUpdate(this.awareness, changedClients)
      );
      const buff = encoding.toUint8Array(encoder);
      this.conns.forEach((_, c) => {
        send(this, c, buff);
      });
    };

    this.awareness.on('update', awarenessChangeHandler);
    this.on('update', getUpdateHandler(horizontalSyncHandler));
    if (isCallbackSet) {
      this.on(
        'update',
        debounce(callbackHandler, CALLBACK_DEBOUNCE_WAIT, {
          maxWait: CALLBACK_DEBOUNCE_MAXWAIT,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        }) as any
      );
    }
    this.whenInitialized = contentInitializor();

    if (horizontalSyncHandler.isEnabledPubSub()) {
      this.stopHorizontalSync = this.startHorizontalSync(horizontalSyncHandler);
    }
  }

  private startHorizontalSync(
    horizontalSyncHandler: WeaveHorizontalSyncHandlerRedis
  ): () => void {
    const subClient = horizontalSyncHandler.getSubClient();
    const syncRequestChannel = `weave:sync-request:${this.name}`;
    const logError = (err: Error) => {
      console.error(err);
    };
    const onMessage = (channel: Buffer, update: Buffer) => {
      const channelId = channel.toString();

      // update is a Buffer, Buffer is a subclass of Uint8Array, update can be applied
      // as an update directly

      if (channelId === this.topic) {
        Y.applyUpdate(this, update, horizontalSyncHandler.getPubClient());
      } else if (channelId === this.topicAwarenessChannel) {
        awarenessProtocol.applyAwarenessUpdate(
          this.awareness,
          update,
          horizontalSyncHandler.getPubClient()
        );
      } else if (channelId === syncRequestChannel) {
        // Another instance loaded the room: send it what it is missing
        horizontalSyncHandler
          .getPubClient()
          .publish(this.topic, Buffer.from(Y.encodeStateAsUpdate(this, update)))
          .catch(logError);
      }
    };

    subClient.subscribe(this.topicAwarenessChannel).catch(logError);
    subClient.subscribe(syncRequestChannel).catch(logError);
    subClient.on('messageBuffer', onMessage);
    // Storage can be behind the instances that already have the room. They are
    // asked once their updates can be received, which is after the stored data
    // has been applied
    subClient
      .subscribe(this.topic)
      .then(() =>
        horizontalSyncHandler
          .getPubClient()
          .publish(syncRequestChannel, Buffer.from(Y.encodeStateVector(this)))
      )
      .catch(logError);

    return () => {
      subClient.off('messageBuffer', onMessage);
      subClient
        .unsubscribe(this.topic, this.topicAwarenessChannel, syncRequestChannel)
        .catch(logError);
    };
  }

  destroy(): void {
    this.conns.forEach((_, conn) => {
      conn.close();
    });
    this.conns.clear();
    this.stopHorizontalSync?.();
    this.awareness.destroy();
    super.destroy();
  }
}

const loadYDoc = async (
  docName: string,
  initialState: FetchInitialState,
  horizontalSyncHandler: WeaveHorizontalSyncHandlerRedis,
  gc: boolean
): Promise<WSSharedDoc> => {
  let documentData = undefined;
  if (actualServer && actualServer.fetchRoom) {
    documentData = await actualServer.fetchRoom(docName);
  }
  // const documentData = await getRoomStateFromFile(`${docName}.room`);
  const doc = new WSSharedDoc(docName, horizontalSyncHandler);
  doc.gc = gc;

  try {
    if (documentData) {
      Y.applyUpdate(doc, documentData);
    } else {
      applyServerInitialState(doc, initialState);
    }

    setupRoomPersistence(docName, doc);
  } catch (err) {
    doc.destroy();
    throw err;
  }

  return doc;
};

export const getYDoc = (
  docName: string,
  initialState: FetchInitialState,
  horizontalSyncHandler: WeaveHorizontalSyncHandlerRedis,
  gc = true
): Promise<WSSharedDoc | null> => {
  const room = map.setIfUndefined(docs, docName, () =>
    // Both callbacks run after the promise is cached, also when the load fails
    // before its first await
    loadYDoc(docName, initialState, horizontalSyncHandler, gc).then(
      (doc) => {
        docs.set(docName, doc);
        return doc;
      },
      (err) => {
        docs.delete(docName);
        throw err;
      }
    )
  );

  // A loaded room is cached as the document itself
  if (room instanceof WSSharedDoc) {
    room.useCount++;
  }

  return room;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const messageListener = (
  conn: WebSocket,
  doc: WSSharedDoc,
  message: Uint8Array,
  horizontalSyncHandler: WeaveHorizontalSyncHandlerRedis
) => {
  try {
    const encoder = encoding.createEncoder();
    const decoder = decoding.createDecoder(message);
    const messageType = decoding.readVarUint(decoder);
    switch (messageType) {
      case messageSync:
        encoding.writeVarUint(encoder, messageSync);
        syncProtocol.readSyncMessage(decoder, encoder, doc, conn);

        // If the `encoder` only contains the type of reply message and no
        // message, there is no need to send the message. When `encoder` only
        // contains the type of reply, its length is 1.
        if (encoding.length(encoder) > 1) {
          send(doc, conn, encoding.toUint8Array(encoder));
        }
        break;
      case messageAwareness: {
        const update = decoding.readVarUint8Array(decoder);

        if (horizontalSyncHandler.isEnabledPubSub() && update.length > 0) {
          horizontalSyncHandler
            .getPubClient()
            .publish(doc.topicAwarenessChannel, Buffer.from(update))
            .catch((err: Error) => {
              console.error(err);
            });
        }

        awarenessProtocol.applyAwarenessUpdate(doc.awareness, update, conn);
        break;
      }
    }
  } catch (err) {
    console.error(err);
  }
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const closeConn = (doc: WSSharedDoc, conn: any) => {
  if (doc.conns.has(conn)) {
    /**
     * @type {Set<number>}
     */
    const controlledIds = doc.conns.get(conn);
    doc.conns.delete(conn);
    awarenessProtocol.removeAwarenessStates(
      doc.awareness,
      Array.from(controlledIds),
      null
    );
  }
  conn.close();
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const send = (doc: WSSharedDoc, conn: any, m: Uint8Array) => {
  if (
    conn.readyState !== wsReadyStateConnecting &&
    conn.readyState !== wsReadyStateOpen
  ) {
    closeConn(doc, conn);
  }
  try {
    conn.send(m, {}, (err: Error | null) => {
      if (err != null) {
        closeConn(doc, conn);
      }
    });
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
  } catch (e) {
    closeConn(doc, conn);
  }
};

const pingTimeout = 30000;

export const setServer = (server: WeaveWebsocketsServer): void => {
  actualServer = server;
};

export const setupWSConnection = (
  getDocName: ExtractRoomId,
  initialState: FetchInitialState,
  horizontalSyncHandler: WeaveHorizontalSyncHandlerRedis
): ((
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  conn: any,
  req: IncomingMessage,
  {
    gc,
  }?: {
    gc?: boolean | undefined;
  }
) => Promise<void>) => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return async (conn: any, req: IncomingMessage, { gc = true } = {}) => {
    const docName = getDocName(req);
    if (!docName) {
      return;
    }
    conn.binaryType = 'arraybuffer';
    // get doc, initialize if it does not exist yet
    let doc: WSSharedDoc | null;
    try {
      doc = await getYDoc(docName, initialState, horizontalSyncHandler, gc);
    } catch (err) {
      console.error(err);
      conn.close(1011);
      return;
    }

    if (!doc) {
      conn.close();
      return;
    }

    doc.conns.set(conn, new Set());
    // listen and reply to events
    conn.on('message', (message: ArrayBuffer) =>
      messageListener(conn, doc, new Uint8Array(message), horizontalSyncHandler)
    );

    // Check if connection is still alive
    let pongReceived = true;
    const pingInterval = setInterval(() => {
      if (!pongReceived) {
        if (doc.conns.has(conn)) {
          closeConn(doc, conn);
        }
        clearInterval(pingInterval);
      } else if (doc.conns.has(conn)) {
        pongReceived = false;
        try {
          conn.ping();
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
        } catch (e) {
          closeConn(doc, conn);
          clearInterval(pingInterval);
        }
      }
    }, pingTimeout);
    conn.on('close', () => {
      closeConn(doc, conn);
      clearInterval(pingInterval);
    });
    conn.on('pong', () => {
      pongReceived = true;
    });
    // put the following in a variables in a block so the interval handlers don't keep in in
    // scope
    {
      // send sync step 1
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, messageSync);
      syncProtocol.writeSyncStep1(encoder, doc);
      send(doc, conn, encoding.toUint8Array(encoder));
      const awarenessStates = doc.awareness.getStates();
      if (awarenessStates.size > 0) {
        const encoder = encoding.createEncoder();
        encoding.writeVarUint(encoder, messageAwareness);
        encoding.writeVarUint8Array(
          encoder,
          awarenessProtocol.encodeAwarenessUpdate(
            doc.awareness,
            Array.from(awarenessStates.keys())
          )
        );
        send(doc, conn, encoding.toUint8Array(encoder));
      }
    }
  };
};

// Without both callbacks a room only lives in memory
const canUnloadRooms = (): boolean =>
  !!(
    actualServer?.unloadIdleRooms &&
    actualServer.fetchRoom &&
    actualServer.persistRoom
  );

const releaseRoom = (roomId: string, doc: WSSharedDoc): void => {
  clearInterval(persistenceMap.get(roomId));
  persistenceMap.delete(roomId);
  docs.delete(roomId);
  doc.destroy();
};

function setupRoomPersistence(roomId: string, doc: WSSharedDoc): void {
  if (!persistenceMap.has(roomId)) {
    let pendingPersists = 0;
    // Use count of the room when a tick last found it without connections
    let idleUseCount: number | undefined;

    const persist = async (): Promise<boolean> => {
      if (!actualServer?.persistRoom) {
        return false;
      }

      pendingPersists++;
      try {
        await actualServer.persistRoom(roomId, Y.encodeStateAsUpdate(doc));
        return true;
      } catch (ex) {
        console.error(ex);
        return false;
      } finally {
        pendingPersists--;
      }
    };

    // A room is unloaded by the second tick that finds it idle and unused
    const onSyncTick = async (): Promise<void> => {
      if (!canUnloadRooms() || doc.conns.size > 0) {
        idleUseCount = undefined;
        await persist();
        return;
      }

      const useCount = doc.useCount;

      if (idleUseCount !== useCount) {
        idleUseCount = useCount;
        await persist();
        return;
      }

      // An older state still being written could land after the last one
      if (pendingPersists > 0) {
        return;
      }

      const persisted = await persist();

      // The room may have been used while it was being persisted
      if (persisted && doc.useCount === useCount) {
        releaseRoom(roomId, doc);
      }
    };

    void persist();
    const intervalId = setInterval(
      onSyncTick,
      parseInt(process.env.WEAVE_WEBSOCKETS_STATE_SYNC_FREQUENCY_SEG ?? '10') *
        1000
    );

    persistenceMap.set(roomId, intervalId);
  }
}
