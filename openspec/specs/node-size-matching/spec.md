# node-size-matching Specification

## Purpose
Defines how matching the size of the selected nodes works: where the size comes from, which nodes are resized, what stays in place, what is written and how it can be previewed.

## Requirements

### Requirement: Match width, height or both
The system SHALL set the width, the height or both of the nodes that may be resized to a target, according to `dimension`. A size SHALL be that of the node's shape along its own axes, as drawn on the board, without stroke or shadow. A dimension not asked for SHALL NOT change, except as needed to keep proportions.

#### Scenario: Width only
- **WHEN** two rectangles are matched by width
- **THEN** their widths are equal and their heights have not changed

#### Scenario: Rotated node
- **WHEN** a rotated rectangle is matched by width
- **THEN** its own width matches and its rotation does not change

### Requirement: Target size
The target SHALL be the largest among the selected nodes by default, or the smallest, each dimension on its own; the size of a chosen selected node, which SHALL NOT change; or exact numbers. A locked node, or one another user holds, MAY be chosen. An unknown or unusable target SHALL change nothing, with the reason `invalid-reference`; a number that is not finite and positive SHALL change nothing, with the reason `invalid-size`. It SHALL need two nodes that may be resized with the largest or smallest, and one with a chosen node or a number.

#### Scenario: Largest
- **WHEN** nodes 100 and 40 wide are matched by width without a target
- **THEN** both are 100 wide

#### Scenario: Chosen node
- **WHEN** a chosen node is the target
- **THEN** the others take its size and it does not change

### Requirement: The centre stays
Each resized node SHALL keep the centre of its shape where it was. The content of a resized frame SHALL keep its position relative to the frame's top-left corner.

#### Scenario: Grow
- **WHEN** a node is made wider
- **THEN** it grows the same amount on both sides

### Requirement: Proportions
A node that can only be resized proportionally by hand SHALL keep its proportions: with `'width'` or `'height'` the other follows, and with `'both'` it SHALL be the largest size that fits inside the target.

#### Scenario: Image matched by width
- **WHEN** an image is matched by width
- **THEN** its height changes in the same proportion

#### Scenario: Star matched by both
- **WHEN** a star is matched by both to a wide target
- **THEN** it keeps its shape and is as tall as the target

### Requirement: Which nodes are resized
Shapes, images, sticky notes, frames and videos SHALL be resized. Other types SHALL be left as they are and reported as skipped with the reason `not-resizable`. Locked, hidden and held nodes, connectors, measure lines and comments SHALL be skipped as align skips them. Skipped nodes SHALL NOT count towards the largest or smallest size. A busy selection SHALL change nothing.

#### Scenario: Text in the selection
- **WHEN** two rectangles and a text are matched
- **THEN** the rectangles change, the text does not and it is reported as `not-resizable`

### Requirement: One undo step
One match SHALL be one undo step that writes only the size and position of the resized nodes. Nodes already of the target size SHALL NOT be written.

#### Scenario: Undo
- **WHEN** the user matches sizes and undoes once
- **THEN** every node has its previous size and position

### Requirement: Match size by action and by id
The system SHALL offer the action `matchSizeNodesTool` for the selection and the methods `matchSizeNodes`, `canMatchSizeNodes` and `previewMatchSizeNodes` for node ids, and SHALL emit `onNodesArranged` with `operation: 'match-size'` once per match. A missing or unknown `dimension` SHALL change nothing, with the reason `no-dimension`, and SHALL NOT throw.

#### Scenario: Preview
- **WHEN** nodes are previewed and then matched with the same options
- **THEN** the same nodes change, from and to the previewed boxes
