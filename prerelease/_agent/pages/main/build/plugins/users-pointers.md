# Users Pointers

Source: https://inditextech.github.io/weavejs/prerelease/main/build/plugins/users-pointers/

![Three teammates named Maya Jon and Ana each have a visible labeled cursor moving around the canvas](https://inditextech.github.io/weavejs/prerelease/main/_images/plugins/users-pointers-poster-light.png)

## Introduction

This plugin displays real-time cursors or pointers for all connected users on the canvas. Each pointer is typically labeled with the user’s name or avatar, allowing collaborators to see where others are pointing, clicking, or working in real time.

This plugin enhances awareness and coordination in multi-user sessions, making collaboration feel more intuitive and dynamic. It integrates with Weave.js’s presence system and updates instantly as users move their mouse or interact with the canvas.

## Usage

### Import the Plugin

Start by importing the plugin:

```ts
import { WeaveUsersPointersPlugin } from "@inditextech/weave-sdk";
```

### Register the Plugin

Then register the plugin on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const getUser = () => { (1)
  id: 'user-id', (2)
  email: 'useremail@corp.com', (3)
  name: 'User' (4)
} (5)

const getUserBackgroundColor = (user: WeaveUser) => (6)
  getUserBackgroundColor(user?.name ?? "#000000") (7)

const getUserForegroundColor = (user: WeaveUser) => { (8)
  const bgColor = getUserBackgroundColor(user?.name ?? "#000000"); (9)
  return getContrastColor(bgColor); (10)
} (11)

const instance = new Weave({
  ...
  plugins: [
    ...,
    new WeaveUsersPointersPlugin({ (12)
      config: { (13)
        getUser, (14)
        getUserBackgroundColor, (15)
        getUserForegroundColor, (16)
      }, (17)
    }), (18)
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
| **12** | Added in this step. |
| **13** | Added in this step. |
| **14** | Added in this step. |
| **15** | Added in this step. |
| **16** | Added in this step. |
| **17** | Added in this step. |
| **18** | Added in this step. |

You can also customize the pointer visual style and font style. For more information check the [WeaveUsersPointersPlugin](../../../sdk/api-reference/plugins/users-pointers.md) plugin API.

### Use the plugin

Once the plugin is registered if more than one users are connected to the [room](../../glossary.md#room), the instance user will be able to see the other users pointers, and the others users can see theirs.
