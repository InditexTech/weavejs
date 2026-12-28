# Proposal

## Why

Issue #1398: after the Azure Web PubSub sync host reconnects, it sends `resync` and each client answers with a diff against its own state vector, which holds deletions only. The missed content never reaches the server. Worse, when a missed edit overwrote a value, the server applies the delete without the replacement, so the property disappears there, is persisted and is sent to the other users. Every later edit from that client stays pending in the server document.

The same outage also loses the other direction: a client that connects while the host is away sends its sync request to nobody and never receives the room, and changes the server makes to the document while disconnected are dropped.

## What Changes

- The sync host sends a Yjs sync step 1 to the room instead of `resync`, on connect and on the same schedule as before. Deployed clients already answer it with exactly what the host is missing.
- A client that has not received a sync answer yet asks again when it sees that room-wide step 1.
- The host keeps the document updates made while it is disconnected and sends them when it reconnects.
- A host whose room was built from the initial state does not ask on its first connection, so it cannot overwrite the content of clients still connected.
- A reconnection that fails to get a token, and a connection handler of the app that rejects, are logged instead of left unhandled.
- The client no longer handles `resync`.
- On connect, the client sends one sync request (it sent the same one three times) and its real awareness state (it sent the sync request as awareness, which fails to decode in the host).
- Docs: server API page (resync behaviour, and the `checkIntervalMs` default, which is 60000 and not 5000); ledger row in `AGENTS.md`.

## Capabilities

### New Capabilities
- `azure-web-pubsub-store/host-recovery`: what the room converges to after the sync host disconnects and reconnects, and what a client sends when it connects.

### Modified Capabilities

None.

## Impact

- `code/packages/store-azure-web-pubsub/src/client.ts`
- `code/packages/store-azure-web-pubsub/src/server/azure-web-pubsub-host.ts`
- `code/packages/store-azure-web-pubsub/src/server/azure-web-pubsub-sync-handler.ts`
- Tests of both, plus a test that joins a real client and a real host through an in-memory hub.
- Docs: `docs/src/modules/store-azure-web-pubsub/pages/api-reference/server/weave-azure-web-pubsub-server.adoc`, `docs/src/modules/main/pages/build/stores/azure-web-pubsub-store.adoc`, `AGENTS.md` ledger.
- No configuration change. The exported sync host takes an optional last constructor argument, `docFromStorage`. A server update alone recovers missed edits; clients need the update to recover a connection made during an outage.
- Related, not included: #1400 and #1402.
