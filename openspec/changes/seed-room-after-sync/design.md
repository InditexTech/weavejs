# Design

## Context

See `proposal.md` for the problem. What shapes the approach:

- `y-websocket` reports `connected` before it sends its sync step 1, and the Azure sync client does the same. Anything written on `connected` is concurrent with the room.
- `y-websocket` emits `sync` when it first receives a sync step 2. The Azure sync client keeps a `synced` flag but emits nothing.
- The WebSockets server loads the room before it accepts a connection (#1401, #1403), so its sync step 2 holds the whole room. An Azure client that connected while the sync host was away asks for the room again (#1406), so it receives a step 2 too.
- Both Weave.js servers write their initial state into a room with no stored data, so a room they serve is not empty after the first sync.

## Goals / Non-Goals

**Goals:**

- Meet `specs/store-client/room-initialization/spec.md` without changing any signature.

**Non-Goals:**

- Changing the servers, or how the initial state is built (#1402).
- Changing `WeaveStore.loadDefaultDocument`.

## Decisions

### Initialise on the first sync, if the `weave` map is empty

Alternatives:

- Build the default state identically everywhere (#1402): merges the default, but a client function still writes before the room arrives. It is done as well, not instead.
- Run a client function when no layer has nodes: keeps client templates working against Weave.js servers, but the template comes back after a board is cleared, and two first clients still collide.

Each provider is listened to once, so a reconnection cannot initialise again.

### The Azure sync client emits `synced`

The store needs an event, and the client already knows when a step 2 arrived.

### Wait for the store's own IndexedDB persistence

The store awaits `whenSynced` of the persistence it created, then checks whether the room is empty. This replaces the call to `roomHasIndexedDbData` before loading, which opened a second database named after the room even when a custom `dbName` was set, or when the cache was disabled. The static method stays public.

Because the check is asynchronous, the store compares the document it started with against the current one and does nothing if the room was switched.

### Bytes stay on `connected`

They share history with the stored room, so they merge, and the application sees its content without waiting for the sync.

## Risks / Trade-offs

- [A client function no longer runs against a Weave.js server] → Documented in the store pages; the server's `initialState` option does this.
- [`onStoreConnectionStatusChange` reports `connected` before a client without room data has a document] → `onRoomLoaded` is the signal that the room is ready, and already was for clients with room data from the server.
- [A server that never answers the sync leaves the room unloaded] → Such a client could not receive or send content either.
- [A WebSockets server from before #1405 loses the sync step 1 of the first client of a room that loads slowly. That client now shows no room until it reconnects, where it showed an empty board that could replace the content] → Upgrade the server first; said in the client store page.
- [A client with an empty room and no server initial state sees the board one round trip later] → Accepted.
