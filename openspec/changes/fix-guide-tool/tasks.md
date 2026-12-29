# Tasks

Run commands from `code/packages/sdk`. Branch from `main`, without the uncommitted measure work. Write each regression test first and see it fail.

## 1. Guide tool keys and cancellation

- [x] 1.1 Gate `Enter` and `Escape` on the tool being active and placing a guide; verify tests cover every scenario of "Keys are only handled while a guide is being placed" in `actions/guide-tool`
- [x] 1.2 Discard the preview line when the tool is left while placing; verify tests for switching tool and for triggering the guide tool again leave no preview line and save nothing

## 2. Guide positions

- [x] 2.1 Place the initial preview line at the stage-relative pointer position over a frame; verify a test that confirms without moving, on a frame away from the origin, saves the pointer position
- [x] 2.2 Exclude the stroke from the position read on creation and keep the sign of frame values; verify tests at 10% and 100% zoom and with a pointer left of and above a frame, replacing the `Math.abs` expectations (suite 16)
- [x] 2.3 Do the same on drag end in `plugins/nodes-snapping/nodes-snapping.custom-guides.ts`; verify tests for a selected guide at 10% zoom and for a frame guide dragged left of and above its frame

## 3. Integration

- [x] 3.1 Run `npx vitest run src/actions/guide-tool src/plugins/nodes-snapping`, `npm run types:check` and `npm run lint`; verify all pass
- [x] 3.2 Check in a browser: after placing a guide, `Enter` adds a line in a host textarea and `Escape` leaves the active tool alone; a frame guide dragged outside its frame stays there; verify the result is noted in the pull request
- [x] 3.3 Link the pull request to a `bug` issue with `Closes #<n>`, creating the issue only with the author's approval; verify the link shows in the Development sidebar
