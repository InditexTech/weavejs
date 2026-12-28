# Tasks

## 1. Regression tests

- [x] 1.1 Add a test that joins the real client and the real sync host through an in-memory hub, covering each spec scenario; confirm it fails on the current code

## 2. Sync host

- [x] 2.1 Send a room-wide sync step 1 instead of `resync`, on the same schedule
- [x] 2.2 Queue document updates while disconnected and broadcast them merged on open

## 3. Client

- [x] 3.1 Ask again for the room on a room-wide step 1 when not synced
- [x] 3.2 Remove the `resync` handler
- [x] 3.3 Send one sync request and the real awareness state on connect

## 4. Tests and docs

- [x] 4.1 Update the client and host unit tests
- [x] 4.2 Update the server API page and the `AGENTS.md` ledger
- [x] 4.3 Run tests, lint, type check, build and the docs build

## 5. Found in verification

- [x] 5.1 Do not ask the clients on the first connection of a host built from the initial state
- [x] 5.2 Cover that, a deletion and content too big for one message
- [x] 5.3 Log a reconnection that fails, with a test
- [x] 5.4 Log a connection handler that rejects, with a test
