## Purpose

Defines how aligning the selected nodes behaves: which nodes move, how they are measured, what is written to the shared document and how it is undone.

## Requirements

### Requirement: Align the selection
The system SHALL align the nodes that may move on the requested left edge, horizontal centre, right edge, top edge, vertical centre or bottom edge of the reference box, which is by default the box that encloses them. Alignment SHALL follow the screen axes, also when the container of the nodes is rotated or scaled; across frames it SHALL follow the axes of each frame. It SHALL use the current content of the shared document, and positions SHALL be updated when the trigger returns.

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
The system SHALL NOT move connectors, measure lines, comments, locked nodes, hidden nodes, nodes another user is editing, or frames and groups holding a node another user is editing. These nodes SHALL NOT count towards the box of the selection. When two or more nodes are selected, no reference other than `'selection'` is given and fewer than two may move, the system SHALL move nothing.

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
- **WHEN** one unlocked and one locked node in a frame are selected and aligned
- **THEN** nothing moves

### Requirement: Frames and groups move as one
The system SHALL treat a selected frame or group as one node, and SHALL ignore a selected node whose frame or group is also selected.

#### Scenario: Frame and its child selected
- **WHEN** a frame, a node inside it and a node on the open board are selected and aligned
- **THEN** the frame and the board node align, and the child keeps its place inside the frame

### Requirement: Nodes share a container
The system SHALL move nothing when the nodes that may move are not all in the same container, the open board, one frame or one group, unless each is directly inside a frame or the reference is `'parent'`.

#### Scenario: Inside and outside a frame
- **WHEN** two nodes on the open board and one node inside a frame are selected and aligned
- **THEN** none of the three moves

#### Scenario: Two frames
- **WHEN** one node in each of two frames is selected and aligned
- **THEN** the two align within their own frames

#### Scenario: Group inside a frame and a node in another frame
- **WHEN** a node inside a group in one frame and a node in another frame are selected and aligned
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
`canAlignSelectedNodes()` SHALL return `true` only when aligning the selected nodes with the same options could move one of them, ignoring whether they are already aligned.

#### Scenario: Nothing selected
- **WHEN** no node is selected
- **THEN** the check returns `false`

#### Scenario: One node
- **WHEN** one unlocked node is selected
- **THEN** the check returns `true` if it is directly inside a frame and `false` on the open board

#### Scenario: One of two is locked
- **WHEN** an unlocked and a locked node are selected
- **THEN** the check returns `false`

#### Scenario: Two nodes in one frame
- **WHEN** two unlocked nodes inside the same frame are selected
- **THEN** the check returns `true`

#### Scenario: Two frames
- **WHEN** one unlocked node in each of two frames is selected
- **THEN** the check returns `true`

### Requirement: Trigger without a direction
Triggering the align action without params, or without `alignTo`, SHALL move nothing and SHALL NOT throw.

#### Scenario: No params
- **WHEN** `triggerAction('alignNodesTool')` is called
- **THEN** no error is thrown, no node moves and the selection tool becomes active again

### Requirement: Align to a reference
Align SHALL accept a reference. `'selection'` SHALL be the box enclosing the nodes that may move. A rectangle SHALL be read in board coordinates, and each node SHALL align to it on its own. `'parent'` SHALL align each node to the body of the frame that directly contains it, and SHALL move nothing when a node that may move is not directly inside a frame. With `'parent'` or a rectangle one node that may move is enough.

#### Scenario: Rectangle
- **WHEN** two nodes are aligned left to a rectangle whose left edge is at 0
- **THEN** both left edges are at 0

#### Scenario: Parent in two frames
- **WHEN** nodes in two different frames are aligned right with `'parent'`
- **THEN** each one is at the right edge of its own frame

#### Scenario: Parent on the board
- **WHEN** a node on the open board is aligned with `'parent'`
- **THEN** nothing moves

### Requirement: Align to a chosen node
With the reference `{ nodeId }`, align SHALL move the other nodes to the box of that node and SHALL NOT move it. It MUST be one of the given nodes and share their container, or, across frames, be directly inside a frame. It MAY be locked. Align SHALL move nothing when it is not one of the given nodes, or is hidden, a connector, a measure line or a comment.

#### Scenario: Locked anchor
- **WHEN** three nodes are aligned left to one of them that is locked
- **THEN** the other two move to its left edge and it stays

#### Scenario: Anchor outside the selection
- **WHEN** the chosen node is not one of the selected nodes
- **THEN** nothing moves

### Requirement: One node in a frame aligns to it
When no reference is given and a single node is selected directly inside a frame, align SHALL align it to the body of that frame.

#### Scenario: Center in a frame
- **WHEN** one node in a frame is selected and aligned to the horizontal center
- **THEN** its center matches the center of the frame

#### Scenario: One node on the board
- **WHEN** one node on the open board is selected and aligned
- **THEN** nothing moves

#### Scenario: Explicit selection reference
- **WHEN** one node in a frame is aligned with the reference `'selection'`
- **THEN** nothing moves

### Requirement: Nodes in several frames align within their frames
When the nodes that may move are each directly inside a frame, in two or more frames, align SHALL compare their positions relative to their own frame and SHALL move each one inside its frame. This applies with no reference, with `'selection'` and with a chosen node. A rectangle reference SHALL move nothing in this case.

#### Scenario: Same position across frames
- **WHEN** one node in each of two frames is selected and aligned left
- **THEN** both have the same distance to the left edge of their own frame, the smallest of the two

#### Scenario: Chosen node across frames
- **WHEN** nodes in three frames are aligned top to one of them
- **THEN** the others have its distance to the top of their own frame

### Requirement: Align by node id
The instance SHALL offer `alignNodes(ids, options)`, with the same behaviour as the action on a selection of those nodes, without needing a selection and also server-side, and SHALL return the ids moved, the nodes skipped with a reason and, when the whole operation was refused, the reason. `canAlignNodes(ids, options)` SHALL report whether it would be refused and why, without writing.

#### Scenario: Server-side
- **WHEN** `alignNodes` is called with three node ids on an instance without a selection plugin
- **THEN** the nodes are aligned as one undo step

#### Scenario: Unknown and locked nodes
- **WHEN** the ids include one that does not exist and one locked node
- **THEN** both are reported as skipped with their reason and the rest align

#### Scenario: Refused
- **WHEN** the ids are in the board and in a frame
- **THEN** nothing moves and the result gives the reason

### Requirement: Arrange event
Each align, by the action or by `alignNodes`, SHALL emit `onNodesArranged` once, after the positions are written, with the operation, the ids moved, the skipped nodes and the refusal reason. It SHALL be emitted only to the user who aligned.

#### Scenario: Locked node skipped
- **WHEN** two unlocked and one locked node are aligned
- **THEN** the event lists the moved nodes and the locked one as skipped because it is locked

### Requirement: Align preview
The instance SHALL offer `previewAlignNodes(ids, options)`, which SHALL return the nodes `alignNodes` would move with the same arguments, the box of each now and after, what they would be aligned to, and the same skipped nodes and refusal reason. All corners SHALL be in board coordinates. It SHALL NOT change the document, add an undo step or emit `onNodesArranged`, and SHALL use the current content of the shared document.

#### Scenario: Preview matches align
- **WHEN** nodes are previewed and then aligned with the same options
- **THEN** the same nodes move, from and to the previewed boxes

#### Scenario: Rotated frame
- **WHEN** nodes in a rotated frame are previewed
- **THEN** the corners follow the rotation of the frame on the board

#### Scenario: Targets across frames
- **WHEN** one node in each of two frames is previewed
- **THEN** the target is returned once for each frame, with the frame it applies in

#### Scenario: Refused
- **WHEN** align would be refused
- **THEN** the preview has no moves and no targets, and gives the same reason and skipped nodes

#### Scenario: Nothing written
- **WHEN** a preview is requested
- **THEN** the document and the undo history do not change and no arrange event is emitted

### Requirement: Align as a block
Align, the preview and the availability checks SHALL accept `moveAs`, `'each'` by default. With `'block'` the system SHALL align the box enclosing the nodes that may move and SHALL move all of them by the same amount: one block per frame with `'parent'` or across frames, and one block otherwise. With a chosen node, that node SHALL stay. When two or more nodes are selected and the reference is the selection or none, the system SHALL move nothing and give the reason `block-needs-reference`. One selected node SHALL behave as with `'each'`. Nodes that stay in place SHALL NOT count towards the box of the block.

#### Scenario: Centre cards in a frame
- **WHEN** two nodes in one frame are aligned to the horizontal centre of their parent as a block
- **THEN** the box around them is centred in the frame and the distance between them does not change

#### Scenario: Two frames
- **WHEN** nodes in two frames are aligned to their parents as a block
- **THEN** the nodes of each frame move together inside that frame

#### Scenario: Chosen node
- **WHEN** three nodes are aligned to one of them as a block
- **THEN** the other two move together and the chosen one stays

#### Scenario: Selection as reference
- **WHEN** two nodes are aligned as a block with no reference
- **THEN** nothing moves and the reason is `block-needs-reference`

#### Scenario: Locked node
- **WHEN** a block includes a locked node
- **THEN** that node stays and does not count towards the box of the block

### Requirement: Node types can opt out of being arranged
A node type SHALL be able to declare that a node of it cannot be arranged. Align, distribute, match size and layouts SHALL treat such a node as they treat connectors: it does not move or resize, does not count, is reported as skipped with `fixed-type` and cannot be the chosen node. Types that declare nothing SHALL behave as before.

#### Scenario: Custom node that opts out
- **WHEN** it is selected with two other nodes and they are aligned
- **THEN** the other two align and it is reported as skipped
