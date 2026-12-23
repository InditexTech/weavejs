// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Konva from 'konva';
import {
  type WeaveElementAttributes,
  type WeaveElementInstance,
} from '@inditextech/weave-types';
import { WeaveNodesSelectionPlugin } from '@/plugins/nodes-selection/nodes-selection';
import { Weave } from '@/weave';
import { WeaveImageNode } from './image';
import type {
  WeaveImageCropAnchorPosition,
  WeaveImageOnCropEndEvent,
  WeaveImageTriggerCropOptions,
} from './types';
import { WEAVE_STAGE_DEFAULT_MODE } from '../stage/constants';
import { WEAVE_NODES_SELECTION_KEY } from '@/plugins/nodes-selection/constants';
import { WEAVE_IMAGE_CROP_ANCHOR_POSITION } from './constants';

const SNAP = 8;

const APP_CONTROL_SELECTOR = [
  'a[href]',
  'button',
  'input',
  'select',
  'textarea',
  '[contenteditable]:not([contenteditable="false"])',
  '[role="button"]',
  '[role="menuitem"]',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

export class WeaveImageCrop {
  private readonly instance!: Weave;
  private readonly image!: Konva.Group;
  private readonly internalImage!: Konva.Image;
  private cropImage!: Konva.Image;
  private readonly cropGroup!: Konva.Group;
  private cropRect!: Konva.Rect;
  private imageOffsetX!: number;
  private imageOffsetY!: number;
  private grid!: Konva.Group;
  private transformer!: Konva.Transformer;
  private readonly node: WeaveImageNode;
  private onClose: () => void;
  private readonly handleHide: (e: KeyboardEvent) => void;

  constructor(
    instance: Weave,
    node: WeaveImageNode,
    image: Konva.Group,
    internalImage: Konva.Image,
    clipGroup: Konva.Group
  ) {
    this.instance = instance;
    this.node = node;
    this.image = image;
    this.internalImage = internalImage;
    this.cropGroup = clipGroup;
    this.onClose = () => {};
    this.handleHide = this.hide.bind(this);
  }

  /**
   * Mirrors the start of a segment inside a container along one axis:
   * the segment [start, start + length] inside [0, size] becomes
   * [size - start - length, size - start]. Used to convert between visual
   * space (what the user sees on a flipped image) and source space (where
   * the crop information is stored). It is its own inverse.
   */
  static mirrorOffset(start: number, length: number, size: number): number {
    return size - start - length;
  }

  /**
   * Returns the offset (in uncropped display units) of the visible crop
   * window inside the visually rendered uncropped image, along with the real
   * scale. When the image is flipped the stored crop (source space) is
   * mirrored to match what the user sees.
   */
  private getVisualCropOffset(imageAttrs: WeaveElementAttributes) {
    const actualScale =
      imageAttrs.uncroppedImage.width / imageAttrs.imageInfo.width;
    const cropScale = imageAttrs.cropInfo
      ? imageAttrs.cropInfo.scaleX
      : actualScale;
    const realScale = actualScale / cropScale;

    let x = 0;
    let y = 0;
    if (imageAttrs.cropInfo) {
      x = imageAttrs.cropInfo.x * realScale;
      y = imageAttrs.cropInfo.y * realScale;
      if (imageAttrs.flipX === true) {
        x = WeaveImageCrop.mirrorOffset(
          x,
          imageAttrs.cropInfo.width * realScale,
          imageAttrs.uncroppedImage.width
        );
      }
      if (imageAttrs.flipY === true) {
        y = WeaveImageCrop.mirrorOffset(
          y,
          imageAttrs.cropInfo.height * realScale,
          imageAttrs.uncroppedImage.height
        );
      }
    }

    return { x, y, realScale };
  }

  private setupCropImage(imageAttrs: WeaveElementAttributes, visible: boolean) {
    this.cropGroup.destroyChildren();

    const { x, y, realScale } = this.getVisualCropOffset(imageAttrs);

    const flipX = imageAttrs.flipX === true;
    const flipY = imageAttrs.flipY === true;

    this.cropImage = new Konva.Image({
      x: -x,
      y: -y,
      width: imageAttrs.uncroppedImage.width,
      height: imageAttrs.uncroppedImage.height,
      scaleX: flipX ? -1 : 1,
      scaleY: flipY ? -1 : 1,
      offsetX: flipX ? imageAttrs.uncroppedImage.width : 0,
      offsetY: flipY ? imageAttrs.uncroppedImage.height : 0,
      image: this.internalImage.image(),
      crop: undefined,
      visible,
      listening: false,
      draggable: false,
    });

    return { realScale, offsetX: x, offsetY: y };
  }

  show(onClose: () => void, options: WeaveImageTriggerCropOptions): void {
    this.onClose = onClose;

    const nodesSelectionPlugin = this.getNodesSelectionPlugin();
    if (nodesSelectionPlugin) {
      nodesSelectionPlugin.disable();
    }

    this.node.clearCache(this.image as WeaveElementInstance);

    this.image.setAttrs({ cropping: true });
    this.image.listening(false);

    const imageAttrs = this.image.getAttrs();

    this.internalImage.hide();

    const { realScale, offsetX, offsetY } = this.setupCropImage(
      imageAttrs,
      true
    );

    this.imageOffsetX = offsetX;
    this.imageOffsetY = offsetY;

    const cropModeConfiguration = this.node.getConfiguration().cropMode;

    this.cropRect = new Konva.Rect({
      x: 0,
      y: 0,
      width: imageAttrs.cropInfo
        ? imageAttrs.cropInfo.width * realScale
        : imageAttrs.uncroppedImage.width,
      height: imageAttrs.cropInfo
        ? imageAttrs.cropInfo.height * realScale
        : imageAttrs.uncroppedImage.height,
      fill: cropModeConfiguration.overlay.fill,
      stroke: 'transparent',
      strokeWidth: 0,
      strokeScaleEnabled: false,
      draggable: !(options?.cmdCtrl?.triggered ?? false),
      rotation: 0,
    });

    this.transformer = new Konva.Transformer({
      id: `${this.image.getAttrs().id}_transformer`,
      x: 0,
      y: 0,
      flipEnabled: false,
      keepRatio: false,
      ignoreStroke: false,
      rotateEnabled: false,
      borderStroke: cropModeConfiguration.selection.borderStroke,
      borderStrokeWidth: cropModeConfiguration.selection.borderStrokeWidth,
      anchorStyleFunc: (anchor: Konva.Rect) => {
        const tokens = anchor.name().split(' ');
        const position = tokens[0];
        cropModeConfiguration.selection.anchorStyleFunc(
          anchor,
          position as WeaveImageCropAnchorPosition
        );
      },
      anchorStroke: 'black',
      enabledAnchors: [
        'top-left',
        'top-center',
        'top-right',
        'middle-right',
        'bottom-left',
        'middle-left',
        'bottom-right',
        'bottom-center',
      ],
      anchorDragBoundFunc: (_, newPos) => {
        let closestSnap: Konva.Vector2d = newPos;
        let minDist = 10;

        const nodeRotation = this.image.getAbsoluteRotation();

        const stage = this.instance.getStage();
        const rotation = nodeRotation * (Math.PI / 180);
        const center = this.cropImage.getAbsolutePosition();
        const width = this.cropImage.width() * stage.scaleX();
        const height = this.cropImage.height() * stage.scaleY();
        // a flipped crop image uses scale -1 plus an offset equal to its size,
        // so it still covers [origin, origin + size]: no offset to apply
        const offset = {
          x: this.cropImage.scaleX() < 0 ? 0 : this.cropImage.offsetX(),
          y: this.cropImage.scaleY() < 0 ? 0 : this.cropImage.offsetY(),
        };

        const corners = [
          { x: -offset.x, y: -offset.y }, // top-left
          { x: width - offset.x, y: -offset.y }, // top-right
          { x: width - offset.x, y: height - offset.y }, // bottom-right
          { x: -offset.x, y: height - offset.y }, // bottom-left
        ].map((pt) => {
          const cos = Math.cos(rotation);
          const sin = Math.sin(rotation);
          return {
            x: center.x + pt.x * cos - pt.y * sin,
            y: center.y + pt.x * sin + pt.y * cos,
          };
        });

        const edges = [
          [corners[0], corners[1]],
          [corners[1], corners[2]],
          [corners[2], corners[3]],
          [corners[3], corners[0]],
        ];

        for (const [a, b] of edges) {
          const candidate = this.closestPointOnLine(newPos, a, b);
          const dist = Math.hypot(
            newPos.x - candidate.x,
            newPos.y - candidate.y
          );

          if (dist < minDist) {
            closestSnap = candidate;
            minDist = dist;
          }
        }

        return closestSnap;
      },
      rotation: 0,
    });

    this.grid = new Konva.Group({
      listening: false,
      draggable: false,
    });

    const cropRect = this.cropRect.getClientRect({
      relativeTo: this.cropGroup,
      skipStroke: true,
    });
    this.drawGrid(0, 0, cropRect.width, cropRect.height);

    const handleGrid = () => {
      const cropRect = this.cropRect.getClientRect({
        relativeTo: this.cropGroup,
        skipStroke: true,
      });

      this.drawGrid(cropRect.x, cropRect.y, cropRect.width, cropRect.height);
    };

    this.instance.addEventListener(
      'onActiveActionChange',
      (activeAction: string | undefined) => {
        if (typeof activeAction !== 'undefined') {
          this.cancel();
        }
      }
    );

    this.cropRect.on('dragstart', (e) => {
      this.instance.emitEvent('onDrag', e.target);
    });
    this.cropRect.on('dragmove', () => {
      handleGrid();
    });
    this.cropRect.on('dragend', () => {
      this.instance.emitEvent('onDrag', null);
    });

    this.cropRect.on('transformstart', (e) => {
      this.instance.emitEvent('onTransform', e.target);
    });
    this.cropRect.on('transform', () => {
      handleGrid();
    });
    this.cropRect.on('transformend', () => {
      this.instance.emitEvent('onTransform', null);
    });

    this.transformer.nodes([this.cropRect]);

    this.cropGroup.add(this.cropImage);
    this.cropGroup.add(this.cropRect);
    this.cropGroup.add(this.grid);

    const utilityLayer = this.instance.getUtilityLayer();
    utilityLayer?.add(this.transformer);
    this.transformer?.forceUpdate();

    this.cropGroup.show();

    if (!this.instance.isServerSide()) {
      // Enter and Escape are for the canvas: a control of the app that was
      // used to start the crop does not keep them
      this.instance.getStage().container().focus?.({ preventScroll: true });

      window.addEventListener('keydown', this.handleHide, {
        signal: this.instance.getEventsController().signal,
      });
    }

    if (options.cmdCtrl.triggered) {
      utilityLayer?.hide();

      const stage = this.instance.getStage();

      let resizing = false;

      let fixedCorner: Konva.Vector2d = { x: 0, y: 0 };
      const limits = {
        top: this.cropImage.y(),
        right: this.cropImage.x() + this.cropImage.width(),
        bottom: this.cropImage.y() + this.cropImage.height(),
        left: this.cropImage.x(),
      };
      if (
        options.cmdCtrl.corner === WEAVE_IMAGE_CROP_ANCHOR_POSITION.TOP_LEFT
      ) {
        fixedCorner = {
          x: this.cropRect.x() + this.cropRect.width(),
          y: this.cropRect.y() + this.cropRect.height(),
        };
      }
      if (
        options.cmdCtrl.corner === WEAVE_IMAGE_CROP_ANCHOR_POSITION.TOP_RIGHT
      ) {
        fixedCorner = {
          x: this.cropRect.x(),
          y: this.cropRect.y() + this.cropRect.height(),
        };
      }
      if (
        options.cmdCtrl.corner === WEAVE_IMAGE_CROP_ANCHOR_POSITION.BOTTOM_LEFT
      ) {
        fixedCorner = {
          x: this.cropRect.x() + this.cropRect.width(),
          y: this.cropRect.y(),
        };
      }
      if (
        options.cmdCtrl.corner === WEAVE_IMAGE_CROP_ANCHOR_POSITION.BOTTOM_RIGHT
      ) {
        fixedCorner = {
          x: this.cropRect.x(),
          y: this.cropRect.y(),
        };
      }
      if (
        options.cmdCtrl.corner === WEAVE_IMAGE_CROP_ANCHOR_POSITION.TOP_CENTER
      ) {
        fixedCorner = {
          x: this.cropRect.x() + this.cropRect.width(),
          y: this.cropRect.y() + this.cropRect.height(),
        };
      }
      if (
        options.cmdCtrl.corner === WEAVE_IMAGE_CROP_ANCHOR_POSITION.MIDDLE_RIGHT
      ) {
        fixedCorner = {
          x: this.cropRect.x(),
          y: this.cropRect.y() + this.cropRect.height() / 2,
        };
      }
      if (
        options.cmdCtrl.corner ===
        WEAVE_IMAGE_CROP_ANCHOR_POSITION.BOTTOM_CENTER
      ) {
        fixedCorner = {
          x: this.cropRect.x(),
          y: this.cropRect.y(),
        };
      }
      if (
        options.cmdCtrl.corner === WEAVE_IMAGE_CROP_ANCHOR_POSITION.MIDDLE_LEFT
      ) {
        fixedCorner = {
          x: this.cropRect.x() + this.cropRect.width(),
          y: this.cropRect.y() + this.cropRect.height() / 2,
        };
      }

      this.drawSquarePointer(options.cmdCtrl.corner, fixedCorner, limits);

      resizing = true;
      stage.on('pointermove', () => {
        if (!resizing) return;

        if (options.cmdCtrl.triggered) {
          this.drawSquarePointer(options.cmdCtrl.corner, fixedCorner, limits);
          handleGrid();
        }
      });
      stage.on('pointerup', () => {
        if (!resizing) return;

        resizing = false;
        this.hide({ code: 'Enter' } as KeyboardEvent);
      });
    } else {
      utilityLayer?.show();
    }
  }

  private createSoftSnap(snapTo: number, snapDistance = 8) {
    let snapped = false;

    return function (value: number) {
      const dist = Math.abs(value - snapTo);

      if (!snapped && dist < snapDistance) {
        snapped = true;
        return snapTo;
      }

      if (snapped && dist > snapDistance * 1.5) {
        snapped = false; // escape
      }

      return snapped ? snapTo : value;
    };
  }

  drawSquarePointer(
    corner: WeaveImageCropAnchorPosition,
    fixedCorner: Konva.Vector2d,
    limits: { top: number; right: number; bottom: number; left: number }
  ) {
    const stage = this.instance.getStage();
    const pointer = stage.getPointerPosition();

    if (!pointer) return;

    const local = this.cropGroup
      .getAbsoluteTransform()
      .copy()
      .invert()
      .point(pointer);

    const newPos = { x: local.x, y: local.y };
    let newWidth = this.cropRect.width();
    let newHeight = this.cropRect.height();

    if (corner === WEAVE_IMAGE_CROP_ANCHOR_POSITION.TOP_LEFT) {
      newWidth = fixedCorner.x - local.x;
      newHeight = fixedCorner.y - local.y;
      newPos.x = local.x;
      newPos.y = local.y;
    }
    if (corner === WEAVE_IMAGE_CROP_ANCHOR_POSITION.TOP_RIGHT) {
      newWidth = local.x - fixedCorner.x;
      newHeight = fixedCorner.y - local.y;
      newPos.x = fixedCorner.x;
      newPos.y = local.y;
    }
    if (corner === WEAVE_IMAGE_CROP_ANCHOR_POSITION.BOTTOM_LEFT) {
      newWidth = fixedCorner.x - local.x;
      newHeight = local.y - fixedCorner.y;
      newPos.x = local.x;
      newPos.y = fixedCorner.y;
    }
    if (corner === WEAVE_IMAGE_CROP_ANCHOR_POSITION.BOTTOM_RIGHT) {
      newWidth = local.x - fixedCorner.x;
      newHeight = local.y - fixedCorner.y;
      newPos.x = fixedCorner.x;
      newPos.y = fixedCorner.y;
    }
    if (corner === WEAVE_IMAGE_CROP_ANCHOR_POSITION.TOP_CENTER) {
      newWidth = this.cropRect.width();
      newHeight = fixedCorner.y - local.y;
      newPos.x = this.cropRect.x();
      newPos.y = local.y;
    }
    if (corner === WEAVE_IMAGE_CROP_ANCHOR_POSITION.MIDDLE_RIGHT) {
      newWidth = local.x - fixedCorner.x;
      newHeight = this.cropRect.height();
      newPos.x = this.cropRect.x();
      newPos.y = this.cropRect.y();
    }
    if (corner === WEAVE_IMAGE_CROP_ANCHOR_POSITION.BOTTOM_CENTER) {
      newWidth = this.cropRect.width();
      newHeight = local.y - fixedCorner.y;
      newPos.x = this.cropRect.x();
      newPos.y = this.cropRect.y();
    }
    if (corner === WEAVE_IMAGE_CROP_ANCHOR_POSITION.MIDDLE_LEFT) {
      newWidth = fixedCorner.x - local.x;
      newHeight = this.cropRect.height();
      newPos.x = local.x;
      newPos.y = this.cropRect.y();
    }

    newPos.x = this.createSoftSnap(limits.left, SNAP)(newPos.x);
    newPos.x = this.createSoftSnap(limits.right, SNAP)(newPos.x);
    newPos.y = this.createSoftSnap(limits.top, SNAP)(newPos.y);
    newPos.y = this.createSoftSnap(limits.bottom, SNAP)(newPos.y);

    newWidth = this.createSoftSnap(limits.left, SNAP)(newWidth);
    newWidth = this.createSoftSnap(limits.right, SNAP)(newWidth);
    newHeight = this.createSoftSnap(limits.top, SNAP)(newHeight);
    newHeight = this.createSoftSnap(limits.bottom, SNAP)(newHeight);

    this.cropRect.setAttrs({
      x: newPos.x,
      y: newPos.y,
      width: newWidth,
      height: newHeight,
    });
  }

  accept() {
    this.hide({ code: 'Enter' } as KeyboardEvent);
  }

  isCroppingNode(node: Konva.Group): boolean {
    return this.image === node;
  }

  cancel() {
    this.hide({ code: 'Escape' } as KeyboardEvent);
  }

  // A key pressed on a focused control of the app, outside the canvas, is for
  // that control: Enter on a "Cancel" button must not apply the crop first.
  private isForAppControl(e: KeyboardEvent): boolean {
    const target = (e.composedPath?.()[0] ?? e.target) as
      | Partial<Element>
      | null
      | undefined;

    if (!target?.closest?.(APP_CONTROL_SELECTOR)) {
      return false;
    }

    // the canvas itself is focusable, and its keys are for the crop
    return !this.instance
      .getStage()
      .container()
      .contains(target as Node);
  }

  private hide(e: KeyboardEvent) {
    if (!['Enter', 'Escape'].includes(e.code) || this.isForAppControl(e)) {
      return;
    }

    this.image.setAttrs({ cropping: false });
    this.image.listening(true);

    if (e.code === 'Enter') {
      this.handleClipEnd();
    }

    const stage = this.instance.getStage();

    this.onClose();

    const utilityLayer = this.instance.getUtilityLayer();
    utilityLayer?.destroyChildren();

    const isCtrlOrMetaPressed = e.ctrlKey || e.metaKey;

    if (isCtrlOrMetaPressed && utilityLayer) {
      this.node.renderCropMode(utilityLayer, this.image);
      utilityLayer.show();
    }

    window.removeEventListener('keydown', this.handleHide);

    this.cropGroup.destroyChildren();
    this.cropGroup.hide();

    this.internalImage.show();

    const nodesSelectionPlugin = this.getNodesSelectionPlugin();
    if (nodesSelectionPlugin) {
      nodesSelectionPlugin.enable();
    }

    stage.mode(WEAVE_STAGE_DEFAULT_MODE);

    this.node.cacheNode(this.image as WeaveElementInstance);

    this.instance.emitEvent<WeaveImageOnCropEndEvent>('onImageCropEnd', {
      instance: this.image,
    });
  }

  private drawGrid(x: number, y: number, width: number, height: number) {
    if (!this.image.getAttrs().cropping) {
      return;
    }

    this.grid.destroyChildren();

    const cropModeConfiguration = this.node.getConfiguration().cropMode;

    if (cropModeConfiguration.gridLines.enabled) {
      const stepX = width / 3;
      const stepY = height / 3;
      for (let i = 1; i <= 2; i++) {
        const vLine = new Konva.Line({
          points: [x + stepX * i, y, x + stepX * i, y + height],
          stroke: '#1a1aff',
          strokeWidth: 1,
          strokeScaleEnabled: false,
          listening: false,
          draggable: false,
        });
        const hLine = new Konva.Line({
          points: [x, y + stepY * i, x + width, y + stepY * i],
          stroke: '#1a1aff',
          strokeWidth: 1,
          strokeScaleEnabled: false,
          listening: false,
          draggable: false,
        });
        this.grid.add(vLine, hLine);
      }
    }

    const border = new Konva.Rect({
      x,
      y,
      width,
      height,
      stroke: cropModeConfiguration.selection.borderStroke,
      strokeWidth: cropModeConfiguration.selection.borderStrokeWidth,
      strokeScaleEnabled: false,
      listening: false,
      draggable: false,
    });

    this.grid.add(border);

    this.transformer?.forceUpdate();
  }

  unCrop(): void {
    const imageAttrs = this.image.getAttrs();

    this.setupCropImage(imageAttrs, false);

    this.cropGroup.add(this.cropImage);

    const cropImageStage = this.cropImage.getAbsolutePosition();
    this.image.setAttrs({
      width: imageAttrs.uncroppedImage.width,
      height: imageAttrs.uncroppedImage.height,
    });
    this.image.setAbsolutePosition(cropImageStage);
    this.image.attrs.cropInfo = undefined;

    this.instance.updateNode(
      this.node.serialize(this.image as WeaveElementInstance)
    );

    this.node.cacheNode(this.image as WeaveElementInstance);
  }

  handleClipEnd() {
    const clipRect = this.cropRect.getClientRect({
      relativeTo: this.cropGroup,
    });

    const originalRotation = this.image.getAbsoluteRotation();
    this.cropImage.rotation(-originalRotation);
    this.cropRect.rotation(-originalRotation);

    const intersectionRect = this.getIntersectionRect(
      this.cropImage,
      this.cropRect
    );

    this.cropImage.rotation(0);
    this.cropRect.rotation(0);

    const clipRectGroup = this.cropRect.getClientRect({
      relativeTo: this.cropGroup,
    });

    if (!intersectionRect) {
      return;
    }

    const imageAttrs = this.image.getAttrs();
    const actualScale =
      imageAttrs.uncroppedImage.width / imageAttrs.imageInfo.width;

    // the crop window is expressed in visual space, the crop info is stored in
    // source space: undo the flip mirroring on each flipped axis
    let sourceX = clipRectGroup.x + this.imageOffsetX;
    let sourceY = clipRectGroup.y + this.imageOffsetY;
    if (imageAttrs.flipX === true) {
      sourceX = WeaveImageCrop.mirrorOffset(
        sourceX,
        clipRectGroup.width,
        imageAttrs.uncroppedImage.width
      );
    }
    if (imageAttrs.flipY === true) {
      sourceY = WeaveImageCrop.mirrorOffset(
        sourceY,
        clipRectGroup.height,
        imageAttrs.uncroppedImage.height
      );
    }

    const realClipRect = {
      scaleX: actualScale,
      scaleY: actualScale,
      x: WeaveImageCrop.roundTo6Decimals(sourceX),
      y: WeaveImageCrop.roundTo6Decimals(sourceY),
      width: WeaveImageCrop.roundTo6Decimals(clipRectGroup.width),
      height: WeaveImageCrop.roundTo6Decimals(clipRectGroup.height),
    };

    if (this.image && clipRect) {
      const clipRectStage = this.cropRect.getAbsolutePosition();

      const clipRectGroup = this.cropRect.getClientRect({
        relativeTo: this.cropGroup,
      });

      this.image.setAttrs({
        width: clipRectGroup.width,
        height: clipRectGroup.height,
        cropInfo: realClipRect,
        cropSize: clipRectGroup,
        uncroppedImage: {
          width: imageAttrs.uncroppedImage.width,
          height: imageAttrs.uncroppedImage.height,
        },
      });
      this.image.setAbsolutePosition(clipRectStage);

      this.instance.updateNode(
        this.node.serialize(this.image as WeaveElementInstance)
      );
    }
  }

  handleClipExternal(image: Konva.Group, reference: Konva.Node) {
    const stage = this.instance.getStage();

    const originalRotation = image.getAbsoluteRotation();

    if (image.getAbsoluteRotation() !== reference.getAbsoluteRotation()) {
      throw new Error('Image and reference must have the same rotation', {
        cause: 'RotationNotAligned',
      });
    }

    const originalContainer = image.getParent();
    const group = new Konva.Group();
    image.moveTo(group);
    reference.moveTo(group);
    originalContainer?.add(group);
    group.rotate(-originalRotation);

    const dImage = group.findOne('#' + image.getAttrs().id) as Konva.Group;
    const dReference = group.findOne(
      '#' + reference.getAttrs().id
    ) as Konva.Node;

    const intersectionRectAbs = this.getIntersectionRect(dImage, dReference);
    const intersectionRect = this.getIntersectionRect(
      dImage,
      dReference,
      stage
    );

    const imageRect = dImage.getClientRect({
      relativeTo: stage,
      skipStroke: true,
    });

    if (!intersectionRect || !intersectionRectAbs) {
      return;
    }

    const imageAttrs = this.image.getAttrs();
    const actualScale =
      imageAttrs.uncroppedImage.width / imageAttrs.imageInfo.width;
    const { x: imageOffsetX, y: imageOffsetY } =
      this.getVisualCropOffset(imageAttrs);

    const diffX = intersectionRect.x - imageRect.x;
    const diffY = intersectionRect.y - imageRect.y;

    // visual space -> source space (see handleClipEnd)
    let sourceX = diffX + imageOffsetX;
    let sourceY = diffY + imageOffsetY;
    if (imageAttrs.flipX === true) {
      sourceX = WeaveImageCrop.mirrorOffset(
        sourceX,
        intersectionRect.width,
        imageAttrs.uncroppedImage.width
      );
    }
    if (imageAttrs.flipY === true) {
      sourceY = WeaveImageCrop.mirrorOffset(
        sourceY,
        intersectionRect.height,
        imageAttrs.uncroppedImage.height
      );
    }

    const realClipRect = {
      scaleX: actualScale,
      scaleY: actualScale,
      x: WeaveImageCrop.roundTo6Decimals(sourceX),
      y: WeaveImageCrop.roundTo6Decimals(sourceY),
      width: WeaveImageCrop.roundTo6Decimals(intersectionRect.width),
      height: WeaveImageCrop.roundTo6Decimals(intersectionRect.height),
    };

    if (dImage) {
      const cropSize = {
        x: diffX,
        y: diffY,
        width: intersectionRect.width,
        height: intersectionRect.height,
      };

      dImage.setAttrs({
        width: intersectionRect.width,
        height: intersectionRect.height,
        cropInfo: realClipRect,
        cropSize,
        uncroppedImage: {
          width: imageAttrs.uncroppedImage.width,
          height: imageAttrs.uncroppedImage.height,
        },
      });
      dImage.setAbsolutePosition(intersectionRectAbs);

      group.rotate(originalRotation);
      group.getChildren().forEach((child) => {
        child.moveTo(originalContainer);
      });
      group.destroy();

      const fImage = stage.findOne('#' + image.getAttrs().id) as Konva.Group;

      if (fImage) {
        this.instance.updateNodeNT(
          this.node.serialize(fImage as WeaveElementInstance)
        );
      }
    }
  }

  static roundTo6Decimals(value: number): number {
    return parseFloat(value.toFixed(6));
  }

  private getIntersectionRect(
    a: Konva.Node,
    b: Konva.Node,
    relativeTo?: Konva.Container
  ): { x: number; y: number; width: number; height: number } | null {
    const rectA = a.getClientRect({
      skipStroke: true,
      relativeTo,
    });
    const rectB = b.getClientRect({
      skipStroke: true,
      relativeTo,
    });

    const x1 = WeaveImageCrop.roundTo6Decimals(Math.max(rectA.x, rectB.x));
    const y1 = WeaveImageCrop.roundTo6Decimals(Math.max(rectA.y, rectB.y));
    const x2 = WeaveImageCrop.roundTo6Decimals(
      Math.min(rectA.x + rectA.width, rectB.x + rectB.width)
    );
    const y2 = WeaveImageCrop.roundTo6Decimals(
      Math.min(rectA.y + rectA.height, rectB.y + rectB.height)
    );

    const width = WeaveImageCrop.roundTo6Decimals(x2 - x1);
    const height = WeaveImageCrop.roundTo6Decimals(y2 - y1);

    if (width <= 0 || height <= 0) {
      return null; // No intersection
    }

    return { x: x1, y: y1, width, height };
  }

  private closestPointOnLine(
    p: Konva.Vector2d,
    a: Konva.Vector2d,
    b: Konva.Vector2d
  ) {
    const ab = { x: b.x - a.x, y: b.y - a.y };
    const abLengthSquared = ab.x ** 2 + ab.y ** 2;
    if (abLengthSquared === 0) return a;

    const ap = { x: p.x - a.x, y: p.y - a.y };
    const t = Math.max(
      0,
      Math.min(1, (ap.x * ab.x + ap.y * ab.y) / abLengthSquared)
    );

    return {
      x: a.x + t * ab.x,
      y: a.y + t * ab.y,
    };
  }

  private getNodesSelectionPlugin() {
    const nodesSelectionPlugin =
      this.instance.getPlugin<WeaveNodesSelectionPlugin>(
        WEAVE_NODES_SELECTION_KEY
      );

    return nodesSelectionPlugin;
  }
}
