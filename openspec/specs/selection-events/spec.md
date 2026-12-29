# selection-events Specification

## Purpose
Defines when the app is told that the selected nodes changed, whether the user or the app changed them.

## Requirements

### Requirement: Selection set from code is announced
When `setSelectedNodes`, `selectAll`, `selectNodesByKey` or `selectNone` leaves a different set of nodes selected than the one last announced, the system SHALL emit `onNodesChange` with the selected nodes. It SHALL NOT emit it when the set is the same.

#### Scenario: App selects nodes
- **WHEN** the app selects two nodes with `setSelectedNodes`
- **THEN** `onNodesChange` is emitted once with the two nodes

#### Scenario: Same selection set again
- **WHEN** an `onNodesChange` listener sets the selection that was just announced
- **THEN** no further `onNodesChange` is emitted

#### Scenario: Removed and restored at once
- **WHEN** the selection is cleared and restored before the next frame
- **THEN** `onNodesChange` is not emitted
