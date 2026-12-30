# Proposal

## Why

Images added several at a time are placed row by row, so their columns do not line up, and apps cannot reuse the SDK's arrange geometry. Slice 2 of #1475 (issue #1484).

## What Changes

- The images tool places images with the grid geometry.
- The pure geometry functions are exported.
- Docs: a recommended keyboard shortcut map, and live demos of distribute and match size.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `node-layouts`: columns for added images, and exported geometry.

## Impact

- SDK: images tool placement (behaviour change) and new exports. No stored data changes.
