# Setup

Source: https://inditextech.github.io/weavejs/prerelease/store-websockets/setup/

## Dependencies

### Backend-side dependencies

- [canvas](https://www.npmjs.com/package/canvas) package
- [ws](https://www.npmjs.com/package/ws) package
- [y-protocols](https://www.npmjs.com/package/y-protocols) package
- [yjs](https://www.npmjs.com/package/yjs) package
- [ioredis](https://www.npmjs.com/package/ioredis) package, only to sync several instances of the server through Redis with `horizontalSyncHandlerConfig`. It is an optional peer dependency: npm doesn’t install it, and browser applications never need it.

### Frontend-side dependencies

This package is dependant on:

- [Weave.js types](../types/index.md) package
- [Weave.js SDK](../sdk/index.md) package

## Installation

```shell
npm install @inditextech/weave-store-websockets
```
