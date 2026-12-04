# Quickstart

Source: https://inditextech.github.io/weavejs/5.13.0/main/quickstart/

**Weave.js** is a framework for building collaborative visual tools. In this quickstart you use an AI coding agent to set up a Weave.js canvas that runs on your machine, on the [Standalone store](build/stores/standalone-store.md): no backend, no cloud service. You add the Weave.js Docs MCP, install the skills, and send one prompt.

## Prerequisites

- A coding agent that supports MCP servers and skills, such as OpenCode, Claude Code, Codex or GitHub Copilot CLI.
- An empty folder for the project, ideally an empty Git repository.
- A machine that meets the [requirements](requirements.md). The agent installs the pinned React, `konva` and `yjs` versions for you.
- Node.js `22.20.0` or later, which the skills command in step 2 needs. With an older Node.js, follow [the steps by hand](#by-hand).

## Step by step

### 1. Add the Weave.js Docs MCP

The [Weave.js Docs MCP](weave-docs-mcp.md) gives your agent the documentation and type signatures of the Weave.js version you use. Add it to your agent once, at project level, then restart the agent if it asks. Pick your agent:

- OpenCode
- Claude Code
- Codex
- GitHub Copilot CLI

```bash
opencode mcp add weave-docs -- npx -y @inditextech/weave-mcp@5.13.0
```

The command writes `opencode.json` in the project, and OpenCode starts the server in the project folder. Start a new session so the tools are loaded.

```bash
claude mcp add --scope project weave-docs -- npx -y @inditextech/weave-mcp@5.13.0
```

The command writes `.mcp.json` in the project. Claude Code asks you to approve a project server the first time you start it there. Check it with `claude mcp list`.

Add it to the project’s `.codex/config.toml`, which Codex reads for trusted projects:

```toml
[mcp_servers.weave-docs]
command = "npx"
args = ["-y", "@inditextech/weave-mcp@5.13.0"]
```

To add it for every project instead, run `codex mcp add weave-docs — npx -y @inditextech/weave-mcp@5.13.0`, which writes `~/.codex/config.toml`. Check it with `/mcp` in a Codex session.

Create `.mcp.json` in the project root, the file Claude Code also uses:

```json
{
  "mcpServers": {
    "weave-docs": { "type": "local", "command": "npx", "args": ["-y", "@inditextech/weave-mcp@5.13.0"] }
  }
}
```

Copilot CLI loads project servers after you confirm that you trust the folder. Check it with `copilot mcp list`, which shows `weave-docs` under the workspace servers.

The [MCP page](weave-docs-mcp.md) has the setup for other agents and a prompt that asks your AI to add it for you.

### 2. Install the skills

In the project folder:

```bash
npx skills add InditexTech/weavejs@5.13.0 --skill 'weave-*'
```

This installs the [Weave.js skills](skills.md): `weave-quickstart` and the workflow skills for custom nodes, upgrades, sync problems and server-side rendering. The command downloads the Weave.js repository, copies the skills into your project (`.agents/skills`, which OpenCode, Codex and GitHub Copilot CLI read, and a link in `.claude/skills` for Claude Code) and writes a `skills-lock.json`.

### 3. Send one prompt

Start your agent in the project folder and send:

```text
Use the weave-quickstart skill. Create a Vite + React + TypeScript app called my-board with a Weave.js canvas
on the Standalone store: select, rectangle and text tools, zoom and pan. Run it.
```

Name the skill in the prompt: agents do not always pick a skill on their own.

The agent creates `./my-board` with the files shown [below](#by-hand), installs the dependencies, builds the app and starts it. It also writes an `AGENTS.md` with a short block that tells future sessions which Weave.js version the project uses and how to read its documentation through the MCP, and a `CLAUDE.md` that points to it.

Open the address Vite prints, normally `http://localhost:5173`. Pick the Rectangle tool and drag on the canvas, use the Text tool to click and type, and use Zoom in, Zoom out and Pan to move around.

> **Note**
> The canvas lives in memory
>
> This app uses the Standalone store, so the canvas state is not saved: reloading the page starts an empty canvas, and no other user can join. To collaborate in real time, see [Choosing a store](build/stores/index.md#choosing-a-store).

## Without an AI agent

These are the files the agent creates. Create a folder and add them, then run `npm install` and `npm run dev`.

The versions of `konva`, `yjs` and React are pinned on purpose, because the Weave.js packages require them: see the [requirements](requirements.md#peer-dependencies). Do not create the project from a framework template and keep its defaults, because they may install a React version that Weave.js does not support.

package.json

```json
{
  "name": "my-board",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build"
  },
  "dependencies": {
    "@inditextech/weave-react": "5.13.0",
    "@inditextech/weave-renderer-konva-base": "5.13.0",
    "@inditextech/weave-sdk": "5.13.0",
    "@inditextech/weave-store-standalone": "5.13.0",
    "@inditextech/weave-types": "5.13.0",
    "konva": "10.0.2",
    "react": "18.3.1",
    "react-dom": "18.3.1",
    "yjs": "13.6.27"
  },
  "devDependencies": {
    "@types/react": "18.3.32",
    "@types/react-dom": "18.3.7",
    "typescript": "5.7.3",
    "vite": "6.4.5"
  }
}
```

tsconfig.json

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true
  },
  "include": ["src"]
}
```

index.html

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>my-board</title>
    <style>
      html, body, #root { height: 100%; margin: 0; }
    </style>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

src/main.tsx

```tsx
import React from 'react';
import { createRoot } from 'react-dom/client';
import { WeaveProvider, useWeave } from '@inditextech/weave-react';
import { WeaveKonvaBaseRenderer } from '@inditextech/weave-renderer-konva-base';
import {
  WeaveGroupNode,
  WeaveLayerNode,
  WeaveMoveToolAction,
  WeaveNodesSelectionPlugin,
  WeaveRectangleNode,
  WeaveRectangleToolAction,
  WeaveSelectionToolAction,
  WeaveStageNode,
  WeaveStagePanningPlugin,
  WeaveStageResizePlugin,
  WeaveStageZoomPlugin,
  WeaveTextNode,
  WeaveTextToolAction,
  WeaveZoomInToolAction,
  WeaveZoomOutToolAction,
} from '@inditextech/weave-sdk';
import { WeaveStoreStandalone } from '@inditextech/weave-store-standalone/client';
import { WEAVE_INSTANCE_STATUS } from '@inditextech/weave-types';

const FONTS = [{ id: 'Arial', name: 'Arial, sans-serif' }];

const createNodes = () => [new WeaveStageNode(), new WeaveLayerNode(), new WeaveGroupNode(), new WeaveRectangleNode(), new WeaveTextNode()];

const createActions = () => [
  new WeaveMoveToolAction(),
  new WeaveSelectionToolAction(),
  new WeaveRectangleToolAction(),
  new WeaveTextToolAction(),
  new WeaveZoomInToolAction(),
  new WeaveZoomOutToolAction(),
];

const createPlugins = () => [new WeaveStageResizePlugin(), new WeaveStagePanningPlugin(), new WeaveStageZoomPlugin(), new WeaveNodesSelectionPlugin()];

type Setup = {
  store: WeaveStoreStandalone;
  renderer: WeaveKonvaBaseRenderer;
  nodes: ReturnType<typeof createNodes>;
  actions: ReturnType<typeof createActions>;
  plugins: ReturnType<typeof createPlugins>;
};

const TOOLS = [
  { name: 'selectionTool', label: 'Select' },
  { name: 'rectangleTool', label: 'Rectangle' },
  { name: 'textTool', label: 'Text' },
  { name: 'moveTool', label: 'Pan' },
];

function Toolbar() {
  const instance = useWeave((state) => state.instance);
  const status = useWeave((state) => state.status);
  const actual = useWeave((state) => state.actions.actual);

  if (status !== WEAVE_INSTANCE_STATUS.RUNNING) {
    return <div style={{ position: 'absolute', top: 8, left: 8 }}>Loading...</div>;
  }

  return (
    <div style={{ position: 'absolute', top: 8, left: 8, display: 'flex', gap: 4 }}>
      {TOOLS.map((tool) => (
        <button key={tool.name} aria-pressed={actual === tool.name} onClick={() => instance?.triggerAction(tool.name)}>
          {tool.label}
        </button>
      ))}
      <button onClick={() => instance?.triggerAction('zoomInTool')}>Zoom in</button>
      <button onClick={() => instance?.triggerAction('zoomOutTool')}>Zoom out</button>
    </div>
  );
}

function Board() {
  // Weave.js destroys the store when the instance is destroyed, so a store cannot be reused:
  // everything the instance owns is created inside the effect.
  const [setup, setSetup] = React.useState<Setup | null>(null);

  React.useEffect(() => {
    const store = new WeaveStoreStandalone(
      { roomData: undefined },
      { getUser: () => ({ id: 'local-user', name: 'Local user', email: 'local@example.com' }) }
    );
    setSetup({ store, renderer: new WeaveKonvaBaseRenderer(), nodes: createNodes(), actions: createActions(), plugins: createPlugins() });
    return () => setSetup(null);
  }, []);

  if (!setup) return null;

  return (
    <WeaveProvider
      getContainer={() => document.getElementById('weave') as HTMLDivElement}
      store={setup.store}
      renderer={setup.renderer}
      fonts={FONTS}
      nodes={setup.nodes}
      actions={setup.actions}
      plugins={setup.plugins}
    >
      <div id="weave" style={{ width: '100%', height: '100%' }} />
      <Toolbar />
    </WeaveProvider>
  );
}

// No React.StrictMode: in development it unmounts the canvas before Weave.js has started,
// and Weave.js logs an error from destroy().
createRoot(document.getElementById('root') as HTMLElement).render(<Board />);
```

The registration is the minimal set for these tools: the stage, layer and group nodes, one node for each tool, the actions, and the plugins for selection, zoom, panning and resizing. See [what each action needs registered](build/actions/index.md#what-each-action-needs-registered).

## Next steps

- Read [Best practices](build/best-practices.md).
- Add more tools and nodes from the [Build](build/index.md) section.
- Make it collaborative with a store from [Choosing a store](build/stores/index.md#choosing-a-store).
- Learn how agents use the documentation in [Use Weave.js with AI](use-with-ai.md).
- To add Weave.js to an existing application, see [Add Weave.js to an existing app](add-to-existing-app.md).
- Browse complete working examples in the [weavejs-frontend](https://github.com/InditexTech/weavejs-frontend) and [weavejs-backend](https://github.com/InditexTech/weavejs-backend) showcase repositories. You can also point your coding agent at them.
