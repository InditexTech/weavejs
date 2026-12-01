# Agent task results: github-copilot/claude-haiku-5.5 (2026-12-01)

Agent: opencode. Docs version: prerelease. Repeats: 5.

| Configuration | Runs | Pass rate | Std dev across repeats | Mean steps | Mean tokens | Mean cost | Total cost |
| --- | --- | --- | --- | --- | --- | --- | --- |
| baseline | 50 | 52% | 15% | 13.9 | 460970 | $0.007 | $0.366 |
| markdown-index | 50 | 92% | 11% | 7.8 | 182300 | $0.003 | $0.164 |
| docs-on-disk | 50 | 96% | 5% | 6.7 | 127897 | $0.003 | $0.144 |
| docs-search | 50 | 88% | 13% | 6.4 | 102289 | $0.003 | $0.127 |
| docs-search-skills | 50 | 88% | 13% | 6.4 | 99281 | $0.003 | $0.126 |

| Task | baseline | markdown-index | docs-on-disk | docs-search | docs-search-skills |
| --- | --- | --- | --- | --- | --- |
| sticky-note | 0% | 100% | 100% | 80% | 100% |
| sticky-note-native-label | 100% | 100% | 100% | 100% | 100% |
| text-v2-rich | 80% | 100% | 100% | 100% | 100% |
| stroke-eraser | 40% | 100% | 100% | 100% | 80% |
| brush-instrument | 0% | 60% | 60% | 40% | 40% |
| image-flip | 100% | 80% | 100% | 80% | 60% |
| frame-edge | 20% | 100% | 100% | 100% | 100% |
| polygon-hexagon | 100% | 100% | 100% | 100% | 100% |
| redis-horizontal-sync | 80% | 80% | 100% | 80% | 100% |
| ssr-export | 0% | 100% | 100% | 100% | 100% |
