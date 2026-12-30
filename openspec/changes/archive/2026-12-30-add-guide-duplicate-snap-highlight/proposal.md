# Proposal

## Why

Issue #1447, the two parts of #1324 that were not built. Copying a guide means creating another one and placing it by hand, and while an element snaps to a guide nothing on the rulers says which one.

## What Changes

- With the rulers enabled, holding `Alt` when a guide drag starts leaves the guide in place and drags a copy of it.
- While something snaps to a custom guide, the mark of that guide on the ruler lights up.
- The nodes snapping plugin reports which custom guides are snapped to.
- New style token `pins.custom.snapped`; unset values follow the snap line style of the guide.

Not in this change: keeping a guide drag alive when the document changes (#1457), undo of guide changes, demo update, a copy cursor.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `stage-rulers/guides`: new requirements for duplicating a guide and for marking the guide being snapped to.

## Impact

- `plugins/nodes-snapping/`: duplicate on `Alt` drag behind a switch, and reporting of snapped guides.
- `plugins/stage-rulers/`: turns the switch on and off, lit mark, style token.
- Public API additions, semver minor. No change to the stored guide shape; no migration.
- Docs, release notes (5.18.0), ledger.
