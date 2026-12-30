# measure-tool/direction Specification

## Purpose
Defines measures that are horizontal or vertical, besides those aligned to their points.

## Requirements

### Requirement: A measure is aligned or linear
The tool SHALL create measures aligned to their points by default. It SHALL create linear ones, horizontal or vertical, when its `direction` configuration or the trigger parameters say `linear`, the latter taking precedence. A linear measure SHALL read the distance between its points along its axis only, and SHALL keep its axis when edited.

#### Scenario: Default
- **WHEN** no direction is given
- **THEN** the measure is aligned to its points

#### Scenario: Linear in two-click mode
- **WHEN** a linear measure is created on its second point
- **THEN** it measures the longer of width and height, outside the measured node, else above or left of the points

#### Scenario: Linear in three-click mode
- **WHEN** the pointer is above or below the two points
- **THEN** the measure is horizontal, and vertical when the pointer is beside them

#### Scenario: Axis of no length
- **WHEN** the points coincide along an axis
- **THEN** the other axis is measured
