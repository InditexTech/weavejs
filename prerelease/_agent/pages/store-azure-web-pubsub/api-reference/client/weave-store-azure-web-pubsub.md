# WeaveStoreAzureWebPubsub

Source: https://inditextech.github.io/weavejs/prerelease/store-azure-web-pubsub/api-reference/client/weave-store-azure-web-pubsub/

## Overview

The WeaveStoreAzureWebPubsub class is a client-side store in the Weave.js Azure Web PubSub store that enables real-time collaboration via Azure Web PubSub. It connects to a backend powered by [WeaveAzureWebPubsubServer](../../index.md), using Yjs under the hood to handle conflict-free data syncing and user awareness.

This store allows your Weave.js-based frontend application to join a collaborative session, share state with other users, and reflect live updates instantly—all while leveraging the scalability and reliability of Azure’s managed infrastructure.

## Import

```shell
import { WeaveStoreAzureWebPubsub } from "@inditextech/weave-store-azure-web-pubsub/client";
```

## Instantiation

```ts
const store = new WeaveStoreAzureWebPubsub(initialRoomData: Uint8Array | FetchInitialState | undefined, storeOptions: WeaveStoreOptions, azureWebPubsubOptions: WeaveStoreAzureWebPubsubOptions);
```

## Parameters

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `initialRoomData` | `Uint8Array \| FetchInitialState \| undefined` | Required |   | The data (snapshot) of the room in binary form, or a function that writes the initial state of an empty room. See [Initial room data](#initial-room-data). A function follows the rules of [how initial states are merged](../server/weave-azure-web-pubsub-server.md#initial-state-merge). |
| `storeOptions.getUser` | `() ⇒ WeaveUser` | Required |   | A function that returns a WeaveUser as definition of the metadata of the user that connects to a room |
| `storeOptions.undoManagerOptions` | `WeaveUndoManagerOptions` |   |   | An object that defines the Undo-Redo manager options |
| `azureWebPubsubOptions.roomId` | `string` | Required |   | Room id that we want to join |
| `azureWebPubsubOptions.url` | `string` | Required |   | Azure Web PubSub get connection URL |
| `azureWebPubsubOptions.fetchClient` | `FetchClient` |   | `fetch` | Fetch client |
| `azureWebPubsubOptions.syncClientOptions.heartbeat.checkWindowTimeMs` | `number` |   | `10000` | Check heartbeat for sync host window time, in miliseconds |
| `azureWebPubsubOptions.syncClientOptions.heartbeat.checkIntervalMs` | `number` |   | `5000` | Sync host heartbeat check interval time, in miliseconds |
| `azureWebPubsubOptions.indexedDb.enabled` | `boolean` |   | `false` | Enable IndexedDB offline persistence for faster initial load. When true, the Yjs document is pre-populated from a local IndexedDB cache before the WebSocket connects. |
| `azureWebPubsubOptions.indexedDb.dbName` | `string` |   |   | IndexedDB database name. Defaults to the roomId when omitted. Override to namespace databases in multi-tenant applications. |

## Initial room data

| `initialRoomData` | What the store does |
| --- | --- |
| `Uint8Array` | Applies the data when the connection opens. |
| `FetchInitialState` | Runs the function after the first sync with the server, only if the room is empty. |
| `undefined` | After the first sync with the server, writes the default initial state, only if the room is empty. |

The store writes no initial state before it receives the room, so joining a room keeps its content. With `indexedDb.enabled`, the store first loads the cached content, which counts as content of the room. The connection status can be `connected` before the room has arrived: use the `onRoomLoaded` event to know when the room is ready.

> **Note**
> The Weave.js server writes an initial state into a new room, unless its `initialState`
> writes nothing. The room is then not empty, and a function passed as `initialRoomData` does
> not run. To start new rooms from your own content, use the [`initialState` option of the server](../server/weave-azure-web-pubsub-server.md).

## TypeScript types

```ts
type WeaveStoreAzureWebPubsubConfig = {
  endpoint: string;
  persistIntervalMs?: number;
  hubName: string;
  auth?: {
    key?: string;
    custom?: TokenCredential;
  };
  connectionHandlers?: DeepPartial<WeaveAzureWebPubsubSyncHandlerOptions>;
};

type WeaveAzureWebPubsubSyncHandlerOptions = {
  onConnect?: (
    connectionId: string,
    queries: Record<string, string[]> | undefined,
  ) => Promise<void>;
  onConnected?: (connectionId: string) => Promise<void>;
  removeConnection?: (connectionId: string) => Promise<void>;
  getConnectionRoom?: (connectionId: string) => Promise<string | null>;
  getRoomConnections?: (roomId: string) => Promise<string[]>;
  persistIntervalMs?: number;
};

type WeaveStoreAzureWebPubsubOptions = {
  roomId: string;
  url: string;
  fetchClient?: FetchClient;
  syncClientOptions?: DeepPartial<WeaveStoreAzureWebPubSubSyncClientOptions>;
  /** Optional IndexedDB persistence to pre-populate the Yjs doc before the WebSocket connects. */
  indexedDb?: IndexedDbOptions;
};

type IndexedDbOptions = {
  /** Enable IndexedDB offline persistence for faster initial load. Default: false. */
  enabled: boolean;
  /**
   * IndexedDB database name. Defaults to the roomId when omitted.
   * Override to namespace databases in multi-tenant applications.
   */
  dbName?: string;
};

type WeaveStoreAzureWebPubsubOnStoreFetchConnectionUrlEvent = {
  loading: boolean;
  error: Error | null;
};

type FetchClient = (
  input: string | URL | globalThis.Request,
  init?: RequestInit,
) => Promise<Response>;

type FetchInitialState = (doc: Doc) => void;
type PersistRoom = (
  roomId: string,
  actualState: Uint8Array<ArrayBufferLike>,
) => Promise<void>;
type FetchRoom = (roomId: string) => Promise<Uint8Array | null>;

type WeaveStoreAzureWebPubsubEvents = {
  onConnect: WeaveStoreAzureWebPubsubOnConnectEvent;
  onConnected: WeaveStoreAzureWebPubsubOnConnectedEvent;
  onDisconnected: WeaveStoreAzureWebPubsubOnDisconnectedEvent;
};

type WeaveStoreAzureWebPubsubOnConnectEvent = {
  context: ConnectionContext;
  queries: Record<string, string[]> | undefined;
};

type WeaveStoreAzureWebPubsubOnConnectedEvent = {
  context: ConnectionContext;
  queries?: Record<string, string[]>;
};

type WeaveStoreAzureWebPubsubOnDisconnectedEvent = {
  context: ConnectionContext;
  queries?: Record<string, string[]>;
};

type WeaveStoreAzureWebPubsubOnWebsocketOpenEvent = {
  group: string;
  event: WebSocket.Event;
  connectionAttempt: number;
};

type WeaveStoreAzureWebPubsubOnWebsocketJoinGroupEvent = {
  group: string;
  connectionAttempt: number;
};

type WeaveStoreAzureWebPubsubOnWebsocketMessageEvent = {
  group: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  event: WebSocket.MessageEvent;
};

type WeaveStoreAzureWebPubsubOnWebsocketCloseEvent = {
  group: string;
  event: CloseEvent;
  connectionAttempt: number;
};

type WeaveStoreAzureWebPubsubOnWebsocketReconnectEvent = {
  group: string;
  connectionAttempt: number;
  timeoutMs: number;
};

type WeaveStoreAzureWebPubsubOnWebsocketErrorEvent = {
  group: string;
  error: ErrorEvent;
  connectionAttempt: number;
};

type WeaveStoreAzureWebPubSubSyncHostClientConnectOptions = {
  expirationTimeInMinutes?: number;
};

// Client types

type WeaveStoreAzureWebPubSubSyncClientConnectionStatusKeys =
  keyof typeof WEAVE_STORE_AZURE_WEB_PUBSUB_CONNECTION_STATUS;
type WeaveStoreAzureWebPubSubSyncClientConnectionStatus =
  (typeof WEAVE_STORE_AZURE_WEB_PUBSUB_CONNECTION_STATUS)[WeaveStoreAzureWebPubSubSyncClientConnectionStatusKeys];

enum MessageType {
  System = "system",
  JoinGroup = "joinGroup",
  SendToGroup = "sendToGroup",
}

enum MessageDataType {
  Init = "init",
  Sync = "sync",
  Awareness = "awareness",
}

interface MessageData {
  payloadId?: string;
  index?: number;
  type?: "heartbeat" | "resync" | "chunk" | "end";
  totalChunks?: number;
  group: string;
  t: string; // type / target uuid
  f: string; // origin uuid
  c: string; // base64 encoded binary data
}

interface Message {
  type: string;
  fromUserId: string;
  from: string;
  group: string;
  data: MessageData;
}

type MessageHandler = (
  encoder: Encoder,
  decoder: Decoder,
  client: WeaveStoreAzureWebPubSubSyncClient,
  clientId: string,
  emitSynced: boolean,
  messageType: number,
) => void;

type WeaveStoreAzureWebPubsubSyncHandlerDestroyRoomStatusKeys =
  keyof typeof WEAVE_STORE_AZURE_WEB_PUBSUB_DESTROY_ROOM_STATUS;
type WeaveStoreAzureWebPubsubSyncHandlerDestroyRoomStatus =
  (typeof WEAVE_STORE_AZURE_WEB_PUBSUB_DESTROY_ROOM_STATUS)[WeaveStoreAzureWebPubsubSyncHandlerDestroyRoomStatusKeys];

type WeaveStoreAzureWebPubSubSyncClientOptions = {
  heartbeat: {
    checkWindowTimeMs: number;
    checkIntervalMs: number;
  };
};

type WeaveStoreAzureWebPubsubSyncHostOptions = {
  heartbeat: {
    sendIntervalMs: number;
  };
  resync: {
    checkIntervalMs: number;
    attemptsLimit: number;
  };
};
```

## Events

### onStateChange

```ts
onStateChange: WeaveStoreOnStateChangeEvent;
```

The `onStateChange` event is called when the shared-state changes.

### onRoomLoaded

```ts
onRoomLoaded: WeaveStoreOnRoomLoadedEvent;
```

The `onRoomLoaded` event is called when the room shared-state is loaded.

### onUndoManagerStatusChange

```ts
onUndoManagerStatusChange: WeaveStoreOnUndoRedoChangeEvent;
```

The `onUndoManagerStatusChange` event is called when the undo/redo manager changes. It is also emitted when a room connection begins (on every `connect()` call), resetting all stack counts to `0` and both `canUndo` and `canRedo` to `false`.

### onNodeChange

```ts
onNodeChange: WeaveStoreOnNodeChangeEvent;
```

The `onNodeChange` event is called when there is a single node selected and the node changes.

## Methods

### connect

```ts
connect(): Promise<void>
```

The `connect` method is called when an user tries to join a room.

### disconnect

```ts
disconnect(): Promise<void>
```

The `disconnect` method is called when an user leaves a room.

### setAwarenessInfo

```ts
setAwarenessInfo(field: string, value: unknown): void
```

This method set awareness information, for example if you want to inform the metadata of an user that connected to the room, or to send the pointer information of that user to the other peers.

## Static Methods

### roomHasIndexedDbData

```ts
static roomHasIndexedDbData(dbName: string): Promise<boolean>
```

Checks whether an IndexedDB database with the given name already contains Weave document data. Useful to decide whether to skip setting `initialRoomData` when local cached state exists.

| Parameter | Type | Description |
| --- | --- | --- |
| `dbName` | `string` | The IndexedDB database name to inspect. Typically the `roomId` or the value of `indexedDb.dbName`. |

Returns `true` if the database exists and the Weave map has at least one entry, `false` otherwise.
