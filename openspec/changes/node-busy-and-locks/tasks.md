# Tasks

## 1. Several locks

- [x] 1.1 Keep locks by id in the mutex manager, with `acquireNodesLock` returning `release`; verify unit tests for two locks, partial conflict and release of one
- [x] 1.2 Move drag, transform, text, shape label, frame title and crop to `acquireNodesLock`; verify a test per caller that another lock survives it
- [x] 1.3 Publish and read the list of locks, keeping the old field; verify tests with old-only, new-only and mixed awareness data, and on disconnect
- [x] 1.4 Document the locks in the Weave API reference; verify the docs build passes

## 2. Busy state

- [ ] 2.1 Add `setNodesBusy` with `keepSelected`, `isNodeBusy`, its change event and the transient `busy` attribute, not serialized; verify unit tests
- [ ] 2.2 Add one shared guard and use it in hover, selection, area selection, drag, transform, keyboard move, delete, crop, flip, eraser, align, context menu and parent frames and groups; cancel an open crop or drag; verify a test for each
- [ ] 2.3 Document the busy state with the upload example; verify the docs build passes

## 3. Integration

- [ ] 3.1 Try two clients in a browser: two jobs at once, disconnect, and one client on the previous version
