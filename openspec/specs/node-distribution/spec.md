# node-distribution Specification

## Purpose
Defines how distributing the selected nodes spaces them along one axis: which nodes move, where they end up, what is written and how it can be previewed.

## Requirements

### Requirement: Distribute between the outermost nodes
The system SHALL distribute the nodes that may move along the horizontal or vertical axis, moving them only along that axis. With the reference `'selection'`, the default, the node that starts first and the node that ends last SHALL stay, and the others SHALL be placed between them in the order of their current positions. It SHALL need at least three nodes that may move.

#### Scenario: Equal gaps
- **WHEN** three nodes of different widths are distributed horizontally
- **THEN** the outer two stay and the space on both sides of the middle one is the same

#### Scenario: Two nodes
- **WHEN** two nodes are distributed without a gap
- **THEN** nothing moves

#### Scenario: One node spans the others
- **WHEN** one node starts first and also ends last
- **THEN** it stays and the other nodes are distributed among themselves

### Requirement: Distribute modes
The mode SHALL choose what is made equal: `'gaps'`, the default, the space between neighbours; `'centers'`, the distance between centres; `'starts'`, between left or top edges; `'ends'`, between right or bottom edges.

#### Scenario: Centres
- **WHEN** nodes of different widths are distributed with `'centers'`
- **THEN** the distance between neighbouring centres is the same

#### Scenario: Starts and ends
- **WHEN** nodes are distributed with `'starts'` or `'ends'`
- **THEN** the distance between neighbouring left edges, or right edges, is the same

### Requirement: Equal gaps without room
When equal gaps would be negative and no gap is given, the system SHALL space the centres evenly instead.

#### Scenario: Nodes wider than the room
- **WHEN** nodes that together are wider than the space between the outer edges are distributed
- **THEN** their centres are evenly spaced

### Requirement: Exact gap
With a finite `gap`, neighbouring nodes SHALL be exactly that far apart in what the mode makes equal: empty space with `'gaps'`, centre to centre with `'centers'`, left or top edges with `'starts'`, right or bottom edges with `'ends'`. With `'gaps'` the node that starts first SHALL stay and the others follow in the order of their centres. With another mode the first node in the order of its centre or edge SHALL stay and the others follow. It SHALL need at least two nodes that may move and MAY be negative. A gap that is not a finite number SHALL move nothing, with the reason `invalid-gap`.

#### Scenario: Gap of 24
- **WHEN** three nodes are distributed with a gap of 24
- **THEN** both spaces are 24 and the first node has not moved

#### Scenario: Gap between centres
- **WHEN** nodes of different widths are distributed with `'centers'` and a gap of 24
- **THEN** neighbouring centres are 24 apart, even if the nodes overlap

#### Scenario: Gap that is not a number
- **WHEN** a gap of `Infinity` is given
- **THEN** nothing moves and the reason is `invalid-gap`

### Requirement: Distribute across the frame
With the reference `'parent'`, the system SHALL place the first node against the left or top side of its frame and the last against the right or bottom side, and space the others between them. It SHALL need at least two nodes that may move in the same frame. With a gap, the left or top side of the first node in the mode's order SHALL be placed against the start of the frame and the rest follow. With a gap of 0 between centres or right edges, no node SHALL start before the frame. It SHALL move nothing when a node that may move is not directly inside a frame.

#### Scenario: Spread in a frame
- **WHEN** three nodes of a frame are distributed horizontally with `'parent'`
- **THEN** they touch both sides of the frame and the two gaps are equal

#### Scenario: Node on the board
- **WHEN** a node on the open board is distributed with `'parent'`
- **THEN** nothing moves and the reason is `not-in-frame`

### Requirement: Frames are distributed one by one
When the nodes that may move are each directly inside a frame, in two or more frames, the system SHALL distribute the nodes of each frame among themselves, along the axes of that frame. A frame with too few nodes SHALL be left as it is, and the system SHALL report `not-enough-nodes` only when no frame has enough. Otherwise the nodes that may move MUST share one container.

#### Scenario: Two frames
- **WHEN** three nodes in each of two frames are distributed
- **THEN** each frame's nodes are spaced inside their own frame

#### Scenario: Board and frame
- **WHEN** nodes on the board and in a frame are distributed
- **THEN** nothing moves and the reason is `different-containers`

### Requirement: Nodes that stay, measuring and undo
Distribute SHALL measure nodes, treat frames and groups, skip nodes and refuse busy selections as align does, and skipped nodes SHALL NOT count. One distribute SHALL be one undo step that writes only positions. Nodes already distributed SHALL write nothing.

#### Scenario: Locked node
- **WHEN** a locked node is between the selected nodes
- **THEN** it stays, is not counted and is reported as skipped

#### Scenario: Undo
- **WHEN** the user distributes and undoes once
- **THEN** all moved nodes return to their previous positions

#### Scenario: Rotated group
- **WHEN** nodes inside a rotated group are distributed horizontally
- **THEN** the gaps are equal along the screen's horizontal axis

### Requirement: Distribute by action and by id
The system SHALL offer the action `distributeNodesTool` for the selection and the methods `distributeNodes`, `canDistributeNodes` and `previewDistributeNodes` for node ids, with the same results as the align ones, and SHALL emit `onNodesArranged` with `operation: 'distribute'` once per distribute. A missing or unknown axis or mode SHALL move nothing and SHALL NOT throw.

#### Scenario: Preview
- **WHEN** nodes are previewed and then distributed with the same options
- **THEN** the same nodes move, from and to the previewed boxes

#### Scenario: Preview targets
- **WHEN** a distribute is previewed
- **THEN** the targets are the span the nodes are spread over, one per frame when distributed by frame

#### Scenario: Disabled button
- **WHEN** fewer than three movable nodes are selected
- **THEN** `canDistributeSelectedNodes()` returns `false`
