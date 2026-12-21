# Comment

Source: https://inditextech.github.io/weavejs/prerelease/main/build/nodes/comment/

![A comment pin on the canvas is clicked to open its thread and a reply is typed and posted](https://inditextech.github.io/weavejs/prerelease/main/_images/nodes/comment-poster-light.png)

The Comment node is a simple, versatile shape used to point to where an user added a comment to share with other peers, this node renders a shape that resembles an arrow pointing to some content on the stage.

When clicked, a function is called in order to render an overlay with the comment information over a DOM node, on it anyone can deploy an UI / UX to:

- Edit the comment content.
- Render the comment replies.
- Create a new reply.
- Edit a reply.
- Mark the comment as resolved.
- Delete the comment

> **Warning**
> Not shareable thought the room state
>
> This node is intended and designed to be used standalone, it doesn’t support to be shared via the room state mechanism.

## Usage

### Import the Node

Start by importing the node:

```ts
import { WeaveCommentNode } from "@inditextech/weave-sdk";
```

### Register the Node

Then register the node on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  nodes: [
    ...,
    new WeaveCommentNode({ (1)
      config: { (2)
        model, // here you define some utils to work with your Entity model (3)
        formatDate, // define how to format the dates rendered by Weave.js (4)
        createComment, // a callback that is called when you need to render the create comment UI (5)
        viewComment, // a callback that is called when you need to render the view comment UI (6)
      } (7)
    }), (8)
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

### Author image

By default the pin shows the initials of the author. To show the author’s photo instead, return its URL from the optional `getUserImage` function of the model. The initials are shown while the image loads and when it can’t be loaded or takes longer than `avatarLoadTimeoutMs` (10 seconds by default). The image server must allow cross-origin requests (see the `crossOrigin` option in the [Comment Node](../../../sdk/api-reference/nodes/comment.md) API).

### UI configuration

> **Note**
> Check the [Comment Node](../../../sdk/api-reference/nodes/comment.md) API to know how it can be customized.
>
> Use the node
>
> Once the node is registered you can use
>
> - The [Comment tool](../actions/comment-tool.md) action to manage the comments of a room.
> - The [Comments Renderer plugin](../plugins/comments-renderer.md) to render the comments on a special layer that is not shared using the room state mechanism.
>
> While the Comment nodes are rendered with the [Comments Renderer plugin](../plugins/comments-renderer.md), interaction with the node is handled here, so if you want to for example view the comment details, when the Comment node is clicked a callback function is called, so you can render your Comment UI in order to handle that comment.
