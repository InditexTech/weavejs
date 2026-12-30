# Rehearsal: stage-rulers

Gold: `freeform-drag` (kept: a drag that reports each frame; changed: the rulers, drawn as SVG the way the canvas paints them)
Beats: pointer value at rest, select, drag, point at empty canvas, guide dragged out, guide dropped back, reset, loop ~18s
Captured: widths 960 and 390, themes light and dark
Gate: `film.mjs --gate` ends `rehearsal passed (necessary, not sufficient)` at 960 and 390 in light and dark
Film:
- `same-box content change` on the ruler values during both drags: intended, the values follow the drag.
- A 404 is logged while filming (not from the demo's files).
- `jump: rect height -6.0px` at the start of the guide beat: seen as intended (the guide mark and line appear at once).
Review: no fresh-eye subagent review run.
Posters: `stage-rulers-poster-light.png`, `stage-rulers-poster-dark.png` (2x via `npm run posters`; opaque)
Assumptions: the zoom is 100% with the origin at the top-left corner of the canvas
Unresolved: none.
Not checked: reduced motion, no-JS poster, side by side against the running frontend, Safari and Firefox.
