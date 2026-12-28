# Design

## Context

See proposal.md. Exports clone the stage, and a clone keeps the attributes laid out for the current zoom.

## Decisions

1. **Prepare, capture, restore, synchronously.** A node hook changes the live nodes before they are cloned or measured and undoes it. Alternative: change the clones; bounds are measured on the originals, so it would need both.
2. **The queue wait is excluded** from the bitmap timeout while the queue keeps finishing jobs, so a stuck job still ends in a fallback.
3. **Export pixel size is unchanged.** Making it independent of the zoom would double-compensate in apps that already pass `pixelRatio` for it.

## Risks / Trade-offs

- A raw `stage.clone()` stays zoom dependent. Apps use the export methods for faithful captures.
