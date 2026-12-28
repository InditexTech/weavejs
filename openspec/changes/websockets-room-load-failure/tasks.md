# Tasks

## 1. Room cache

- [x] 1.1 Forget a failed load and store the document only once it is complete; verify with tests for a rejected `fetchRoom` and for a failing initial state with and without `fetchRoom`
- [x] 1.2 Release the document and its horizontal sync subscriptions when a load fails; verify with a test of the unsubscription and of the removed listener

## 2. Connection

- [x] 2.1 Load the room in the upgrade handler and answer 503 when it fails; verify with tests of the upgrade handler
- [x] 2.2 Close the connection when loading fails in `setupWSConnection`; verify with a test that the handler resolves
- [x] 2.3 Document the behavior in the server API reference and verify the docs build
- [x] 2.4 Listen for socket errors from the start of the upgrade handler; verify with a test of an error while `performUpgrade` is pending

## 3. Integration

- [x] 3.1 Against the built server with a real `y-websocket` client, verify a slow first load, a load that fails once, and that the process survives
- [x] 3.2 Run lint, types, tests and build of the package
