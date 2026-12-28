# Design

## Context

`getYDoc` caches the loading promise in `docs` and replaces it with the document while the load is still running. `setupWSConnection` calls it from the `connection` event and starts listening only when it resolves. Nobody handles a rejection there.

## Goals / Non-Goals

**Goals:**
- One place that decides the outcome of a load: cached on success, forgotten on failure.
- No message can arrive before the server listens for it.

**Non-Goals:**
- A timeout for `fetchRoom`.
- Retrying inside the server.

## Decisions

### Load in the upgrade handler
`handleUpgrade` awaits the room after `performUpgrade` and before `wss.handleUpgrade`.

Alternatives: close the accepted socket when the load fails, or buffer messages while loading. Closing keeps #1403, and `y-websocket` resets its backoff on every accepted connection, so clients would retry about every 100 ms during a storage outage. Rejecting the upgrade gives them exponential backoff up to 2.5 s. Buffering adds a queue that is only needed because the upgrade happens too early.

`setupWSConnection` keeps a `try/catch` that closes with code `1011`, so a failure there cannot become an unhandled rejection.

A socket `error` listener is added for the whole wait, `performUpgrade` included, because a client that resets the connection would otherwise throw. It is removed before `wss.handleUpgrade`, where `ws` adds its own. `ws` already destroys, instead of upgrading, a socket whose client left.

### The cache entry is settled from outside the load
`docs` holds the promise until the load settles. Success stores the document; failure deletes the entry. Both happen in handlers on the returned promise, which run after the entry has been set. A `try/catch` inside the loading function would not work without `fetchRoom`: it runs before the entry exists and the rejected promise would be cached anyway.

The document is no longer published before it is complete, and without `fetchRoom` it now replaces the promise in the cache, which it did not before.

### `WSSharedDoc.destroy` releases the horizontal sync
It removes its own `messageBuffer` listener and unsubscribes its two channels. Redis handles commands in order, so the subscription of a retry comes after the unsubscription.

## Risks / Trade-offs

- [A `fetchRoom` that never settles leaves the client connecting until a browser or proxy timeout, where before it showed connected and reconnected after about 30 s] → Neither recovers on the server. A load timeout is a separate decision.
- [A proxy with a short upgrade timeout cuts very slow loads] → The load continues and is cached, so the retry succeeds.
- [`extractRoomId` now runs twice per connection] → It only reads the request.
