# Tasks

## 1. Implementation

- [x] 1.1 `onUpdate`: detect a non-empty to different non-empty `imageURL` change, reset `imageTryoutAttempts`, cancel the owner's open crop, then `forceLoadImage`
- [x] 1.2 `preloadImage`: ignore `onload`/`onerror` of superseded elements
- [x] 1.3 Keep the previous bitmap on a failed reload (`reloadFailed` marker, skip the corrupted branch in `onUpdate`)

## 2. Tests

- [x] 2.1 Empty to URL: one load
- [x] 2.2 A to A: no load
- [x] 2.3 A to B: one load of B, pending delayed load of A cancelled
- [x] 2.4 A to B while cropping: crop closed, B loaded
- [x] 2.5 `saveImageUrl` path: one load in total
- [x] 2.6 A to B to C: only C applied
- [x] 2.7 A to B fails: old bitmap kept, error state set

## 3. Docs

- [x] 3.1 Note in `main:build/nodes/image.adoc` and `sdk:api-reference/nodes/image.adoc`, including the different-size guidance
- [x] 3.2 Ledger rows in `AGENTS.md`
