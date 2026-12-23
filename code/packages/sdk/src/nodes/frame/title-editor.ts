// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type Konva from 'konva';
import type { Weave } from '@/weave';
import {
  resumeNodesSelection,
  suspendNodesSelection,
} from '@/nodes/shared/shape-label.edit-shared';
import type { GroupFrame } from './group-frame';
import type {
  WeaveFrameNodeOnFrameTitleEditEndEvent,
  WeaveFrameNodeOnFrameTitleEditStartEvent,
  WeaveFrameProperties,
} from './types';
import type { WeaveNodesLock } from '@/managers/mutex/types';

export const WEAVE_FRAME_TITLE_EDIT_LOCK_OPERATION = 'frame-title-edit';

const LISTENERS_NAMESPACE = '.weaveFrameTitleEdit';

type OpenParams = {
  frame: GroupFrame;
  config: WeaveFrameProperties;
  commit: (title: string) => void;
};

export class WeaveFrameTitleEditor {
  private editLock: WeaveNodesLock | null = null;
  private readonly instance: Weave;
  private editing = false;
  private frameId: string | null = null;
  private input: HTMLInputElement | null = null;
  private baseWidth = 0;
  private repositionScheduled = false;
  private commit: ((title: string) => void) | null = null;
  private abortController: AbortController | null = null;

  constructor(instance: Weave) {
    this.instance = instance;
  }

  isEditing(): boolean {
    return this.editing;
  }

  isEditingFrame(frameId: string): boolean {
    return this.editing && this.frameId === frameId;
  }

  open({ frame, config, commit }: OpenParams): boolean {
    if (this.editing) {
      return false;
    }

    const frameId = frame.id();
    const title = this.findTitle(frameId, frame);
    if (!title) {
      return false;
    }

    this.editLock = this.instance.acquireNodesLock([frameId], {
      operation: WEAVE_FRAME_TITLE_EDIT_LOCK_OPERATION,
    });
    if (!this.editLock) {
      return false;
    }

    this.editing = true;
    this.frameId = frameId;
    this.commit = commit;

    suspendNodesSelection(this.instance);

    title.visible(false);
    title.getLayer()?.batchDraw();

    const stage = this.instance.getStage();
    this.abortController = new AbortController();

    const input = document.createElement('input');
    input.type = 'text';
    input.id = `${frameId}_title_input`;
    input.value = (frame.getAttrs().title as string | undefined) ?? '';
    this.input = input;
    this.applyStaticStyle(input, config);
    input.style.visibility = 'hidden';
    stage.container().appendChild(input);

    stage.on(
      ['dragmove', 'xChange', 'yChange', 'scaleXChange', 'scaleYChange']
        .map((event) => `${event}${LISTENERS_NAMESPACE}`)
        .join(' '),
      () => this.scheduleReposition()
    );
    frame.on(
      ['xChange', 'yChange', 'dragmove']
        .map((event) => `${event}${LISTENERS_NAMESPACE}`)
        .join(' '),
      () => this.scheduleReposition()
    );

    this.setupInputEvents(input);

    this.reposition();
    input.style.visibility = '';

    requestAnimationFrame(() => {
      if (this.input !== input) {
        return;
      }
      this.reposition();
      input.focus({ preventScroll: true });
      input.select();
    });

    this.instance.emitEvent<WeaveFrameNodeOnFrameTitleEditStartEvent>(
      'onFrameTitleEditStart',
      { nodeId: frameId }
    );

    return true;
  }

  save(): void {
    this.finish(false);
  }

  cancel(): void {
    this.finish(true);
  }

  private setupInputEvents(input: HTMLInputElement): void {
    const signal = this.abortController?.signal;
    if (!signal) {
      return;
    }
    this.instance
      .getEventsController()
      .signal.addEventListener('abort', () => this.abortController?.abort(), {
        once: true,
        signal,
      });

    const stop = (e: Event) => e.stopPropagation();

    input.addEventListener(
      'keydown',
      (e) => {
        e.stopPropagation();
        if (e.isComposing) {
          return;
        }
        if (e.code === 'Enter' || e.code === 'NumpadEnter') {
          e.preventDefault();
          this.save();
          return;
        }
        if (e.code === 'Escape') {
          e.preventDefault();
          this.cancel();
          return;
        }
        this.fitWidth();
      },
      { signal }
    );
    input.addEventListener('keyup', stop, { signal });
    input.addEventListener('keypress', stop, { signal });
    input.addEventListener(
      'input',
      (e) => {
        e.stopPropagation();
        this.fitWidth();
      },
      { signal }
    );
    input.addEventListener('pointerdown', stop, { signal });
    input.addEventListener('pointerup', stop, { signal });
    input.addEventListener('dblclick', stop, { signal });

    // A text-selection drag starts inside the input and may end outside it:
    // that must not count as an outside click.
    let pointerDownInside = false;
    const isInsideInput = (e: Event) => {
      const path = e.composedPath?.() ?? [];
      return path.includes(input) || e.target === input;
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownInside = isInsideInput(e);
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (pointerDownInside || isInsideInput(e)) {
        pointerDownInside = false;
        return;
      }
      this.save();
    };

    // Registered on the next tick so the pointer events of the gesture that
    // opened the editor are not taken as an outside click.
    setTimeout(() => {
      if (this.input !== input) {
        return;
      }
      window.addEventListener('pointerdown', handlePointerDown, {
        signal,
        capture: true,
      });
      window.addEventListener('pointerup', handlePointerUp, {
        signal,
        capture: true,
      });
    }, 0);
  }

  private applyStaticStyle(
    input: HTMLInputElement,
    config: WeaveFrameProperties
  ): void {
    const fontStyle = config.fontStyle ?? '';
    let fontWeight = 'normal';
    const matchNumber = /\d+/.exec(fontStyle);
    if (fontStyle.includes('bold')) {
      fontWeight = 'bold';
    }
    if (matchNumber) {
      fontWeight = matchNumber[0];
    }

    const style = input.style;
    style.position = 'absolute';
    style.boxSizing = 'border-box';
    style.border = '0';
    style.outline = 'none';
    style.margin = '0';
    style.padding = '0';
    style.background = 'transparent';
    style.color = config.fontColor;
    style.caretColor = config.fontColor;
    style.fontFamily = config.fontFamily;
    style.fontWeight = fontWeight;
    style.fontStyle = fontStyle.includes('italic') ? 'italic' : 'normal';
    style.whiteSpace = 'pre';
    style.overflow = 'hidden';
  }

  private findTitle(frameId: string, fallback?: Konva.Group) {
    const stage = this.instance.getStage();
    const live = stage.findOne<Konva.Group>(`#${frameId}`) ?? fallback;
    return live?.findOne<Konva.Text>(`#${frameId}-title`);
  }

  private findFrame(): GroupFrame | undefined {
    if (!this.frameId) {
      return undefined;
    }
    return (
      this.instance.getStage().findOne<GroupFrame>(`#${this.frameId}`) ??
      undefined
    );
  }

  // Konva batches the transform of a `setPosition` and fires the change events
  // before the absolute transform is refreshed, so the position is read right
  // after the batch, still before the next paint.
  private scheduleReposition(): void {
    if (this.repositionScheduled) {
      return;
    }
    this.repositionScheduled = true;
    queueMicrotask(() => {
      this.repositionScheduled = false;
      this.reposition();
    });
  }

  private reposition(): void {
    const input = this.input;
    if (!input || !this.frameId) {
      return;
    }

    const frame = this.findFrame();
    if (!frame) {
      return;
    }

    // Keep the title strip up to date with the current zoom (`screen` sizing).
    frame.layoutTitle?.();

    const title = this.findTitle(this.frameId, frame);
    if (!title) {
      return;
    }
    if (title.visible()) {
      title.visible(false);
    }

    const stage = this.instance.getStage();
    const upscaleScale = (stage.getAttr('upscaleScale') as number) ?? 1;
    const topLeft = title.getAbsoluteTransform().point({ x: 0, y: 0 });
    const absScale = title.getAbsoluteScale();
    const fontSize = title.fontSize() * absScale.x * upscaleScale;
    const stripHeight = title.height() * absScale.y * upscaleScale;

    const frameWidth =
      ((frame.getAttrs().frameWidth as number | undefined) ?? 0) *
      absScale.x *
      upscaleScale;
    const textWidth = title.width() * absScale.x * upscaleScale;

    this.baseWidth = Math.max(frameWidth, textWidth);

    const style = input.style;
    style.left = `${topLeft.x * upscaleScale}px`;
    style.top = `${topLeft.y * upscaleScale}px`;
    style.height = `${stripHeight}px`;
    style.fontSize = `${fontSize}px`;
    style.lineHeight = `${stripHeight}px`;

    this.fitWidth();
  }

  // The input always shows the whole title: it is at least as wide as the
  // frame and the title, and grows when the typed text is longer.
  private fitWidth(): void {
    const input = this.input;
    if (!input) {
      return;
    }
    const baseWidth = this.baseWidth;
    input.style.width = `${baseWidth}px`;
    const needed = input.scrollWidth;
    if (needed > baseWidth) {
      const fontSize = Number.parseFloat(input.style.fontSize) || 0;
      input.style.width = `${needed + fontSize}px`;
    }
  }

  private finish(cancel: boolean): void {
    const input = this.input;
    const frameId = this.frameId;
    if (!this.editing || !input || !frameId) {
      return;
    }

    const frame = this.findFrame();
    const previousTitle = (frame?.getAttrs().title as string | undefined) ?? '';
    const text = input.value.trim();
    const cancelled = cancel || text === '';
    const nextTitle = cancelled ? previousTitle : text;
    const shouldWrite = !cancelled && nextTitle !== previousTitle;
    const commit = this.commit;

    this.teardown(input);

    if (shouldWrite) {
      commit?.(nextTitle);
    }

    const liveFrame = this.instance
      .getStage()
      .findOne<GroupFrame>(`#${frameId}`);
    if (liveFrame) {
      this.findTitle(frameId, liveFrame)?.visible(true);
      liveFrame.layoutTitle?.();
      liveFrame.getLayer()?.batchDraw();
    }

    this.instance.emitEvent<WeaveFrameNodeOnFrameTitleEditEndEvent>(
      'onFrameTitleEditEnd',
      { nodeId: frameId, title: nextTitle, cancelled }
    );
  }

  private teardown(input: HTMLInputElement): void {
    const frameId = this.frameId;
    const frame = this.findFrame();

    this.abortController?.abort();
    this.abortController = null;

    this.instance.getStage().off(LISTENERS_NAMESPACE);
    frame?.off(LISTENERS_NAMESPACE);

    input.remove();
    this.input = null;
    this.editing = false;
    this.frameId = null;
    this.commit = null;

    this.editLock?.release();
    resumeNodesSelection(this.instance, frameId);
  }
}
