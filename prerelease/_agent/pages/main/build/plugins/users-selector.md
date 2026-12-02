# Users Selector

Source: https://inditextech.github.io/weavejs/prerelease/main/build/plugins/users-selector/

![Two teammates each select a rectangle and the selection only appears after each cursor arrives and clicks](https://inditextech.github.io/weavejs/prerelease/main/_images/plugins/users-selector-poster-light.png)

## Introduction

This plugin displays real-time the user selection for all connected users on the canvas. Each selector is typically painted with the user related color, allowing collaborators to see where others are selecting in real time.

This plugin enhances awareness and coordination in multi-user sessions, making collaboration feel more intuitive and dynamic. It integrates with Weave.js’s presence system and updates instantly as users move their mouse or interact with the canvas.

## Usage

### Import the Plugin

Start by importing the plugin:

```ts
import { WeaveUsersSelectionPlugin } from "@inditextech/weave-sdk";
```

### Register the Plugin

Then register the plugin on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const getUser = () => { (1)
  id: 'user-id', (2)
  email: 'useremail@corp.com', (3)
  name: 'User' (4)
}

const getUserColor = (user: WeaveUser) => getUserBackgroundColor(user?.name ?? "#000000") (5)

const instance = new Weave({
  ...
  plugins: [
    ...,
    new WeaveUsersSelectionPlugin({ (6)
      config: { (7)
        getUser, (8)
        getUserColor, (9)
      }, (10)
    }), (11)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |
| **2** | Added in this step. |
| **3** | Added in this step. |
| **4** | Added in this step. |
| **5** | Added in this step. |
| **6** | Added in this step. |
| **7** | Added in this step. |
| **8** | Added in this step. |
| **9** | Added in this step. |
| **10** | Added in this step. |
| **11** | Added in this step. |

### Use the plugin

Once the plugin is registered if more than one users are connected to the [room](../../glossary.md#room), the instance user will be able to see what the other users are selecting, and the others users can see theirs.
