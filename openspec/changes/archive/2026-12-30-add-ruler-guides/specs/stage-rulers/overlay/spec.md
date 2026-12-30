# Spec Delta

## ADDED Requirements

### Requirement: The rulers are local
The rulers SHALL NOT write to the shared document by themselves and SHALL NOT be visible to peers. Only the guides created or deleted through them are shared.

#### Scenario: Peers
- **WHEN** one user enables the rulers
- **THEN** other users see no ruler

### Requirement: Pointer ownership
With guide features available, a primary-button gesture that starts on a ruler SHALL belong to the rulers and SHALL NOT reach the active tool or change the selection. Every other gesture SHALL behave as if the rulers were not there.

#### Scenario: Gesture started on the canvas
- **WHEN** a selection marquee or a shape being drawn crosses a ruler or is released on it
- **THEN** the tool continues and finishes normally

#### Scenario: Panning from a ruler
- **WHEN** the user pans with the middle button, the space bar or the move tool starting on a ruler
- **THEN** the canvas pans

## REMOVED Requirements

### Requirement: Display only
**Reason**: The rulers now take gestures to create guides.
**Migration**: None needed. Without the snapping plugin and the guide tool the rulers ignore the pointer as before.
