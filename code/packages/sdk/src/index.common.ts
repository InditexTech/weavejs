// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

export { Weave } from './weave';
export * from './managers/cloning.types';

// Nodes base class and types
export { WeaveNode } from './nodes/node';
export * from './nodes/types';

// Action base class and types
export { WeaveAction } from './actions/action';
export * from './actions/types';

// Plugin base class and types
export { WeavePlugin } from './plugins/plugin';

// Public utils
export * from './utils/utils';
export * from './utils/image';
export {
  getAlignMoves,
  getDistributeMoves,
  getEnclosingBox,
  getGridMoves,
  getGridPositions,
  getJustifiedBoxes,
  getMasonryBoxes,
  getMasonryOrder,
  getReadingOrder,
  type WeaveArrangeMove,
  type WeaveDistributeGeometryOptions,
  type WeaveGridGeometryOptions,
  type WeaveJustifiedGeometryOptions,
  type WeaveMasonryGeometryOptions,
} from './utils/arrange';

// Types
export * from './types';

// Document state API for low-level manipulation
export * from './state.manipulation';

// Store
export { WeaveStore } from './stores/store';
export { defaultInitialState } from './stores/default-initial-state';
export { applyServerInitialState } from './stores/initial-state';
export * from './stores/types';

// Renderer
export { WeaveRenderer } from './renderer/renderer';

// Managers
export * from './managers/mutex/types';

// Provided Nodes
export { WeaveStageNode } from './nodes/stage/stage';
export * from './nodes/stage/constants';
export { WeaveLayerNode } from './nodes/layer/layer';
export * from './nodes/layer/types';
export type { WeaveViewportCullingConfig } from './utils/viewport-culling';
export type { WeaveStageMotionOptions } from './utils/stage-motion';
export * from './nodes/layer/constants';
export { WeaveGroupNode } from './nodes/group/group';
export * from './nodes/group/constants';
export * from './nodes/group/types';
export { WeaveRectangleNode } from './nodes/rectangle/rectangle';
export * from './nodes/rectangle/constants';
export * from './nodes/rectangle/types';
export { WeaveEllipseNode } from './nodes/ellipse/ellipse';
export * from './nodes/ellipse/constants';
export * from './nodes/ellipse/types';
export { WeaveLineNode } from './nodes/line/line';
export * from './nodes/line/constants';
export * from './nodes/line/types';
export { WeaveTextNode } from './nodes/text/text';
export * from './nodes/text/constants';
export * from './nodes/text/types';
export {
  WeaveTextV2Node,
  WeaveTextV2Shape,
  TextLayoutEngine,
} from './nodes/text-v2';
export type { TextV2ShapeConfig } from './nodes/text-v2';
export { WeaveImageNode } from './nodes/image/image';
export * from './nodes/image/constants';
export * from './nodes/image/types';
export { WEAVE_LOW_QUALITY_RENDER_ATTR } from './constants';
export {
  defaultImageLoadingRender,
  defaultImagePendingRender,
  defaultImageErrorRender,
} from './nodes/image/loading-renderers';
export {
  applyImageAdjustments,
  areImageAdjustmentsEqual,
  isNeutralImageAdjustments,
} from './nodes/image/adjustments/kernel';
export * from './nodes/image/adjustments/constants';
export * from './nodes/image/adjustments/types';
export { WeaveStarNode } from './nodes/star/star';
export * from './nodes/star/constants';
export * from './nodes/star/types';
export { WeaveArrowNode } from './nodes/arrow/arrow';
export * from './nodes/arrow/constants';
export * from './nodes/arrow/types';
export { WeaveRegularPolygonNode } from './nodes/regular-polygon/regular-polygon';
export * from './nodes/regular-polygon/constants';
export * from './nodes/regular-polygon/types';
export { WeavePolygonNode } from './nodes/polygon/polygon';
export * from './nodes/polygon/constants';
export * from './nodes/polygon/types';
export * from './nodes/polygon/presets';
export { WeaveFrameNode } from './nodes/frame/frame';
export * from './nodes/frame/constants';
export * from './nodes/frame/types';
export { WeaveStrokeNode } from './nodes/stroke/stroke';
export * from './nodes/stroke/constants';
export * from './nodes/stroke/types';
export type {
  WeaveErasureBounds,
  WeaveStrokeCircleErasure,
  WeaveStrokeErasure,
  WeaveStrokeSquareErasure,
  WeaveVisibleExtent,
} from './nodes/stroke/render/erasure';
export type {
  WeaveStrokeCut,
  WeaveStrokeVisibleRange,
} from './nodes/stroke/render/visible-range';
export { WeaveStrokeSingleNode } from './nodes/stroke-single/stroke-single';
export * from './nodes/stroke-single/constants';
export * from './nodes/stroke-single/types';
export { WeaveCommentNode } from './nodes/comment/comment';
export * from './nodes/comment/constants';
export * from './nodes/comment/types';
export { WeaveVideoNode } from './nodes/video/video';
export * from './nodes/video/constants';
export * from './nodes/video/types';
export { WeaveMeasureNode } from './nodes/measure/measure';
export * from './nodes/measure/constants';
export * from './nodes/measure/types';
export { WeaveConnectorNode } from './nodes/connector/connector';
export * from './nodes/connector/constants';
export * from './nodes/connector/types';
export { WeaveStickyNoteNode } from './nodes/sticky-note/sticky-note';
export * from './nodes/sticky-note/constants';
export * from './nodes/sticky-note/types';

// Shared shape label utilities
export * from './nodes/shared/shape-label.types';
export * from './nodes/shared/shape-label.constants';
export * from './nodes/shared/shape-label.utils';

// Provided Actions
export { WeaveZoomOutToolAction } from './actions/zoom-out-tool/zoom-out-tool';
export * from './actions/zoom-out-tool/types';
export { WeaveZoomInToolAction } from './actions/zoom-in-tool/zoom-in-tool';
export * from './actions/zoom-in-tool/types';
export { WeaveFitToScreenToolAction } from './actions/fit-to-screen-tool/fit-to-screen-tool';
export * from './actions/fit-to-screen-tool/types';
export { WeaveFitToSelectionToolAction } from './actions/fit-to-selection-tool/fit-to-selection-tool';
export * from './actions/fit-to-selection-tool/types';
export { WeaveMoveToolAction } from './actions/move-tool/move-tool';
export * from './actions/move-tool/constants';
export * from './actions/move-tool/types';
export { WeaveSelectionToolAction } from './actions/selection-tool/selection-tool';
export * from './actions/selection-tool/constants';
export * from './actions/selection-tool/types';
export { WeaveEraserToolAction } from './actions/eraser-tool/eraser-tool';
export * from './actions/eraser-tool/constants';
export * from './actions/eraser-tool/types';
export { WeaveStrokeEraserToolAction } from './actions/stroke-eraser-tool/stroke-eraser-tool';
export * from './actions/stroke-eraser-tool/constants';
export * from './actions/stroke-eraser-tool/types';
export { WeaveRectangleToolAction } from './actions/rectangle-tool/rectangle-tool';
export * from './actions/rectangle-tool/constants';
export * from './actions/rectangle-tool/types';
export { WeaveEllipseToolAction } from './actions/ellipse-tool/ellipse-tool';
export * from './actions/ellipse-tool/constants';
export * from './actions/ellipse-tool/types';
export { WeavePenToolAction } from './actions/pen-tool/pen-tool';
export * from './actions/pen-tool/constants';
export * from './actions/pen-tool/types';
export { WeaveLineToolAction } from './actions/line-tool/line-tool';
export * from './actions/line-tool/constants';
export * from './actions/line-tool/types';
export { WeaveBrushToolAction } from './actions/brush-tool/brush-tool';
export * from './actions/brush-tool/constants';
export * from './actions/brush-tool/types';
export * from './actions/brush-tool/profiles';
export * from './actions/brush-tool/tunables/types';
export * from './actions/brush-tool/tunables/descriptors';
export * from './actions/brush-tool/tunables/presets';
export * from './actions/brush-tool/tunables/validate';
export * from './actions/brush-tool/tunables/config-io';
export { WeaveTextToolAction } from './actions/text-tool/text-tool';
export * from './actions/text-tool/constants';
export * from './actions/text-tool/types';
export { WeaveImageToolAction } from './actions/image-tool/image-tool';
export * from './actions/image-tool/constants';
export * from './actions/image-tool/types';
export { WeaveImagesToolAction } from './actions/images-tool/images-tool';
export * from './actions/images-tool/constants';
export * from './actions/images-tool/types';
export { WeaveStarToolAction } from './actions/star-tool/star-tool';
export * from './actions/star-tool/constants';
export * from './actions/star-tool/types';
export { WeaveArrowToolAction } from './actions/arrow-tool/arrow-tool';
export * from './actions/arrow-tool/constants';
export * from './actions/arrow-tool/types';
export { WeaveStrokeToolAction } from './actions/stroke-tool/stroke-tool';
export * from './actions/stroke-tool/constants';
export * from './actions/stroke-tool/types';
export { WeaveRegularPolygonToolAction } from './actions/regular-polygon-tool/regular-polygon-tool';
export * from './actions/regular-polygon-tool/constants';
export * from './actions/regular-polygon-tool/types';
export { WeavePolygonToolAction } from './actions/polygon-tool/polygon-tool';
export * from './actions/polygon-tool/constants';
export * from './actions/polygon-tool/types';
export { WeaveFrameToolAction } from './actions/frame-tool/frame-tool';
export * from './actions/frame-tool/constants';
export * from './actions/frame-tool/types';
export { WeaveExportStageToolAction } from './actions/export-stage-tool/export-stage-tool';
export * from './actions/export-stage-tool/types';
export { WeaveExportNodesToolAction } from './actions/export-nodes-tool/export-nodes-tool';
export * from './actions/export-nodes-tool/types';
export { WeaveAlignNodesToolAction } from './actions/align-nodes-tool/align-nodes-tool';
export type {
  WeaveAlignNodesOptions,
  WeaveAlignPreview,
  WeaveAlignPreviewMove,
  WeaveAlignPreviewTarget,
  WeaveArrangeMoveAs,
  WeaveArrangeReference,
  WeaveArrangeRefusal,
  WeaveArrangeResult,
  WeaveArrangeSkipped,
  WeaveArrangeSkipReason,
  WeaveNodesArrangedEvent,
  WeaveDistributeNodesOptions,
} from './managers/arrange';
export * from './actions/align-nodes-tool/constants';
export * from './actions/align-nodes-tool/types';
export { WeaveDistributeNodesToolAction } from './actions/distribute-nodes-tool/distribute-nodes-tool';
export * from './actions/distribute-nodes-tool/constants';
export * from './actions/distribute-nodes-tool/types';
export { WeaveMatchSizeNodesToolAction } from './actions/match-size-nodes-tool/match-size-nodes-tool';
export * from './actions/match-size-nodes-tool/constants';
export * from './actions/match-size-nodes-tool/types';
export { WeaveArrangeNodesToolAction } from './actions/arrange-nodes-tool/arrange-nodes-tool';
export * from './actions/arrange-nodes-tool/constants';
export * from './actions/arrange-nodes-tool/types';
export type { WeaveArrangeNodesOptions } from './managers/arrange-layout';
export type {
  WeaveMatchSizeNodesOptions,
  WeaveMatchSizeTarget,
} from './managers/arrange-size';
export { WeaveCommentToolAction } from './actions/comment-tool/comment-tool';
export * from './actions/comment-tool/constants';
export * from './actions/comment-tool/types';
export { WeaveVideoToolAction } from './actions/video-tool/video-tool';
export * from './actions/video-tool/constants';
export * from './actions/video-tool/types';
export { WeaveMeasureToolAction } from './actions/measure-tool/measure-tool';
export * from './actions/measure-tool/constants';
export * from './actions/measure-tool/types';
export { WeaveConnectorToolAction } from './actions/connector-tool/connector-tool';
export * from './actions/connector-tool/constants';
export * from './actions/connector-tool/types';
export { WeaveGuideToolAction } from './actions/guide-tool/guide-tool';
export type {
  GuideToolActionTriggerParams,
  GuideToolPlacingGuide,
} from './actions/guide-tool/types';
export * from './actions/guide-tool/constants';
export * from './actions/guide-tool/types';
export { WeaveStickyNoteToolAction } from './actions/sticky-note-tool/sticky-note-tool';
export * from './actions/sticky-note-tool/constants';
export * from './actions/sticky-note-tool/types';

// Provided Plugins
export { WeaveStageGridPlugin } from './plugins/stage-grid/stage-grid';
export * from './plugins/stage-grid/constants';
export * from './plugins/stage-grid/types';
export { WeaveStageRulersPlugin } from './plugins/stage-rulers/stage-rulers';
export * from './plugins/stage-rulers/constants';
export * from './plugins/stage-rulers/types';
export { WeaveStagePanningPlugin } from './plugins/stage-panning/stage-panning';
export * from './plugins/stage-panning/constants';
export * from './plugins/stage-panning/types';
export { WeaveStageMinimapPlugin } from './plugins/stage-minimap/stage-minimap';
export * from './plugins/stage-minimap/constants';
export * from './plugins/stage-minimap/types';
export { WeaveStageResizePlugin } from './plugins/stage-resize/stage-resize';
export { WeaveStageZoomPlugin } from './plugins/stage-zoom/stage-zoom';
export * from './plugins/stage-zoom/constants';
export * from './plugins/stage-zoom/types';
export { WeaveNodesSelectionPlugin } from './plugins/nodes-selection/nodes-selection';
export * from './plugins/nodes-selection/constants';
export * from './plugins/nodes-selection/types';
export { WeaveNodesMultiSelectionFeedbackPlugin } from './plugins/nodes-multi-selection-feedback/nodes-multi-selection-feedback';
export * from './plugins/nodes-multi-selection-feedback/constants';
export * from './plugins/nodes-multi-selection-feedback/types';
export { WeaveConnectedUsersPlugin } from './plugins/connected-users/connected-users';
export * from './plugins/connected-users/types';
export { WeaveUsersSelectionPlugin } from './plugins/users-selection/users-selection';
export * from './plugins/users-selection/constants';
export * from './plugins/users-selection/types';
export { WeaveUsersPointersPlugin } from './plugins/users-pointers/users-pointers';
export * from './plugins/users-pointers/constants';
export * from './plugins/users-pointers/types';
export { WeaveUsersPresencePlugin } from './plugins/users-presence/users-presence';
export * from './plugins/users-presence/constants';
export * from './plugins/users-presence/types';
export { WeaveContextMenuPlugin } from './plugins/context-menu/context-menu';
export * from './plugins/context-menu/types';
export { WeaveStageDropAreaPlugin } from './plugins/stage-drop-area/stage-drop-area';
export * from './plugins/stage-drop-area/constants';
export * from './plugins/stage-drop-area/types';
export { WeaveCopyPasteNodesPlugin } from './plugins/copy-paste-nodes/copy-paste-nodes';
export * from './plugins/copy-paste-nodes/constants';
export * from './plugins/copy-paste-nodes/types';
export { WeaveCommentsRendererPlugin } from './plugins/comments-renderer/comments-renderer';
export * from './plugins/comments-renderer/constants';
export * from './plugins/comments-renderer/types';
export { WeaveStageKeyboardMovePlugin } from './plugins/stage-keyboard-move/stage-keyboard-move';
export * from './plugins/stage-keyboard-move/constants';
export { WeaveNodesSnappingPlugin } from './plugins/nodes-snapping/nodes-snapping';
export * from './plugins/nodes-snapping/constants';
export * from './plugins/nodes-snapping/types';
export type {
  WeaveExportThumbnailOptions,
  WeaveExportThumbnailResult,
} from './managers/export/types';
export type { WeaveCaptureOptions, WeaveCaptureStatus } from './nodes/node';
