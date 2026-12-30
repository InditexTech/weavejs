# Keyboard shortcuts for arranging

Source: https://inditextech.github.io/weavejs/prerelease/main/build/keyboard-shortcuts/

Weave registers no keyboard shortcuts for arranging: your app owns its keyboard. This is a recommended map, close to the one design tools use.

| Shortcut | Action |
| --- | --- |
| Alt+A | Align left |
| Alt+H | Align horizontal centres |
| Alt+D | Align right |
| Alt+W | Align top |
| Alt+V | Align middle |
| Alt+S | Align bottom |
| Alt+Shift+H | Distribute horizontally |
| Alt+Shift+V | Distribute vertically |
| Alt+G | Arrange in a grid |

On macOS, Alt is Option and changes the character typed, so match the physical key with `event.code`:

```ts
const SHORTCUTS: Record<string, () => void> = {
  KeyA: () =>
    instance.triggerAction("alignNodesTool", { alignTo: "left-horizontal" }),
  KeyG: () => instance.triggerAction("arrangeNodesTool", { layout: "grid" }),
};

window.addEventListener("keydown", (event) => {
  const typing = (event.target as HTMLElement).closest(
    "input, textarea, [contenteditable]"
  );
  const plain = event.altKey && !event.shiftKey && !event.ctrlKey && !event.metaKey;
  if (typing || !plain || !SHORTCUTS[event.code]) return;

  event.preventDefault();
  SHORTCUTS[event.code]();
});
```

The actions are [align](actions/align-nodes-tool.md), [distribute](actions/distribute-nodes-tool.md) and [arrange](actions/arrange-nodes-tool.md).
