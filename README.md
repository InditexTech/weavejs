<!--
SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)

SPDX-License-Identifier: Apache-2.0
-->

<a id="readme-top"></a>

[![Contributors][contributors-shield]][contributors-url]
[![Forks][forks-shield]][forks-url]
[![Stargazers][stars-shield]][stars-url]
[![Issues][issues-shield]][issues-url]
[![project_license][license-shield]][license-url]

<br />
<div align="center">
  <a href="https://github.com/InditexTech/weavejs">
    <picture>
      <img src="images/logo.png" alt="Weave.js logo" width="80" height="80">
    </picture>
  </a>

<h3 align="center">Weave.js</h3>

  <p align="center">
    Free, open source library to build real-time collaboration applications like whiteboards, <br /> diagram editors, etc. on HTML5 Canvas with your own UI!
    <br />
    <a href="https://inditextech.github.io/weavejs/latest/main/"><strong>Explore the docs »</strong></a>
    <br />
    <br />
    <a href="https://github.com/InditexTech/weavejs/issues/new?labels=bug&template=bug-report.md">Report Bug</a>
    &middot;
    <a href="https://github.com/InditexTech/weavejs/issues/new?labels=enhancement&template=feature-request.md">Request Feature</a>
  </p>
</div>

## About The Project

> [!NOTE]
> **Disclaimer:** Weave.js has been used in Inditex internal production apps for the past 4 months. Our documentation need more battle testing in the open source world. Weave.js will remove this disclaimer when we're happy with the DX.

https://github.com/user-attachments/assets/fefb88ca-056f-4c39-9191-7490c57f6928

Weave.js is a powerful headless framework for building end-to-end collaborative whiteboard applications. Aimed at developers, it provides all the building blocks to develop visual collaborative canvas applications, while handling user interactions to enable real-time collaboration among multiple users.

It provides robust synchronization of a shared-state based on [Yjs][Yjs-url] and [SyncedStore][SyncedStore-url] as well as an extensible API to streamline the development of interactive, collaborative applications. Rendering is handled using [Konva.js][Konva-url] and a custom [React Reconciler][ReactReconciler-url].

### Related repos

- Weave.js [showcase backend](https://github.com/InditexTech/weavejs-backend)
- Weave.js [showcase frontend](https://github.com/InditexTech/weavejs-frontend)

## Prerequisites

- **Node.js:** `18.18.0` or later.
- **Package Manager:** `pnpm` is used in the examples below. `npm` or `yarn` can also be used.
- **React:** `18.2.0` (or `<19.0.0`) is required as a peer dependency.

For a complete understanding of the requirements and detailed setup instructions, please visit the [official documentation](https://inditextech.github.io/weavejs/latest/main/requirements/).

## Quickstart

Set up a Weave.js canvas that runs on your machine, with no backend, using an AI coding agent. Use the latest release for `<version>`.

1. Add the Weave.js Docs MCP to your agent, at project level (OpenCode and Claude Code shown; Codex and GitHub Copilot CLI are in the [MCP guide](https://inditextech.github.io/weavejs/latest/main/weave-mcp/)):

   ```bash
   opencode mcp add weave-docs -- npx -y @inditextech/weave-mcp@<version>
   claude mcp add --scope project weave-docs -- npx -y @inditextech/weave-mcp@<version>
   ```

2. Install the Weave.js skills in your project folder (needs Node.js `22.20.0` or later):

   ```bash
   npx skills add InditexTech/weavejs@<version> --skill 'weave-*'
   ```

3. Send one prompt to your agent:

   ```text
   Use the weave-quickstart skill. Create a Vite + React + TypeScript app called my-board with a Weave.js canvas
   on the Standalone store: select, rectangle and text tools, zoom and pan. Run it.
   ```

The full guide, with the steps by hand for readers without an agent, is the [quickstart guide][docs-quick-start-url]. To make the canvas collaborative, see the [store guide](https://inditextech.github.io/weavejs/latest/main/build/stores/#choosing-a-store).

## Documentation

To unlock the full potential of Weave.js, we recommend exploring our official documentation:

- **[Full Documentation & Guides][docs-url]:** Your complete reference for all features and APIs.
- **[Architecture Overview][docs-architecture]:** Get a high-level understanding of the framework's design and core principles.

## Roadmap

The following table provides a high-level overview of our approximate roadmap. For detailed information on planned features and the most current timeline, please consult the official Weave.js [roadmap][docs-roadmap-url].

| Quarter | Focus Area                                               |
| ------- | -------------------------------------------------------- |
| Q2 2026 | Other cloud providers stores                             |
| Q3 2026 | Koa server, Fastify server, NestJS server                |
| Q4 2026 | Bindings kit for Vue, Bindings for Svelte                |

## Contributing

We welcome contributions from the community! Whether you're fixing a bug, adding a new feature, or improving documentation, your help is valuable.

Before you start, please take a moment to read our [Contributing Guide](CONTRIBUTING.md). It provides detailed instructions on how to get your contributions accepted. Please note that you'll need to sign our [Contributor License Agreement (CLA)](https://github.com/InditexTech/foss/blob/main/CLA.md) before we can accept your pull request.

Here's a quick overview of how you can contribute:

1. **Discuss:** Open an [issue](https://github.com/InditexTech/weavejs/issues/new/choose) to discuss the changes you'd like to make.
2. **Fork & Branch:** Fork the repository and create a new branch for your work.
3. **Develop:** Make your changes, following the project's coding style. Our `CONTRIBUTING.md` has detailed instructions on setting up your development environment.
4. **Pull Request:** Open a pull request and link it to the issue you created.

We look forward to your contributions!

## License

This project is licensed under the terms of the [Apache-2.0](LICENSE) license.

© 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)

<p align="right">(<a href="#readme-top">back to top</a>)</p>

[contributors-shield]: https://img.shields.io/github/contributors/InditexTech/weavejs.svg?style=for-the-badge
[contributors-url]: https://github.com/InditexTech/weavejs/graphs/contributors
[forks-shield]: https://img.shields.io/github/forks/InditexTech/weavejs.svg?style=for-the-badge
[forks-url]: https://github.com/InditexTech/weavejs/network/members
[stars-shield]: https://img.shields.io/github/stars/InditexTech/weavejs.svg?style=for-the-badge
[stars-url]: https://github.com/InditexTech/weavejs/stargazers
[issues-shield]: https://img.shields.io/github/issues/InditexTech/weavejs.svg?style=for-the-badge
[docs-url]: https://inditextech.github.io/weavejs
[docs-architecture]: https://inditextech.github.io/weavejs/latest/main/architecture/
[docs-quick-start-url]: https://inditextech.github.io/weavejs/latest/main/quickstart/
[docs-roadmap-url]: https://inditextech.github.io/weavejs/latest/main/roadmap/
[issues-url]: https://github.com/InditexTech/weavejs/issues
[license-shield]: https://img.shields.io/github/license/InditexTech/weavejs.svg?style=for-the-badge
[license-url]: https://github.com/InditexTech/weavejs/blob/master/LICENSE.txt
[product-screenshot]: images/screenshot.png
[Konva-url]: https://github.com/konvajs/konva
[Yjs-url]: https://github.com/yjs/yjs
[SyncedStore-url]: https://github.com/yousefed/SyncedStore
[ReactReconciler-url]: https://github.com/facebook/react/tree/main/packages/react-reconciler
