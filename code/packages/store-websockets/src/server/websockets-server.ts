// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { IncomingMessage, Server as HttpServer } from 'node:http';
import type { Server as HttpsServer } from 'node:https';
import type { Duplex } from 'node:stream';
import Emittery from 'emittery';
import { WebSocketServer } from 'ws';
import { getYDoc, setServer, setupWSConnection } from './websockets-utils';
import {
  type FetchInitialState,
  type PerformUpgrade,
  type ExtractRoomId,
  type PersistRoom,
  type FetchRoom,
} from '../types';
import { WeaveHorizontalSyncHandlerRedis } from './horizontal-sync-handler/redis/client';
import type { WeaveStoreHorizontalSyncConfig } from '@inditextech/weave-types';
import { defaultInitialState } from '@inditextech/weave-sdk/server';
import type Y from '@/yjs';

type WeaveWebsocketsServerParams = {
  initialState?: FetchInitialState;
  horizontalSyncHandlerConfig?: WeaveStoreHorizontalSyncConfig;
  performUpgrade: PerformUpgrade;
  extractRoomId: ExtractRoomId;
  persistRoom?: PersistRoom;
  fetchRoom?: FetchRoom;
  unloadIdleRooms?: boolean;
};

export class WeaveWebsocketsServer extends Emittery {
  private readonly initialState: FetchInitialState;
  private readonly horizontalSyncHandler: WeaveHorizontalSyncHandlerRedis;
  private readonly performUpgrade: PerformUpgrade;
  private readonly extractRoomId: ExtractRoomId;
  private readonly wss: WebSocketServer;
  persistRoom: PersistRoom | undefined = undefined;
  fetchRoom: FetchRoom | undefined = undefined;
  readonly unloadIdleRooms: boolean;

  constructor({
    initialState = defaultInitialState,
    horizontalSyncHandlerConfig,
    performUpgrade,
    extractRoomId,
    persistRoom,
    fetchRoom,
    unloadIdleRooms = true,
  }: WeaveWebsocketsServerParams) {
    super();

    this.initialState = initialState;
    this.performUpgrade = performUpgrade;
    this.extractRoomId = extractRoomId;
    this.persistRoom = persistRoom;
    this.fetchRoom = fetchRoom;
    this.unloadIdleRooms = unloadIdleRooms;

    switch (horizontalSyncHandlerConfig?.type) {
      case 'redis':
        this.horizontalSyncHandler = new WeaveHorizontalSyncHandlerRedis(
          this,
          horizontalSyncHandlerConfig?.config
        );
        break;

      default:
        this.horizontalSyncHandler = new WeaveHorizontalSyncHandlerRedis(
          this,
          horizontalSyncHandlerConfig?.config
        );
        break;
    }

    this.wss = new WebSocketServer({ noServer: true });

    setServer(this);

    this.wss.on(
      'connection',
      setupWSConnection(
        this.extractRoomId,
        this.initialState,
        this.horizontalSyncHandler
      )
    );
  }

  getHorizontalSyncHandler(): WeaveHorizontalSyncHandlerRedis {
    return this.horizontalSyncHandler;
  }

  emitEvent<T>(event: string, payload?: T): void {
    this.emit(event, payload).catch((err: Error) => {
      console.error(err);
    });
  }

  addEventListener<T>(event: string, callback: (payload: T) => void): void {
    this.on(event, callback);
  }

  removeEventListener<T>(event: string, callback: (payload: T) => void): void {
    this.off(event, callback);
  }

  async getRoomDocument(roomId: string): Promise<Y.Doc> {
    return (await getYDoc(
      roomId,
      this.initialState,
      this.horizontalSyncHandler
    )) as Y.Doc;
  }

  handleUpgrade(server: HttpServer | HttpsServer): void {
    server.on('upgrade', async (request, socket, head) => {
      // A client that resets the connection before the upgrade must not throw
      const onSocketError = (err: Error) => {
        console.error(err);
      };
      socket.on('error', onSocketError);

      let continueToUpgrade: boolean;
      try {
        continueToUpgrade = await this.performUpgrade(request);
      } catch (err) {
        this.rejectUnavailable(socket, err);
        return;
      }

      if (!continueToUpgrade) {
        socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }

      // The room is loaded before the upgrade: a client sends its first message
      // as soon as the connection opens, and it would be lost while loading
      if (!(await this.loadRoom(request, socket))) {
        return;
      }

      // ws listens for socket errors from here on
      socket.removeListener('error', onSocketError);

      this.wss.handleUpgrade(request, socket, head, (ws) => {
        this.wss.emit('connection', ws, request);
      });
    });
  }

  private async loadRoom(
    request: IncomingMessage,
    socket: Duplex
  ): Promise<boolean> {
    try {
      const roomId = this.extractRoomId(request);
      if (roomId) {
        await this.getRoomDocument(roomId);
      }
    } catch (err) {
      this.rejectUnavailable(socket, err);
      return false;
    }

    return true;
  }

  private rejectUnavailable(socket: Duplex, err: unknown): void {
    console.error(err);
    socket.write(
      'HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n'
    );
    socket.destroy();
  }
}
