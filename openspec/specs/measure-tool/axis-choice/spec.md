# measure-tool/axis-choice Specification

## Purpose
Lets the user choose whether a linear measure reads the width or the height between its points.

## Requirements

### Requirement: The axis can be fixed
The `direction` configuration and trigger parameter SHALL also accept `horizontal` and `vertical`, and the tool SHALL then create measures along that axis in both creation modes.

#### Scenario: Shorter side in two-click mode
- **WHEN** the direction is `vertical` and the two points are further apart horizontally than vertically
- **THEN** the measure reads the height

#### Scenario: Fixed axis of no length
- **WHEN** the direction is `horizontal` and the second point is directly above the first
- **THEN** the click is ignored and nothing is created

#### Scenario: Three-click mode
- **WHEN** the direction is fixed
- **THEN** the pointer sets only the side and the separation

### Requirement: Alt measures the other axis
While `Alt` is held in `two-click` mode with direction `linear`, the tool SHALL measure the axis it would not otherwise pick.

#### Scenario: Swap
- **WHEN** the points are further apart horizontally and `Alt` is held on the second click
- **THEN** the measure is vertical

#### Scenario: Other axis of no length
- **WHEN** the points have the same y and `Alt` is held
- **THEN** the measure stays horizontal

#### Scenario: Not applicable
- **WHEN** the direction is `aligned`, `horizontal` or `vertical`, or the mode is `three-click`
- **THEN** `Alt` changes nothing

### Requirement: Linear measures are previewed before the second click
In `two-click` mode, when the direction is not `aligned`, the tool SHALL show the whole measure as it would be created while the second point is picked.

#### Scenario: Key pressed without moving
- **WHEN** the user presses or releases `Alt` without moving the pointer
- **THEN** the preview changes axis
