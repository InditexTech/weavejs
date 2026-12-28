// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { WeaveStore } from '@inditextech/weave-sdk';
import {
  WEAVE_STORE_CONNECTION_STATUS,
  type WeaveStoreOptions,
} from '@inditextech/weave-types';
import { WEAVE_STORE_WEBSOCKETS } from './constants';
import {
  type FetchInitialState,
  type WeaveStoreWebsocketsOptions,
} from './types';
import { WebsocketProvider } from 'y-websocket';

export class WeaveStoreWebsockets extends WeaveStore {
  private websocketOptions: WeaveStoreWebsocketsOptions;
  private initialRoomData: Uint8Array | FetchInitialState | undefined;
  private started: boolean;
  protected roomId: string;
  protected provider!: WebsocketProvider;
  protected name: string = WEAVE_STORE_WEBSOCKETS;
  protected supportsUndoManager = true;

  constructor(
    initialRoomData: Uint8Array | FetchInitialState | undefined,
    storeOptions: WeaveStoreOptions,
    websocketOptions: WeaveStoreWebsocketsOptions
  ) {
    super(storeOptions);

    const { roomId } = websocketOptions;

    this.websocketOptions = websocketOptions;
    this.roomId = roomId;
    this.initialRoomData = initialRoomData;
    this.started = false;

    this.init();
  }

  setup(): void {
    super.setup();
  }

  private loadRoomInitialData() {
    if (this.initialRoomData instanceof Uint8Array) {
      this.loadDocument(this.initialRoomData);
      this.initialRoomData = undefined;
    }
  }

  // Writing before the server sends the room would compete with its content,
  // and could replace it
  private initializeEmptyRoom() {
    const initialState =
      typeof this.initialRoomData === 'function'
        ? this.initialRoomData
        : undefined;
    this.initialRoomData = undefined;

    if (this.getDocument().getMap('weave').size === 0) {
      this.loadDefaultDocument(initialState);
    }
  }

  private init() {
    const {
      wsOptions: { serverUrl },
    } = this.websocketOptions;

    this.provider = new WebsocketProvider(
      serverUrl,
      this.roomId,
      this.getDocument(),
      {
        connect: false,
        disableBc: true,
      }
    );

    this.provider.on('status', ({ status }) => {
      this.handleConnectionStatusChange(status);

      if (status === WEAVE_STORE_CONNECTION_STATUS.CONNECTED && !this.started) {
        this.loadRoomInitialData();
        this.started = true;
      }
    });

    this.provider.once('sync', () => {
      this.initializeEmptyRoom();
    });

    this.provider.on('connection-close', () => {
      if (this.started) {
        this.handleConnectionStatusChange(
          WEAVE_STORE_CONNECTION_STATUS.CONNECTING
        );
        return;
      }
      this.handleConnectionStatusChange(
        WEAVE_STORE_CONNECTION_STATUS.DISCONNECTED
      );
    });

    this.provider.on('connection-error', () => {
      if (this.started) {
        this.handleConnectionStatusChange(
          WEAVE_STORE_CONNECTION_STATUS.DISCONNECTED
        );
        return;
      }
      this.handleConnectionStatusChange(WEAVE_STORE_CONNECTION_STATUS.ERROR);
    });
  }

  async connect(): Promise<void> {
    const awareness = this.provider.awareness;
    // 'change' fires for every added, updated or removed state, and 'update'
    // adds only the periodic renewals: listening to both handled each change twice
    awareness.on('change', this.awarenessChangeHandler);

    await this.provider.connect();
  }

  async disconnect(): Promise<void> {
    const awareness = this.provider.awareness;
    awareness.destroy();
    awareness.off('change', this.awarenessChangeHandler);

    await this.provider.disconnect();
  }

  private readonly awarenessChangeHandler = () => {
    this.handleAwarenessChange();
  };

  handleAwarenessChange(emit: boolean = true): void {
    const awareness = this.provider.awareness;
    const values = Array.from(awareness.getStates().values());
    values.splice(awareness.clientID, 1);
    if (emit) {
      this.instance.emitEvent('onAwarenessChange', values);
    }
  }

  setAwarenessInfo<T>(field: string, value: T): void {
    const awareness = this.provider.awareness;
    awareness.setLocalStateField(field, value);
  }
}
