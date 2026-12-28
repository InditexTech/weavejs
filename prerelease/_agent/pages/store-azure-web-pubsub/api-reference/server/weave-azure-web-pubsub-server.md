# WeaveAzureWebPubsubServer

Source: https://inditextech.github.io/weavejs/prerelease/store-azure-web-pubsub/api-reference/server/weave-azure-web-pubsub-server/

## Overview

The WeaveAzureWebPubsubServer is a server-side class in the Weave.js Azure Web PubSub store that enables real-time collaboration using Azure Web PubSub as the transport layer. It serves as a store provider, handling the synchronization of shared document state across all clients connected to a specific room.

Built on top of Yjs, this class leverages Azure’s managed Web PubSub infrastructure to offer scalable, low-latency communication, with support for CRDT-based document syncing, user presence (awareness), and optional persistence of shared state.

This class enables seamless collaboration by handling server-side:

- Connection management via WebSocket clients
- Document synchronization using CRDTs (through Yjs)
- Broadcasting updates between users in real time
- Support for awareness events
- Support for persistence of the shared-state

## Import

```shell
import { WeaveAzureWebPubsubServer } from "@inditextech/weave-store-azure-web-pubsub/server";
```

## Instantiation

```ts
const azureWebPubSubServer = new WeaveAzureWebPubsubServer(params: WeaveAzureWebPubsubServerParams);
```

## Parameters

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `pubsubConfig` | `WeaveAzureWebPubsubConfig` | Required |   | An object defining the Azure Web PubSub params: endpoint, custom auth (token flow or key) and hub name. By default we promote the use of DefaultAzureCredential from the @azure/identity dependency. |
| `eventsHandlerConfig` | `WebPubSubEventHandlerOptions` |   |   | Azure Web PubSub event handler configuration. Use allowedEndpoints to restrict the CloudEvents origin and accessKey to verify the HMAC-SHA256 signature on every inbound event. |
| `persistRoom` | `PersistRoom` |   |   | Weave.js Store to use to handle the real-time communication |
| `fetchRoom` | `FetchRoom` |   |   | Child nodes to render |
| `initialState` | `initialState` |   | `defaultInitialState` | Array of nodes to register and use by the instance |
| `syncHostConfig.heartbeat.sendIntervalMs` | `number` |   | `5000` | Interval to send sync room heartbeat to clients, in miliseconds |
| `syncHostConfig.resync.checkIntervalMs` | `number` |   | `60000` | How often the sync host, once connected, asks the clients for the changes the server document lacks, in miliseconds. A room built from the initial state is not asked until the sync host reconnects |
| `syncHostConfig.resync.attemptsLimit` | `number` |   | `12` | How many times the sync host asks for those changes on each connection |

## Webhook authentication

The `eventsHandlerConfig` object accepts two fields that together protect the CloudEvents endpoint from spoofed requests.

| Field | HTTP response on failure | Purpose |
| --- | --- | --- |
| `allowedEndpoints` | `403 Forbidden` | Restricts incoming POST requests to the Azure Web PubSub service hostname. Requests from any other origin are rejected. |
| `accessKey` | `401 Unauthorized` | Verifies the `ce-signature` HMAC-SHA256 header (`sha256=Hex(HMAC-SHA256(accessKey, connectionId))`) on every event. Accepts a single key string or `[primary, secondary]` for zero-downtime key rotation. |

```ts
new WeaveAzureWebPubsubServer({
  pubSubConfig: {
    endpoint: process.env.WEAVE_AZURE_WEB_PUBSUB_ENDPOINT,
    hubName: process.env.WEAVE_AZURE_WEB_PUBSUB_HUB_NAME,
    auth: { key: process.env.WEAVE_AZURE_WEB_PUBSUB_KEY },
  },
  eventsHandlerConfig: {
    // Reject POSTs from origins other than the configured service endpoint
    allowedEndpoints: [process.env.WEAVE_AZURE_WEB_PUBSUB_ENDPOINT],
    // Verify the HMAC-SHA256 signature on every inbound CloudEvent
    accessKey: process.env.WEAVE_AZURE_WEB_PUBSUB_KEY,
  },
});
```

> **Managed identity / `DefaultAzureCredential`**: when no static access key is available, omit `accessKey`. A warning is logged on every request. Protect the endpoint at the network level by restricting ingress to [Azure Web PubSub IP ranges](https://learn.microsoft.com/en-us/azure/azure-web-pubsub/concept-service-internals) via NSG or firewall rules.

## Methods

### getMiddleware

```ts
getMiddleware();
```

This method return the necessary middlewares that you need to attach to your Express server in order to manage the Azure Web PubSub connectivity.

### clientConnect

```ts
clientConnect(roomId: string): Promise<string>
```

This method return a secure connection URL to use client-side to connect to the Azure Web PubSub infrastructure.

The first call for a room loads it: it calls `fetchRoom` and connects the sync host of the room. Calls made while the room loads share that load, so a server instance has one sync host per room.

The call rejects when the room cannot be loaded, for example when `fetchRoom` rejects or the sync host cannot connect. Nothing is kept of a failed load, and the next call loads the room again. Answer your connection route with an error status: the client asks for a new URL.

A call made while the room is being unloaded waits for the unload to end and loads the room again.

`getRoomDocument` loads a room in the same way. Do not call it, or `clientConnect`, from `fetchRoom` or `persistRoom` for the room they are handling: the call would wait for itself.

## TypeScript types

```ts
type WebPubSubEventHandlerOptions = {
  /** Custom serving path for the CloudEvents handler endpoint. */
  path?: string;
  /** Handle 'connect' — service waits for the response before proceeding. */
  handleConnect?: (connectRequest: ConnectRequest, connectResponse: ConnectResponseHandler) => void;
  /** Handle user events — service waits for the response before proceeding. */
  handleUserEvent?: (userEventRequest: UserEventRequest, userEventResponse: UserEventResponseHandler) => void;
  /** Fire-and-forget 'connected' event. */
  onConnected?: (connectedRequest: ConnectedRequest) => void;
  /** Fire-and-forget 'disconnected' event. */
  onDisconnected?: (disconnectedRequest: DisconnectedRequest) => void;
  /**
   * Restrict incoming CloudEvents POST requests to these Azure Web PubSub service
   * endpoint URLs. Requests from any other origin are rejected with HTTP 403.
   * When omitted, all origins are allowed.
   */
  allowedEndpoints?: string[];
  /**
   * Access key(s) used to verify the HMAC-SHA256 `ce-signature` header on every
   * inbound CloudEvent. Provide `[primary, secondary]` to support key rotation.
   * When omitted, signature verification is skipped and a warning is logged.
   */
  accessKey?: string | string[];
};
```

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

## Shared-state initial value

If not defined the `defaultInitialState` is used, which is nothing more than:

![](data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAA9cAAACuCAYAAAA8sv69AAAQAElEQVR4nOzdB5hU5dnG8RsbGA0ialRERcWCvXcFu2JXoibG3ktiSaKkKX4qlhgxtiS2qLFGJRoLUVFBRMWGWCmiqFhBRCyrgPKd+7xz2LPDzOzszpYp/991PdfszO7OLssp7/OW551PAAAAAACgJPMJAAAAAACUhOQaAAAAAIASkVwDAAAAAFAikmsAAAAAAEpEcg0AAAAAQIlIrgEAAAAAKNECAgCgdP2j6CSUi8lRXCcAANBmOggAgBJ17Nix7tRTT+0UEdrXBx98oMGDB4+dNm1aLwEAgDZDcg0AKJmT648//rhTly5dhPY1atQo9e3bl+QaAIA2xpprAAAAAABKRHINAAAAAECJSK4BAAAAACgRyTUAAAAAACUiuQYAAAAAoEQk1wAAAAAAlIjkGgAAAACAEpFcAwAAAABQIpJrAAAAAABKRHINAAAAAECJSK4BAAAAACgRyTUAAAAAACUiuQYAAAAAoEQk1wAAAAAAlIjkGgAAAACAEpFcAwAAAABQIpJrAAAAAABKRHINAAAAAECJSK4BABVv7NixOvLII9WtWzd1795dO+20k0aOHNngayZPnqypU6cKAACgNZBcAwAq2iuvvKLNN99c48eP13nnnaeBAwdq2WWX1UEHHaSvv/46/pq33npLyy+/vB577DEBAAC0hgUEAEAFu/HGGzVz5kwNHTpUnTp1il879NBDNX36dC2yyCJqaT/88IPuvvtuzZo1SwcffLAAAACMkWsAQEVzsjv//PPru+++a/B6ly5d4sfjjz9eq666avyxR7M7dOigRx99NH7+n//8R/vtt59WX311de3aVXvttZdGjx7d4H2efvpp9evXT507d46/t1evXrr22ms1ceLE+POffvqpjjrqKC233HJaYYUVdPLJJ2v27NkCAAC1heQaAFDR9t57b3311VfaY4899OSTT+r7779v8PnTTjtNt956a/zxgAED9MQTT2iLLbaIn/fo0UM777yzBg0apKuuukrffPNNPBrthN38fn369ImT87fffls33XSTPvvsM5177rk666yz4q9x4j148OA4qe7fv388qn3GGWcIAADUlg4CAKBEHTt2rPv44487JaPFbc0j0cccc4zeffddLbHEEjrwwAN10UUXadFFF40/7zXXTpDvuOOO+HP5PPTQQ9p99901btw4rbbaajrssMP0+OOPa9KkSfHouDkxd9G0u+66K06+e/furWuuuSb++eZE29/nAmqLLbaY2tqoUaPUt2/fsdOmTeslAADQZhi5BgBUPFcHd0J85ZVXaq211tLVV1+t7bbbLl53XYinkp999tlae+21teCCC8aJtc2YMSN+9Ai2120nibV5enjyvsOGDYsfPfqd2HTTTeOR9JdeekkAAKB2kFwDAKpCNHquk046ScOHD9d1112nF154QbfffnvB7znkkEN02223xdO8Pd3bRdHSDjjggDhpv+eee+Lnzz77bPw1e+65Z/z8iy++iB89vdzrsR2uSm4euQYAALWDauEAgKrjwmVHH310PJ07H08V99TuCy+8UPvuu2/Or3ESfeyxx8brqhNeW+0k3lzEzIYMGTK3UnnChc8AAEDtILkGAFQ0rzFeY401GqxvTkaNV1lllfjRU74tXezsk08+iR9XWmmlua+9/PLLDd576tSpuvnmm+O11dtss808P3urrbaKHz1q7sJnAACgdpFcAwAq2oknnqgvv/wyrt7tQmNeL+2q3R45Tvah9gjzMsssowceeEDdunWL11Kvt9568frp66+/XksttZTeeOMNXXrppfHXe/utjTfeON5m69tvv41HuL2vtZN0J+x+D9tss83i7btOOOEEXXLJJfH6bP+M8ePH6/777xcAAKgdrLkGAFQ0V/Pecsstdf7558fTuAcOHDh3Wy4nu7bAAgvEa6u9ftqFzlxJ3FXF77vvvnj7rX322Ue33HJLnBA7SfbaanOC7uT9iiuu0A477KBtt902TtSPOOIIzZkzJ/4ar+v2CLa/bv/999eYMWPiqeQAAKC2sBUXAKBk7b0VV1txFXAn006e77333niP7XLjafK77rrrZ9OnT/9P9PT9KN7LevxWAACgxTFyDQBoqo5RrBmFS2afEsXlUcyvKlNXVxdv8fX888/Pfc37ZifFz6ZMmaJy1aFDhy+jh1EK/y+9o/hdFA9G8XkUn0bxYhROvv1/95sovPn3FlF0FwAAaBbWXAMAclkiilUysXLqY8eSUUzMxNtRTIjiB1WZhRdeON6ey9PMTznllPg1F0S74YYb4uJp5VzALEquPTp9XZ5PLxWF9wtbIfW4ceq5S6DnGvFOP04TAABogOQaAGrXisqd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)

A [Stage](../../../main/build/nodes/stage.md) node with 5 children [Layer](../../../main/build/nodes/layer.md) nodes, in the specified order (bottom-to-top):

- **gridLayer**: is the layer used by [WeaveStageGridPlugin](../../../main/build/plugins/stage-grid.md) to render the reference grid elements.
- **mainLayer**: is the main layer where all the nodes added by the users live.
- **selectionLayer**: is the layer used by [WeaveNodesSelectionPlugin](../../../main/build/plugins/nodes-selection.md) to render the selection overlay elements.
- **usersPointersLayer**: is the layer used by [WeaveUsersPointersPlugin](../../../main/build/plugins/users-pointers.md) to render the users pointers overlay elements.
- **utilityLayer**: is a wildcard layer defined that can be used by any plugin.

Check out here the [code](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/stores/default-initial-state.ts) that defines the `defaultInitialState` function.

### How initial states are merged

Every server instance and client that opens a room with no stored data builds its initial state. Weave.js builds it so that the copies are merged, instead of one being kept and the content added under the others discarded:

- The default initial state is identical on every server and client.
- The copies of a server `initialState` function are merged when it produces the same result on every run: use fixed ids, and no dates, random values or data that differs between instances.
- A state built by a client, from a function passed as `initialRoomData`, never replaces the content of the room.

An `initialState` function:

- Receives an empty document that is not the room document. Only write to it: don’t attach listeners to it, read its `guid` or expect it to have content.
- Can run more than once, so it must not have side effects.
- Must be synchronous. An asynchronous function runs on the room document, without these guarantees.
- Must write the content itself to get them. A function that applies a stored update, with `Y.applyUpdate`, keeps the ids of that update, and can replace the content of a room built with another state. To load a stored room, return its snapshot from `fetchRoom`, or pass it as `initialRoomData`.

> **Important**
> When you upgrade from a version before 5.16.0, upgrade the clients before the servers. A client that is not upgraded, and passes no room data, replaces the content of a room built by an upgraded server. With the WebSockets store, the server must already be on 5.15.0 or later when you upgrade the clients.
>
> A server with no stored data for a room, that changes to another `initialState` function while clients of that room stay connected, replaces their content with the new state.
