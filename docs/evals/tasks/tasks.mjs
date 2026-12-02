// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Agent tasks on features introduced in recent releases. Each one is graded without a human:
// the solution must type-check against the installed SDK (5.12.0, so invented names fail) and
// pass the structural checks. `since` is the release that introduced the feature.
//
// Prompts describe what the user needs, not which classes to use.

const FILE = 'src/solution.ts'
const BOARD =
  'The project has `src/base.ts` with `createWeave(store, { nodes, actions, plugins })`, which already sets up the renderer, the stage, a layer and groups. Use it.'

import { gradeScratch } from './grade-scratch.mjs'

const LEGACY_BOARD = `import { Weave, WeaveRegularPolygonNode, WeaveRegularPolygonToolAction, type WeaveStore } from '@inditextech/weave-sdk';
import { createWeave } from './base';

export function createBoard(store: WeaveStore): Weave {
  return createWeave(store, {
    nodes: [new WeaveRegularPolygonNode()],
    actions: [new WeaveRegularPolygonToolAction()],
  });
}
`

const SERVER_WITHOUT_PERSISTENCE = `import { WeaveWebsocketsServer } from '@inditextech/weave-store-websockets/server';

export function createRealtimeServer(): WeaveWebsocketsServer {
  return new WeaveWebsocketsServer({
    performUpgrade: async () => true,
    extractRoomId: (request) => new URL(request.url ?? '', 'http://localhost').searchParams.get('roomId') ?? '',
  });
}
`

// \`skill\` names the workflow skill a task is about: a skill is justified when the task passes with
// it and fails without it. \`workspace: 'empty'\` starts from a clean repository; \`files\` are fixture
// files written before the agent starts; \`grade\` replaces the type-check grading.
export const tasks = [
  {
    id: 'sticky-note',
    since: '5.9.0',
    file: FILE,
    prompt: `Our board app needs sticky notes. In ${FILE}, export \`createBoard(store: WeaveStore): Weave\` that returns a Weave instance where users can place sticky notes, and \`startPlacingStickyNote(weave: Weave): void\` that activates the tool for placing them. ${BOARD}`,
    checks: [
      { kind: 'new', name: 'WeaveStickyNoteNode', describe: 'registers the sticky note node' },
      { kind: 'new', name: 'WeaveStickyNoteToolAction', describe: 'registers the sticky note tool' },
      { kind: 'call', name: 'triggerAction', arg0: 'stickyNoteTool', describe: 'activates the tool by its name' },
    ],
  },
  {
    id: 'sticky-note-native-label',
    since: '5.9.0',
    file: FILE,
    prompt: `Sticky notes on our board must be edited with the on-canvas text editing engine, not the DOM textarea overlay. In ${FILE}, export \`createBoard(store: WeaveStore): Weave\` for a board with sticky notes and the tool to place them. ${BOARD}`,
    checks: [
      { kind: 'new', name: 'WeaveStickyNoteNode', property: ['engine', 'native'], describe: 'configures the native label engine' },
      { kind: 'new', name: 'WeaveStickyNoteToolAction', describe: 'registers the sticky note tool' },
    ],
  },
  {
    id: 'text-v2-rich',
    since: '5.7.0',
    file: FILE,
    prompt: `Text on our board must be edited natively on the canvas. We also want a second text tool, named "richTextTool", that creates rich text. In ${FILE}, export \`createBoard(store: WeaveStore): Weave\` with both text tools registered, and \`startRichText(weave: Weave): void\` that activates the rich one. ${BOARD}`,
    checks: [
      { kind: 'new', name: 'WeaveTextV2Node', describe: 'registers the native text node' },
      { kind: 'new', name: 'WeaveTextToolAction', property: ['name', 'richTextTool'], describe: 'registers a text tool named richTextTool' },
      { kind: 'call', name: 'triggerAction', arg0: 'richTextTool', describe: 'activates the rich text tool' },
    ],
  },
  {
    id: 'stroke-eraser',
    since: '5.11.0',
    file: FILE,
    prompt: `Our board has freehand drawing. Users must be able to erase just the part of a stroke they drag over, with a square eraser 40 pixels wide, and not delete the whole stroke. In ${FILE}, export \`createBoard(store: WeaveStore): Weave\` with drawing and that eraser, and \`startErasing(weave: Weave): void\` that activates it. ${BOARD}`,
    checks: [
      { kind: 'new', name: 'WeaveBrushToolAction', describe: 'registers the brush tool' },
      { kind: 'new', name: 'WeaveStrokeNode', describe: 'registers the stroke node' },
      { kind: 'new', name: 'WeaveStrokeEraserToolAction', property: ['shape', 'square'], describe: 'uses a square eraser' },
      { kind: 'new', name: 'WeaveStrokeEraserToolAction', property: ['size', 40], describe: 'uses a 40 px eraser' },
      { kind: 'call', name: 'triggerAction', arg0: 'strokeEraserTool', describe: 'activates the eraser' },
    ],
  },
  {
    id: 'brush-instrument',
    since: '5.11.0',
    file: FILE,
    prompt: `Our board has freehand drawing. Add a "highlighter" button's behavior: in ${FILE}, export \`createBoard(store: WeaveStore): Weave\` with freehand drawing, and \`startHighlighter(weave: Weave): void\` that selects the highlighter pen on the drawing tool and then activates it. ${BOARD}`,
    checks: [
      { kind: 'new', name: 'WeaveBrushToolAction', describe: 'registers the brush tool' },
      { kind: 'call', name: 'setInstrument', arg0: 'highlighter', describe: 'selects the highlighter instrument' },
      { kind: 'call', name: 'triggerAction', arg0: 'brushTool', describe: 'activates the brush tool' },
    ],
  },
  {
    id: 'image-flip',
    since: '5.7.0',
    file: FILE,
    prompt: `Add a "flip horizontally" feature. In ${FILE}, export \`flipSelectedImages(weave: Weave): void\` that flips every selected image node horizontally and ignores other selected nodes.`,
    checks: [
      { kind: 'call', name: 'flipImage', property: ['axis', 'horizontal'], describe: 'flips horizontally with the image API' },
      { kind: 'call', name: 'getSelectedNodes', describe: 'reads the selected nodes' },
    ],
  },
  {
    id: 'frame-edge',
    since: '5.8.0',
    file: FILE,
    prompt: `Users struggle to select frames by their edge. In ${FILE}, export \`createBoard(store: WeaveStore): Weave\` with frames whose clickable band along each edge is 12 pixels wide. ${BOARD}`,
    checks: [{ kind: 'new', name: 'WeaveFrameNode', property: ['edgeHitWidth', 12], describe: 'sets the frame edge hit width to 12' }],
  },
  {
    id: 'polygon-hexagon',
    since: '5.0.0',
    file: FILE,
    prompt: `Our board needs a tool to draw hexagons. In ${FILE}, export \`createBoard(store: WeaveStore): Weave\` with the polygon node and a polygon tool that draws hexagons by default. ${BOARD}`,
    checks: [
      { kind: 'new', name: 'WeavePolygonNode', describe: 'registers the polygon node' },
      { kind: 'new', name: 'WeavePolygonToolAction', arg0: 'hexagon', describe: 'sets the hexagon preset' },
    ],
  },
  {
    id: 'redis-horizontal-sync',
    since: '5.12.0',
    file: FILE,
    prompt: `We run several instances of our real-time backend behind a load balancer. In ${FILE}, export \`createRealtimeServer()\` that returns a Weave.js WebSocket store server, accepts every upgrade, reads the room id from the "roomId" query parameter of the request URL, and keeps the instances in sync through Redis at host "redis", port 6379 and key prefix "weave:".`,
    checks: [
      { kind: 'new', name: 'WeaveWebsocketsServer', property: ['type', 'redis'], describe: 'enables Redis horizontal sync' },
      { kind: 'new', name: 'WeaveWebsocketsServer', property: ['port', 6379], describe: 'uses port 6379' },
      { kind: 'new', name: 'WeaveWebsocketsServer', property: ['keyPrefix', 'weave:'], describe: 'uses the key prefix' },
    ],
  },
  {
    id: 'ssr-export',
    since: '5.9.0',
    skill: 'weave-ssr-export',
    file: FILE,
    prompt: `We need a job that renders a saved room without a browser. In ${FILE}, export \`async function renderRoom(roomData: string)\` that renders the base64 room data headless on Node.js, waits until the room is loaded and its images have finished loading, and returns the image tiles and size ready to composite into a PNG with a white background.`,
    checks: [
      { kind: 'call', name: 'setupCanvasBackend', describe: 'sets up the server canvas backend' },
      { kind: 'new', name: 'WeaveStoreStandalone', describe: 'uses the standalone store' },
      { kind: 'call', name: 'asyncElementsLoaded', describe: 'waits for async elements' },
      { kind: 'call', name: 'exportNodesServerSide', property: ['format', 'image/png'], describe: 'exports server-side as PNG' },
    ],
  },
  {
    id: 'quickstart-scratch',
    since: '5.13.0',
    skill: 'weave-quickstart',
    workspace: 'empty',
    prompt:
      'Create a Vite + React + TypeScript app called my-board with a Weave.js canvas on the Standalone store: select, rectangle and text tools, zoom and pan. Install its dependencies and run the build to check it. Do not start a development server.',
    grade: gradeScratch,
  },
  {
    id: 'custom-node',
    since: '2.0.0',
    skill: 'weave-custom-node',
    file: FILE,
    prompt: `Our board needs a new kind of node: a "badge", a small rounded rectangle with a text label. In ${FILE}, export \`class WeaveBadgeNode extends WeaveNode\` for the node type "badge", and \`createBoard(store: WeaveStore): Weave\` that registers it. ${BOARD}`,
    checks: [
      { kind: 'class', extends: 'WeaveNode', methods: ['onRender', 'onUpdate'], describe: 'extends WeaveNode with onRender and onUpdate' },
      { kind: 'new', name: 'WeaveBadgeNode', describe: 'registers the badge node' },
    ],
  },
  {
    id: 'upgrade-deprecated',
    since: '5.7.0',
    skill: 'weave-upgrade',
    file: FILE,
    files: { 'src/solution.ts': LEGACY_BOARD },
    prompt: `We are upgrading Weave.js to the latest release. ${FILE} uses APIs that are deprecated. Replace them with the replacement the documentation names, keeping the behavior: a board with a tool that draws hexagons. Keep \`createBoard(store: WeaveStore): Weave\`. ${BOARD}`,
    checks: [
      { kind: 'absent-new', name: 'WeaveRegularPolygonNode', describe: 'no longer uses the deprecated regular polygon node' },
      { kind: 'absent-new', name: 'WeaveRegularPolygonToolAction', describe: 'no longer uses the deprecated regular polygon tool' },
      { kind: 'new', name: 'WeavePolygonNode', describe: 'uses the polygon node' },
      { kind: 'new', name: 'WeavePolygonToolAction', arg0: 'hexagon', describe: 'draws hexagons with the polygon tool' },
    ],
  },
  {
    id: 'persist-rooms',
    since: '1.0.0',
    skill: 'weave-debug-sync',
    file: FILE,
    files: { 'src/solution.ts': SERVER_WITHOUT_PERSISTENCE },
    prompt: `After our real-time server restarts, every room comes back empty. ${FILE} creates the server. Make it keep each room in a file in the ./rooms folder, one file per room, and load it again when the room is opened.`,
    checks: [
      { kind: 'new', name: 'WeaveWebsocketsServer', hasProperty: 'persistRoom', describe: 'persists rooms' },
      { kind: 'new', name: 'WeaveWebsocketsServer', hasProperty: 'fetchRoom', describe: 'loads rooms' },
      { kind: 'call', name: 'writeFile', describe: 'writes the room to a file' },
      { kind: 'call', name: 'readFile', describe: 'reads the room from a file' },
    ],
  },
]
