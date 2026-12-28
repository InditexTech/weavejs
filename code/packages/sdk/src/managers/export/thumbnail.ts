// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Konva from 'konva';
import type { Weave } from '@/weave';
import type { WeaveNode } from '@/nodes/node';
import { WEAVE_LOW_QUALITY_RENDER_ATTR } from '@/constants';
import { prepareForCapture } from '@/utils/capture';
import type {
  WeaveExportThumbnailOptions,
  WeaveExportThumbnailResult,
} from './types';

type Settings = WeaveExportThumbnailOptions &
  Required<
    Pick<
      WeaveExportThumbnailOptions,
      | 'area'
      | 'maxWidth'
      | 'mimeType'
      | 'backgroundColor'
      | 'hideFrameTitles'
      | 'includeComments'
      | 'timeoutMs'
    >
  >;

const DEFAULTS = {
  area: 'content' as const,
  maxWidth: 480,
  mimeType: 'image/png',
  backgroundColor: '#ffffff',
  hideFrameTitles: false,
  includeComments: false,
  timeoutMs: 10_000,
};

const POLL_MS = 100;
/** Time a batch of nodes may draw before the browser gets the thread back. */
const BATCH_MS = 8;
const COMMENT_NODE_TYPE = 'comment';

type Area = { x: number; y: number; width: number; height: number };

const intersects = (a: Area, b: Area) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;

const union = (boxes: Area[]): Area | undefined => {
  if (boxes.length === 0) {
    return undefined;
  }
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));

  return {
    x,
    y,
    width: Math.max(...boxes.map((box) => box.x + box.width)) - x,
    height: Math.max(...boxes.map((box) => box.y + box.height)) - y,
  };
};

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Renders a small picture of the board: copies of the nodes of the main layer
 * in the area, drawn off screen in batches, with the downscaled bitmaps of the
 * images and laid out as at 100% zoom. The live stage is not changed.
 */
export class WeaveThumbnailExporter {
  constructor(private readonly instance: Weave) {}

  async export(
    options: WeaveExportThumbnailOptions = {}
  ): Promise<WeaveExportThumbnailResult | null> {
    const settings: Settings = { ...DEFAULTS, ...options };

    if (this.instance.isServerSide()) {
      throw new Error('Thumbnails can only be exported in a browser');
    }
    if (Number.isNaN(Number(settings.maxWidth)) || settings.maxWidth <= 0) {
      throw new Error('maxWidth must be greater than 0');
    }

    const incomplete = await this.waitForNodes(settings);
    const snapshot = this.snapshot(settings);
    if (!snapshot) {
      return null;
    }

    return await this.render(snapshot.nodes, snapshot.area, settings, [
      ...incomplete,
    ]);
  }

  // The top level nodes to draw, with their box in document coordinates.
  private candidates(includeComments: boolean) {
    const layer = this.instance.getMainLayer();
    if (!layer) {
      throw new Error('Main layer not found');
    }

    return layer.getChildren().filter((node) => {
      const nodeType = node.getAttrs().nodeType;
      // temporary shapes of the tools have no type
      return (
        !!nodeType &&
        node.isVisible() &&
        (includeComments || nodeType !== COMMENT_NODE_TYPE)
      );
    });
  }

  private boxOf(node: Konva.Node): Area {
    return node.getExportClientRect({
      relativeTo: this.instance.getMainLayer(),
    });
  }

  private inArea(area: Area | 'content', includeComments: boolean) {
    const nodes = this.candidates(includeComments);

    return area === 'content'
      ? nodes
      : nodes.filter((node) => intersects(this.boxOf(node), area));
  }

  // Waits for what is pending in the area, and returns the ids of the nodes
  // that will not be drawn as they should.
  private async waitForNodes({ area, includeComments, timeoutMs }: Settings) {
    const deadline = Date.now() + timeoutMs;

    for (;;) {
      const pending: string[] = [];
      const unavailable: string[] = [];

      const visit = (node: Konva.Node) => {
        const nodeType = node.getAttrs().nodeType;
        const status = nodeType
          ? this.instance
              .getNodeHandler<WeaveNode>(nodeType)
              ?.getCaptureStatus?.(node)
          : undefined;
        if (status === 'pending') {
          pending.push(node.id());
        }
        if (status === 'unavailable') {
          unavailable.push(node.id());
        }
        (node as Konva.Container).getChildren?.().forEach(visit);
      };
      this.inArea(area, includeComments).forEach(visit);

      if (pending.length === 0 || Date.now() >= deadline) {
        return new Set([...pending, ...unavailable]);
      }

      await wait(Math.min(POLL_MS, Math.max(0, deadline - Date.now())));
    }
  }

  // Copies the nodes while they are laid out as at 100%, all in one go.
  private snapshot(settings: Settings) {
    const { area, includeComments, hideFrameTitles } = settings;
    const restore = prepareForCapture(
      this.instance,
      this.candidates(includeComments),
      { hideFrameTitles }
    );

    try {
      const live = this.inArea(area, includeComments);
      const bounds =
        area === 'content' ? union(live.map((n) => this.boxOf(n))) : area;
      if (!bounds || bounds.width <= 0 || bounds.height <= 0) {
        return null;
      }

      const nodes = live.map((node) => node.clone() as Konva.Node);
      if (!includeComments) {
        nodes.forEach((node) =>
          (node as Konva.Container)
            .find?.(
              (child: Konva.Node) =>
                child.getAttrs().nodeType === COMMENT_NODE_TYPE
            )
            .forEach((comment) => comment.destroy())
        );
      }

      return { nodes, area: bounds };
    } finally {
      restore();
    }
  }

  private async render(
    nodes: Konva.Node[],
    area: Area,
    settings: Settings,
    incomplete: string[]
  ): Promise<WeaveExportThumbnailResult> {
    const { maxWidth, maxHeight, mimeType, quality, backgroundColor } =
      settings;

    const scale = Math.min(
      1,
      maxWidth / area.width,
      maxHeight ? maxHeight / area.height : 1
    );
    const width = Math.max(1, Math.round(area.width * scale));
    const height = Math.max(1, Math.round(area.height * scale));

    const stage = new Konva.Stage({
      container: document.createElement('div'),
      width,
      height,
      [WEAVE_LOW_QUALITY_RENDER_ATTR]: true,
    });

    try {
      const layer = new Konva.Layer({ listening: false });
      // the nodes are drawn one by one, never the whole layer
      layer.batchDraw = () => layer;
      layer.draw = () => layer;
      stage.add(layer);
      layer.position({ x: -area.x * scale, y: -area.y * scale });
      layer.scale({ x: scale, y: scale });

      const canvas = layer.getCanvas();
      canvas.setPixelRatio(1);
      stage.bufferCanvas.setPixelRatio(1);

      const context = canvas.getContext();
      context.save();
      context.setAttr('fillStyle', backgroundColor);
      context.fillRect(0, 0, width, height);
      context.restore();

      let batchStart = performance.now();
      for (const node of nodes) {
        layer.add(node as Konva.Group);
        node.drawScene(canvas);
        node.destroy();

        if (performance.now() - batchStart >= BATCH_MS) {
          await wait(0);
          batchStart = performance.now();
        }
      }

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas._canvas.toBlob(resolve, mimeType, quality)
      );
      if (!blob) {
        throw new Error('Failed to generate image blob');
      }

      return { blob, width, height, incomplete };
    } finally {
      stage.destroy();
    }
  }
}
