# Spec Delta

## Purpose

Defines how the guide tool behaves while a guide is being placed and after the tool is left, so that it never interferes with the rest of the application.

## ADDED Requirements

### Requirement: Keys are only handled while a guide is being placed
The guide tool SHALL act on `Enter` and `Escape`, and prevent their default behavior, only while it is the active action and a guide is being placed. At any other time it SHALL leave those key events untouched and SHALL NOT change the active action.

#### Scenario: Enter while placing a guide
- **WHEN** a guide is being placed and the user presses `Enter`
- **THEN** the guide is saved and the tool finishes

#### Scenario: Escape while placing a guide
- **WHEN** a guide is being placed and the user presses `Escape`
- **THEN** no guide is saved, the preview line is removed and the tool finishes

#### Scenario: Enter after the tool finished
- **WHEN** the guide tool has been used and has finished, and the user presses `Enter` in a text field of the host application
- **THEN** the default behavior of the key is not prevented

#### Scenario: Escape with another tool active
- **WHEN** the guide tool has been used before, another tool is active and the user presses `Escape`
- **THEN** the guide tool does nothing

### Requirement: Leaving the tool discards the unfinished guide
When the guide tool stops being the active action while a guide is being placed, it SHALL remove the preview line and SHALL NOT save a guide.

#### Scenario: Switching to another tool
- **WHEN** a guide is being placed and another tool is triggered
- **THEN** no preview line remains on the canvas and no guide is saved

#### Scenario: Triggering the guide tool again
- **WHEN** a guide is being placed and the guide tool is triggered again
- **THEN** only the preview line of the new guide is shown and no guide is saved for the first one

### Requirement: A guide starts under the pointer
From the moment placing starts, the preview line SHALL be at the pointer position, both on the canvas and over a frame, without needing a pointer movement.

#### Scenario: Confirmed over a frame without moving
- **WHEN** the tool is triggered with the pointer over a frame that is not at the canvas origin, and the guide is confirmed before the pointer moves
- **THEN** the guide is saved in that frame at the pointer position
