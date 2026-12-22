## ADDED Requirements

### Requirement: Reload on imageURL change
The system SHALL load the new image exactly once on every client when an image node's `imageURL` changes from one non-empty value to a different non-empty value, however the change arrives (local update, undo or redo, remote user, backend update).

#### Scenario: URL replaced
- **WHEN** a loaded image node's `imageURL` changes from A to B
- **THEN** B is loaded once and drawn in place of A

#### Scenario: URL unchanged
- **WHEN** an image node is moved, resized, cropped or flipped and its stored `imageURL` string is unchanged
- **THEN** the image is not reloaded

#### Scenario: Upload flow
- **WHEN** the local client sets the `imageURL` attribute before calling `forceLoadImage` and `updateNode`
- **THEN** the image is loaded once in total

#### Scenario: Empty to set
- **WHEN** `imageURL` changes from empty to a URL
- **THEN** the image is loaded once, as before

### Requirement: No flicker and previous bitmap kept on failure
The system SHALL keep drawing the previous bitmap until the new one has loaded, and SHALL keep it if the new URL fails to load.

#### Scenario: Loading
- **WHEN** B is loading after a change from A
- **THEN** the placeholder and the fallback thumbnail are not shown

#### Scenario: Load failure
- **WHEN** B fails to load
- **THEN** the previous bitmap stays drawn and the error state is set

### Requirement: Superseded loads are ignored
The system SHALL cancel the pending delayed load of the old URL and SHALL ignore the result of any load that has been superseded.

#### Scenario: Rapid changes
- **WHEN** `imageURL` changes from A to B and then to C before B loads
- **THEN** only C is drawn

#### Scenario: Pending retry
- **WHEN** a delayed retry for A is pending and `imageURL` changes to B
- **THEN** the retry is cancelled and B is loaded

### Requirement: Open crop
The system SHALL close an open crop on the node (cancel) before reloading. Only the client that owns the crop cancels it.

#### Scenario: Owner cancels
- **WHEN** `imageURL` changes while the local user has a crop open on that node
- **THEN** the crop is cancelled and then B is loaded

#### Scenario: Other client
- **WHEN** `imageURL` changes on a client that has no crop open
- **THEN** the image reloads without touching crop state
