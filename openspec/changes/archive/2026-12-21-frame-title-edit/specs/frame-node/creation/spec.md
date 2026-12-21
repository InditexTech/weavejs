# Spec Delta

## ADDED Requirements

### Requirement: Frame tool can open the title editor on the created frame
The frame tool SHALL accept an `editTitleOnCreate` trigger param. When it is `true` and title editing is enabled on the frame node, the title editor SHALL open on the created frame once it is selected, so the frame is named in one go. When it is absent or `false`, or title editing is not enabled, the tool SHALL behave as before.

#### Scenario: Name a frame on creation
- **WHEN** the frame tool is triggered with `{ title: 'Moodboard', editTitleOnCreate: true }` and the user clicks on the canvas
- **THEN** a frame titled `Moodboard` is created and selected
- **AND** the title editor opens on it

#### Scenario: Frame not rendered yet
- **WHEN** the frame has not been rendered yet when the tool finishes
- **THEN** the editor opens once the frame is rendered and selected

#### Scenario: Option not set
- **WHEN** the frame tool is triggered without `editTitleOnCreate`
- **THEN** no editor opens

#### Scenario: Title editing not enabled
- **WHEN** the frame tool is triggered with `editTitleOnCreate: true` and title editing is not enabled
- **THEN** no editor opens and the frame is still created and selected

#### Scenario: Tool cancelled before placing a frame
- **WHEN** the frame tool is cancelled before a frame is placed
- **THEN** no editor opens
