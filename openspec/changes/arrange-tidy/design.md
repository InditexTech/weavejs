# Design

## Context

Grid already detects rows to read the order of the nodes.

## Decisions

**Keep rows** (variant A of the analysis), not a rebuilt table: nothing changes row or order.

**Rows are aligned at the top and on a common left side.** Columns are not aligned.

**Gap: the most common current one,** rounded to whole units, the middle one among equally common ones, from the gaps between neighbours and between rows. Overlaps are ignored.

**A pile is when all the boxes share some area.** It is split in rows of the square root of the number of nodes, without aligning columns, so a second run moves nothing.

**No `columns`, `maxWidth` or `order: 'given'`:** they would contradict keeping the rows.

## Risks / Trade-offs

- [A partly overlapping heap still gives long rows] → the preview shows it, and grid is the alternative.
