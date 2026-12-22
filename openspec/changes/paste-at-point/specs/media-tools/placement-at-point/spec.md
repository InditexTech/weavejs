# Spec Delta

## Purpose

Defines where the image, images and video tools put content when an app gives them a point in stage coordinates, so content pasted or dropped over a frame lands inside the frame at that point.

## ADDED Requirements

### Requirement: A stage point over a frame is placed inside the frame
When the image, images or video tool receives a `position` without an explicit `container`, the system SHALL treat `position` as stage coordinates and SHALL place the content at that point in the stage, converting it to the coordinates of the container found under the point.

#### Scenario: External image pasted over a frame
- **WHEN** a frame is at (-3000, -2500) and an external image is added with `position = (-2300, -1800)`, a point inside the frame
- **THEN** the image is added to the frame and appears at (-2300, -1800) in the stage

#### Scenario: Point over the main layer
- **WHEN** the point is not over a frame
- **THEN** the content is placed at the point, as before

#### Scenario: Multiple images and video
- **WHEN** the images tool or the video tool receives a stage point over a frame
- **THEN** the content is placed inside the frame at that point, like a single image

### Requirement: An explicit container keeps the position local
When the tool receives both a `container` and a `position`, as on a stage drop, the system SHALL treat `position` as local to that container and SHALL NOT convert it again.

#### Scenario: Image dropped on a frame
- **WHEN** an image is dropped on a frame, so the tool receives the frame as `container` and the local drop point as `position`
- **THEN** the image is placed at the drop point inside the frame, as before

### Requirement: Looking up the pointer for a point is unchanged
`getMousePointer(point)` SHALL keep returning the given point and the container under it, without converting the point.

#### Scenario: Point given
- **WHEN** `getMousePointer(point)` is called with a point over a frame
- **THEN** it returns that point unchanged and the frame as `container`
