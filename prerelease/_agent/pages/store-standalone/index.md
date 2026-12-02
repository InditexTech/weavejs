# Overview

Source: https://inditextech.github.io/weavejs/prerelease/store-standalone/

The Standalone Store is a store for Weave.js with no network: it keeps a Room in memory and renders it. Use it as a local, single-user canvas in the browser, or on the server to render a saved room and export an image of it.

## Usage in the browser

Import it from the `client` entry and start with an empty room:

```ts
import { WeaveStoreStandalone } from "@inditextech/weave-store-standalone/client";

const store = new WeaveStoreStandalone(
  { roomData: undefined },
  { getUser: () => ({ id: "local-user", name: "Local user", email: "local@example.com" }) }
);
```

See the [Standalone store guide](../main/build/stores/standalone-store.md#browser) for the limits and for how to create it in React.

## Usage on the server

Use the store on a Weave instance on the server, to render a room.

```ts
import { WeaveStoreStandalone } from "@inditextech/weave-store-standalone/server";

const roomData = "MyRoomBinaryData";

const store = new WeaveStoreStandalone(
  {
    roomData,
  },
  {
    getUser: () => {
      return {
        id: "user-dummy",
        name: "User Dummy",
        email: "user@mail.com",
      };
    },
  }
);
```

Explanation:

- **`(1)`**: Import the Weave.js store dependencies.
- **`(2)`**: Define the room data to load (normally a Yjs binary)
- **`(3)`**: Instantiate the `WeaveStoreStandalone` class.
