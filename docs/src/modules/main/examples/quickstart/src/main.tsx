// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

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
