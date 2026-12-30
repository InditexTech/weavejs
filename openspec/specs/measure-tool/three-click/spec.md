# measure-tool/three-click Specification

## Purpose
Lets the user place a measure away from the measured edge while creating it, and keep separations aligned in fixed steps.

## Requirements

### Requirement: The creation mode is configurable
The measure tool SHALL accept a `mode` of `two-click` or `three-click` in its configuration, `two-click` by default.

#### Scenario: Default mode
- **WHEN** no mode is configured and the user clicks two points
- **THEN** the measure is created with the configured separation, 20 scene px by default

#### Scenario: Measuring the side of a node
- **WHEN** both points are on the same side of a node, in either click order
- **THEN** the measure line is outside the node

### Requirement: Three clicks place the measure
In `three-click` mode, after the two points the tool SHALL show the whole measure following the pointer, and the third click SHALL create it. The line of the measure SHALL pass through the pointer, on the side of the measured segment where the pointer is.

#### Scenario: Preview
- **WHEN** the user has clicked two points and moves the pointer
- **THEN** the measure is previewed with its distance text and nothing is added to the canvas

#### Scenario: Either side
- **WHEN** the pointer is below a horizontal segment and the user clicks
- **THEN** the measure is created below it at that distance

#### Scenario: Third click does not snap
- **WHEN** the third click is near a node corner
- **THEN** the separation follows the pointer position

#### Scenario: Cancel
- **WHEN** the user presses `Escape` before the third click
- **THEN** nothing is created and no preview stays

### Requirement: Shift steps the separation
While `Shift` is held, the separation SHALL be a multiple of the configured step, 10 scene px by default, both in three-click mode and when dragging the separation handle.

#### Scenario: Three-click
- **WHEN** the pointer is 27 scene px from the segment and `Shift` is held
- **THEN** the separation is 30

#### Scenario: Separation handle
- **WHEN** the separation handle is dragged holding `Shift` with a configured step of 25
- **THEN** the separation is a multiple of 25

#### Scenario: Handle after an endpoint drag
- **WHEN** an endpoint is moved and then the separation handle is dragged, the measure staying selected
- **THEN** the measure line follows the pointer without jumping
