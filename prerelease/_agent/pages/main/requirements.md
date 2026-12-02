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

- [React](https://reactjs.org/docs/create-a-new-react-app.html) `18.2.0` or less than `19.x`.

> **Warning**
> Why React is a requirement?
>
> Weave.js uses a custom React Reconciler internally, so React must be installed as a peer dependency. Only specific React versions within the supported range are compatible.

Although not required, some basic knowledge of [Konva.js](https://konvajs.org/docs/overview.html) can be helpful for further customizations.
