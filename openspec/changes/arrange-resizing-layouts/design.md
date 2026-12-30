# Design

## Decisions

**Two more values of `layout`,** so the preview, check and undo are the grid's.

**What match size resizes, except frames,** which do not scale their content. Scaling is uniform, about the node's position, through `getResizedProps`.

**Masonry order.** Nodes already in columns of one width are read from top to bottom, the order they were placed in, so a second run keeps them.

**Justified rows** take a node into a row, or not, by which leaves the row height closest to the target. Without `rowHeight`, rows already justified are left as they are, as their median height would drift.

## Risks / Trade-offs

- [Text that no longer fits makes a sticky note or shape grow, so it can overlap the next one] → documented; images and videos are not affected.
