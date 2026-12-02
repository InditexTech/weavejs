# Setup

Source: https://inditextech.github.io/weavejs/prerelease/store-standalone/setup/

## Dependencies

### External dependencies

- [konva](https://www.npmjs.com/package/konva) package, pinned to one exact release by the Weave.js packages
- [yjs](https://www.npmjs.com/package/yjs) package, pinned to one exact release by the Weave.js packages
- [canvas](https://www.npmjs.com/package/canvas) or [skia-canvas](https://www.npmjs.com/package/skia-canvas) package, only to render on the server. The browser does not need them. See [Server-side rendering](../main/build/server-side-rendering.md).

### Package dependencies

This package is dependant on:

- [Weave.js types](../types/index.md) package
- [Weave.js SDK](../sdk/index.md) package

## Installation

```shell
npm install @inditextech/weave-store-standalone
```
