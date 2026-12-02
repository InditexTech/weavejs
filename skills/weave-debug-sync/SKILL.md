---
name: weave-debug-sync
description: "Diagnose Weave.js store and real-time sync problems: rooms that do not load, users who do not see each other, state that does not persist."
---

# Diagnose store and sync problems

Find the cause before changing code. Read the documentation for the installed version first: the page of the store in use (`main/build/stores/<store>.md`) and its package pages (`store-websockets/`, `store-azure-web-pubsub/`, `store-standalone/`).

## Steps

1. Identify the store the client and the server use, and check that the client and server packages are the same version.
2. Raise the log level. The Weave configuration takes a `logger` with a `level`; the default shows only errors. Reproduce the problem and read the logs on both sides.
3. Follow the instance status. Listen to `onInstanceStatus`: the statuses are `idle`, `starting`, `loadingFonts`, `connectingToRoom`, `connectingError`, `loadingRoom` and `running`. Where it stops tells which stage fails:
   - stuck in `starting` or `loadingFonts`: the registered nodes, actions and plugins, or the fonts.
   - stuck in `connectingToRoom` or in `connectingError`: the connection to the server.
   - stuck in `loadingRoom`: it connected but the room did not load; check `fetchRoom` and the room id.
4. Check the server configuration against its API page: that `performUpgrade` returns true for the request, that `extractRoomId` returns the id the client uses, and that `persistRoom` and `fetchRoom` are set when rooms must persist.
5. If several server instances run, rooms need horizontal sync: `horizontalSyncHandlerConfig` with Redis, which also requires the optional `ioredis` package. Without it users on different instances never see each other.
6. Check that two clients use the same room id and that their users have different ids.

## Report

If you changed code, run the project's type check or build and fix every error before you finish. State the stage where it fails, the evidence (log line, status, config value) and the fix with the documentation page it comes from. Do not guess: if a step cannot be checked, say what is needed.
