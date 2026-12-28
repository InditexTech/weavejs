# Tasks

## 1. Sync host connection

- [x] 1.1 Reject a connection attempt that closes before opening, without reconnecting a host that never connected, and limit the handshake; verify with host tests

## 2. Room loading

- [x] 2.1 Share one attempt per room between callers; verify with tests of parallel `clientConnect`, `getRoomDocument` and restart
- [x] 2.2 Stop and forget the host of a failed load; verify with a test that the next call loads the room again
- [x] 2.3 Wait for the load in `destroyRoomInstance` and `clientDisconnect`, and skip the last-connection unload of a loading room; verify with tests of both
- [x] 2.4 Document `clientConnect` in the server API reference, update the `AGENTS.md` ledger and verify the docs build

## 3. Unload and reconnection

- [x] 3.1 Stop the host of an unloaded room in any state, including an attempt in progress; verify with host and handler tests
- [x] 3.2 Retry a reconnection without a token, cap the delay and keep one socket per host; verify with host tests
- [x] 3.3 Make calls wait for an unload and load again, with one unload at a time; verify with handler tests and the server API reference

## 4. Integration

- [x] 4.1 Run lint, types, tests and build of the package
