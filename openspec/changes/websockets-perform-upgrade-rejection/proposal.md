# Proposal

## Why

The WebSockets server does not handle a `performUpgrade` that rejects. Unless the application handles unhandled rejections, one failed check stops the Node.js process and disconnects every client (#1408).

## What Changes

- A `performUpgrade` that rejects is logged and answered with `503 Service Unavailable`, and the server keeps running.
- Returning `false` still answers `401 Unauthorized`.

## Capabilities

### New Capabilities

- `websockets-server/connection-authorization`: how the WebSockets server answers a connection according to the outcome of `performUpgrade`.

### Modified Capabilities

None.

## Impact

- `code/packages/store-websockets/src/server/websockets-server.ts`.
- No public API change.
- `docs/src/modules/store-websockets/pages/api-reference/server/weave-websockets-server.adoc`.
