# Actions

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/actions/

## Introduction

Actions are the core mechanism for handling user-driven changes in Weave.js. Whether you’re adding a node, moving elements, updating properties, or triggering a custom behavior, Actions provide a structured, trackable way to apply changes to the shared state.

Actions help keep your application logic clean and consistent, and collaborative. In Weave.js, if something meaningful happens—it’s probably through an Action.

Weave.js includes a set of built-in Actions, but you can also create your own to tailor functionality to your specific application needs.

## Available actions

Weave.js team maintain a set of **actions**, think of them as how the users interact with the canvas to build visual collaborative applications. This are the actions:

Base

[WeaveAction](action.md)

The WeaveAction node is the abstract class that defines the blueprint of a action in Weave.js.

Collaboration

[WeaveCommentToolAction](comment-tool.md)

Enables users to directly comment and give feedback on the stage.

UX

[WeaveEraserToolAction](eraser-tool.md)

Allows users to erase (delete) elements of the canvas. When enabled the user can click on an element and it will be erased.

UX

[WeaveStrokeEraserToolAction](stroke-eraser-tool.md)

Allows users to erase part of a stroke. When enabled the user drags a circle or a square over a stroke and the area under it is removed, leaving the rest of the stroke exactly as it was drawn.

UX

[WeaveMoveToolAction](move-tool.md)

Allows users to enable/disable the panning of canvas. When enabled the user can pan the canvas at its will.

UX

[WeaveSelectionToolAction](selection-tool.md)

Allows users to enable/disable the selection mode of the canvas. When enabled the users can select nodes, move then, resize them, etc.

Layout

[WeaveAlignNodesToolAction](align-nodes-tool.md)

Allows users to align selected nodes.

Layout

[WeaveDistributeNodesToolAction](distribute-nodes-tool.md)

Spaces the selected nodes evenly or by an exact amount.

Layout

[WeaveMatchSizeNodesToolAction](match-size-nodes-tool.md)

Gives the selected nodes the same width, height or both.

Layout

[WeaveArrangeNodesToolAction](arrange-nodes-tool.md)

Places the selected nodes in a grid or in wrapped rows.

Nodes

[WeaveBrushToolAction](brush-tool.md)

Enables users to paint freeform strokes on the canvas, similar to a digital brush.

Nodes

[WeaveConnectorToolAction](connector-tool.md)

Enables users to add new connector nodes to the canvas by clicking or touching on nodes pre-defined anchors.

Nodes

[WeaveEllipseToolAction](ellipse-tool.md)

Enables users to create new ellipses nodes on the canvas.

Nodes

[WeaveImageToolAction](image-tool.md)

Enables users to add and image to the canvas by selecting a file, drag & drop from your application, drag & drop external file or when copying from an external source.

Nodes

[WeaveImagesToolAction](images-tool.md)

Enables users to add multiple images to the canvas by selecting files, drag & drop files from your application, or drag & drop external files.

Nodes

[WeaveRectangleToolAction](rectangle-tool.md)

Enables users to create new rectangle nodes on the canvas.

Nodes

[WeavePolygonToolAction](polygon-tool.md)

Enables users to place a polygon node on the canvas using a preset shape (triangle, diamond, pentagon, hexagon, octagon or decagon).

Nodes

[WeaveStarToolAction](star-tool.md)

Enables users to add new star nodes to the canvas by clicking or touching on it.

Nodes

[WeaveStickyNoteToolAction](sticky-note-tool.md)

Enables users to create new sticky note nodes on the canvas by clicking or dragging.

new

Nodes

[WeaveStrokeToolAction](stroke-tool.md)

Enables users to create a single-stroke line on the canvas.

Nodes

[WeaveTextToolAction](text-tool.md)

Enables users to add new text nodes to the canvas by clicking or touching on it.

Nodes

[WeaveVideoToolAction](video-tool.md)

Enables users to add videos to the canvas by selecting a file.

Nodes

[WeaveArrowToolAction (deprecated)](arrow-tool.md)

Enables users to add new arrow nodes to the canvas by clicking or touching on it.

deprecated

Nodes

[WeaveLineToolAction (deprecated)](line-tool.md)

Enables users to create a single-stroke line on the canvas.

deprecated

Nodes

[WeavePenToolAction (deprecated)](pen-tool.md)

Enables users to create continuos lines on the canvas with N segments on the canvas.

deprecated

Nodes

[WeaveRegularPolygonToolAction (deprecated)](regular-polygon-tool.md)

Enables users to create new regular polygons nodes on the canvas.

deprecated

Support

[WeaveMeasureToolAction](measure-tool.md)

Enables users to add new measure nodes to the canvas by clicking or touching on it.

Grouping

[WeaveFrameToolAction](frame-tool.md)

Enables users to create frame nodes by clicking on the canvas.

Zooming

[WeaveFitToScreenToolAction](fit-to-screen-tool.md)

Automatically adjusts the zoom and position of the canvas to ensure all visible nodes fit neatly within the viewport.

Zooming

[WeaveFitToSelectionToolAction](fit-to-selection-tool.md)

Automatically adjusts the zoom and position of the canvas to ensure all selected nodes fit neatly within the viewport.

Zooming

[WeaveZoomInToolAction](zoom-in-tool.md)

Enables users to incrementally zoom into the canvas, providing a more detailed view of content.

Zooming

[WeaveZoomOutToolAction](zoom-out-tool.md)

Enables users to incrementally zoom out the canvas, providing a more general view of content.

Export

[WeaveExportNodeToolAction](export-nodes-tool.md)

Automatically adjusts the zoom and position of the canvas to ensure all selected nodes fit neatly within the viewport, and then proceeds to export the viewport as an image.

Export

[WeaveExportStageToolAction](export-stage-tool.md)

Automatically adjusts the zoom and position of the canvas to ensure all visible nodes fit neatly within the viewport, and then proceeds to export the viewport as an image.
