# Weave instance

Source: https://inditextech.github.io/weavejs/prerelease/main/build/weave/

## Weave instance

In order to start using Weave.js, first you need to instantiate the Weave class.

## Building blocks

A building block is typically a simple, well-defined unit—like a shape, a UI component, or a plugin—that does one thing well. You can mix and match these blocks to assemble more advanced features or entire applications. **Weave.js** provides a set of well-defined building blocks:

[Nodes](nodes/index.md)

Nodes are the fundamental visual building blocks in Weave.js. They are primarily based on Konva.js primitives (shapes and groups) and represent everything rendered on the canvas.

[Plugins](plugins/index.md)

Plugins extend and enhance Weave.js’s core functionality. Whether it’s selection handling, canvas panning, zooming, or custom behaviors, plugins allow you to modular add or override features without cluttering the core logic.

[Actions](actions/index.md)

Actions are how user interactions are interpreted and executed within Weave.js. From adding new Nodes to the canvas to triggering selection or transformation, Actions provide a clean and consistent way to handle event-driven logic.

[Stores](stores/index.md)

Stores are responsible for managing the shared-state, persist it and the real-time communication between peers. A Store on the backend, manages the application’s shared-state, real-time synchronization and persistence, on the frontend, a client is provided to connect to the backend.

## Example of building blocks

- A **Node** like a rectangle or text element is a building block of the *visual canvas*.
- A **Plugin** that handles zooming is a building block for *enhancing logic*.
- An **Action** to add a Node to the canvas is a building block for *user workflows*.

Just like LEGO pieces, these building blocks are designed to fit together, letting developers construct complex behavior without starting from scratch each time.
