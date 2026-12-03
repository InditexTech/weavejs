# Requirements

Source: https://inditextech.github.io/weavejs/prerelease/main/requirements/

Before you begin, make sure your system meets the following requirements:

- macOS, Windows (WSL), or Linux.
- [Node.js](https://nodejs.org/es/download) `18.18.0` or later.

> **Note**
> UI agnostic
>
> Install Weave.js on top of any UI framework, such as Next.js, React, Angular, or Vue. As Weave.js is UI agnostic.

## Peer dependencies

- [React](https://reactjs.org/docs/create-a-new-react-app.html) and `react-dom`, `18.2.0` or later and earlier than `19`. With TypeScript, `@types/react` `18.3.1` or later and earlier than `19`, and the same range for `@types/react-dom`.
- [Konva](https://konvajs.org/) `10.0.2`, exactly.
- [Yjs](https://github.com/yjs/yjs) `13.6.27`, exactly.

> **Warning**
> Why React is a requirement?
>
> Weave.js uses a custom React Reconciler internally, so React must be installed as a peer dependency. Only specific React versions within the supported range are compatible. Some framework templates install React 19 by default: check the version your project has, and pin it to the supported range.

> **Note**
> Pinned on purpose
>
> The Weave.js packages require exactly these `konva` and `yjs` versions, so install them with an exact version and keep them when you upgrade Weave.js. The [Quickstart](quickstart.md#by-hand) lists a `package.json` with every pin, which CI checks against the packages on every change.

Although not required, some basic knowledge of [Konva.js](https://konvajs.org/docs/overview.html) can be helpful for further customizations.
