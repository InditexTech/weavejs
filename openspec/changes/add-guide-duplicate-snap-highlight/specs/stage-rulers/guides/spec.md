# Spec Delta

## ADDED Requirements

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
