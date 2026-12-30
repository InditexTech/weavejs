# node-layouts Specification

## Purpose
Defines how arranging nodes places them in a layout: which nodes move, where they end up, in what order, what is written and how it can be previewed.

## Requirements

### Requirement: Grid with columns
The system SHALL place the nodes that may move in rows of `columns` nodes, filled from left to right and top to bottom. Each column SHALL be as wide as its widest node and each row as tall as its tallest, with `gap` between them, and each node SHALL sit at the top-left of its cell. Without `columns` or `maxWidth` the number of columns SHALL be the square root of the number of nodes, rounded up. Sizes SHALL NOT change.

#### Scenario: Automatic columns
- **WHEN** eleven nodes are arranged in a grid
- **THEN** they form rows of four, four and three with aligned columns

#### Scenario: One row
- **WHEN** `columns` is the number of nodes
- **THEN** they form one row with `gap` between neighbours

#### Scenario: Columns that are not a positive whole number
- **WHEN** `columns` is 0 or 1.5, or is given together with `maxWidth`
- **THEN** nothing moves and the reason is `invalid-columns`

### Requirement: Wrapped rows
With `maxWidth`, the system SHALL place nodes one after another with `gap` between them and start a new row, below the tallest node of the row, when the next node would pass that width. A node wider than `maxWidth` SHALL have its own row. A `maxWidth` that is not a positive number SHALL move nothing, with the reason `invalid-size`.

#### Scenario: Wrap
- **WHEN** nodes are arranged with a `maxWidth` that fits three of them
- **THEN** every row has at most three and none passes the width

### Requirement: Gap
`gap` SHALL be 20 by default and apply between columns and between rows. A gap that is negative or not a finite number SHALL move nothing, with the reason `invalid-gap`.

#### Scenario: No gap
- **WHEN** a gap of 0 is given
- **THEN** neighbouring cells touch

### Requirement: Order of the nodes
By default nodes SHALL fill the layout in their current reading order: rows from top to bottom and, in a row, from left to right. A row SHALL be built from the topmost node not yet in one, taking the others from the top: a node joins when it shares more than half of the height of the shorter one with the average top and height of the nodes already in the row. With `order: 'given'` the order of the given nodes SHALL be kept. Arranging arranged nodes again with the same options SHALL move nothing.

#### Scenario: Uneven rows
- **WHEN** nodes placed by hand in two uneven rows are arranged
- **THEN** those of the upper row come first, from left to right

#### Scenario: Given order
- **WHEN** ids are arranged with `order: 'given'`
- **THEN** the first id is in the first cell, whatever its position was

#### Scenario: Twice
- **WHEN** the same arrange is run twice
- **THEN** the second one moves nothing and adds no undo step

### Requirement: Where the layout goes
With the reference `'selection'`, the default, the layout SHALL start at the top-left corner of the box around the nodes that may move. With `'parent'` it SHALL start one gap inside the top-left corner of the frame and, without `columns` or `maxWidth`, wrap one gap before its right side. The frame SHALL NOT be resized, and nodes MAY end up outside it. With a node that is not directly inside a frame, nothing SHALL move, with the reason `not-in-frame`.

#### Scenario: In a frame
- **WHEN** the nodes of a frame are arranged with `'parent'`
- **THEN** they wrap inside the frame's width and the frame keeps its size

### Requirement: Containers
Layouts SHALL use the axes of the container of the nodes. Nodes each directly inside a frame, in two or more frames, SHALL be arranged frame by frame. Otherwise the nodes that may move MUST share one container, or nothing SHALL move, with the reason `different-containers`.

#### Scenario: Two frames
- **WHEN** nodes of two frames are arranged
- **THEN** each frame gets its own grid

### Requirement: Which nodes move and undo
A layout SHALL skip nodes, treat frames and groups and refuse busy selections as align does, and skipped nodes SHALL NOT count. It SHALL need two nodes that may move, or one with `'parent'`; with `'selection'` a frame left with one node SHALL stay as it is. One arrange SHALL be one undo step that writes only positions.

#### Scenario: Locked node
- **WHEN** one of the selected nodes is locked
- **THEN** it stays, takes no cell and is reported as skipped

#### Scenario: Undo
- **WHEN** the user arranges and undoes once
- **THEN** all nodes return to their previous positions

### Requirement: Arrange by action and by id
The system SHALL offer the action `arrangeNodesTool` for the selection and the methods `arrangeNodes`, `canArrangeNodes` and `previewArrangeNodes` for node ids, with the results shaped as the align ones, and SHALL emit `onNodesArranged` with `operation: 'arrange'` once per arrange. A missing or unknown layout, order or reference SHALL move nothing and SHALL NOT throw.

#### Scenario: Preview
- **WHEN** nodes are previewed and then arranged with the same options
- **THEN** the same nodes move, from and to the previewed boxes

#### Scenario: Server-side
- **WHEN** `arrangeNodes` is called on an instance without a selection plugin
- **THEN** the nodes are arranged

### Requirement: Added images line up in columns
Images added several at a time SHALL be placed from the chosen point in a grid of the configured number of columns, each column as wide as its widest image and each row as tall as its tallest, with the configured padding between them.

#### Scenario: Mixed sizes
- **WHEN** images of different widths are added with two columns
- **THEN** the images of each column share their left side

### Requirement: Exported geometry
The system SHALL export functions that compute enclosing boxes, align, distribute and grid positions and reading order from plain boxes, without a Weave instance.

#### Scenario: Server
- **WHEN** a server calls them with boxes
- **THEN** it gets the positions the actions would use

### Requirement: Masonry
With the layout `'masonry'`, the system SHALL give the nodes one width, `columnWidth` or their median width, keeping their proportions, and put each one in the shortest of the columns, filled in reading order. Arranging again SHALL move nothing.

#### Scenario: Shortest column
- **WHEN** nodes of different heights are arranged in two columns
- **THEN** each one goes below the column that is shortest

### Requirement: Justified rows
With the layout `'justified'`, the system SHALL place the nodes in rows of one height each that fill `maxWidth`, by default the width of the box around them, near `rowHeight`, by default their median height, keeping proportions and without stretching the last row. Arranging again SHALL move nothing.

#### Scenario: Filled row
- **WHEN** nodes are arranged in justified rows
- **THEN** every row but the last has the given width

### Requirement: Layouts that resize
Masonry and justified rows SHALL resize only nodes match size can resize, except frames; others SHALL be reported as skipped with `not-resizable`. With `'parent'` they SHALL fit the width of the frame, one gap in.

#### Scenario: Frame selected
- **WHEN** a frame and two images are arranged in masonry
- **THEN** the images are arranged and the frame is reported as skipped
