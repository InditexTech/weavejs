# Spec Delta

## Purpose

Defines how aligning the selected nodes behaves: which nodes move, how they are measured, what is written to the shared document and how it is undone.

## ADDED Requirements

### Requirement: Align the selection
The system SHALL align the nodes that may move on the requested left edge, horizontal centre, right edge, top edge, vertical centre or bottom edge of the box that encloses them. Alignment SHALL follow the screen axes, also when the container of the nodes is rotated or scaled. It SHALL use the current content of the shared document, and positions SHALL be updated when the trigger returns.

#### Scenario: Align left
- **WHEN** three nodes at different horizontal positions are selected and aligned left
- **THEN** their left edges are at the leftmost of the three left edges and their vertical positions do not change

#### Scenario: Inside a rotated and scaled group
- **WHEN** nodes inside a rotated and scaled group are aligned left
- **THEN** their left edges form a vertical line on screen

#### Scenario: Change not yet drawn
- **WHEN** a selected node is moved through the API and align is triggered before the canvas draws that move
- **THEN** align uses the new position

#### Scenario: Already aligned
- **WHEN** align is triggered on nodes that are already aligned
- **THEN** nothing is written and no undo step is added

### Requirement: Nodes are measured by their shape
The system SHALL measure each node by the box of its shape, without its stroke, its shadow or the title of a frame. A freehand stroke SHALL be measured by its visible ink.

#### Scenario: Sticky note and rectangle
- **WHEN** a sticky note and a rectangle with a thick stroke are aligned left
- **THEN** the left edges of their shapes match

#### Scenario: Frame and rectangle
- **WHEN** a frame and a rectangle are aligned to the top
- **THEN** the top of the rectangle matches the top of the frame body, not the top of the title

### Requirement: Nodes that stay in place
The system SHALL NOT move connectors, measure lines, comments, locked nodes, hidden nodes, nodes another user is editing, or frames and groups holding a node another user is editing. These nodes SHALL NOT count towards the target edge. When fewer than two nodes may move, the system SHALL move nothing.

#### Scenario: Locked node in the selection
- **WHEN** a locked node is the leftmost of three selected nodes and they are aligned left
- **THEN** the locked node stays and the other two align to the leftmost of those two

#### Scenario: Measure line in the selection
- **WHEN** two rectangles and a measure line are selected and aligned
- **THEN** the rectangles align and the measure line stays where it is

#### Scenario: Attached connector in the selection
- **WHEN** two connected nodes and their connector are selected and aligned
- **THEN** only the two nodes are moved

#### Scenario: Node edited by another user
- **WHEN** one of three selected nodes is being edited by another user
- **THEN** that node stays and the other two align

#### Scenario: One movable node left
- **WHEN** one unlocked and one locked node are selected and aligned
- **THEN** nothing moves

### Requirement: Frames and groups move as one
The system SHALL treat a selected frame or group as one node, and SHALL ignore a selected node whose frame or group is also selected.

#### Scenario: Frame and its child selected
- **WHEN** a frame, a node inside it and a node on the open board are selected and aligned
- **THEN** the frame and the board node align, and the child keeps its place inside the frame

### Requirement: Nodes share a container
The system SHALL move nothing when the nodes that may move are not all in the same container: the open board, one frame or one group.

#### Scenario: Inside and outside a frame
- **WHEN** two nodes on the open board and one node inside a frame are selected and aligned
- **THEN** none of the three moves

#### Scenario: Two frames
- **WHEN** one node in each of two frames is selected and aligned
- **THEN** nothing moves

#### Scenario: Excluded node elsewhere
- **WHEN** two nodes inside a frame and a connector on the open board are selected and aligned
- **THEN** the two nodes align

### Requirement: Busy selection
The system SHALL move nothing when a selected node is busy or holds a busy node.

#### Scenario: Frame holding a busy node
- **WHEN** a selected frame holds a busy node and align is triggered
- **THEN** nothing moves

### Requirement: One align is one undo step
The system SHALL record everything one align changes as one undo step, separate from the changes made before and after it.

#### Scenario: Undo after align
- **WHEN** the user edits a node, aligns right away and undoes once
- **THEN** all aligned nodes return to their previous positions and the earlier edit stays

#### Scenario: Edit right after align
- **WHEN** the user edits a node right after an align and undoes once
- **THEN** only that edit is reverted

### Requirement: Only positions are written
The system SHALL write only the position of the nodes it moves, and SHALL emit one node update event for each of them.

#### Scenario: Teammate changes another property
- **WHEN** a teammate changes the fill of a selected node and the change has arrived but is not yet drawn when the user aligns
- **THEN** the node is moved and keeps the new fill

#### Scenario: Frame with content
- **WHEN** a frame holding nodes is moved by an align
- **THEN** only the frame is written and one node update event is emitted for it

### Requirement: Align availability check
`canAlignSelectedNodes()` SHALL return `false` when two or more nodes are selected and align cannot move them: fewer than two may move, they are in different containers or one of them is busy. With no node or one node selected it SHALL return `true`.

#### Scenario: One of two is locked
- **WHEN** an unlocked and a locked node are selected
- **THEN** the check returns `false`

#### Scenario: Two nodes in one frame
- **WHEN** two unlocked nodes inside the same frame are selected
- **THEN** the check returns `true`

### Requirement: Trigger without a direction
Triggering the align action without params, or without `alignTo`, SHALL move nothing and SHALL NOT throw.

#### Scenario: No params
- **WHEN** `triggerAction('alignNodesTool')` is called
- **THEN** no error is thrown, no node moves and the selection tool becomes active again
