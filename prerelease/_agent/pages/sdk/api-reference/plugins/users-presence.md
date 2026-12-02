# WeaveUsersPresencePlugin

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/plugins/users-presence/

## Overview

The [WeaveUsersPresencePlugin](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/plugins/users-presence/users-presence.ts) class that enables real-time sharing of operations data (drag, transform, etc.) across all connected users on the collaborative canvas. It will then display this changes as awareness without merging them on the room state.

This plugin helps create a shared sense of presence, making collaborative tools feel dynamic, interactive, and truly multi-user.

The class extends the [WeavePlugin](plugin.md) class

## Name

This plugin `name` property value is `usersPresence`.

## Import

```shell
import { WeaveUsersPresencePlugin } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveUsersPresencePlugin(params: WeaveUsersPresencePluginParams);
```

## TypeScript types

```ts
type WeaveUser = {
  [key: string]: any;
  name: string;
  email: string;
};

type WeaveUsersPresencePluginConfig = {
  awarenessThrottleMs: number;
  getUser: () => WeaveUser;
};

type WeaveUsersPresencePluginParams = {
  config: Pick<WeaveUsersPresencePluginConfig, "getUser"> &
    Partial<Omit<WeaveUsersPresencePluginConfig, "getUser">>;
};

type WeaveUserPresenceInformation = Record<string, WeaveUserPresence<unknown>>;

type WeaveUserPresence<T> = {
  userId: string;
  nodeId: string;
  attrs: T;
};

type WeaveUserPresenceKey = typeof WEAVE_USER_PRESENCE_KEY;
```

## Parameters

For `WeaveUsersPresencePluginParams`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `config` | `WeaveUsersPresencePluginConfig` |   | Config parameters for the plugin. |

For `WeaveUsersPresencePluginConfig`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `getUser` | `() ⇒ WeaveUser` |   | A function that returns the actual instance user metadata. |
