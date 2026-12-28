# Proposal

## Why

The WebSockets server loads a room after it has already accepted the client's connection. A load that fails stays cached and, unless the application handles unhandled rejections, stops the Node.js process (#1401). A load that takes a while loses the client's first sync message, so that client never receives the room (#1403).

## What Changes

- The server loads the room before it accepts the WebSocket connection.
- A failed load is answered with `503 Service Unavailable`, leaves nothing cached and is logged. The next connection loads the room again.
- A failed load no longer ends the Node.js process.
- A room that failed to load releases what it had acquired, including its Redis subscriptions when horizontal sync is on.

## Capabilities

### New Capabilities

- `websockets-server/room-loading`: how the WebSockets server loads a room for a connection, and what clients get when the load is slow or fails.

### Modified Capabilities

None.

## Impact

- `code/packages/store-websockets/src/server/websockets-server.ts` and `websockets-utils.ts`.
- No public API change. Observable change: the upgrade now waits for `fetchRoom`, so a client stays in the connecting state while the room loads.
- `docs/src/modules/store-websockets/pages/api-reference/server/weave-websockets-server.adoc`.
- Out of scope: the Azure Web PubSub server (#1400), unloading rooms (#1399), initial state of a new room (#1402), clients that join without initial room data (#1404).
