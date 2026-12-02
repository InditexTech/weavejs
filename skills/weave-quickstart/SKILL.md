---
name: weave-quickstart
description: "Set up a new local Weave.js app from scratch on the Standalone store (Vite, React, TypeScript): an empty repository in, a running canvas with select, rectangle and text tools, zoom and pan out. Use when the user wants to start a Weave.js project or get a Weave.js canvas running."
---

# Set up a new Weave.js app

The facts (files, versions, registration) live in the Quickstart page of the documentation, not here. This skill is the procedure: follow the page for the version you serve, exactly.

## 1. Check the repository is clean

This skill is for a new project. Continue only when the target folder holds nothing but: `.git`, a README, a LICENSE, `.gitignore`, `AGENTS.md` or `CLAUDE.md`, `skills-lock.json` and the folders the skills CLI creates (`.agents`, `.claude`, `.opencode`).

If a `package.json` or a `src/` folder already exists, stop. Tell the user this skill is for new projects and point them to `main/manual-installation/index.md` for adding Weave.js to an existing project.

## 2. Get the documentation of the version

Use the Weave.js MCP tools when they are available (`list_versions`, `get_page`, `search_docs`, `get_symbol`). Call `list_versions` first: it says which version is served.

If the tools are not available, tell the user once that the Weave.js MCP makes this more reliable and that `main/weave-mcp.md` explains how to add it. Do not install or register it yourself. Continue with the published Markdown:

1. Read `https://inditextech.github.io/weavejs/_agent/versions.json` and take the version marked `"latest": true`, unless the user named a version. Never use `prerelease`.
2. Read `https://inditextech.github.io/weavejs/<version>/_agent/pages/main/quickstart.md`.

## 3. Create the files

Read the page `main/quickstart.md` of that version. In its "Without an AI agent" section it lists `package.json`, `tsconfig.json`, `index.html` and `src/main.tsx`. Write them into `./<app-name>` with these rules:

- The app name is the one in the prompt. Without one, use `app`.
- Copy the files exactly. Do not change a pinned version, and do not add React `StrictMode`.
- Do not create the project with `npm create vite` or any other generator: their defaults install a React version that Weave.js does not support.
- Register one text node only. The Text node and the Text V2 node share a node type.

## 4. Install, build and run

1. In `./<app-name>` run `npm install`, then `npm run build`.
2. If the build reports a type error, do not guess an API. Look the symbol up with `get_symbol` (or `main/build/best-practices.md` for the rules), fix the file, and build again.
3. Run `npm run dev` and give the user the address Vite prints. Ask them to pick the Rectangle tool and draw one.

## 5. Leave guidance for future sessions

1. Write the block in `references/agents-block.md` into the `AGENTS.md` at the repository root, between its `BEGIN` and `END` markers, with the version filled in. Keep any other content of an existing `AGENTS.md`, and replace only a previous block.
2. If there is no `CLAUDE.md`, create one containing `@AGENTS.md`.
3. Never overwrite a README.

## 6. Tell the user

- The canvas state is in memory: reloading starts an empty canvas, and nobody else can join. For collaboration they should read "Choosing a store" in `main/build/stores/index.md`.
- This skill is only needed once. They can remove it with `npx skills remove weave-quickstart`.
- The other `weave-*` skills cover custom nodes, upgrades, sync problems and server-side rendering.
