# Nodes

Source: https://inditextech.github.io/weavejs/prerelease/main/build/nodes/

## Introduction

Nodes are the core visual elements in Weave.js, they represent everything you see and interact with on the canvas. From simple shapes like rectangles and lines, to text, images, and complex containers like frames, Nodes are the building blocks of your collaborative interface.

Each Node is based on Konva.js primitives and enhanced with interactive behavior, styling, and real-time sync capabilities. Nodes can be selected, moved, edited, grouped, and extended, making them flexible enough to power everything from diagram tools to whiteboards and custom UIs.

In short, if it shows up on the canvas in Weave.js, it’s probably a Node.

## Available nodes

Weave.js team maintain a set of **base nodes**, think of them as the minimal nodes to build visual collaborative applications. This are the nodes:

Structure

[Layer](layer.md)

The Layer node is a logical container within the Stage. It allows you to separate visual elements, for example: background grids, interactive elements, or UI overlays, into distinct rendering layers.

Structure

[Stage](stage.md)

The Stage node is the root canvas container in Weave.js. It serves as the entry point for rendering all other visual or layout Nodes and manages the overall coordinate system.

Collaboration

[Comment](comment.md)

The Comment node provides a way to provide feedback and let know users where on the stage a comment has been added to the room. Also provides a mechanism to render an overlay to manage the comment and the comment replies or actions.

Grouping

[Frame](frame.md)

The Frame node is a container-like visual element used to group and organize other nodes within a pre-defined boundary. It functions as a structured layout region, often used to represent panels, sections, or modular components on the canvas.

Grouping

[Group](group.md)

The Group node is a container for organizing multiple nodes into a single, movable and transformable unit. It allows you to nest shapes or other groups together, enabling you to apply transformations like positioning, scaling, rotation,or selection as one unified object.

Drawing

[Connector](connector.md)

The Connector node is complex node that draw a line between two nodes anchor points, when the any one of the nodes move, the line is updated, mainly being always sticked to the node anchor point.

Drawing

[Ellipse](ellipse.md)

The Ellipse node is a simple, versatile primitive shape used to render ellipses (or circles) elements on the canvas. It supports customizable properties such as position, axis radius, fill color, stroke and more.

Drawing

[Image](image.md)

The Image Node allows you to render images directly onto the canvas. It supports properties like position, scale, opacity, and filters.

Drawing

[Rectangle](rectangle.md)

The Rectangle node is a simple, versatile primitive shape used to render rectangular elements on the canvas. It supports customizable properties such as position, size, fill color, stroke, corner radius and more.

Drawing

[Polygon](polygon.md)

The Polygon node is a versatile primitive shape used to render polygon elements on the canvas using a preset shape. It supports customizable properties such as position, fill color, stroke, and an optional inline text label.

Drawing

[Sticky Note](sticky-note.md)

The Sticky Note node renders a paper-like note with a dog-ear folded corner, curated pastel colors, optional author attribution, and an inline editable label.

new

Drawing

[Stroke](stroke.md)

The Stroke node represents a customizable free line on the canvas. It supports features like stroke color, width and dash patterns.

Drawing

[Stroke Single](stroke-single.md)

The Stroke node represents a customizable single-segment line on the canvas. It supports features like stroke color, width, dash patterns, and the possibility to define the line tips format: arrow, circle and square.

Drawing

[Text](text.md)

The Text node is used to display editable or static text on the canvas. It supports rich styling options including font size, family, color, alignment, and line height.

Drawing

[Text (native editing)](text-v2.md)

A drop-in replacement for the Text node with editing drawn natively on the canvas: caret and selection, select-all on edit, session undo and an outline of the text box.

new

Drawing

[Star](star.md)

The Star node is a simple, versatile primitive shape used to render star elements on the canvas. It supports customizable properties such as position, inner and outer radius, fill color, stroke and more.

Drawing

[Video](video.md)

The Video Node allows you to render and play videos directly onto the canvas.

Drawing

[Arrow](star.md)

The Arrow node is a simple, versatile primitive shape used to render arrow elements on the canvas. It supports customizable properties such as position, several segments, fill color, stroke and more.

deprecated

Drawing

[Line](line.md)

The Line node represents a customizable straight or curved line on the canvas. It supports features like multiple points, stroke color, width, dash patterns, and smoothing options.

deprecated

Drawing

[Regular Polygon](regular-polygon.md)

The Regular Polygon node is a simple, versatile primitive shape used to render regular polygons elements on the canvas. It supports customizable properties such as position, radius, sides, fill color, stroke and more.

deprecated

Support

[Measure](measure.md)

The Measure node is complex node that display the distance between two points in the canvas. It needs a reference measure, a measure unit, and a reference distance from the canvas to calculate the scale and set the measures correctly.

## Custom Nodes

Developers can also build their own **custom nodes**, empowering this way their applications with new visual nodes with behavior closer to the needs of their applications.

For this we provide an extension mechanism that allows to define your own nodes and use them on your application.

### WeaveNode class

In Weave.js a Node is a class that extends the [WeaveNode](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/nodes/node.ts) abstract class, and implements a set of methods that define the Node behavior.

> **Note**
> Access the Weave instance
>
> You can access Weave.js main instance via `this.instance`.

To create a custom node, create a class that extends the [WeaveNode](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/nodes/node.ts) abstract class, and implement the following attributes and methods:

#### nodeType

All nodes must define a property:

```ts
nodeType: string;
```

Which defines the node identity. The `nodeType` attribute must be unique among other nodes.

#### create

```ts
create(key: string, props: WeaveElementAttributes): WeaveStateElement
```

The `create` method receives:

- `key`: is the identifier of the node on the rendering tree - and is unique.
- `props`: the properties of the node.

It should return a JSON representation of the node.

> **Note**
> Check the base implementation
>
> Most times this method is not needed to extend as the implementation on the base class, covers most use cases.

#### onRender

```ts
onRender(props: WeaveElementAttributes): WeaveElementInstance
```

The `onRender` method is the one responsible for rendering the node on the canvas, It’s a good place to initialize the nodes, events, etc.

#### onUpdate

```ts
onUpdate(
  instance: WeaveElementInstance,
  nextProps: WeaveElementAttributes
): void
```

The `onUpdate` method is called anytime that the nodes needs to update on the canvas, it receives the actual canvas instance (Konva element) of the node and the new props.

#### onDestroy

```ts
onDestroy(nodeInstance: WeaveElementInstance): void
```

The `onDestroy` method is called when the canvas instance needs to be disposed.

#### serialize

```ts
serialize(instance: WeaveElementInstance): WeaveStateElement
```

The `serialize` method transform a canvas instance (Konva element) into its JSON representation so it can be sent over the wire for sync with other peers or to persist the model server-side.

#### initialize

```ts
initialize?(): void
```

The `initialize` method is optional, and is called each time the Weave instance is reset, for example when switching rooms. It’s a good place to reset the node internal state. Create the Konva elements in `onRender`.

### Konva.Node Augmentation

Our [WeaveNode](../../../sdk/api-reference/nodes/node.md) base class extend the `Konva.Node` class to define several functions:

#### getTransformerProperties

```ts
getTransformerProperties(): WeaveNodeTransformerProperties
```

This function allows you to override how when node is selected it can: rotate, resize and if is resizable which anchors for resizing will be available.

By default, all nodes can rotate, resize and the default anchors are:

```ts
const DEFAULT_ANCHORS_ENABLED: string[] = [
  "top-left",
  "top-center",
  "top-right",
  "middle-right",
  "middle-left",
  "bottom-left",
  "bottom-center",
  "bottom-right",
];
```

#### movedToContainer

```ts
movedToContainer(): void
```

Function that is called when the node changes from one container to another.

#### updatePosition

```ts
updatePosition(): void
```

Function that is called when a node updates its position, its useful when trying to move Nodes my its children and not its parents, check how the [Frame](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/nodes/frame/frame.ts) node is coded and look for how it uses the `updatePosition` callback.
