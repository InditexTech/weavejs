# measure-node/snapping Specification

## Purpose
Defines how the points of a measure snap to nodes and alignment guides, both while a measure is created and while its endpoints are edited.

## Requirements

### Requirement: Measure points snap to node corners
While a measure point is picked or an endpoint handle is dragged, the point SHALL snap to the nearest node corner within the tolerance, taking both coordinates of the corner. The corners SHALL follow the rotation of the node. Nodes inside frames and groups SHALL be candidates. A frame's corners SHALL be those of its body, without the title. An existing measure SHALL offer its two measured points instead of its corners. The edited measure and connectors SHALL NOT be candidates.

#### Scenario: Snap to a rectangle corner
- **WHEN** the pointer is 3 screen px from a corner of a rectangle and the user clicks
- **THEN** the measure point is exactly that corner

#### Scenario: Rotated node
- **WHEN** a rectangle is rotated 30 degrees and the pointer is near one of its visible corners
- **THEN** the point snaps to that visible corner, not to a corner of its axis-aligned bounds

#### Scenario: Frame with a title
- **WHEN** the pointer is near the top left corner of a frame's body
- **THEN** the point snaps to the body corner, not to the top of the title

#### Scenario: Chain measures
- **WHEN** the pointer is near an endpoint of an existing measure
- **THEN** the point snaps to that endpoint

### Requirement: Measure points snap to alignment guides
When the snapping plugin is registered and enabled, a point that does not snap to a corner SHALL snap, on each axis independently, to the nearest guide within the tolerance among node edges and centers and the visible custom and static guides. Guides of the main layer and of the frame under the pointer SHALL apply.

#### Scenario: One axis
- **WHEN** the pointer is within the tolerance of the left edge line of a node, away from its corners
- **THEN** the point takes the x of that line and keeps the pointer's y

#### Scenario: Both axes
- **WHEN** the pointer is within the tolerance of a vertical and a horizontal guide
- **THEN** the point is where they cross

#### Scenario: Snapping plugin not registered
- **WHEN** the instance has no snapping plugin
- **THEN** points still snap to node corners and there are no guide snaps

#### Scenario: Custom guides hidden
- **WHEN** the custom guides of a container are hidden
- **THEN** points do not snap to its custom or static guides

### Requirement: Tolerance is measured on screen
The snap tolerance SHALL be in screen pixels, 5 by default, whatever the zoom.

#### Scenario: Zoomed in
- **WHEN** the zoom is 400% and the pointer is 3 screen px from a corner
- **THEN** the point snaps to it

#### Scenario: Zoomed out
- **WHEN** the zoom is 25% and the pointer is 8 screen px from a corner
- **THEN** the point does not snap

### Requirement: Cmd or Ctrl bypasses node snapping
While `Cmd` or `Ctrl` is held, the point SHALL NOT snap to node corners, node edges or node centers, and SHALL still snap to visible custom and static guides.

#### Scenario: Bypass near a node
- **WHEN** the user holds `Cmd` and clicks 2 screen px from a node corner with no custom guide there
- **THEN** the point is the pointer position

#### Scenario: Key pressed without moving
- **WHEN** the preview is snapped to a corner and the user presses `Cmd` without moving the pointer
- **THEN** the preview moves back to the pointer position

### Requirement: Snapping can be configured
Snapping SHALL be enabled by default. The application SHALL be able to disable it and to set the tolerance in the measure node configuration.

#### Scenario: Snapping disabled
- **WHEN** the measure node is configured with snapping disabled
- **THEN** every point is the pointer position, both on creation and on handle drag

### Requirement: Snapped points are shown
While a point is snapped to a corner or to a guide, the system SHALL mark that point. While it is snapped to a guide, the system SHALL also show the guide. Both SHALL disappear when the gesture ends or is cancelled, and SHALL NOT appear in exports.

#### Scenario: Snapped to guides before the first click
- **WHEN** the tool waits for the first point and the pointer is within the tolerance of two crossing guides
- **THEN** the crossing is marked

#### Scenario: Cancel while snapped
- **WHEN** a marker is shown and the user presses `Escape`
- **THEN** no marker or guide line stays on the canvas

### Requirement: The two measured points never coincide
The system SHALL NOT create or save a measure whose two points are less than 1 screen px apart.

#### Scenario: Second click on the first point
- **WHEN** the second click resolves to the same point as the first
- **THEN** no measure is created and the tool still waits for the second point

#### Scenario: Handle dropped on the other endpoint
- **WHEN** an endpoint handle is released on the other endpoint
- **THEN** the dragged point returns to where it was before the drag
