# measure-node/tight-separation Specification

## Purpose
Keeps a measure placed on or very near the measured elements from covering them.

## Requirements

### Requirement: Label and ticks move outward when the separation is tight
When the separation is under half the height of the text box, the node SHALL draw the text beside the line on the outer side, keep the line unbroken and draw ticks only outward. The measure line SHALL stay at its separation.

#### Scenario: No separation
- **WHEN** a measure has separation 0
- **THEN** neither its label nor its ticks reach the side of the measured points

#### Scenario: Enough separation
- **WHEN** the separation is at least half the text box height
- **THEN** the measure draws as configured

#### Scenario: Arrow and dot ends
- **WHEN** the ends are arrows or dots
- **THEN** they are drawn as configured

### Requirement: A measure created on its segment goes away from the node
In `three-click` mode, when the third click is on the measured segment, the measure SHALL take the side away from the measured node, and otherwise the same side as in `two-click` mode.

#### Scenario: Bottom side of a node
- **WHEN** both points are on the bottom side of a node and the third click is on it
- **THEN** the label is below the node
