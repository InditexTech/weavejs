// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Y from './../yjs';
import { WebPubSubServiceClient } from '@azure/web-pubsub';
import {
  WebPubSubEventHandler,
  type ConnectedRequest,
  type ConnectRequest,
  type ConnectResponseHandler,
  type DisconnectedRequest,
  type WebPubSubEventHandlerOptions,
} from './event-handler';
import {
  type FetchInitialState,
  type WeaveAzureWebPubsubSyncHandlerOptions,
  type WeaveStoreAzureWebPubsubOnConnectedEvent,
  type WeaveStoreAzureWebPubsubOnConnectEvent,
  type WeaveStoreAzureWebPubsubOnDisconnectedEvent,
  type WeaveStoreAzureWebPubsubSyncHandlerDestroyRoomStatus,
  type WeaveStoreAzureWebPubSubSyncHostClientConnectOptions,
  type WeaveStoreAzureWebPubsubSyncHostOptions,
} from '@/types';
import { WeaveStoreAzureWebPubSubSyncHost } from './azure-web-pubsub-host';
import { WeaveAzureWebPubsubServer } from './azure-web-pubsub-server';
import { getStateAsJson, hashJson } from './utils';
import { applyServerInitialState } from '@inditextech/weave-sdk/server';
import { WEAVE_STORE_AZURE_WEB_PUBSUB_DESTROY_ROOM_STATUS } from '@/constants';
import type { DeepPartial } from '@inditextech/weave-types';

// Nothing awaits the connection handlers, which call the app's own ones, so a
// rejection is logged: left unhandled, it stops a Node process by default
function logRejection(handlerName: string, result: unknown) {
  Promise.resolve(result).catch((error) => {
    console.error(`Error in ${handlerName}:`, error);
  });
}

export default class WeaveAzureWebPubsubSyncHandler extends WebPubSubEventHandler {
  // eslint-disable-next-line @typescript-eslint/naming-convention
  private readonly _client: WebPubSubServiceClient;
  private readonly _rooms: Map<string, Y.Doc> = new Map();
  // eslint-disable-next-line @typescript-eslint/naming-convention
  private readonly _roomsSyncHost: Map<
    string,
    WeaveStoreAzureWebPubSubSyncHost
  > = new Map();
  // The load or restart in progress of each room, shared by its callers
  private readonly _pendingRooms: Map<string, Promise<Y.Doc>> = new Map();
  // The unload in progress of each room
  private readonly _unloadingRooms: Map<
    string,
    Promise<WeaveStoreAzureWebPubsubSyncHandlerDestroyRoomStatus>
  > = new Map();
  // eslint-disable-next-line @typescript-eslint/naming-convention
  private readonly _store_persistence: Map<string, NodeJS.Timeout> = new Map();
  private readonly syncHostOptions:
    | DeepPartial<WeaveStoreAzureWebPubsubSyncHostOptions>
    | undefined;
  private readonly syncOptions?: WeaveAzureWebPubsubSyncHandlerOptions;
  private readonly initialState: FetchInitialState;
  private readonly server: WeaveAzureWebPubsubServer;
  private readonly roomsLastState = new Map<
    string,
    Uint8Array<ArrayBufferLike>
  >();

  constructor(
    hub: string,
    server: WeaveAzureWebPubsubServer,
    client: WebPubSubServiceClient,
    initialState: FetchInitialState,
    syncHandlerOptions?: WeaveAzureWebPubsubSyncHandlerOptions,
    eventHandlerOptions?: WebPubSubEventHandlerOptions,
    syncHostOptions?: DeepPartial<WeaveStoreAzureWebPubsubSyncHostOptions>
  ) {
    super(hub, {
      ...eventHandlerOptions,
      handleConnect: (req: ConnectRequest, res: ConnectResponseHandler) => {
        res.success();

        logRejection(
          'onConnect',
          this.syncOptions?.onConnect?.(req.context.connectionId, req.queries)
        );

        this.server.emitEvent<WeaveStoreAzureWebPubsubOnConnectEvent>(
          'onConnect',
          {
            context: req.context,
            queries: req.queries,
          }
        );
      },
      onConnected: (req: ConnectedRequest) => {
        logRejection(
          'onConnected',
          this.syncOptions?.onConnected?.(req.context.connectionId)
        );

        this.server.emitEvent<WeaveStoreAzureWebPubsubOnConnectedEvent>(
          'onConnected',
          {
            context: req.context,
          }
        );
      },
      onDisconnected: (req: DisconnectedRequest) => {
        logRejection(
          'onDisconnected',
          this.handleConnectionDisconnection(req.context.connectionId)
        );

        this.server.emitEvent<WeaveStoreAzureWebPubsubOnDisconnectedEvent>(
          'onDisconnected',
          {
            context: req.context,
          }
        );
      },
    });

    this.syncHostOptions = syncHostOptions;
    this.syncOptions = syncHandlerOptions;
    this.server = server;
    this.initialState = initialState;
    this._client = client;

    if (this.isPersistingOnInterval()) {
      console.warn(
        `Room persistence defined via interval, be aware that this can lead to data loss. Consider persisting on document updates instead.`
      );
    }
  }

  private getNewYDoc() {
    return new Y.Doc();
  }

  private async setupRoomInstance(roomId: string): Promise<void> {
    let documentData = undefined;
    if (this.server?.fetchRoom) {
      documentData = await this.server.fetchRoom(roomId);
    }

    const doc = this.getNewYDoc();

    if (documentData) {
      Y.applyUpdate(doc, documentData);
    } else {
      applyServerInitialState(doc, this.initialState);
    }

    this._roomsSyncHost.set(
      roomId,
      new WeaveStoreAzureWebPubSubSyncHost(
        this.server,
        this,
        this._client,
        roomId,
        doc,
        this.syncHostOptions,
        Boolean(documentData)
      )
    );

    const connection = this._roomsSyncHost.get(roomId)!;

    try {
      await connection.start();
    } catch (err) {
      this._roomsSyncHost.delete(roomId);
      await connection.stop();
      throw err;
    }

    if (this.isPersistingOnInterval()) {
      this.setupRoomInstancePersistence(roomId);
    }

    this._rooms.set(roomId, doc);
  }

  isPersistingOnInterval(): boolean {
    return this.syncOptions?.persistIntervalMs !== undefined;
  }

  private setupRoomInstancePersistence(roomId: string) {
    if (!this._store_persistence.has(roomId)) {
      const intervalId = setInterval(async () => {
        await this.persistRoomTask(roomId);
      }, this.syncOptions?.persistIntervalMs ?? 5000);

      this._store_persistence.set(roomId, intervalId);
    }
  }

  async persistRoomTask(roomId: string): Promise<void> {
    try {
      const doc = this._rooms.get(roomId);

      if (!doc) {
        return;
      }

      const actualState = Y.encodeStateAsUpdate(doc);

      if (!this.isPersistingOnInterval()) {
        const savedRoomData = this.roomsLastState.get(roomId);
        if (savedRoomData) {
          const savedStateJson = getStateAsJson(savedRoomData);
          const savedHash = hashJson(savedStateJson);
          const actualStateJson = getStateAsJson(actualState);
          const actualHash = hashJson(actualStateJson);
          const same = savedHash === actualHash;

          if (same) {
            return;
          }

          this.roomsLastState.set(roomId, actualState);
        }
      }

      if (this.server?.persistRoom) {
        await this.server.persistRoom(roomId, actualState);
      }
    } catch (ex) {
      console.error(ex);
    }
  }

  private async handleConnectionDisconnection(connectionId: string) {
    const connectionRoom = await this.syncOptions?.getConnectionRoom?.(
      connectionId
    );

    if (connectionRoom) {
      await this.syncOptions?.removeConnection?.(connectionId);
    }

    const roomConnections = connectionRoom
      ? await this.syncOptions?.getRoomConnections?.(connectionRoom)
      : [];

    // A room that is loading has a client on its way
    if (
      connectionRoom &&
      roomConnections?.length === 0 &&
      !this._pendingRooms.has(connectionRoom)
    ) {
      await this.destroyRoomInstance(connectionRoom);
    }
  }

  destroyRoomInstance(
    roomId: string
  ): Promise<WeaveStoreAzureWebPubsubSyncHandlerDestroyRoomStatus> {
    let unloading = this._unloadingRooms.get(roomId);
    if (!unloading) {
      unloading = this.unloadRoom(
        roomId,
        this._pendingRooms.get(roomId)
      ).finally(() => {
        this._unloadingRooms.delete(roomId);
      });
      this._unloadingRooms.set(roomId, unloading);
    }
    return unloading;
  }

  private async unloadRoom(
    roomId: string,
    loading: Promise<Y.Doc> | undefined
  ): Promise<WeaveStoreAzureWebPubsubSyncHandlerDestroyRoomStatus> {
    // Its failure is reported to whoever asked for the room
    await loading?.catch(() => undefined);

    const syncHost = this._roomsSyncHost.get(roomId);

    if (!syncHost) {
      return WEAVE_STORE_AZURE_WEB_PUBSUB_DESTROY_ROOM_STATUS.NOT_FOUND;
    }

    // Always clean up persistence regardless of transport state
    if (this.isPersistingOnInterval()) {
      const intervalId = this._store_persistence.get(roomId);
      if (intervalId) {
        clearInterval(intervalId);
      }
      this._store_persistence.delete(roomId);
    }

    // Best-effort flush: doc may already be destroyed if transport was stopped first
    await this.persistRoomTask(roomId);
    if (!this.isPersistingOnInterval()) {
      this.roomsLastState.delete(roomId);
    }

    // Also when it is not connected: it may be reconnecting
    await syncHost.stop();
    // Always remove the host and room entries
    this._roomsSyncHost.delete(roomId);

    this._rooms.get(roomId)?.destroy();
    this._rooms.delete(roomId);

    return WEAVE_STORE_AZURE_WEB_PUBSUB_DESTROY_ROOM_STATUS.DESTROYED;
  }

  private async getHostConnection(roomId: string): Promise<Y.Doc> {
    // A room being unloaded is loaded again once it is gone
    let unloading = this._unloadingRooms.get(roomId);
    while (unloading) {
      await unloading.catch(() => undefined);
      unloading = this._unloadingRooms.get(roomId);
    }

    let pending = this._pendingRooms.get(roomId);
    if (!pending) {
      pending = this.connectRoom(roomId).finally(() => {
        this._pendingRooms.delete(roomId);
      });
      this._pendingRooms.set(roomId, pending);
    }
    return pending;
  }

  private async connectRoom(roomId: string): Promise<Y.Doc> {
    if (!this._rooms.has(roomId)) {
      await this.setupRoomInstance(roomId);
    }
    if (
      this._rooms.has(roomId) &&
      !this._roomsSyncHost.get(roomId)?.isConnected() &&
      !this._roomsSyncHost.get(roomId)?.isReconnecting()
    ) {
      await this._roomsSyncHost.get(roomId)?.start();
    }
    return this._rooms.get(roomId)!;
  }

  getRoomsLoaded(): string[] {
    return Array.from(this._rooms.keys());
  }

  getRoomSyncHost(
    roomId: string
  ): WeaveStoreAzureWebPubSubSyncHost | undefined {
    return this._roomsSyncHost.get(roomId);
  }

  async getRoomDocument(roomId: string): Promise<Y.Doc> {
    return await this.getHostConnection(roomId);
  }

  async clientConnect(
    roomId: string,
    connectionOptions?: WeaveStoreAzureWebPubSubSyncHostClientConnectOptions
  ): Promise<string> {
    await this.getHostConnection(roomId);

    const token = await this._client.getClientAccessToken({
      groups: [roomId],
      roles: [
        `webpubsub.joinLeaveGroup.${roomId}`,
        `webpubsub.sendToGroup.${roomId}.host`,
      ],
      ...connectionOptions,
    });

    const finalURL = `${token.url}&group=${roomId}`;

    return finalURL;
  }

  async clientDisconnect(roomId: string): Promise<void> {
    await this.destroyRoomInstance(roomId);
  }

  async clientTransportConnect(roomId: string): Promise<void> {
    const roomSyncHost = this._roomsSyncHost.get(roomId);
    if (roomSyncHost) {
      await roomSyncHost.start();
    }
  }

  clientTransportDisconnect(roomId: string): void {
    const roomSyncHost = this._roomsSyncHost.get(roomId);
    if (roomSyncHost) {
      void roomSyncHost.stop();
    }
  }
}
