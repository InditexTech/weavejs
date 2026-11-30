# stroke-eraser/erasure Specification

## Purpose

Defines what an erase saves on a stroke and what is left of it: the stroke as it was drawn, to the edge of the eraser. A stroke that an erase cuts in two becomes independent strokes, one per stretch that still shows, so that each can be selected, moved and deleted.

## Requirements

### Requirement: A stroke that an erase cuts in two becomes pieces
An erase that leaves more than one stretch of a stroke visible SHALL split the stroke into pieces, one stroke node per stretch. The first piece SHALL keep the id and the place of the stroke in its parent; each other piece SHALL be added right after it with a new id. Every piece SHALL keep the points, look, width, colour, opacity, blend mode, dash, `inputMeta` and the seed of the stroke, and SHALL draw only its own stretch of the line. All the pieces of one gesture SHALL be written in one transaction, so one undo restores the stroke.

#### Scenario: Cut across the middle
- **WHEN** an erase crosses the middle of a stroke
- **THEN** the stroke becomes two strokes: the left keeps the id, the right is new and placed after it, and each draws the stroke as it was on its side of the eraser

#### Scenario: Pieces draw the stroke
- **WHEN** a split is written
- **THEN** the pieces together draw the stroke as the stroke drew it with the erasures applied, to the edge of the eraser

#### Scenario: Undo
- **WHEN** the gesture is undone
- **THEN** the one stroke is back, with its id, look and erasures as before

#### Scenario: Cut again
- **WHEN** a piece is erased across its middle
- **THEN** it becomes two pieces in its place, and the pieces stay in the order of the line

### Requirement: Stretches shorter than a pixel are not kept
A stretch of the line that is shorter than one screen pixel and lies between two cuts SHALL NOT become a piece: its ink is removed with the erase. A stroke with a single visible stretch SHALL NOT be split.

#### Scenario: A hair of ink between two cuts
- **WHEN** two erasures leave a strip of the line about a pixel long between them
- **THEN** no piece is made for that strip

#### Scenario: One stretch
- **WHEN** an erase leaves one stretch of a stroke visible
- **THEN** the stroke is updated in place and is not split

### Requirement: What is left is the stroke as drawn, to the edge of the eraser
What is left of an erased stroke SHALL be the stroke as it was drawn, with exactly the area the eraser covered removed. The edge of the erase SHALL be the edge of the eraser: an arc of the circle, or the sides of the square, or, for a drag, the edge of the area swept. The ink next to the edge, corners included, SHALL be as it was: the erase SHALL NOT add a round or a square end, shorten the line past the eraser, or change the width, taper, opacity or look of what is left, and SHALL NOT change a pixel outside the area the eraser covered. A stroke that the eraser does not cover across its whole width SHALL keep the part it did not cover.

#### Scenario: A click with a circle
- **WHEN** a circular eraser wider than a stroke is clicked on it
- **THEN** the stroke has a circular bite, whose edge is the circle, with the corners of the ink on both sides intact

#### Scenario: A drag across a line
- **WHEN** a circular eraser is dragged straight across a line
- **THEN** the gap has straight sides, the width of the eraser apart, and the ends of the line are cut square to the drag

#### Scenario: A diagonal drag
- **WHEN** an eraser is dragged across a line at an angle
- **THEN** the edges of the gap follow the drag, at that angle, with sharp corners

#### Scenario: A square
- **WHEN** a square eraser is clicked on a stroke
- **THEN** the hole has square corners and straight sides, parallel to the edges of the screen

#### Scenario: A thin eraser on a broad stroke
- **WHEN** an eraser narrower than a stroke is dragged along its middle
- **THEN** a channel is taken out of the middle and the ink on both sides stays

#### Scenario: Outside the eraser
- **WHEN** a stroke is erased
- **THEN** no pixel outside the eraser, the edge of the cut included, differs from the stroke before

#### Scenario: Translucent and blended strokes
- **WHEN** a translucent stroke, or one with a blend mode, is erased
- **THEN** what is left has the opacity and the blending it had

### Requirement: Erasures are saved small, in the space of the stroke
Each erasure SHALL be one stretch of a drag over the stroke, in the space of the stroke node: a circle with its radius, or a square with the vectors from its centre to the middle of two neighbouring sides, and the path of its centre. The path SHALL be reduced so that no sample of the drag is farther than a tenth of a screen pixel from it, and its numbers SHALL be rounded to a thousandth. A stretch SHALL end when the size or shape of the eraser changes, as with a change of zoom.

#### Scenario: Straight drag
- **WHEN** an eraser is dragged straight over a stroke with many samples
- **THEN** the saved path has two points

#### Scenario: Click
- **WHEN** an eraser is clicked
- **THEN** the saved path is one point

#### Scenario: Curved drag
- **WHEN** an eraser is dragged along a curve
- **THEN** no sample of the drag is farther than a tenth of a screen pixel from the saved path

#### Scenario: Zoom changes in a drag
- **WHEN** the zoom changes during a drag over a stroke
- **THEN** the stretches before and after it are separate erasures, each with its own size

#### Scenario: Turned stroke
- **WHEN** a square eraser is used on a stroke rotated by 25 degrees
- **THEN** the saved axes are those of a screen-aligned square in the space of the stroke, and the hole is a screen-aligned square on screen

### Requirement: Erasures are added, and undone, together
An erase SHALL add its erasures to those the stroke already has, leaving them as they were. All the erasures of one gesture SHALL be written in one step.

#### Scenario: A second erase
- **WHEN** a stroke that was erased is erased again
- **THEN** its earlier erasures are unchanged and the new ones follow them

#### Scenario: Undo
- **WHEN** a gesture is undone
- **THEN** the stroke has the erasures and the stretch it had before the gesture, and redo gives them again

### Requirement: Erasures and cuts follow the stroke
An erase SHALL stay where it was made on the stroke when the stroke is moved, rotated, grouped, or resized. When a resize bakes its scale into the points of the stroke, the erasures and the cuts of a piece SHALL be scaled with them: the paths and the axes by the scale along each axis, the radius of a circle by the mean of the two, and the cut points by the same factors.

#### Scenario: Moved or rotated
- **WHEN** an erased stroke, or a piece of one, is moved or rotated
- **THEN** the hole and the cuts move and turn with it

#### Scenario: Resized
- **WHEN** an erased stroke, or a piece of one, is resized
- **THEN** its erasures and cuts are scaled with its points and the hole is where it was on the stroke

### Requirement: Each piece keeps only the erasures that reach it
When a split is written, each piece SHALL keep the erasures whose area reaches its own ink, and no others. An erasure that does not reach a piece cannot change what the piece draws.

#### Scenario: A piece far from the erase
- **WHEN** a stroke is split and an erasure touches only the other piece
- **THEN** the piece that was not touched keeps no erasure

### Requirement: A stroke with nothing left is removed
When no part of a stroke is left to see after an erase, the stroke SHALL be removed in the same step. A part SHALL count as left to see unless samples across its width, a screen pixel apart or closer, are all inside the erasures, so that a sliver which shows is never taken for nothing.

#### Scenario: Whole stroke covered
- **WHEN** the eraser covers a whole stroke
- **THEN** the stroke is removed

#### Scenario: Covered by several passes
- **WHEN** several drags together cover the whole width and length of a broad stroke
- **THEN** the stroke is removed

#### Scenario: A sliver is left
- **WHEN** two passes leave a gap of two pixels in the width of a stroke
- **THEN** the stroke is not removed

### Requirement: A drag that touches no ink writes nothing
A stroke SHALL be written only when the eraser reaches its ink, as far as its centerline and widths tell, with a margin of a pixel; a drag that only crosses the box of a stroke SHALL NOT change it. This SHALL hold for strokes with few points, such as a straight line of two.

#### Scenario: Box only
- **WHEN** the eraser goes by a corner of the box of a diagonal line without touching it
- **THEN** nothing is written for that stroke

#### Scenario: Straight line with two points
- **WHEN** the eraser crosses the middle of a straight stroke that has only its two end points
- **THEN** the stroke is erased there

### Requirement: Documented limits
Five effects of this way of saving an erase SHALL be documented and SHALL be accepted: a viewer of a release before this one knows neither `erasures` nor `visibleRange`, and draws each stroke in full, a server-side renderer included, so an erased part shows again and each piece of a split stroke is drawn over the others; each piece holds all the points of its stroke, and what was erased stays in the saved data; two users erasing the same stroke within the mutex propagation latency can lose one erase; an eraser that does not cover the whole width of a stroke leaves a sliver of the rest; and the pieces of a split stroke are separate nodes that are selected, moved and deleted one by one.

#### Scenario: Older viewer
- **WHEN** a viewer of an earlier release opens a document with erased or split strokes
- **THEN** it draws those strokes in full and does not fail

#### Scenario: A sliver
- **WHEN** an eraser of 24 pixels is dragged along a stroke 22 pixels wide, a pixel off its middle
- **THEN** a sliver of the stroke the eraser did not cover is left
