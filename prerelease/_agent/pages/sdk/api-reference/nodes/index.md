# Nodes

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/nodes/

## Introduction

Nodes are the core visual elements in Weave.js, they represent everything you see and interact with on the canvas. From simple shapes like rectangles and lines, to text, images, and complex containers like frames, Nodes are the building blocks of your collaborative interface.

Each Node is based on Konva.js primitives and enhanced with interactive behavior, styling, and real-time sync capabilities. Nodes can be selected, moved, edited, grouped, and extended, making them flexible enough to power everything from diagram tools to whiteboards and custom UIs.

In short, if it shows up on the canvas in Weave.js, it’s probably a Node.

## Available nodes

Weave.js team maintain a set of **base nodes**, think of them as the minimal nodes to build visual collaborative applications. This are the nodes:

Base

[WeaveNode](node.md)

The WeaveNode node is the abstract class that defines the blueprint of a node in Weave.js.

Structure

[WeaveLayerNode](layer.md)

The WeaveLayerNode node is a logical container within the Stage. It allows you to separate visual elements, for example: background grids, interactive elements, or UI overlays, into distinct rendering layers.

Structure

[WeaveStageNode](stage.md)

The WeaveStageNode node is the root canvas container in Weave.js. It serves as the entry point for rendering all other visual or layout Nodes and manages the overall coordinate system.

Collaboration

[WeaveCommentNode](comment.md)

The WeaveCommentNode node is a simple customizable shape used to point where comments were added to the stage by users. Also provides interactivity in order to render headless overlays to create or view / manage already created comments.

Grouping

[WeaveFrameNode](frame.md)

The WeaveFrameNode node is a container-like visual element used to group and organize other nodes within a pre-defined boundary. It functions as a structured layout region, often used to represent panels, sections, or modular components on the canvas.

Grouping

[WeaveGroupNode](group.md)

The WeaveGroupNode node is a container for organizing multiple nodes into a single, movable and transformable unit. It allows you to nest shapes or other groups together, enabling you to apply transformations like positioning, scaling, rotation,or selection as one unified object.

Drawing

[WeaveConnectorNode](connector.md)

The WeaveConnectorNode node is a complex node that display a sticky line between two nodes predefined anchor points.

Drawing

[WeaveEllipseNode](ellipse.md)

The WeaveEllipseNode node is a simple, versatile primitive shape used to render ellipses elements on the canvas. It supports customizable properties such as position, axis radius, fill color, stroke and more.

Drawing

[WeaveImageNode](image.md)

The WeaveImageNode node allows you to render images directly onto the canvas. It supports properties like position, scale, opacity, and filters.

Drawing

[WeaveRectangleNode](rectangle.md)

The WeaveRectangleNode node is a simple, versatile primitive shape used to render rectangular elements on the canvas. It supports customizable properties such as position, size, fill color, stroke, corner radius and more.

Drawing

[WeavePolygonNode](polygon.md)

The WeavePolygonNode node renders a polygon shape on the canvas using explicit vertex points and a preset definition. It supports fill color, stroke, and an optional inline text label.

Drawing

[WeaveStarNode](star.md)

The WeaveStarNode node is a simple, versatile primitive shape used to render star elements on the canvas. It supports customizable properties such as position, inner and outer radius, fill color, stroke and more.

Drawing

[WeaveStickyNoteNode](sticky-note.md)

The WeaveStickyNoteNode node renders an interactive sticky note primitive with a dog-ear folded corner, pastel color palette, optional author attribution, and an inline editable label.

new

Drawing

[WeaveStrokeNode](stroke.md)

The WeaveStrokeNode node represents the recommended way to render free-hand lines on the canvas. It supports features like stroke color, width, dash patterns.

Drawing

[WeaveStrokeSingleNode](stroke-single.md)

The WeaveStrokeSingleNode node represents the recommended way to render single-stroke lines on the canvas. It supports features like stroke color, width, dash patterns and you can define also the line tips as: arrow, circle or square.

Drawing

[WeaveTextNode](text.md)

The WeaveTextNode node is used to display editable or static text on the canvas. It supports rich styling options including font size, family, color, alignment, and line height.

Drawing

[WeaveTextV2Node](text-v2.md)

The WeaveTextV2Node node is a drop-in replacement for WeaveTextNode with editing drawn natively on the canvas: caret and selection, select-all on edit, session undo and an outline of the text box.

new

Drawing

[WeaveVideoNode](video.md)

The WeaveVideoNode node allows you to render and play videos directly onto the canvas.

Drawing

[WeaveArrowNode](arrow.md)

The WeaveArrowNode node is a simple, versatile primitive shape used to render arrow elements on the canvas. It supports customizable properties such as position, several segments, fill color, stroke and more.

deprecated

Drawing

[WeaveLineNode](line.md)

The WeaveLineNode node represents a customizable straight or curved line on the canvas. It supports features like multiple points, stroke color, width, dash patterns, and smoothing options.

deprecated

Drawing

[WeaveRegularPolygonNode](regular-polygon.md)

The WeaveRegularPolygonNode node is a simple, versatile primitive shape used to render regular polygons elements on the canvas. It supports customizable properties such as position, radius, sides, fill color, stroke and more.

deprecated

Support

[WeaveMeasureNode](measure.md)

The WeaveMeasureNode node is a complex node that display the distance between two points in the canvas. It needs a reference measure, a measure unit, and a reference distance from the canvas to calculate the scale and set the measures correctly.
