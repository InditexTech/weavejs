import { Weave, WeaveGroupNode, WeaveLayerNode, WeaveRectangleNode, WeaveStageNode, WeaveTextNode } from '@inditextech/weave-sdk';
import { setupCanvasBackend } from '@inditextech/weave-sdk/server';
import { WeaveKonvaBaseRenderer } from '@inditextech/weave-renderer-konva-base';
import { WeaveStoreStandalone } from '@inditextech/weave-store-standalone/server';

export async function renderRoom(roomData: string) {
  await setupCanvasBackend();

  const store = new WeaveStoreStandalone(
    { roomData },
    { getUser: () => ({ id: 'server', name: 'Server', email: 'server@example.com' }) }
  );

  const weave = new Weave(
    {
      store,
      renderer: new WeaveKonvaBaseRenderer(),
      nodes: [new WeaveStageNode(), new WeaveLayerNode(), new WeaveGroupNode(), new WeaveRectangleNode(), new WeaveTextNode()],
      actions: [],
      plugins: [],
      fonts: [],
    },
    { container: undefined, width: 800, height: 600 }
  );

  const ready = new Promise<void>((resolve) => {
    let roomLoaded = false;
    const check = () => {
      if (roomLoaded && weave.asyncElementsLoaded()) resolve();
    };
    weave.addEventListener('onRoomLoaded', (status: boolean) => {
      if (status) roomLoaded = true;
      check();
    });
    weave.addEventListener('onAsyncElementChange', check);
  });

  await weave.start();
  await ready;

  const { composites, width, height } = await weave.exportNodesServerSide([], (nodes) => nodes, {
    format: 'image/png',
    padding: 20,
    pixelRatio: 1,
    backgroundColor: '#FFFFFF',
  });
  await weave.destroy();

  return { composites, width, height };
}
