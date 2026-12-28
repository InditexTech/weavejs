# Spec Delta

## Purpose

Tells an app that the content of the document changed and finished loading, and who changed it.

## ADDED Requirements

### Requirement: Settled document event
The system SHALL emit an event once after the shared document stops changing and its async elements load, saying whether changes were local, remote or both.

#### Scenario: Burst of changes
- **WHEN** several changes happen close together
- **THEN** one event is emitted after the last one

#### Scenario: Constant changes
- **WHEN** changes do not stop
- **THEN** the event is still emitted within the maximum wait

### Requirement: View changes are not content changes
Panning, zooming, selecting and the first load MUST NOT emit the event.

#### Scenario: Zoom
- **WHEN** the user zooms
- **THEN** no event is emitted
