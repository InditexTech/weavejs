# Comment Tool

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/comment-tool/

![The Comment tool is picked in the toolbar then the canvas is clicked and a comment is typed and posted](https://inditextech.github.io/weavejs/prerelease/main/_images/actions/comment-tool-poster-light.png)

## Introduction

This action enables users to attach inline feedback on top of the stage content, useful to communicate and work collaborative with other peers..

This tool is headless, this means that only provides the handling of Weave internals, in order to make it fully work you need to provide:

- The UI / UX for the app you’re building
- A backend to store / retrieve / manage the Comments
- Comments replication among peers

> **Note**
> Showcase implementation example
>
> On the showcase we use Next.js (React) as UI, we provide some API’s (CRUD) to operate and query the comments, that are are stored on a database. We also share changes with other peers via SSE.

## Dependencies

This action needs registered on the Weave instance the following elements:

- [Comment](../nodes/comment.md) node
- [Comments renderer](../plugins/comments-renderer.md) plugin

## Usage

### Import the Action

Start by importing the action:

```ts
import { WeaveCommentToolAction } from "@inditextech/weave-sdk";
```

### Register the Action

Then register the action on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveCommentToolAction({ (1)
      config: { (2)
        model, // here you define some utils to work with your Entity model (3)
        getUser, // we need the current user model when creating (4)
        getUserBackgroundColor, // define the background color associated to an user (5)
        getUserForegroundColor, // define the foreground color associated to an user (6)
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

### Setup the action trigger

Setup on a button or any element on the UI the user can interact with on the action event:

```ts
instance.triggerAction("commentTool");
```

For example on a button on React:

```tsx
import React from "react";
import { useWeave } from "@inditextech/weave-react";

const MyCommentToolTriggerComponent = () => {
  const instance = useWeave((state) => state.instance);

  const commentTool = React.useCallback(() => {
    instance.triggerAction("commentTool");
  }, [instance]);

  return <button onClick={commentTool}>Comment</button>;
};
```

### Trigger the action

When an user triggers the action:

- The mouse pointer is changed, indicating that it can now add comments.
- When click or tap on the stage (if not a comment), then a callback function is called so you can render your *create comment UI*.
- After setting the comment, you can retrieve the comments and render them with the [Comments renderer](../plugins/comments-renderer.md) plugin.
