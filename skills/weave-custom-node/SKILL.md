---
name: weave-custom-node
description: Create a custom Weave.js node. Use when the app needs a canvas element the built-in nodes do not provide.
---

# Create a custom Weave.js node

Read the facts in the documentation for the installed version; this skill is the procedure.

## Before you start

1. Find the installed `@inditextech/weave-sdk` version in the project's lockfile.
2. Read, in the documentation for that version (Markdown pages, see the project's `AGENTS.md`):
   - `sdk/api-reference/nodes/node.md`: the `WeaveNode` base class and its hooks.
   - The guide and the API page of the built-in node closest to what you need (`main/build/nodes/<node>.md`, `sdk/api-reference/nodes/<node>.md`). Use it as the pattern.
3. Check the node does not already exist. List the nodes in `main/build/nodes/`.

## Steps

1. Explore the project: where the Weave instance is created, and how nodes are registered there.
2. Create the node class extending `WeaveNode`.
   - Give it a unique node type. A Weave instance has one handler per node type, so a type already used by a built-in node cannot be registered twice.
   - Implement the two abstract members: `onRender(props)`, which returns the Konva group or shape for the node, and `onUpdate(nodeInstance, nextProps)`, which applies new props to it.
   - Call the base class helpers the built-in nodes use for selection, dragging and hover instead of reimplementing them.
   - Override `onDestroy` if the node holds listeners or resources.
3. Register an instance of the class in the `nodes` of the Weave configuration, next to the stage and layer nodes.
4. Create the node's state with the handler's `create(key, props)` or `weave.addNode(...)` and check it renders.
5. If users should place it with a tool, write a custom action. Use the `weave-*` documentation for actions (`sdk/api-reference/actions/action.md`).

## Verify

- The project type-checks.
- The node renders, can be selected, moved, resized and deleted, and survives a reload of the room (it serializes back to state).
- Two connected users both see it.

Do not copy API details from memory into the answer: link the documentation pages you used.
