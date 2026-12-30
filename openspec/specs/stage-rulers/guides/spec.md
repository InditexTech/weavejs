# stage-rulers/guides Specification

## Purpose
Lets users create, locate and delete guides directly from the rulers, without the host application having to build its own controls.

## Requirements

### Requirement: Guide features need their dependencies
The rulers SHALL offer the guide features only when the nodes snapping plugin and the guide tool are registered, in any order.

#### Scenario: Without the guide tool or the snapping plugin
- **WHEN** one of them is not registered and the user clicks or drags over a ruler
- **THEN** no guide is created and the active tool behaves as if the ruler were not there

### Requirement: Drag from a ruler creates a guide
Dragging from a ruler beyond a small threshold SHALL create a guide parallel to it: horizontal from the top ruler, vertical from the left one. Released over a frame it SHALL be a guide of that frame, otherwise of the canvas. Afterwards the tool that was active before SHALL be active again.

#### Scenario: Released over the canvas
- **WHEN** the user drags from the top ruler and releases over empty canvas with the rectangle tool active
- **THEN** a horizontal canvas guide is saved at that position and the rectangle tool is active

#### Scenario: Released over a frame
- **WHEN** the drag is released over a frame
- **THEN** the guide is saved in that frame

#### Scenario: Cancelled
- **WHEN** the user presses `Escape`, releases on a ruler or outside the canvas, or the gesture is interrupted by the system
- **THEN** no guide is saved and no preview line remains

### Requirement: Click on a ruler creates a guide
A click on a ruler SHALL create a guide perpendicular to it at the clicked position, without changing the active tool: vertical from the top ruler, horizontal from the left one. When exactly one frame is selected and the position is within its width (vertical guide) or height (horizontal guide), the guide SHALL belong to that frame; otherwise to the canvas.

#### Scenario: Frame selected, click within it
- **WHEN** a frame is selected and the user clicks the top ruler at a position within its width
- **THEN** a vertical guide is saved in that frame at that position

#### Scenario: Frame selected, click outside it
- **WHEN** the clicked position is outside the selected frame, several nodes are selected or nothing is
- **THEN** the guide is saved on the canvas

### Requirement: Dropping a guide on a ruler deletes it
While a custom guide is dragged over a ruler, the ruler SHALL show that releasing deletes it, and releasing there SHALL delete it.

#### Scenario: Dropped on a ruler
- **WHEN** the user drags a guide onto either ruler and releases
- **THEN** the guide is deleted for every user when it is persisted

#### Scenario: The canvas stays still
- **WHEN** a guide is dragged towards a ruler with the rulers enabled
- **THEN** the canvas does not pan

#### Scenario: Dragged over and back
- **WHEN** the guide is dragged over a ruler and released on the canvas
- **THEN** the guide is moved, not deleted

### Requirement: Guides are marked on the rulers
Each ruler SHALL mark every visible custom and static guide that crosses it, with the selected guide shown in its selected style. Guides of rotated frames are not marked.

#### Scenario: Guides change
- **WHEN** a guide is added, moved, deleted or selected, by this user or a peer
- **THEN** the marks follow it

### Requirement: Value of the guide being placed
While a guide is being created or dragged, a tag SHALL show its value. For a frame guide it SHALL show both the canvas value and the value within the frame.

#### Scenario: Frame guide
- **WHEN** a guide is dragged in a frame at canvas position 412 that is 112 from the frame origin
- **THEN** the tag shows both 412 and 112

### Requirement: Guide visibility follows the rulers
Unless `linkGuidesVisibility` is `false`, enabling the rulers SHALL show the guides of the canvas and of every frame, including frames and guides added later, and disabling them SHALL hide them.

#### Scenario: Enable and disable
- **WHEN** the rulers are enabled and later disabled
- **THEN** all guides appear and then all are hidden

#### Scenario: Opted out
- **WHEN** `linkGuidesVisibility` is `false`
- **THEN** enabling or disabling the rulers does not change which guides are visible

### Requirement: Guides that will not be saved are reported
When a guide is created from a ruler and guide persistence is disabled, the system SHALL log one warning.

#### Scenario: Persistence off
- **WHEN** two guides are created from the rulers with persistence disabled
- **THEN** both exist for the current user and one warning is logged

### Requirement: Guide styling on the rulers
The host SHALL be able to style the guide marks, value tag and delete cue at construction and through `setStyle`. Unset mark and tag values SHALL follow the guide style of the snapping plugin.

#### Scenario: Unset mark color
- **WHEN** the host configures a guide color in the snapping plugin and no ruler mark color
- **THEN** the marks use the guide color

### Requirement: Alt-drag duplicates a guide
While the rulers are enabled with the guide features available, dragging a custom guide with `Alt` held when the drag starts SHALL leave that guide unchanged and move a copy of it, in the same canvas or frame and persisted in the same way. The copy SHALL be saved when the drag ends and SHALL then be the selected guide. Distance lines SHALL show as for any guide drag.

#### Scenario: Duplicated
- **WHEN** the user drags a guide with `Alt` held and releases it on the canvas
- **THEN** the original is where it was, a new guide is at the release position and the new one is selected

#### Scenario: While dragging
- **WHEN** the copy is being dragged
- **THEN** the original stays visible and marked on the ruler, and peers have no new guide yet

#### Scenario: Alt changes during the drag
- **WHEN** `Alt` is released after the drag started, or first pressed after it started
- **THEN** the drag stays a duplication, or stays a move

#### Scenario: Dropped on a ruler
- **WHEN** the copy is released on a ruler
- **THEN** no guide is created and the original is unchanged

#### Scenario: Dropped on the original
- **WHEN** the copy is released at the value of the original
- **THEN** no guide is created

#### Scenario: Drag interrupted
- **WHEN** the drag ends without the user releasing it
- **THEN** no guide is created

#### Scenario: Rulers disabled
- **WHEN** the rulers are disabled and the user drags a guide with `Alt` held
- **THEN** the guide is moved

### Requirement: The snapped guide is marked
While the snap line of a custom guide is shown, the ruler mark of that guide SHALL appear lit: in the snapped style and with a line across the ruler. It SHALL return to its previous style when the snap line is removed.

#### Scenario: Node snaps to a guide
- **WHEN** a dragged, resized or keyboard-moved node snaps to a custom guide
- **THEN** the mark of that guide is lit and the other marks are not

#### Scenario: Node leaves the guide
- **WHEN** the node moves beyond the snap distance or the gesture ends
- **THEN** the mark is no longer lit

#### Scenario: Both axes
- **WHEN** a node snaps to a vertical and a horizontal custom guide at once
- **THEN** the mark on each ruler is lit

#### Scenario: Style
- **WHEN** no ruler style is set for the snapped mark
- **THEN** it follows the snap line style of the guide in the snapping plugin
