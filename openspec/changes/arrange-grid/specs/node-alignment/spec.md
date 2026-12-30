## ADDED Requirements

### Requirement: Node types can opt out of being arranged
A node type SHALL be able to declare that a node of it cannot be arranged. Align, distribute, match size and layouts SHALL treat such a node as they treat connectors: it does not move or resize, does not count, is reported as skipped with `fixed-type` and cannot be the chosen node. Types that declare nothing SHALL behave as before.

#### Scenario: Custom node that opts out
- **WHEN** it is selected with two other nodes and they are aligned
- **THEN** the other two align and it is reported as skipped
