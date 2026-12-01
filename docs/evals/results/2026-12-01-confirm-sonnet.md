# Agent task results: github-copilot/claude-sonnet-5.5 (2026-12-01)

Agent: opencode. Docs version: prerelease. Repeats: 3.

| Configuration | Runs | Pass rate | Std dev across repeats | Mean steps | Mean tokens | Mean cost | Total cost |
| --- | --- | --- | --- | --- | --- | --- | --- |
| baseline | 30 | 57% | 6% | 9.4 | 215168 | $0.048 | $1.440 |
| markdown-index | 30 | 100% | - | 4.8 | 93268 | $0.024 | $0.715 |
| docs-on-disk | 30 | 87% | 6% | 4.8 | 62241 | $0.028 | $0.839 |
| docs-search | 30 | 97% | 6% | 5.0 | 53487 | $0.024 | $0.729 |

| Task | baseline | markdown-index | docs-on-disk | docs-search |
| --- | --- | --- | --- | --- |
| sticky-note | 0% | 100% | 100% | 100% |
| sticky-note-native-label | 100% | 100% | 100% | 100% |
| text-v2-rich | 100% | 100% | 100% | 100% |
| stroke-eraser | 0% | 100% | 100% | 100% |
| brush-instrument | 0% | 100% | 0% | 100% |
| image-flip | 100% | 100% | 100% | 100% |
| frame-edge | 100% | 100% | 100% | 100% |
| polygon-hexagon | 67% | 100% | 100% | 100% |
| redis-horizontal-sync | 100% | 100% | 67% | 67% |
| ssr-export | 0% | 100% | 100% | 100% |
