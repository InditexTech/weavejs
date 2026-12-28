# Design

## Context

The sync host is a Web PubSub client in the server, member of the `<room>.host` group. Clients send to that group; while the host is away the group is empty and the messages are dropped. The host broadcasts to the `<room>` group.

## Decisions

### Host asks with a sync step 1
On connect and every `resync.checkIntervalMs`, up to `resync.attemptsLimit`, the host broadcasts a Yjs sync step 1 (its state vector). Each client answers with a step 2: the structs the host lacks plus its delete set, applied in one transaction. Deployed clients already handle a step 1 that has no target, so the server fix needs no client update.

Rejected: keeping `resync` and having clients send their full state (needs new clients, one full document per client per attempt), or adding the state vector to the `resync` message (needs new clients, same result as step 1).

### A client that never synced asks again
A client whose sync request was sent while the host was away is still not `synced`. When it sees a room-wide step 1 (no target), it sends its own step 1 as a `sync` message, and the host answers it alone. A targeted step 1 (the answer to a connecting client) does not trigger this, so there is no loop. A `sync` message, not `init`, keeps the host from answering with another step 1.

Rejected: the host broadcasting its full state on every reconnect. It is paid by every client of every room after an outage (629 KB per client for 1000 simple nodes, 3 MB for 5000), when only clients that connected during the outage need it.

### The host keeps what it could not send
Document updates made while the socket is not open are queued, merged with `Y.mergeUpdates` and broadcast once on the next open. Only server-side changes can happen then, so the queue is normally empty.

### The client drops the `resync` handler
The new host never sends `resync`. Against an older server, answering it applies deletions without their replacements; ignoring it leaves the server stale but consistent until the client reconnects. The message falls through the normal path and is discarded. The `resync` value stays in the `MessageData` type, since older servers still send it.

### One message of each kind on connect
The three identical `init` messages made the host answer with three sync step 1 and three step 2, so a new client downloaded the room three times. The awareness message carried the sync step 1 bytes.

## Risks / Trade-offs

- [Clients push their content back into a room whose stored state was reset while they stayed connected] → A client reconnect already does this; the step 1 does it within one resync interval.
- [A message sent on a socket that is dying, before it closes, is not queued] → Clients that connected then are covered by the step 1; an already synced client misses a server-side change until it reconnects.
- [A chunked message cut by the disconnect stays partial] → Unchanged by this design; the step 1 recovers the content.
- [A client that joins an outage without `initialRoomData` delivers its default document to the room] → Normal joins already do this. Tracked separately with #1402.
- [`onSyncResponse` fires in the client on each host step 1] → It reports a message from the server, which this is.
