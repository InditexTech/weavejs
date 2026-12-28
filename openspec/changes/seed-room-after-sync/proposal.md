# Proposal

## Why

The WebSockets and Azure Web PubSub client stores write the initial state as soon as the connection opens, before the content of the room has arrived. When the client has no initial room data, both writes set the same keys of the `weave` map, Yjs keeps one of them, and the new empty document can replace the stored content (#1404).

## What Changes

- The client stores write the initial state only after the first sync with the server, and only if the room is still empty.
- Room data passed as bytes is applied when the connection opens, as today.
- The Azure Web PubSub store counts content cached in IndexedDB as room content, including a cache stored under a custom database name.
- **BREAKING** (behaviour, not types): an `initialRoomData` function runs only when the room is empty after the first sync. The Weave.js servers always build the room, so against them it does not run; a custom starting state belongs in the server's `initialState` option.
- A client without room data shows the room, and reports it loaded, once the room has arrived from the server, instead of showing an empty board first.

## Capabilities

### New Capabilities

- `store-client/room-initialization`: when a client store writes an initial state into a room, and what it does with the room data it is given.

### Modified Capabilities

None.

## Impact

- `code/packages/store-websockets/src/store-websockets.ts`.
- `code/packages/store-azure-web-pubsub/src/store-azure-web-pubsub.ts` and `client.ts`.
- No signature changes. `WeaveStoreAzureWebPubsub.roomHasIndexedDbData` stays.
- `docs/`: the client store API pages of both packages.
- Out of scope: the server side. Servers build identical initial states in #1402, a separate change. The two do not depend on each other. The standalone store has no server.
