# WeaveCommentNode

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/nodes/comment/

## Overview

The [WeaveCommentNode](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/nodes/comment/comment.ts) class represents a way to provide feedback to users and let them know where comments have been created on the Weave.js canvas.

It also provides a headless mechanism to render DOM nodes to create or view / manage the comment model.

The class extends the [WeaveNode](node.md) class

> **Warning**
> Not shareable thought the room state
>
> This node is intended and designed to be used standalone, it doesn’t support to be shared via the room state mechanism.

## Type

This node `nodeType` property value is `arrow`.

## Import

```shell
import { WeaveCommentNode } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveCommentNode<T>(params: WeaveCommentNodeParams<T>);
```

## TypeScript types

```ts
type WeaveCommentNodeCreateActionKeys =
  keyof typeof WEAVE_COMMENT_CREATE_ACTION;
type WeaveCommentNodeCreateAction =
  (typeof WEAVE_COMMENT_CREATE_ACTION)[WeaveCommentNodeCreateActionKeys];

type WeaveCommentNodeViewActionKeys = keyof typeof WEAVE_COMMENT_VIEW_ACTION;
type WeaveCommentNodeViewAction =
  (typeof WEAVE_COMMENT_VIEW_ACTION)[WeaveCommentNodeViewActionKeys];

type WeaveCommentNodeActionKeys = keyof typeof WEAVE_COMMENT_NODE_ACTION;
type WeaveCommentNodeAction =
  (typeof WEAVE_COMMENT_NODE_ACTION)[WeaveCommentNodeActionKeys];

type WeaveCommentStatusKeys = keyof typeof WEAVE_COMMENT_STATUS;
type WeaveCommentStatus = (typeof WEAVE_COMMENT_STATUS)[WeaveCommentStatusKeys];

type WeaveCommentNodeStyle = {
  stroke: string;
  strokeWidth: number;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  shadowOpacity: number;
  contracted: {
    width: number;
    height: number;
    circlePadding: number;
    userName: {
      fontFamily: string;
      fontSize: number;
      fontStyle: string;
    };
  };
  expanded: {
    width: number;
    userNameLeftMargin: number;
    dateLeftMargin: number;
    contentTopMargin: number;
    contentBottomMargin: number;
    userName: {
      fontFamily: string;
      fontSize: number;
      fontStyle: string;
      color: string;
    };
    date: {
      fontFamily: string;
      fontSize: number;
      fontStyle: string;
      color: string;
    };
    content: {
      maxLines: number;
      fontFamily: string;
      fontSize: number;
      fontStyle: string;
      color: string;
    };
  };
  creating: {
    paddingX: number;
    paddingY: number;
    stroke: string;
    strokeWidth: number;
  };
  viewing: {
    paddingX: number;
    paddingY: number;
    stroke: string;
    strokeWidth: number;
  };
};

type WeaveCommentNodeModel<T> = {
  getDate: (comment: T) => string;
  getId: (comment: T) => string;
  getUserId: (comment: T) => string;
  getStatus: (comment: T) => WeaveCommentStatus;
  getUserShortName: (comment: T) => string;
  getUserFullName: (comment: T) => string;
  getUserImage?: (comment: T) => string | undefined;
  canUserDrag: (comment: T) => boolean;
  getContent: (comment: T) => string;
  setMarkResolved: (comment: T) => T;
  setContent: (comment: T, content: string) => T;
};

type WeaveCommentNodeConfig<T> = {
  style: WeaveCommentNodeStyle;
  model: WeaveCommentNodeModel<T>;
  crossOrigin: ImageCrossOrigin;
  avatarLoadTimeoutMs: number;
  formatDate: (date: string) => string;
  createComment: (
    ele: HTMLDivElement,
    node: WeaveElementInstance,
    finish: (
      node: WeaveElementInstance,
      content: string,
      action: WeaveCommentNodeCreateAction
    ) => void
  ) => Promise<void>;
  viewComment: (
    ele: HTMLDivElement,
    node: WeaveElementInstance,
    finish: (
      node: WeaveElementInstance,
      content: string,
      action: WeaveCommentNodeViewAction
    ) => void
  ) => Promise<void>;
};

type WeaveCommentNodeParams<T> = {
  config: Pick<
    WeaveCommentNodeConfig<T>,
    "model" | "formatDate" | "createComment" | "viewComment"
  > &
    DeepPartial<Pick<WeaveCommentNodeConfig<T>, "style" | "crossOrigin" | "avatarLoadTimeoutMs">>;
};

type WeaveCommentNodeOnFinishCreateEvent = {
  node: WeaveElementInstance;
  action: WeaveCommentNodeCreateAction;
};

type WeaveCommentNodeOnCreateCommentEvent = {
  node: WeaveElementInstance;
  position: Konva.Vector2d;
  content: string;
};

type WeaveCommentNodeOnViewEvent = {
  node: WeaveElementInstance;
};

type WeaveCommentNodeOnDragStartEvent = {
  node: WeaveElementInstance;
};

type WeaveCommentNodeOnDragEndEvent = {
  node: WeaveElementInstance;
};
```

## Parameters

For `WeaveCommentNodeParams<T>`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `config` | `Pick<WeaveCommentNodeConfig<T>` | Required | Config parameters for the node. |

For `Pick<WeaveCommentNodeConfig<T>, 'model' | 'formatDate' | 'createComment' | 'viewComment'> & DeepPartial<Pick<WeaveCommentNodeConfig<T>, 'style' | 'crossOrigin' | 'avatarLoadTimeoutMs'>>`:

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `style` | `WeaveCommentNodeStyle` |   | `check default values` | Defines the node canvas UI style. |
| `model` | `WeaveCommentNodeModel<T>` | Required |   | Setup the Entity model |
| `crossOrigin` | `ImageCrossOrigin` |   | `anonymous` | The cross-origin mode used to load the author images returned by `model.getUserImage`. |
| `avatarLoadTimeoutMs` | `number` |   | `10000` | How long, in milliseconds, an author image can take to load before the node stops waiting for it. After that the pin keeps the initials, and the load no longer holds back `asyncElementsLoaded()`. An image that arrives later is still shown. |
| `formatDate` | `(date: string) ⇒ string` | Required |   | A function that formats the date when used on the canvas UI. |
| `createComment` | `(ele: HTMLDivElement` | Required |   | A callback that is called when the create comment overlay UI is needed to be render. |
| `viewComment` | `(ele: HTMLDivElement` | Required |   | A callback that is called when the view / manage comment overlay UI is needed to be render. |

## Default values

```ts
const WEAVE_COMMENT_STATUS = {
  PENDING: "pending",
  RESOLVED: "resolved",
} as const;

const WEAVE_COMMENT_CREATE_ACTION = {
  CREATE: "create",
  CLOSE: "close",
} as const;

const WEAVE_COMMENT_VIEW_ACTION = {
  REPLY: "reply",
  MARK_RESOLVED: "markResolved",
  EDIT: "edit",
  DELETE: "delete",
  CLOSE: "close",
} as const;

const WEAVE_COMMENT_NODE_ACTION = {
  IDLE: "idle",
  CREATING: "creating",
  VIEWING: "viewing",
} as const;

const WEAVE_COMMENT_NODE_TYPE = "comment";

const WEAVE_COMMENT_NODE_DEFAULTS = {
  style: {
    stroke: "#000000",
    strokeWidth: 0,
    shadowColor: "rgba(0,0,0,0.25)",
    shadowBlur: 4,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    shadowOpacity: 0.8,
    contracted: {
      width: 40,
      height: 40,
      circlePadding: 2,
      userName: {
        fontFamily: "arial, sans-serif",
        fontSize: 14,
        fontStyle: "normal",
      },
    },
    expanded: {
      width: 250,
      userNameLeftMargin: 8,
      dateLeftMargin: 8,
      contentTopMargin: 8,
      contentBottomMargin: 12,
      userName: {
        fontFamily: "arial, sans-serif",
        fontSize: 12,
        fontStyle: "bold",
        color: "#000000",
      },
      date: {
        fontFamily: "arial, sans-serif",
        fontSize: 12,
        fontStyle: "normal",
        color: "#757575",
      },
      content: {
        fontFamily: "arial, sans-serif",
        fontSize: 12,
        maxLines: 3,
        fontStyle: "normal",
        color: "#000000",
      },
    },
    creating: {
      paddingX: 8,
      paddingY: -4,
      stroke: "#1a1aff",
      strokeWidth: 2,
    },
    viewing: {
      paddingX: 8,
      paddingY: -18,
      stroke: "#1a1aff",
      strokeWidth: 2,
    },
  },
  crossOrigin: "anonymous",
  avatarLoadTimeoutMs: 10000,
  formatDate: (date: string) => date,
};
```

## Author image

The pin shows the initials returned by `model.getUserShortName`. If the optional `model.getUserImage` returns a URL, the pin shows that image instead, cropped to fill the circle (the shorter side of the image fits the circle, the rest is cropped).

- While the image is loading, and if it fails to load, the pin keeps showing the initials.
- If `getUserImage` is not provided, or returns `undefined`, the pin is unchanged.
- The image is read again every time the pin is updated, so returning a different URL changes the image.
- An image URL is loaded once and shared by every pin that uses it. A URL that failed to load is not requested again.
- An image with no usable width and height counts as a failed load. Server-side canvases such as skia-canvas only report `width` and `height`, and those are used for the fit.
- While an image loads, the pin registers it as an async element named `<pin id>-avatar`, so `asyncElementsLoaded()` is false until the image is applied, fails, is no longer needed or `avatarLoadTimeoutMs` expires. A hanging URL never blocks it.
- `onAsyncElementsLoaded` is emitted only once, and it ignores the pins, which are not part of the room state. If a headless consumer sets the comments after the room is ready, poll `asyncElementsLoaded()` before exporting.
- The image is requested with the `crossOrigin` mode, so the canvas is not tainted. The image server must send CORS headers, otherwise the load fails and the initials are shown.

```ts
new WeaveCommentNode({
  config: {
    model: {
      ...,
      getUserShortName: (comment) => comment.author.initials,
      getUserImage: (comment) => comment.author.avatarUrl, (1)
    },
    ...
  },
});
```

| **1** | Optional. Return `undefined` when the author has no image. |
| --- | --- |

## Methods

### setCommentModel

```ts
setCommentModel(commentNode: WeaveElementInstance, comment: T): void
```

This method associates to a node instance it respective model instance, useful after creating, to associate the newly created module to the created instance.

### focusOn

```ts
focusOn(nodeId: string, duration = 0.5): void
```

This method focus the stage on the node with a nice animation. The animation duration can be tuned.

### setCommentViewing

```ts
setCommentViewing(commentId: string | null): void
```

This method sets if a comment is actually on the `viewing` internal state for the DOM, passing the comment Id from the model that is visible. If null is passed the internal state is `idle`.

### setCommentViewing

```ts
isCommentViewing(): boolean
```

This method returns true if the internal state of the DOM is `viewing'.

### isCommentCreating

```ts
isCommentCreating(): boolean
```

This method returns true if the internal state of the DOM is `creating'.

### getCommentId

```ts
getCommentId(node: WeaveElementInstance): string
```

Gets the comment Id from the node using the defined model functions.

### setShowResolved

```ts
setShowResolved(show: boolean): void
```

If true, allow to render nodes that are on the `resolved` status.

## Events

### onCommentFinishCreate

```ts
onCommentFinishCreate: WeaveCommentNodeOnFinishCreateEvent;
```

The `onCommentFinishCreate` event is called when the create loop is finished.

### onCommentCreate

```ts
onCommentCreate: WeaveCommentNodeOnCreateCommentEvent;
```

The `onCommentCreate` event is called when a comment is created. Useful to initiate sync state with other peers.

### onCommentView

```ts
onCommentView: WeaveCommentNodeOnViewEvent;
```

The `onCommentView` event is called when a comment overlay DOM is rendered on the UI. Used internally on the [Comment tool](../../../main/build/actions/comment-tool.md) to handle it internal state machine.

### onCommentDragEnd

```ts
onCommentDragEnd: WeaveCommentNodeOnDragEndEvent;
```

The `onCommentDragEnd` event is called when a comment finished a drag to change it’s position. Useful to update the model with the new (x,y) coordinates for the new position.
