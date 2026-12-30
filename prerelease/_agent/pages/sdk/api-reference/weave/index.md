# Weave

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/weave/

## Overview

The [Weave](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/weave.ts) class is the central engine of the Weave.js ecosystem. It manages the entire collaborative canvas environment, coordinating the rendering of nodes, handling user interactions, dispatching actions, and orchestrating plugins—all while maintaining real-time synchronization through a connected store.

Designed to be modular, scalable, and collaborative, the Weave class provides the foundation for building dynamic visual tools like whiteboards, diagram editors, and design platforms.

### Core responsibilities

- **State Management**: connects to a store (e.g., WebSocket, Azure Web PubSub) to load, sync, and manage the shared canvas state and awareness events across connected users.
- **Canvas Rendering**: creates and manages the Stage, Layers, and Nodes hierarchy using the React Reconciler and Konva.js, maintaining a highly performant rendering loop.
- **DX System**: registers the nodes (elements to render), plugins (power-up functionality) and actions (user workflows to handle interaction).

Built on top of Yjs and SyncedStore, it acts as a bridge between the client-side Weave.js app and the remote backend, handling updates, awareness (presence), and document syncing with minimal setup.

The Weave instance extends the [Emittery](https://www.npmjs.com/package/emittery) class.

## Import

```shell
import { Weave } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
const instance = new Weave(weaveConfig: WeaveConfig, stageConfig: Konva.StageConfig);
```

## Parameters

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `weaveConfig.store` | `WeaveStoreBase` | Required |   | The store to use to handle the real-time shared-state events and communication |
| `weaveConfig.renderer` | `WeaveRendererBase` | Required |   | The renderer to use to handle the real-time reconciliation of the shared state |
| `weaveConfig.nodes` | `WeaveNodeBase[]` |   |   | An array that defines the Nodes instances to be registered on the instance |
| `weaveConfig.actions` | `WeaveActionBase[]` |   |   | An array that defines the Actions instances to be registered on the instance |
| `weaveConfig.plugins` | `WeavePluginBase[]` |   |   | An array that defines the Plugins instances to be registered on the instance |
| `weaveConfig.fonts` | `WeaveFont[] \| WeaveFontsPreloadFunction` |   |   | An array of fonts to be registered and used on the instance, or a preload function that dynamically loads font families and returns the resolved fonts |
| `weaveConfig.logger` | `WeaveLoggerConfig` |   |   | Weave logger configuration |
| `weaveConfig.performance` | `WeavePerformanceConfig` |   |   | Weave performance fine-tunning configuration for the instance |
| `weaveConfig.behaviors.axisLockThreshold` | `number` |   | `5` | Threshold (in px) to activate locking to axis when dragging and shift key pressed |
| `weaveConfig.documentSettled.debounceMs` | `number` |   | `1000` | Quiet time after the last change of the document before `onDocumentSettled` is emitted. |
| `weaveConfig.documentSettled.maxWaitMs` | `number` |   | `10000` | Longest wait for `onDocumentSettled` since the first change, under constant changes or a load that does not end. |
| `stageConfig` | `Konva.StageConfig` | Required |   | An object defining the properties of the stage for the underlying Konva instance |

## Methods

### Instance management

#### start

```ts
async start(): void
```

This method starts the Weave instance.

#### getId

```ts
getId(): string
```

This method gets the id of the Weave instance.

### Instance configuration

#### setNodesDefaultConfiguration

```ts
setNodesDefaultConfiguration(config?: WeaveNodeConfiguration): void
```

This method set the Node default configuration properties.

By default:

```ts
const WEAVE_TRANSFORMER_ANCHORS = {
  ["TOP_LEFT"]: "top-left",
  ["TOP_CENTER"]: "top-center",
  ["TOP_RIGHT"]: "top-right",
  ["MIDDLE_RIGHT"]: "middle-right",
  ["MIDDLE_LEFT"]: "middle-left",
  ["BOTTOM_LEFT"]: "bottom-left",
  ["BOTTOM_CENTER"]: "bottom-center",
  ["BOTTOM_RIGHT"]: "bottom-right",
};

const WEAVE_DEFAULT_ENABLED_ANCHORS: string[] = Object.values(
  WEAVE_TRANSFORMER_ANCHORS,
);

const defaultNodeConfig: WeaveNodeConfiguration = {
  transform: {
    rotateEnabled: true,
    resizeEnabled: true,
    enabledAnchors: WEAVE_DEFAULT_ENABLED_ANCHORS,
    borderStrokeWidth: 3,
    padding: 0,
  },
};
```

### Events

#### emitEvent

```ts
emitEvent<T>(event: string, payload: T): void
```

This method emits an event that can be listen to.

#### addEventListener

```ts
addEventListener<T>(event: string, callback: (payload: T) => void): void
```

This method listen to an specific event emitted by the Weave instance.

#### removeEventListener

```ts
removeEventListener<T>(event: string, callback: (payload: T) => void): void
```

This method remove an specific event listener previously instantiated on the Weave instance.

#### onDocumentSettled

```ts
instance.addEventListener("onDocumentSettled", ({ local, remote }) => {});
```

Emitted once the shared document stopped changing and its async elements (images, videos) have loaded. Use it to react to changes of the content, for example to save a thumbnail: panning, zooming and selecting do not change the document, so they do not emit it. `local` is `true` when this instance changed the document (undo and redo included) and `remote` when someone else did; both can be `true`. It is not emitted for the first load of the room. The timing is set with `documentSettled` in the configuration.

### Logging

#### getMainLogger

```ts
getMainLogger(): Logger
```

This method get’s the main logger child instance of the Weave instance.

#### getChildLogger

```ts
getChildLogger(name: string): pino.Logger<never, boolean>
```

This method returns a new [Pino](https://www.npmjs.com/package/pino) child logger from the logging instance of the Weave instance.

### Stage management

#### getStage

```ts
getStage(): Stage
```

This method returns the current Stage of the Konva internals for the actual Weave instance.

#### getMainLayer

```ts
getMainLayer(): Konva.Layer | undefined
```

This method returns the `mainLayer` Layer of the Konva internals for the actual Weave instance.

#### getInstanceRecursive

```ts
getInstanceRecursive(
  instance: Konva.Node,
  filterInstanceType: string[] = []
): Konva.Node
```

This method transverse the internal Konva instance nodes tree from the specified node instance, giving the ability to filter by an specific node. The found node is returned.

#### getContainerNodes

```ts
getContainerNodes(): WeaveElementInstance[]
```

This method return all the containers nodes (i.e. frame nodes).

### Actions management

#### getActiveAction

```ts
getActiveAction(): string | undefined;
```

This method return the Action name of the active action, if no action is active `undefined` is returned.

#### triggerAction

```ts
triggerAction<T>(actionName: string, params?: T): unknown
```

This method triggers a registered Action.

#### getPropsAction

```ts
getPropsAction(actionName: string) {
  return this.actionsManager.getPropsAction(actionName);
}: WeaveElementAttributes
```

This method returns the current properties of a registered action.

#### updatePropsAction

```ts
updatePropsAction(actionName: string, params: WeaveElementAttributes): void
```

This method updated the properties of a registered action.

#### cancelAction

```ts
cancelAction(actionName: string): void
```

This method cancels the specified action if is active.

### State management

#### findNodeById

```ts
findNodeById(
  tree: WeaveStateElement,
  key: string,
  parent: WeaveStateElement | null = null,
  index = -1
): {
  node: WeaveStateElement | null;
  parent: WeaveStateElement | null;
  index: number;
}
```

This method transverse the shared-state searching for a node with and id specified on the key property.

#### findNodesByType

```ts
findNodesByType(
  tree: WeaveStateElement,
  nodeType: string
): WeaveStateElement[]
```

This method transverse the shared-state searching for a node with an specific type.

#### getNode

```ts
getNode(nodeKey: string): {
  node: WeaveStateElement | null;
  parent: WeaveStateElement | null;
  index: number;
}
```

This method gets a node by its key, the method returns the node, parent and index (relative) to its parent if found.

#### addNode

```ts
addNode(
  node: WeaveStateElement,
  parentId = 'mainLayer',
  index: number | undefined = undefined
): void
```

This method adds a node to the shared-state, at the specified layer (parentId, being the `mainLayer` the default layer to add).

You can also specify in which index (children array order) to put the node, and if you need it to just update the shared-state without refreshing the rendering life-cycle.

#### updateNode

```ts
updateNode(node: WeaveStateElement): void
```

This method updates a node on the shared-state.

If you need it to just update the shared-state without refreshing the rendering life-cycle.

#### removeNode

```ts
removeNode(node: WeaveStateElement): void
```

This method removes a node from the shared-state.

If you need it to just update the shared-state without refreshing the rendering life-cycle.

#### removeNodes

```ts
removeNodes(nodes: WeaveStateElement[]): void
```

This method removes a list of nodes from the shared-state.

#### moveNode

```ts
moveNode(node: WeaveStateElement, position: WeavePosition): void
```

This method moves the node position relative to its parent on the shared-state.

If you need it to just update the shared-state without refreshing the rendering life-cycle.

#### getElementsTree

```ts
getElementsTree(): WeaveStateElement[]
```

This method returns the children of the `mainLayer`. Useful to render a tree view of the elements in the canvas.

#### isEmpty

```ts
isEmpty(): boolean
```

This method returns true if the mainLayer has no elements in it (its empty), false otherwise.

### Z-Index management

#### moveUp

```ts
moveUp(node: WeaveElementInstance): void
```

This method moves up the node one position on the z-axis. This mean the node is more close to the user as other nodes behind it.

#### moveDown

```ts
moveDown(node: WeaveElementInstance): void
```

This method moves down the node one position on the z-axis. This mean the node is further to the user as other nodes in front of it.

#### sendToBack

```ts
sendToBack(node: WeaveElementInstance | WeaveElementInstance[]): void
```

This method moves down the node to the back of the z-axis, being the further node from the user perspective.

#### bringToFront

```ts
bringToFront(node: WeaveElementInstance | WeaveElementInstance[]): void
```

This method brings up the node to the front of the z-axis, being the closest node from the user perspective.

### Arrange management

#### alignNodes

```ts
alignNodes(
  nodeIds: string[],
  options: {
    alignTo: WeaveAlignNodesToolActionAlignTo;
    reference?: WeaveArrangeReference;
    moveAs?: "each" | "block";
  }
): WeaveArrangeResult
```

Aligns nodes by id, without a selection, as [the align action](../actions/align-nodes-tool.md) does. With `moveAs: "block"` the box around the nodes is aligned and they move together, see [Move as a block](../../../main/build/actions/align-nodes-tool.md#move-as-a-block); the default is `"each"`. All moves are one undo step. It emits `onNodesArranged`, whose payload is the result plus `operation: 'align'`.

```ts
type WeaveArrangeResult = {
  moved: string[];
  skipped: {
    id: string;
    reason: "not-found" | "locked" | "hidden" | "fixed-type" | "held-by-user" | "not-resizable";
  }[];
  reason?:
    | "busy"
    | "invalid-reference"
    | "block-needs-reference"
    | "invalid-gap"
    | "invalid-size"
    | "no-dimension"
    | "no-layout"
    | "invalid-columns"
    | "invalid-order"
    | "not-enough-nodes"
    | "different-containers"
    | "not-in-frame"
    | "no-direction";
};
```

`reason` is set when nothing could be done. `fixed-type` means a connector, measure line or comment.

#### canAlignNodes

```ts
canAlignNodes(
  nodeIds: string[],
  options?: { reference?: WeaveArrangeReference; moveAs?: "each" | "block" }
): { ok: boolean; reason?: WeaveArrangeRefusal }
```

Whether `alignNodes` could move one of the nodes, without writing anything.

#### previewAlignNodes

```ts
previewAlignNodes(
  nodeIds: string[],
  options: {
    alignTo: WeaveAlignNodesToolActionAlignTo;
    reference?: WeaveArrangeReference;
    moveAs?: "each" | "block";
  }
): WeaveAlignPreview
```

What `alignNodes` would do with the same arguments. It does not change the document, adds no undo step and does not emit `onNodesArranged`. A document change still waiting for the next frame is drawn first, as `alignNodes` does, so `onStateChange` can be emitted during the call.

```ts
type WeaveAlignPreview = {
  moves: { id: string; from: Vector2d[]; to: Vector2d[] }[];
  targets: {
    type: "selection" | "frame" | "node" | "rect";
    nodeId?: string; // the frame or the chosen node
    frameId?: string; // across frames, the frame of this copy of the target
    corners: Vector2d[];
  }[];
  skipped: WeaveArrangeResult["skipped"];
  reason?: WeaveArrangeResult["reason"];
};
```

Each list of corners is in board coordinates, in the order top-left, top-right, bottom-right and bottom-left of the space the boxes are compared in: the board, or a frame, which may be rotated. `moves` and `targets` are empty when `reason` is set.

#### distributeNodes, canDistributeNodes, previewDistributeNodes

```ts
distributeNodes(nodeIds: string[], options: WeaveDistributeNodesOptions): WeaveArrangeResult
canDistributeNodes(
  nodeIds: string[],
  options?: { reference?: "selection" | "parent"; gap?: number }
): { ok: boolean; reason?: WeaveArrangeRefusal }
previewDistributeNodes(nodeIds: string[], options: WeaveDistributeNodesOptions): WeaveAlignPreview
```

The same as the align methods, for [distribute](../actions/distribute-nodes-tool.md). A `gap` is the exact distance between neighbors in what the `mode` makes equal, and is refused (`invalid-gap`) only when it is not a finite number. `onNodesArranged` is emitted with `operation: 'distribute'`. See [Distribute Nodes Tool](../../../main/build/actions/distribute-nodes-tool.md).

#### matchSizeNodes, canMatchSizeNodes, previewMatchSizeNodes

```ts
matchSizeNodes(nodeIds: string[], options: WeaveMatchSizeNodesOptions): WeaveArrangeResult
canMatchSizeNodes(
  nodeIds: string[],
  options?: { to?: WeaveMatchSizeTarget }
): { ok: boolean; reason?: WeaveArrangeRefusal }
previewMatchSizeNodes(nodeIds: string[], options: WeaveMatchSizeNodesOptions): WeaveAlignPreview
```

The same as the align methods, for [match size](../actions/match-size-nodes-tool.md). `moved` holds the ids of the resized nodes and `onNodesArranged` is emitted with `operation: 'match-size'`. See [Match Size Nodes Tool](../../../main/build/actions/match-size-nodes-tool.md).

#### arrangeNodes, canArrangeNodes, previewArrangeNodes

```ts
arrangeNodes(nodeIds: string[], options: WeaveArrangeNodesOptions): WeaveArrangeResult
canArrangeNodes(
  nodeIds: string[],
  options?: Partial<WeaveArrangeNodesOptions>
): { ok: boolean; reason?: WeaveArrangeRefusal }
previewArrangeNodes(nodeIds: string[], options: WeaveArrangeNodesOptions): WeaveAlignPreview
```

The same as the align methods, for [layouts](../actions/arrange-nodes-tool.md). `onNodesArranged` is emitted with `operation: 'arrange'`. See [Arrange Nodes Tool](../../../main/build/actions/arrange-nodes-tool.md).

### Group management

#### group

```ts
group(nodes: WeaveStateElement[]): void
```

This method groups the nodes defined in a single unit, now all transformations or selections are made to the whole group instead of the nodes that the group contains.

#### unGroup

```ts
unGroup(group: WeaveStateElement): void
```

This method un-groups the nodes defined in a group, this destroys the groups and now all nodes can be selected again. The nodes maintain their position, rotation and scale when the group is destroyed.

### Image management

#### flipImage

```ts
flipImage(node: Konva.Group, options: { axis: "horizontal" | "vertical" }): void
```

This method flips an image node on the given axis, `horizontal` toggles the `flipX` property of the node and `vertical` toggles `flipY`. Both axes are independent and composable, and calling it twice on the same axis restores the original orientation. Position, size, rotation and stacking order are not changed, and each call is a single undo / redo step.

It has no effect while the image is being cropped, and it needs the [WeaveImageNode](../nodes/image.md) registered, if not registered nothing is done. Equivalent to calling `flipImage` on the node handler, or `flipHorizontal` / `flipVertical` on the node instance.

### Targeting management

#### pointIntersectsContainerElement

```ts
pointIntersectsContainerElement(point?: Vector2d): Konva.Node | undefined
```

This method get the container element (i.e. a Frame) that intersect the provided point. If no point is provided the relative mouse position towards the Stage is used instead.

#### getMousePointer

```ts
getMousePointer(point?: Vector2d): {
  mousePoint: Vector2d;
  container: Layer | Group | undefined;
  measureContainer: Layer | Group | undefined;
}
```

This method get the mouse pointer position relative to the canvas and its container layer. Used normally when the user clicks on the canvas and we want to know the point clicked relative ti the canvas and not to the viewport.

#### getMousePointerRelativeToContainer

```ts
getMousePointerRelativeToContainer(container: Konva.Group | Konva.Layer): {
  mousePoint: {
      x: number;
      y: number;
  };
  container: Layer | Group;
}
```

This method get the mouse pointer position relative to a container layer. Used normally when the user clicks on a container (Layer, Frame) and we want to know the point clicked relative relative to that container.

#### selectNodesByKey

```ts
selectNodesByKey(nodesIds: string[]): void
```

This method set selected the nodes ids passed as parameter. Must have registered the [WeaveNodesSelectionPlugin](../plugins/nodes-selection.md), if not registered no selection is performed.

### Clone nodes

#### nodesToGroupSerialized

```ts
nodesToGroupSerialized(instancesToClone: Konva.Node[]): {
  serializedNodes: WeaveStateElement[];
  minPoint: Vector2d;
} | undefined
```

This method maps a Konva node instances list to its serialized form (the one used on the shared-state). Also returns the minimum point for all the nodes on the list.

#### cloneNodes

```ts
cloneNodes(
  instancesToClone: Konva.Node[],
  targetContainer: Konva.Layer | Konva.Group | undefined,
  onPoint: Vector2d
): void
```

This method clone the Konva nodes instances defined in the list to the target container defined on the point provided.

#### duplicateNode

```ts
duplicateNode(
  nodeId: string,
  options?: WeaveDuplicateNodeOptions
): string | undefined

type WeaveDuplicateNodeOptions = {
  offset?: { x: number; y: number };
  props?: Record<string, unknown>;
  select?: boolean;
};
```

Adds a copy of a node, in the same container and on top of it, as one undo step, and returns the id of the copy (or `undefined` when there is no such node). The copy gets new ids, also for its children, and is not locked.

- `offset` is the distance from the original, `{ x: 20, y: 20 }` by default.
- `props` changes properties of the copy. A property set to `undefined` is left out. `id`, `nodeType` and `children` cannot be changed.
- `select`, `true` by default, selects the copy once it is on the canvas.

```ts
// a copy of an adjusted image, without its adjustment history
instance.duplicateNode(nodeId, {
  props: {
    adjustments: undefined,
    originalImageId: undefined,
    originalImageURL: undefined,
  },
});
```

### Fonts management

#### getFonts

```ts
getFonts(): WeaveFont[]
```

This method return the Fonts available on the Weave instance.

### Export management

#### exportNodes

```ts
exportNodes(
  nodes: WeaveElementInstance[],
  boundingNodes: (nodes: Konva.Node[]) => Konva.Node[],
  options: WeaveExportNodeOptions,
  returnFormat?: WeaveExportReturnFormat
): Promise<HTMLImageElement | Blob | HTMLCanvasElement | string>
```

This method exports the specified nodes. You can define the exportation options and also define which nodes should be allowed on the bounding box calculations.

`returnFormat` selects what the promise resolves with: an image (the default), a blob, a canvas or a data URL. The promise rejects when the export fails, for example when the canvas cannot be read because it holds an image from another origin loaded without permission.

#### exportArea

```ts
exportArea(
    area: { x: number; y: number; width: number; height: number },
  options: WeaveExportNodeOptions,
  returnFormat?: WeaveExportReturnFormat
): Promise<HTMLImageElement | Blob | HTMLCanvasElement | string>
```

This method exports an area of the stage. The area is given in pixels of the stage container, so the result holds what is shown in that rectangle at the current zoom and pan, over the background color. You can also define the exportation options.

`returnFormat` and failures work as in `exportNodes`.

#### exportThumbnail

```ts
exportThumbnail(options?: {
  area?: { x: number; y: number; width: number; height: number } | "content";
  maxWidth?: number;
  maxHeight?: number;
  mimeType?: string;
  quality?: number;
  backgroundColor?: string;
  hideFrameTitles?: boolean;
  includeComments?: boolean;
  timeoutMs?: number;
}): Promise<{
  blob: Blob;
  width: number;
  height: number;
  incomplete: string[];
} | null>
```

Renders a small picture of the board, in the browser. It draws copies of the nodes of the main layer off screen, in small batches so the page stays responsive, with the downscaled bitmaps of the images. The result does not depend on the zoom or the position of the user, and the live stage is not touched.

- `area` is in document coordinates (those of the nodes), not screen ones. The default, `content`, fits every node.
- `maxWidth` (default `480`) and `maxHeight` limit the size. The picture is never upscaled.
- `mimeType` (default `image/png`), `quality` and `backgroundColor` (default `#ffffff`) set the format.
- Comments are left out unless `includeComments` is `true`.
- It waits for images that are still loading, up to `timeoutMs` (default `10000`). Then it resolves anyway, drawing their thumbnail or placeholder, and lists their ids in `incomplete`, as well as those that failed to load.
- It resolves `null` when there is nothing to draw.

```ts
instance.addEventListener("onDocumentSettled", async ({ local }) => {
  if (!local) {
    return;
  }
  const thumbnail = await instance.exportThumbnail({
    maxWidth: 480,
    mimeType: "image/webp",
    quality: 0.8,
  });
  if (thumbnail) {
    await saveThumbnail(thumbnail.blob);
  }
});
```

#### exportNodesServerSide

```ts
exportNodesServerSide(
  nodes: string[],
  boundingNodes: (nodes: Konva.Node[]) => Konva.Node[],
  options: WeaveExportNodesOptions
): Promise<{
    composites: { input: Buffer; left: number; top: number }[];
    width: number;
    height: number;
  }>
```

This method exports the specified nodes on server-side. `nodes` are the IDs of the nodes to export, an empty array exports all the nodes of the main layer. You receive the final image width and height, and also the final image segments, the function renders using N segments in order to avoid OOM from the canvas side. With this information you can use a tool like [sharp](https://sharp.pixelplumbing.com/api-composite/) to composite the final image, and probably, and probably:

- Zip it to send it to the client
- Save it on blob storage and deliver the download URL to the client.

#### exportAreaServerSide

```ts
exportAreaServerSide(
  area: { x: number; y: number; width: number; height: number },
  options: WeaveExportNodesOptions
): Promise<{
    composites: { input: Buffer; left: number; top: number }[];
    width: number;
    height: number;
  }>
```

This method exports the specified area on server-side. Take into account that the area is defined as stage coordinates. You receive the final image width and height, and also the final image segments, the function renders using N segments in order to avoid OOM from the canvas side. With this information you can use a tool like [sharp](https://sharp.pixelplumbing.com/api-composite/) to composite the final image, and probably:

- Zip it to send it to the client
- Save it on blob storage and deliver the download URL to the client.

### Lock / Unlock management

#### allNodesLocked

```ts
allNodesLocked(nodes: Konva.Node[]): boolean
```

This method return true if all nodes provided are not locked.

#### allNodesUnlocked

```ts
allNodesUnlocked(nodes: Konva.Node[]): boolean
```

This method return true if all nodes provided are locked.

#### lockNode

```ts
lockNode(node: Konva.Node): void
```

This method locks the provided node, lock means to set an attribute named `locked` to `true` and in that state, the node cannot be selected, dragged or transformed.

#### lockNodes

```ts
lockNodes(nodes: Konva.Node[]): void
```

This method locks the provided nodes, lock means to set an attribute named `locked` to `true` and in that state, the nodes cannot be selected, dragged or transformed.

#### unlockNode

```ts
unlockNode(node: Konva.Node): void
```

This method unlocks the provided node, unlock means to set an attribute named `locked` to `false` and in that state, the node can be selected, dragged or transformed.

#### unlockNodes

```ts
unlockNodes(nodes: Konva.Node[]): void
```

This method unlocks the provided nodes, unlock means to set an attribute named `locked` to `false` and in that state, the nodes can be selected, dragged or transformed.

### Visibility management

#### allNodesVisible

```ts
allNodesVisible(nodes: Konva.Node[]): boolean
```

This method return true if all nodes provided are visible.

#### allNodesHidden

```ts
allNodesHidden(nodes: Konva.Node[]): boolean
```

This method return true if all nodes provided are not visible.

#### hideNode

```ts
hideNode(node: Konva.Node): void
```

This method hides (makes it invisible) the provided node, hidden means to set an attribute named `visible` to `false` and in that state, the node is hidden (not visible) from the canvas.

#### hideNodes

```ts
hideNodes(nodes: Konva.Node[]): void
```

This method hides (makes them invisible) the provided nodes, hidden means to set an attribute named `visible` to `false` and in that state, nodes are hidden (not visible) from the canvas.

#### showNode

```ts
showNode(node: Konva.Node): void
```

This method shows (makes it visible) the provided node, show means to set an attribute named `visible` to `true` and in that state, the node is shown (visible) on the canvas.

#### showNodes

```ts
showNodes(nodes: Konva.Node[]): void
```

This method shows (makes them visible) the provided nodes, show means to set an attribute named `visible` to `true` and in that state, nodes are shown (visible) on the canvas.

### Async loading management

#### asyncElementsLoaded

```ts
asyncElementsLoaded(): boolean
```

This method return true if all defined async elements have the `loaded` state.

#### loadAsyncElement

```ts
loadAsyncElement(nodeId: string, type: string): void
```

This method defines the node defined by `nodeId` - the id of the element - and `type` - the node type - an async element to the `loading` state.

#### resolveAsyncElement

```ts
resolveAsyncElement(nodeId: string, type: string): void
```

This method defines the node defined by `nodeId` - the id of the element - and `type` - the node type - an async element to the `loaded` state.

### Hooks management

#### registerHook

```ts
registerHook<T>(hookName: string, hook: (params: T) => void): void
```

This method register a hook, the `hookName` has the format `phaseName:instanceName`, so when registering multiple hooks of the same `phaseName` we can distinguish them by `instanceName`. `hook` is the code to execute when the hook is called.

#### runPhaseHooks

```ts
runPhaseHooks<T>(
  phaseName: string,
  execution: (hook: (params: T) => void) => void
): void
```

This method runs the `execution` callback, the callback receives the instance `hook` function registered for the hooks defined by `phaseName:instanceName`.

#### getHook

```ts
getHook<T>(hookName: string): T | undefined
```

This method return a registered hook, the `hookName` has the format `phaseName:instanceName`. If the `hookName` is not registered Then it returns `undefined`.

#### unregisterHook

```ts
unregisterHook(hookName: string): void
```

This method un-registers a hook, the `hookName` has the format `phaseName:instanceName`. If no hook by `hookName` is found then no actions are performed.

### Mutex operations management

#### acquireMutexLock

```ts
async acquireMutexLock(
  { nodeIds, operation }: { nodeIds: string[]; operation: string },
  action: () => void | Promise<void>
): Promise<void>
```

This method is an utility that allows an user to perform a mutex set of actions defined by a function, automatically managing the call to `setMutexLock` before the defined function is called and calling `releaseMutexLock` after the function returns.

#### setMutexLock

```ts
setMutexLock<T>({
  nodeIds,
  operation,
  metadata,
}: {
  nodeIds: string[];
  operation: string;
  metadata?: T;
}): boolean
```

This method lock a set of nodes for a named operation for an undetermined time associated to an user. All other users cannot interact or use the defined nodes. Custom metadata can be passed for the lock operation. A user has a single lock of this kind: use `acquireNodesLock` to hold several.

If the lock is acquired then it returns `true` otherwise `false`.

The lock id is the user id.

#### releaseMutexLock

```ts
releaseMutexLock(): void
```

This method releases the lock taken with `setMutexLock` by the user that calls it, if any. Locks taken with `acquireNodesLock` stay.

#### acquireNodesLock

```ts
acquireNodesLock<T>(
  nodeIds: string[],
  options: { operation: string; metadata?: T }
): WeaveNodesLock | null

type WeaveNodesLock = { release: () => void };
```

Locks the nodes until `release()` is called on the returned lock. A user can hold any number of these locks, and releasing one never releases another. It returns `null`, and locks nothing, when any of the nodes is already locked.

```ts
const lock = instance.acquireNodesLock([nodeId], { operation: 'export' });
if (!lock) {
  return;
}

try {
  await exportImage();
} finally {
  lock.release();
}
```

Other users see these locks, which are not saved with the document. A client on an earlier version of the SDK sees only one lock of each user, so it can change nodes held by the others. A lock stops other users, not its owner: use `setNodesBusy` for that.

#### setNodesBusy

```ts
setNodesBusy<T>(
  nodeIds: string[],
  options: { operation: string; metadata?: T; keepSelected?: boolean }
): WeaveNodesLock | null
```

Marks nodes as busy until `release()` is called, typically while the app processes them. A busy node is locked for collaborators and, unlike a plain lock, for its owner too: it cannot be hovered, selected, moved, resized, rotated, cropped, flipped, aligned, erased or deleted from the canvas, and the context menu does not open on it. A frame or group that holds a busy node cannot be moved or deleted. A crop or drag in progress on those nodes ends.

`keepSelected: true` keeps an existing selection, without transformer handles, so panels and previews stay. Otherwise the nodes are deselected.

It returns `null`, and marks nothing, when any of the nodes is already locked: release your own lock on them first.

```ts
const busy = instance.setNodesBusy([nodeId], {
  operation: 'remove-background',
  keepSelected: true,
});
if (!busy) {
  return;
}

try {
  const url = await removeBackground();
  instance.updateNode(nodeWith(url));
} finally {
  busy.release();
}
```

The API still changes busy nodes: check `isNodeBusy` before doing so from your own toolbar or layers list. Undo and redo are not blocked either. Busy state is not saved with the document and is dropped when the user disconnects. A client on an earlier version of the SDK treats it as a plain lock.

#### isNodeBusy

```ts
isNodeBusy(nodeId: string): boolean
getBusyNodeIds(): string[]
```

`isNodeBusy` tells whether a node, or a container of it, is busy for any user. Listen to `onNodesBusyChange`, which carries `nodeIds` and `busy`, to enable or disable your own controls:

```ts
instance.addEventListener('onNodesBusyChange', ({ nodeIds, busy }) => {
  updateToolbar(nodeIds, busy);
});
```

#### getLockDetails

```ts
getLockDetails<T>(lockId: string): WeaveUserMutexLock<T> | undefined
```

This method returns the lock details if the lock specified exists. When the user holds several locks, it returns the `setMutexLock` one, or else the oldest.

#### getNodeMutexLock

```ts
getNodeMutexLock<T>(nodeId: string): WeaveNodeMutexLock<T> | undefined
```

Internally Weave.js also manages a model of the nodes locked, this method returns the lock details of a particular node.

## Events provided

### onUserChange

```ts
export const WEAVE_NODE_CHANGE_TYPE = {
  ['CREATE']: 'create',
  ['UPDATE']: 'update',
  ['DELETE']: 'delete',
} as const;

export type WeaveNodeChangeTypeKeys = keyof typeof WEAVE_NODE_CHANGE_TYPE;
export type WeaveNodeChangeType =
  (typeof WEAVE_NODE_CHANGE_TYPE)[WeaveNodeChangeTypeKeys];

instance.addEventListener('onUserChange', (e: {
  user: WeaveUser;
  changeType: WeaveNodeChangeType;
  node: WeaveStateElement;
  parent: WeaveStateElement;
}) => void);
```

The `onUserChange` event is triggered each time the user of the Weave.js instance adds, modifies or removes a node from the room.

## TypeScript types

```ts
export type WeaveFont = {
  id: string;
  name: string;
  offsetY?: number;
  supportedStyles?: WeaveFontStyle[];
};

export type WeaveFontFace = FontFaceDescriptors & {
  source: string | BufferSource;
};

export type WeaveFontFamily = {
  family: string;
  fontFaces: WeaveFontFace[];
  offset: { x: number; y: number };
  supportedStyles: WeaveFontStyle[];
};

export type WeaveFontsPreloadFunction = (
  loadFontsFamilies: (fontFamilies: WeaveFontFamily[]) => Promise<WeaveFont[]>
) => Promise<WeaveFont[]>;

export type WeaveElementInstance = Konva.Layer | Konva.Group | Konva.Shape;

export declare type WeaveElementAttributes = {
  [key: string]: any;
  id?: string;
  nodeType?: string;
  children?: WeaveStateElement[];
};

export declare type WeaveStateElement = {
  key: string;
  type: string;
  props: WeaveElementAttributes;
};

export type WeaveState = {
  weave:
    | {
        key: "stage";
        type: "stage";
        props: {
          [key: string]: unknown;
          id: "stage";
          children: WeaveStateElement[];
        };
      }
    | Record<string, WeaveStateElement>;
};

export declare type WeaveAwarenessChange<K extends string, T> = {
  [key in K]: T;
};

export declare interface WeaveStoreBase {
  connect(): void;
  disconnect(): void;
  onAwarenessChange<K extends string, T>(
    callback: (changes: WeaveAwarenessChange<K, T>[]) => void,
  ): void;
  setAwarenessInfo(field: string, value: unknown): void;
}

export declare interface WeaveNodeBase {
  getNodeType(): string;
  create(id: string, props: WeaveElementAttributes): WeaveStateElement;
  onAdd?(nodeInstance: WeaveElementInstance): void;
  onRender(props: WeaveElementAttributes): WeaveElementInstance;
  onUpdate(
    instance: WeaveElementInstance,
    nextProps: WeaveElementAttributes
  ): void;
  onDestroy(instance: WeaveElementInstance): void;
  serialize(instance: WeaveElementInstance): WeaveStateElement;
  setupDefaultNodeAugmentation(node: Konva.Node): void;
  setupDefaultNodeEvents(
    node: Konva.Node,
    { performScaleReset }: { performScaleReset: boolean }
  ): void;
  isNodeSelected(ele: Konva.Node): boolean;
  lock(instance: Konva.Node): void;
  unlock(instance: Konva.Node): void;
  isLocked(instance: Konva.Node): boolean;
  isSelecting(): boolean;
  isPasting(): boolean;
  getIsAsync(): boolean;
}

export declare interface WeaveActionBase {
  onInit?(): void;
  getName(): string;
  hasAliases(): boolean;
  getAliases(): string[];
  trigger(cancelAction: () => void, params?: unknown): unknown;
  onPropsChange?(): void;
  cleanup?(): void;
}

export declare interface WeavePluginBase {
  onInit?(): void;
  onRender?(): void;
  enable(): void;
  disable(): void;
  isEnabled(): boolean;
}

export type WeaveUndoRedoChange = {
  canRedo: boolean;
  canUndo: boolean;
  redoStackLength: number;
  undoStackLength: number;
};

export type WeaveLoggerConfig = {
  disabled?: boolean;
  level?: "debug" | "info" | "warn" | "error";
};

export declare type WeaveConfig = {
  store: WeaveStoreBase;
  nodes?: WeaveNodeBase[];
  actions?: WeaveActionBase[];
  plugins?: WeavePluginBase[];
  fonts?: WeaveFont[] | WeaveFontsPreloadFunction;
  callbacks?: WeaveCallbacks;
  logger?: WeaveLoggerConfig;
};
```
