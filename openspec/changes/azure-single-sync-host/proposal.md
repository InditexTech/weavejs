# Proposal

## Why

Issue #1400: the Azure Web PubSub server registers a room only after it has been fetched and its sync host has connected. A second call for the same room in that window sets up a second host, and the first one is never stopped: it stays connected, answers every client and, for a room with no stored data, brings a second initial state whose merge can discard content. Issue #1414 adds the related cases where a room is left with no host or an extra one.

## What Changes

- Calls that need a room while it is loading, or while its host is being restarted, share that one attempt.
- A sync host connection that closes before it opens now fails the attempt. Today `clientConnect` and `getRoomDocument` never settle, and the room is left half loaded. The handshake has a time limit.
- A failed load stops its host and keeps nothing: the next call loads the room again.
- `destroyRoomInstance` and `clientDisconnect` called while the room loads unload it once it has loaded. The unload that follows the last client leaving is skipped, since someone is joining.
- Unloading a room stops its host even when it is not connected, including a connection attempt in progress. Before, a reconnecting host survived the unload.
- A reconnection that fails to get a token is retried. Before, it ended the retries for good.
- The delay between reconnections is at most 30 seconds; it grew without a limit.
- Calls made while a room is unloaded wait and load it again, instead of returning a URL or document of a room about to lose its host.
- **Behavior change**: a new host that cannot connect no longer retries in the background. The call rejects, and the client's own retry loads the room again. A host that had connected keeps retrying as before.

## Capabilities

### New Capabilities

- `azure-web-pubsub-store/room-loading`: how the Azure Web PubSub server loads and unloads a room for the calls that need it, and what they get when loading is slow or fails.

### Modified Capabilities

None.

## Impact

- `code/packages/store-azure-web-pubsub/src/server/azure-web-pubsub-sync-handler.ts` and `azure-web-pubsub-host.ts`.
- No public API change.
- `docs/src/modules/store-azure-web-pubsub/pages/api-reference/server/weave-azure-web-pubsub-server.adoc`, `AGENTS.md` ledger.
- Out of scope: several server instances (#1402), and a client that got its URL before the last connection left and has not connected yet.
