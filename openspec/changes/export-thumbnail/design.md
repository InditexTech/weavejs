# Design

## Context

See proposal.md.

## Decisions

1. **Copy top level nodes, not the stage**, into an off screen stage marked as low quality, and draw one node at a time on its canvas, yielding every 8 ms. Alternative: `group.toCanvas` of everything, which freezes the page.
2. **Wait first, then copy.** Readiness comes from a node hook, so the copies are taken once, in one synchronous step, from nodes laid out as at 100%.
3. **The event comes from document transactions**, not from `onRender`, which also fires for things that do not change the content. `transaction.local` says who made it.
4. **The result is an object**, so fields can be added without breaking callers.

## Risks / Trade-offs

- Changes that arrive from the server right after the first load are reported as remote.
- Images drawn from the original (bitmaps unavailable) are still decoded.
