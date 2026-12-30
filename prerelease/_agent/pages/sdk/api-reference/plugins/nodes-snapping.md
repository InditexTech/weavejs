# WeaveNodesSnappingPlugin

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/plugins/nodes-snapping/

## Overview

The [WeaveNodesSnappingPlugin](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/plugins/nodes-snapping/nodes-snapping.ts) class that enables smart snapping behavior when users move or resize nodes. It helps align nodes with each other, grids, or guides automatically, improving layout precision and visual consistency across the canvas.

Snapping provides users with subtle, intuitive assistance when organizing elements, making building clean and aligned interfaces much easier—especially in collaborative environments.

Guides can be:

- STATIC: are guides that can be pre-defined, for example the center of a frame or its edges. The user cannot select, move or delete them with the pointer, which reaches the canvas under them.
- CUSTOM: are guides that users can create, edit and delete.

Guides, snap lines and distance indicators are left out of exported images and of the minimap.

The class extends the [WeavePlugin](plugin.md) class

## Name

This plugin `name` property value is `nodesSnapping`.

## Import

```shell
import { WeaveNodesSnappingPlugin } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveNodesSnappingPlugin(params?: WeaveNodesSnappingPluginParams);
```

## Methods

### getPointSnapGuides

```ts
getPointSnapGuides(params: {
  nodes?: Konva.Node[];
  containerIds?: string[];
}): WeavePointSnapGuide[]
```

Returns the guides a single point can snap to, in stage coordinates: the edges and centers of `nodes` (measures and nodes without snap points are left out) and the visible custom and static guides of `containerIds`. Guides of rotated containers are not returned.

### showPointSnapGuides

```ts
showPointSnapGuides(guides: WeavePointSnapGuide[]): void
```

Highlights guides returned by `getPointSnapGuides`, replacing the ones shown before. An empty list clears them.

### getSnappedGuides

```ts
getSnappedGuides(): WeaveSnappedGuide[]
```

Returns the custom guides something is snapped to: those whose snap line is shown. The `snappingManager:onSnappedGuidesChange` event is emitted with `{ guides }` when they change, not on every move.

### setCustomGuidesLocked

```ts
setCustomGuidesLocked(locked: boolean): void
areCustomGuidesLocked(): boolean
```

Locks or unlocks all custom guides for this user. The lock is off by default. It is not saved in the document or sent to other users, and it can be set before the instance starts. It is kept by the plugin: a new plugin starts unlocked. Both methods are also available on the [guides manager](#guides-manager).

While locked, custom guides stay visible, things still snap to them and hovering one shows its position, but the user cannot select, drag, move, delete or duplicate them, and clicks and drags reach what is under them. Guides can still be added, and are locked at once. Calls such as `saveCustomGuide`, `editCustomGuide` and `deleteGuide`, a paste and changes from other users still apply. `selectGuide` ignores custom guides. Static guides are not affected. Locking clears the selected guide and cancels a drag in progress without saving it.

## Events

`snappingManager:onCustomGuidesLockedChange`

Emitted with `{ locked }` when the lock changes.

`snappingManager:onLockedGuideDragAttempt`

Emitted with `{ guideId, containerId, position }` when the user drags a locked guide, so the application can offer to unlock. `position` is the pointer, in pixels from the top left of the canvas element. It is emitted once per gesture, for a drag that starts on empty canvas, or on the empty area of a frame, with the selection tool or no tool. A click, a pan or a drag on an element does not emit it. The drag still selects an area.

## Guides manager

`getGuidesManager()` returns the manager of the custom guides.

### setCustomGuidesVisible

```ts
setCustomGuidesVisible(containerId: string, visible: boolean): void
```

Shows or hides the guides of a container: the canvas or a frame.

### setDeleteOnDrop

```ts
setDeleteOnDrop(handler: ((guide: Guide) => boolean) | null): void
```

Sets a check asked when a dragged guide is dropped. If it returns `true`, the guide is deleted instead of moved. `null` removes it. The [rulers](stage-rulers.md) use it while they are enabled.

### setDuplicateOnAltDrag

```ts
setDuplicateOnAltDrag(enabled: boolean): void
```

When enabled, a guide drag that starts with `Alt` held moves a copy of the guide and leaves the original. The copy is saved when it is dropped. It is disabled by default, and the [rulers](stage-rulers.md) enable it while they are enabled.

## TypeScript types

```ts
const GUIDE_STATE = {
  DEFAULT: "default",
  SELECTED: "selected",
} as const;

const GUIDE_KIND = {
  STATIC: "static",
  CUSTOM: "custom",
  EQUAL_DISTANCE: "equal-distance",
  CENTERED_HORIZONTAL: "centered-horizontal",
  CENTERED_VERTICAL: "centered-vertical",
} as const;

const GUIDE_ORIENTATION = {
  ["HORIZONTAL"]: "H",
  ["VERTICAL"]: "V",
} as const;

const GUIDE_DISTANCE_ORIGIN = {
  FROM: "from",
  TO: "to",
} as const;

const MOVE_ORIENTATION = {
  ["UP"]: "up",
  ["DOWN"]: "down",
  ["LEFT"]: "left",
  ["RIGHT"]: "right",
} as const;

const DEFAULT_SNAPPING_MANAGER_CONFIG: WeaveNodesSnappingPluginConfig = {
  snap: {
    tolerance: 5,
  },
  persistence: {
    enabled: false,
  },
  movement: {
    delta: 0.5,
    shiftDelta: 10,
  },
  staticGuidesVisibility: "always",
  style: {
    [GUIDE_KIND.CUSTOM]: {
      default: {
        stroke: "#7C4DFF",
        strokeWidth: 1.2,
        dash: [],
        opacity: 0.9,
      },
      hover: {
        stroke: "#7C4DFF",
        strokeWidth: 2.2,
        dash: [],
        opacity: 1,
      },
      selected: {
        stroke: "#7C4DFF",
        strokeWidth: 2,
        dash: [],
        opacity: 1,
      },
      snap: {
        stroke: "#FF2D87",
        strokeWidth: 1.5,
        dash: [],
        opacity: 1,
      },
    },
    [GUIDE_KIND.STATIC]: {
      default: {
        stroke: "#8A8F98",
        strokeWidth: 1.5,
        dash: [1, 4],
        opacity: 1,
        lineCap: "round",
      },
      selected: {
        stroke: "#8A8F98",
        strokeWidth: 2,
        dash: [1, 4],
        opacity: 1,
        lineCap: "round",
      },
      snap: {
        stroke: "#FF2D87",
        strokeWidth: 1.5,
        dash: [4, 4],
        opacity: 1,
      },
    },
  },
  targetDistanceStyle: {
    target: {
      stroke: "#FF2D87",
      strokeWidth: 1,
      dash: [],
      opacity: 1,
    },
    distance: {
      opacity: 1,
      line: {
        stroke: "#FF2D87",
        strokeWidth: 1,
        dash: [],
        opacity: 1,
      },
      text: {
        fill: "#ffffff",
        fontSize: 10,
        fontFamily: "monospace",
        opacity: 1,
      },
      background: {
        fill: "#FF2D87",
        cornerRadius: 4,
        stroke: "#FF2D87",
        strokeWidth: 0,
        opacity: 1,
      },
    },
  },
};

type MoveOrientationKeys = keyof typeof MOVE_ORIENTATION;
type MoveOrientation = (typeof MOVE_ORIENTATION)[MoveOrientationKeys];

type GuideKindKeys = keyof typeof GUIDE_KIND;
type GuideKind = (typeof GUIDE_KIND)[GuideKindKeys];

type DistanceOriginKeys = keyof typeof GUIDE_DISTANCE_ORIGIN;
type DistanceOrigin = (typeof GUIDE_DISTANCE_ORIGIN)[DistanceOriginKeys];

type GuideOrientationKeys = keyof typeof GUIDE_ORIENTATION;
type GuideOrientation = (typeof GUIDE_ORIENTATION)[GuideOrientationKeys];

type Guide = {
  orientation: GuideOrientation;
  value: number;
  renderValue?: number;
  kind: GuideKind;
  guideId: string;
  containerId: string;
  persist?: boolean;
} & (
  | {
      kind: "static" | "custom";
    }
  | {
      kind: "equal-distance";
      distanceCombinationIndex: number;
      distanceOrigin: DistanceOrigin;
      distance: number;
    }
  | {
      kind: "centered-horizontal" | "centered-vertical";
      distance: number;
      center: {
        from: BoundingBoxWithId;
        center: BoundingBoxWithId;
        to: BoundingBoxWithId;
      };
    }
);

type WeavePointSnapGuide = {
  orientation: GuideOrientation;
  value: number;
  kind: "static" | "custom";
  guideId: string;
  fromNode: boolean;
};

type WeaveSnappedGuide = {
  guideId: string;
  orientation: GuideOrientation;
  containerId: string;
};

type SnapPoint = {
  orientation: GuideOrientation;
  guideId: string;
  value: number;
  offset: number;
  kind: GuideKind;
};

type SnapMatch = {
  orientation: GuideOrientation;
  guideId: string;
  containerId: string;
  guide: number;
  offset: number;
  diff: number;
} & (
  | {
      kind: "static" | "custom";
    }
  | {
      kind: "equal-distance";
      distanceCombinationIndex: number;
      distanceOrigin: DistanceOrigin;
      distance: number;
    }
  | {
      kind: "centered-horizontal" | "centered-vertical";
      distance: number;
      center: {
        from: BoundingBoxWithId;
        center: BoundingBoxWithId;
        to: BoundingBoxWithId;
      };
    }
);

type SnapResult = {
  vertical?: SnapMatch;
  horizontal?: SnapMatch;
};

type SnapOptions = {
  tolerance: number;
};

type VisibleWorldRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type WeaveNodesSnappingPluginParams = {
  config?: DeepPartial<WeaveNodesSnappingPluginConfig>;
};

type WeaveNodesSnappingPluginConfig = {
  snap: SnapOptions;
  persistence: SnappingManagerPersistenceConfig;
  movement: SnappingManagerMovementConfig;
  style: SnappingManagerStyle;
  targetDistanceStyle: GuideDistanceToTargetInfoStyle;
  getStaticGuides?: (params: {
    instance: Weave;
    containerId: string;
  }) => Guide[];
};

type SnappingManagerLineStyle = {
  stroke: string;
  strokeWidth: number;
  opacity: number;
  dash?: number[];
  lineCap?: "butt" | "round" | "square";
};

type SnappingManagerKindStyle = {
  default: SnappingManagerLineStyle;
  selected: SnappingManagerLineStyle;
  hover?: SnappingManagerLineStyle;
  snap?: SnappingManagerLineStyle;
};

type GuideKindOnlyCustomOrStatic = Exclude<
  GuideKind,
  "centered-horizontal" | "centered-vertical" | "equal-distance"
>;

type SnappingManagerStyle = Record<
  GuideKindOnlyCustomOrStatic,
  SnappingManagerKindStyle
>;

type SnappingManagerPersistenceConfig = {
  enabled: boolean;
};

type SnappingManagerMovementConfig = {
  delta: number;
  shiftDelta: number;
};

type WeaveGetStaticGuidesFunction = (params: {
  instance: Weave;
  containerId: string;
}) => Guide[];

type WeaveNodesSnappingCustomGuidesConfig = {
  persistence: SnappingManagerPersistenceConfig;
  movement: SnappingManagerMovementConfig;
  style: SnappingManagerStyle;
  targetDistanceStyle: GuideDistanceToTargetInfoStyle;
  getStaticGuides?: WeaveGetStaticGuidesFunction;
  staticGuidesVisibility?: "always" | "while-dragging";
};

type GuideDistanceToTargetInfoParams = {
  config: GuideDistanceToTargetInfoConfig;
};

type GuideDistanceToTargetInfoConfig = {
  style: GuideDistanceToTargetInfoStyle;
};

type GuideDistanceToTargetInfoStyle = {
  target: {
    stroke: string;
    strokeWidth: number;
    opacity: number;
    dash?: number[];
  };
  distance: {
    opacity: number;
    line: {
      stroke: string;
      strokeWidth: number;
      opacity: number;
      dash?: number[];
    };
    text: {
      fill: string;
      fontSize: number;
      fontFamily: string;
      opacity: number;
    };
    background: {
      fill: string;
      cornerRadius: number;
      stroke: string;
      strokeWidth: number;
      opacity: number;
    };
  };
};

type DistanceInfoH = {
  from: { id: string; box: BoundingBox };
  to: { id: string; box: BoundingBox };
  midY: number;
  distance: number;
};

type DistanceInfoV = {
  from: { id: string; box: BoundingBox };
  to: { id: string; box: BoundingBox };
  midX: number;
  distance: number;
};

type BoundingBoxWithId = {
  id: string;
  box: BoundingBox;
};

type HIntersection = {
  combination: BoundingBoxWithId[];
  targetIndex: number;
  distances: DistanceInfoH[];
  targetDistanceIndexes: number[];
};

type VIntersection = {
  combination: BoundingBoxWithId[];
  targetIndex: number;
  distances: DistanceInfoV[];
  targetDistanceIndexes: number[];
};
```

## Parameters

For `WeaveNodesSnappingPluginParams`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `config` | `WeaveNodesSnappingPluginConfig` |   | Config parameters for the plugin. |

For `WeaveNodesSnappingPluginConfig`:

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `snap.tolerance` | `number` |   | `5` | Tolerance in px to magnet-snap towards guides. |
| `persistence.enabled` | `boolean` |   | `false` | Defines if the guides need to be persisted, see [Persisted guides](#persisted-guides). |
| `movement.delta` | `number` |   | `0.5` | Defines the delta in px when moving the guides via keyboard. |
| `movement.shiftDelta` | `number` |   | `10` | Defines the delta in px when moving the guides via keyboard with shift pressed. |
| `style` | `SnappingManagerStyle` |   | `DEFAULT_SNAPPING_MANAGER_CONFIG.style` | Defines the UI style of the guides. `hover` styles a custom guide under the pointer, and `snap` the line shown while something snaps to a guide. A hovered or selected custom guide shows its value. |
| `targetDistanceStyle` | `GuideDistanceToTargetInfoStyle` |   | `DEFAULT_SNAPPING_MANAGER_CONFIG.targetDistanceStyle` | Defines the UI style to show the distance from the selected target when creating / updating a custom guide. |
| `getStaticGuides` | `WeaveGetStaticGuidesFunction` |   | `undefined` | Function that define the static guides to render. |
| `staticGuidesVisibility` | `always` |   | `always` | With `"while-dragging"`, static guides are drawn only while something is dragged. They snap either way. |

## Persisted guides

With `persistence.enabled` set to `true`, the guides created with `persist: true` are stored in the room metadata, under `guides`, with one list per container, and every user of the room gets them. A list stays in the metadata, empty, after its last guide is deleted.

Several users can add, move and delete guides at the same time:

- Guides added at the same moment are all kept.
- A change to a guide does not revert a change made to a different guide.
- When one user deletes a guide while another moves it, the guide stays deleted.

A guide with `persist: false` stays with the user who created it until it is removed or its frame is deleted.

Users of an SDK version earlier than 5.17.0 read and write the same guides, but their saves can still replace changes made at the same moment.
