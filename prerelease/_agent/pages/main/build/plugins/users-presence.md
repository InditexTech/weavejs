# Users Presence

Source: https://inditextech.github.io/weavejs/prerelease/main/build/plugins/users-presence/

![Two teammates Jon and Maya do different things at once Jon drags a rectangle and Maya resizes an ellipse and each shows a selection box in their own color](https://inditextech.github.io/weavejs/prerelease/main/_images/plugins/users-presence-poster-light.png)

## Introduction

This plugin displays in real-time what connected users are doing on the canvas. For example when an user drags/moves an element, the dragging movement will be displayed, and not just the final result of the user operation.

As today we support:

- Dragging of nodes
- Transforming of nodes

## Usage

### Import the Plugin

Start by importing the plugin:

```ts
import { WeaveUsersPresencePlugin } from "@inditextech/weave-sdk";
```

### Register the Plugin

Then register the plugin on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const getUser = () => { (1)
  id: 'user-id', (2)
  email: 'useremail@corp.com', (3)
  name: 'User' (4)
}

const instance = new Weave({
  ...
  plugins: [
    ...,
    new WeaveUsersPresencePlugin({ (5)
      config: { (6)
        getUser, (7)
      }, (8)
    }), (9)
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

### Use the plugin

Once the plugin is registered if more than one users are connected to the [room](../../glossary.md#room), instance, users will be able to see the other users operations in real-time, and the others users can see theirs.
