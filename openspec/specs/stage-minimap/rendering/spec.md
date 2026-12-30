# stage-minimap/rendering Specification

## Purpose
Shows a small picture of the board with an outline of the visible area, without slowing down the board as it grows.

## Requirements

### Requirement: Map content
The minimap SHALL show the visible board content of the main layer, and MUST NOT show the grid, selection handles, comments, remote pointers, snapping guides or temporary shapes of tools.

#### Scenario: Only board content
- **WHEN** the board has nodes, a selection, a visible grid and a remote pointer
- **THEN** the map shows only the nodes

#### Scenario: Semi-transparent shape out of view
- **WHEN** a filled and stroked shape with partial opacity or a shadow is left of or above the visible area
- **THEN** the map shows it

#### Scenario: Board emptied
- **WHEN** every node is deleted
- **THEN** the map shows no content and keeps the outline

#### Scenario: Zoom-independent content
- **WHEN** the map is refreshed at two different zoom levels without other changes
- **THEN** the content looks the same

### Requirement: Map size
The map SHALL have the configured width and be sharp at the device pixel ratio. With a configured height it SHALL be exactly that width and height whatever the shape of the stage. Without one it SHALL have the aspect ratio of the stage and follow its size. Content and outline SHALL be fitted inside the map, centred and never stretched.

#### Scenario: Stage resized
- **WHEN** no height is set and the stage changes size
- **THEN** the map takes the new aspect ratio and the outline matches the new visible area

#### Scenario: Fixed height
- **WHEN** a height is set and the stage changes size
- **THEN** the map keeps its width and height

#### Scenario: Container detached and moved
- **WHEN** the container is not in the document when the map is created, and is moved between parents later
- **THEN** the map shows the board and navigation works

### Requirement: Changing the size
`setSize(width, height?)` SHALL resize the map and redraw it at once. Without a height the map SHALL follow the stage ratio again. A width or height that is not finite and positive SHALL make the call do nothing.

#### Scenario: Before the map exists
- **WHEN** `setSize` is called before the map is created
- **THEN** the map is created with that size

#### Scenario: While disabled
- **WHEN** `setSize` is called while the plugin is disabled
- **THEN** the map stays hidden and is shown with the new size once enabled

### Requirement: Drawing cost and side effects
Refreshing the map MUST NOT allocate canvases that grow with the board size, redraw the live board, or hide live layers.

#### Scenario: Very large board
- **WHEN** the board is 30000x20000 and the map is refreshed
- **THEN** the map shows the board and every live layer stays visible

### Requirement: Refresh timing
The map SHALL refresh after board content changes or finishes loading, only while the board is not being panned, zoomed or dragged and no pointer is held down on it, and at most once every 500 ms.

#### Scenario: Change during a gesture
- **WHEN** a collaborator edits the board while the user is drawing a stroke
- **THEN** the map refreshes after the pointer is released

#### Scenario: Image finishes loading
- **WHEN** an image finishes loading and nothing else changes
- **THEN** the map shows it

#### Scenario: View moved
- **WHEN** the user only pans or zooms
- **THEN** the outline follows and the picture is not redrawn

### Requirement: Outline alignment
The map SHALL cover both the board content and the visible area, placing the picture and the outline with the same transform, and `fitToContentPadding` SHALL be the empty margin inside the map in map pixels.

#### Scenario: Padding configured
- **WHEN** `fitToContentPadding` is greater than 0 and the view edge is on a content edge
- **THEN** the outline edge is on the same edge of the picture

#### Scenario: View far from the content
- **WHEN** the view is far from all content
- **THEN** the map shows both the content and the whole outline

#### Scenario: Zoomed out
- **WHEN** the visible area is larger than the content
- **THEN** the whole outline is inside the map

### Requirement: Lifecycle
The minimap SHALL appear once the board is rendered and its container exists, with no other plugin needed, and SHALL release what it created when the instance is destroyed or switches room.

#### Scenario: No zoom or resize plugin
- **WHEN** neither the stage zoom nor the stage resize plugin is registered
- **THEN** the map appears

#### Scenario: Disable and enable
- **WHEN** the plugin is disabled and later enabled
- **THEN** the map is hidden and not redrawn, then shown with the current content

#### Scenario: Switch room
- **WHEN** the instance switches room
- **THEN** one map shows the new room and nothing of the previous one keeps running

#### Scenario: Instance destroyed
- **WHEN** the instance is destroyed
- **THEN** the map element the plugin created is removed
