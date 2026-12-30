# measure-node/angle-lock Specification

## Purpose
Lets the user force a measure to be horizontal, vertical or diagonal by holding Shift while picking or editing a point.

## Requirements

### Requirement: Shift locks the heading of a point
While `Shift` is held, the point being picked or dragged SHALL lie on the nearest of the 8 headings (every 45 degrees of the canvas) measured from the other point. The lock SHALL be strict, and horizontal and vertical measures SHALL be exact.

#### Scenario: Near horizontal
- **WHEN** the user holds `Shift` and picks the second point 5 degrees above the horizontal
- **THEN** both points have exactly the same y

#### Scenario: Diagonal
- **WHEN** the user holds `Shift` and the pointer is at about 50 degrees
- **THEN** the point is on the 45 degree heading

#### Scenario: Endpoint handle
- **WHEN** the user drags an endpoint handle holding `Shift`
- **THEN** the heading is locked from the other endpoint

#### Scenario: Key pressed without moving
- **WHEN** a preview is shown and the user presses or releases `Shift` without moving the pointer
- **THEN** the preview updates

#### Scenario: First point
- **WHEN** the user holds `Shift` while picking the first point
- **THEN** there is no heading lock

### Requirement: A locked point snaps along its heading
While the heading is locked, the point SHALL snap to the nearest place within the tolerance where the heading crosses a guide, and SHALL never leave the heading.

#### Scenario: Guide crossing the heading
- **WHEN** the heading is horizontal and the pointer is within the tolerance of a node's left edge line
- **THEN** the point ends exactly on that line with the same y as the first point

#### Scenario: Corner off the heading
- **WHEN** the pointer is near a corner that is not on the locked heading
- **THEN** the point stays on the heading
