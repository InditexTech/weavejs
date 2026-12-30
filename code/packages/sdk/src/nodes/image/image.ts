// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { z } from 'zod';
import Konva from 'konva';
import {
  type WeaveElementAttributes,
  type WeaveElementInstance,
  type WeaveStateElement,
} from '@inditextech/weave-types';
import { WeaveNode } from '../node';
import {
  type ImageProps,
  type WeaveImageCropAnchorPosition,
  type WeaveImageCropEndType,
  type WeaveImageCursors,
  type WeaveImageDisplayReadyEvent,
  type WeaveImageFlipOptions,
  type WeaveImageNodeParams,
  type WeaveImageOnCropEndEvent,
  type WeaveImageOnCropStartEvent,
  type WeaveImageProperties,
  type WeaveImageState,
  type WeaveImageTriggerCropOptions,
} from './types';
import { WeaveImageCrop } from './crop';
import { WeaveImageLod } from './lod';
import { WeaveBitmapWorker } from './bitmap-worker';
import { WeaveImageAdjuster } from './adjustments/adjuster';
import { WeaveImagePreview } from './adjustments/preview';
import type {
  WeaveImageAdjustedRenderOptions,
  WeaveImageAdjustmentErrorCause,
  WeaveImageAdjustments,
  WeaveImageCanAdjustResult,
} from './adjustments/types';
import { WeaveImageLoadingEffects } from './loading';
import {
  WEAVE_IMAGE_CROP_ANCHOR_POSITION,
  WEAVE_IMAGE_CROP_END_TYPE,
  WEAVE_IMAGE_ADJUSTMENT_PROPS,
  WEAVE_IMAGE_DEFAULT_CONFIG,
  WEAVE_IMAGE_NODE_TYPE,
  WEAVE_STAGE_IMAGE_CROPPING_MODE,
} from './constants';
import { WEAVE_STAGE_DEFAULT_MODE } from '../stage/constants';
import { weaveImageAdjustmentsSchema } from './adjustments/schema';
import { mergeExceptArrays } from '@/utils/utils';
import { doPreloadCursors } from '@/utils/cursors';
import type { WeaveNodesLock } from '@/managers/mutex/types';
import { isBusy } from '@/utils/busy';

export class WeaveImageNode extends WeaveNode {
  private editLock: WeaveNodesLock | null = null;
  protected config: WeaveImageProperties;
  protected imageBitmapCache!: Record<string, ImageBitmap>;
  protected imageLod!: WeaveImageLod;
  protected bitmapWorker!: WeaveBitmapWorker;
  protected imageAdjuster!: WeaveImageAdjuster;
  protected imagePreview!: WeaveImagePreview;
  protected imageLoading!: WeaveImageLoadingEffects;
  protected imageSource!: Record<string, HTMLImageElement>;
  protected imageFallback!: Record<string, HTMLImageElement>;
  protected imageState!: Record<string, WeaveImageState>;
  protected imageTryoutAttempts!: Record<string, number>;
  protected imageTryoutIds!: Record<string, NodeJS.Timeout>;
  protected imageReloadKeepsPrevious!: Record<string, boolean>;
  protected imageFailed!: Set<string>;
  protected tapStart!: { x: number; y: number; time: number } | null;
  protected imageCrop!: WeaveImageCrop | null;
  protected nodeType: string = WEAVE_IMAGE_NODE_TYPE;
  protected notUsedImagesCleanup!: NodeJS.Timeout | null;
  protected imageFallbackURL!: Record<string, string>;
  private readonly cursorsFallback: WeaveImageCursors = {
    loading: 'wait',
  };
  protected cursors: Record<string, string> = {};

  constructor(params?: WeaveImageNodeParams) {
    super();

    const { config } = params ?? {};

    this.config = mergeExceptArrays(WEAVE_IMAGE_DEFAULT_CONFIG, config);

    this.initialize();
  }

  initialize(): void {
    this.tapStart = { x: 0, y: 0, time: 0 };
    this.imageCrop = null;
    this.imageBitmapCache = {};
    this.imageLod?.releaseAll();
    this.bitmapWorker?.destroy();
    this.bitmapWorker = new WeaveBitmapWorker();
    this.imageLod = new WeaveImageLod(
      () => this.config.performance.downscale,
      (id, bitmap) => this.emitDisplayReady(id, bitmap, false),
      this.bitmapWorker
    );
    this.imageAdjuster = new WeaveImageAdjuster(
      this.bitmapWorker,
      () => this.config.adjustments
    );
    this.imagePreview?.clearAll();
    this.imagePreview = new WeaveImagePreview(
      this.bitmapWorker,
      () => this.config.adjustments,
      (id) => this.redrawImage(id),
      (id, error) =>
        this.logger?.warn(
          { id, cause: error.cause },
          `The adjustments preview of the image failed: ${error.message}`
        )
    );
    this.imageSource = {};
    this.imageState = {};
    this.imageTryoutIds = {};
    this.imageTryoutAttempts = {};
    this.imageReloadKeepsPrevious = {};
    this.imageFailed = new Set();
    this.imageFallback = {};
    this.imageFallbackURL = {};
    this.imageLoading?.destroy();
    this.imageLoading = new WeaveImageLoadingEffects({
      config: () => this.config.style.loading,
      getState: (id) => this.imageState[id],
      getThumbnail: (id) => this.imageFallback[id],
      getSource: (id) => this.imageSource[id],
      getLiveStage: () => this.instance.getStage(),
      onRenderError: (kind, error) => {
        this.logger?.warn(
          { kind, error },
          'A custom image loading renderer failed, using the built-in one'
        );
      },
      onSettled: (id) => {
        const node = this.instance.getStage().findOne(`#${id}`);
        if (node && !node.getAttrs().cropping) {
          this.cacheNode(node as WeaveElementInstance);
        }
      },
    });
  }

  getImageFallbackId(params: WeaveElementAttributes): string | undefined {
    if (this.config.imageFallback.enabled) {
      return this.config.imageFallback.getId(params);
    }
    return undefined;
  }

  saveImageFallback(params: WeaveElementAttributes, dataURL: string): void {
    if (this.config.imageFallback.enabled) {
      this.config.imageFallback.onPersist(params, dataURL);
    }
  }

  cacheImageFallbackURL(params: WeaveElementAttributes, dataURL?: string) {
    if (this.config.imageFallback.enabled) {
      const imageFallbackId = this.config.imageFallback.getId(params);
      let finalDataURL: string = '';
      if (dataURL) {
        finalDataURL = dataURL;
      } else {
        finalDataURL = this.config.imageFallback.getDataURL(imageFallbackId);
      }
      this.imageFallbackURL[imageFallbackId] = finalDataURL;
    }
  }

  /**
   * Uses a small data URL as the image fallback of a node that is being added.
   * It is persisted only when there is no fallback stored for the image. Does
   * nothing when `imageFallback` is disabled.
   */
  addImageThumbnail(params: WeaveElementAttributes, dataURL: string): void {
    if (!this.config.imageFallback.enabled) {
      return;
    }

    const imageFallbackId = this.config.imageFallback.getId(params);
    const stored =
      this.imageFallbackURL[imageFallbackId] ||
      this.config.imageFallback.getDataURL(imageFallbackId);

    if (!stored) {
      this.saveImageFallback(params, dataURL);
    }
    this.cacheImageFallbackURL(params, stored || dataURL);
  }

  private setupNotUsedImagesCleanup() {
    const cleanupHandler = () => {
      this.notUsedImagesCleanup = null;
      const stage = this.instance.getStage();

      const nodesIds = Object.keys(this.imageState);

      for (const nodeId of nodesIds) {
        const node = stage.findOne(`#${nodeId}`);

        if (!node) {
          delete this.imageSource[nodeId];
          delete this.imageState[nodeId];
          delete this.imageTryoutAttempts[nodeId];
          delete this.imageFallback[nodeId];
          this.imageLod.release(nodeId);
          this.imageLoading.release(nodeId);
        }
      }

      this.setupNotUsedImagesCleanup();
    };

    const bindedCleanupHandler = cleanupHandler.bind(this);

    this.notUsedImagesCleanup ??= setTimeout(
      bindedCleanupHandler,
      this.config.cleanup.intervalMs
    );
  }

  preloadCursors() {
    return new Promise<void>((resolve) => {
      void (async () => {
        await doPreloadCursors(
          this.config.style.cursor,
          (state, cursor) => {
            this.cursors[state] = cursor;
          },
          (state) => {
            return (
              this.cursorsFallback[state as keyof WeaveImageCursors] ||
              'default'
            );
          },
          () => {
            this.cursors = {};
          }
        );

        resolve();
      })();
    });
  }

  getConfiguration(): WeaveImageProperties {
    return this.config;
  }

  async onRegister(): Promise<void> {
    await this.preloadCursors();
    this.logger.info(
      `image caching enabled: ${this.config.performance.cache.enabled}`
    );
  }

  triggerCrop(
    imageNode: Konva.Group,
    options: WeaveImageTriggerCropOptions
  ): void {
    if (!this.config.cropMode.enabled) {
      return;
    }

    const stage = this.instance.getStage();

    if (imageNode.getAttrs().cropping ?? false) {
      return;
    }

    if (!(this.isSelecting() && this.isNodeSelected(imageNode))) {
      return;
    }

    const image = stage.findOne(`#${imageNode.getAttrs().id}`) as
      | Konva.Group
      | undefined;

    const internalImage = image?.findOne(`#${image.getAttrs().id}-image`) as
      | Konva.Image
      | undefined;

    const cropGroup = image?.findOne(`#${image.getAttrs().id}-cropGroup`) as
      | Konva.Group
      | undefined;

    if (
      !image ||
      !internalImage ||
      !cropGroup ||
      isBusy(this.instance, image)
    ) {
      return;
    }

    this.editLock = this.instance.acquireNodesLock([imageNode.id()], {
      operation: 'image-crop',
    });

    if (!this.editLock) {
      return;
    }

    stage.mode(WEAVE_STAGE_IMAGE_CROPPING_MODE);

    this.imageCrop = new WeaveImageCrop(
      this.instance,
      this,
      image,
      internalImage,
      cropGroup
    );

    this.imageCrop.show(() => {
      this.editLock?.release();
      stage.mode(WEAVE_STAGE_DEFAULT_MODE);
      this.instance.emitEvent<WeaveImageOnCropEndEvent>('onImageCropEnd', {
        instance: image,
      });
      this.imageCrop = null;
    }, options);

    this.instance.emitEvent<WeaveImageOnCropStartEvent>('onImageCropStart', {
      instance: image,
      cmdCtrlTriggered: options.cmdCtrl.triggered,
    });
  }

  closeCrop = (imageNode: Konva.Group, type: WeaveImageCropEndType): void => {
    if (!this.config.cropMode.enabled) {
      return;
    }

    if (!this.imageCrop) {
      return;
    }

    const stage = this.instance.getStage();

    stage.mode(WEAVE_STAGE_DEFAULT_MODE);

    if (type === WEAVE_IMAGE_CROP_END_TYPE.ACCEPT) {
      this.imageCrop.accept();
      this.instance.emitEvent<WeaveImageOnCropEndEvent>('onImageCropEnd', {
        instance: imageNode,
      });
    }
    if (type === WEAVE_IMAGE_CROP_END_TYPE.CANCEL) {
      this.imageCrop.cancel();
      this.instance.emitEvent<WeaveImageOnCropEndEvent>('onImageCropEnd', {
        instance: imageNode,
      });
    }
  };

  resetCrop = (imageNode: Konva.Group): void => {
    if (!this.config.cropMode.enabled || isBusy(this.instance, imageNode)) {
      return;
    }

    const internalImage: Konva.Image | undefined = imageNode.findOne(
      `#${imageNode.getAttrs().id}-image`
    );

    const cropGroup: Konva.Group | undefined = imageNode.findOne(
      `#${imageNode.getAttrs().id}-cropGroup`
    );

    if (!internalImage || !cropGroup) {
      return;
    }

    const imageCrop = new WeaveImageCrop(
      this.instance,
      this,
      imageNode,
      internalImage,
      cropGroup
    );

    imageCrop.unCrop();
  };

  flipImage = (
    imageNode: Konva.Group,
    options: WeaveImageFlipOptions
  ): void => {
    if (imageNode.getAttrs().cropping || isBusy(this.instance, imageNode)) {
      return;
    }

    const prop = options.axis === 'horizontal' ? 'flipX' : 'flipY';

    this.instance.stateTransactional(() => {
      imageNode.setAttrs({ [prop]: !(imageNode.getAttrs()[prop] ?? false) });
      this.applyFlip(imageNode);
      this.cacheNode(imageNode as WeaveElementInstance);
      this.instance.updateNode(
        this.serialize(imageNode as WeaveElementInstance)
      );
    });
  };

  applyFlip(image: Konva.Group): void {
    const attrs = image.getAttrs();
    const internalImage = image.findOne(`#${attrs.id}-image`) as
      | Konva.Image
      | undefined;

    if (!internalImage) {
      return;
    }

    const flipX = attrs.flipX === true;
    const flipY = attrs.flipY === true;

    internalImage.scaleX(flipX ? -1 : 1);
    internalImage.scaleY(flipY ? -1 : 1);
    internalImage.offsetX(flipX ? internalImage.width() : 0);
    internalImage.offsetY(flipY ? internalImage.height() : 0);
  }

  /**
   * Renders the adjusted picture of an image node at full resolution and
   * returns it as a `Blob`, for the app to upload and then swap into the node
   * (`imageURL`, `imageId`, `adjustments`, `originalImageId` and
   * `originalImageURL`) with one `updateNode`.
   *
   * It is computed from `originalImageURL` when the node has one, otherwise
   * from `imageURL`, so edits never stack, and it has the pixel size of the
   * original, so `imageInfo`, crop and flip stay valid. It runs in a Web
   * Worker when it can. A new render of the same node cancels the one that is
   * not finished.
   *
   * @param imageNode - The image node instance.
   * @param adjustments - The adjustments to apply.
   * @param options - The type, the quality and a signal to cancel the render.
   * @returns The adjusted image. Its `type` is the one the browser encoded.
   * @throws An `Error` whose `cause` is a `WeaveImageAdjustmentErrorCause`.
   */
  // The picture the adjustments start from: the original when the node has
  // one. Absolute, as a worker has no base URL to resolve a relative one with.
  private getAdjustmentSourceURL(imageNode: Konva.Group): string | undefined {
    const attrs = imageNode.getAttrs();
    const sourceURL: string = attrs.originalImageURL || attrs.imageURL || '';
    if (sourceURL === '') {
      return undefined;
    }

    const transformed =
      this.config.urlTransformer?.(sourceURL, imageNode) ?? sourceURL;

    try {
      return new URL(transformed, globalThis.document?.baseURI).href;
    } catch {
      return transformed;
    }
  }

  /**
   * Shows a preview of an adjustment on the image, on this client only. The
   * preview is not saved, and other clients, copy and paste, clones and the
   * client and server-side exports do not see it. It is computed from the
   * original picture (`originalImageURL` when the node has one), so previews
   * never stack, and it works with crop, flip, rotation, downscaled drawing
   * and node caching.
   *
   * Call it for every change of the values: only the newest values are shown
   * when they arrive faster than they can be computed. `null` removes the
   * preview. It is also removed when the node is removed or deselected, and
   * when the image of the node is replaced, once the new image has loaded.
   * It does nothing on the server, and when the preview cannot be computed (a
   * GIF, an image that cannot be loaded).
   *
   * @param imageNode - The image node instance.
   * @param adjustments - The adjustments to preview, or `null` to remove it.
   * @throws An `Error` with the cause `InvalidImageNode` when the element is
   * not an image node, and a `RangeError` when the tint colour is not a hex
   * colour.
   */
  previewAdjustments(
    imageNode: Konva.Group,
    adjustments: Partial<WeaveImageAdjustments> | null
  ): void {
    const attrs = imageNode.getAttrs();

    if (attrs.nodeType !== WEAVE_IMAGE_NODE_TYPE) {
      throw new Error('Provided element is not a valid image node.', {
        cause: 'InvalidImageNode',
      });
    }

    if (this.instance.isServerSide()) {
      return;
    }

    const id: string = attrs.id ?? '';

    if (adjustments === null) {
      // the image is being replaced (the usual call after the update of the
      // node): the preview stays until the new one has loaded
      if (this.imageReloadKeepsPrevious[id]) {
        this.imagePreview.clearWhenLoaded(id);
        return;
      }
      this.imagePreview.clear(id);
      this.cacheNode(imageNode as WeaveElementInstance);
      return;
    }

    const url = this.getAdjustmentSourceURL(imageNode);
    if (!url) {
      return;
    }

    // a cache holds what was drawn, and the preview is not in it
    if (!this.imagePreview.has(id)) {
      imageNode.clearCache();
    }
    this.imagePreview.set(id, url, adjustments);
  }

  /**
   * Tells whether an image can be adjusted, so an app can disable its controls
   * before the user starts, and why when it cannot: a GIF or another animated
   * image, too many pixels, or a file that cannot be loaded. It checks the
   * picture the adjustments start from (`originalImageURL` when the node has
   * one). The file it downloads is reused by the preview and the render.
   *
   * @param imageNode - The image node instance.
   */
  async canAdjust(imageNode: Konva.Group): Promise<WeaveImageCanAdjustResult> {
    const attrs = imageNode.getAttrs();
    const refused = (
      reason: WeaveImageAdjustmentErrorCause,
      message: string
    ): WeaveImageCanAdjustResult => ({ canAdjust: false, reason, message });

    if (attrs.nodeType !== WEAVE_IMAGE_NODE_TYPE) {
      return refused(
        'InvalidImageNode',
        'Provided element is not a valid image node.'
      );
    }

    if (this.instance.isServerSide()) {
      return refused(
        'RenderUnavailable',
        'Adjusted images can only be rendered in a browser'
      );
    }

    const url = this.getAdjustmentSourceURL(imageNode);
    if (!url) {
      return refused('ErrorLoadingImage', 'The image node has no image');
    }

    // an adjusted file has the pixel size of its original
    const source = this.imageSource[attrs.id ?? ''];
    const pixels = (source?.naturalWidth ?? 0) * (source?.naturalHeight ?? 0);

    return this.imageAdjuster.inspect(url, pixels);
  }

  private redrawImage(id: string): void {
    this.instance.getStage()?.findOne(`#${id}-image`)?.getLayer()?.batchDraw();
  }

  async renderAdjustedImage(
    imageNode: Konva.Group,
    adjustments: Partial<WeaveImageAdjustments>,
    options: WeaveImageAdjustedRenderOptions = {}
  ): Promise<Blob> {
    const fail = (message: string, cause: WeaveImageAdjustmentErrorCause) =>
      new Error(message, { cause });

    const attrs = imageNode.getAttrs();

    if (attrs.nodeType !== WEAVE_IMAGE_NODE_TYPE) {
      throw fail(
        'Provided element is not a valid image node.',
        'InvalidImageNode'
      );
    }

    if (this.instance.isServerSide()) {
      throw fail(
        'Adjusted images can only be rendered in a browser',
        'RenderUnavailable'
      );
    }

    const url = this.getAdjustmentSourceURL(imageNode);
    if (!url) {
      throw fail('The image node has no image', 'ErrorLoadingImage');
    }

    return this.imageAdjuster.render({
      nodeId: attrs.id ?? '',
      url,
      adjustments,
      options,
    });
  }

  loadAsyncElement(nodeId: string) {
    this.instance.loadAsyncElement(nodeId, WEAVE_IMAGE_NODE_TYPE);
  }

  resolveAsyncElement(nodeId: string) {
    this.instance.resolveAsyncElement(nodeId, WEAVE_IMAGE_NODE_TYPE);
  }

  // the loading effects also cover an upload with no URL yet and the wait for
  // the first bitmap, so the cursor has to say the same
  private isShownAsLoading(image: Konva.Group): boolean {
    if (!this.imageLoading.isEnabled()) {
      return false;
    }

    const { id, imageURL } = image.getAttrs();
    const state = this.imageLoading.getVisualState(id ?? '', !!imageURL);

    return state === 'waiting' || state === 'loading';
  }

  onRender(props: WeaveElementAttributes): WeaveElementInstance {
    this.setupNotUsedImagesCleanup();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const imageProperties: any = props.imageProperties;
    const imageProps = props as ImageProps;
    const { id } = imageProps;

    const groupImageProps = {
      ...imageProps,
    };
    delete groupImageProps.name;
    delete groupImageProps.children;
    delete groupImageProps.imageProperties;
    delete groupImageProps.zIndex;

    const internalImageProps = {
      ...props,
    };
    delete internalImageProps.imageProperties;
    delete internalImageProps.imageURL;
    delete internalImageProps.zIndex;

    const image = new Konva.Group({
      ...groupImageProps,
      ...internalImageProps,
      id,
      name: 'node',
      cropping: false,
    });

    this.setupDefaultNodeAugmentation(image);

    image.defineMousePointer = () => {
      if (
        this.imageState[id]?.status === 'loading' ||
        this.isShownAsLoading(image)
      ) {
        return this.cursors['loading'];
      }

      const selectedNodes = this.getSelectionPlugin()?.getSelectedNodes() ?? [];

      if (this.isSelecting() && selectedNodes.includes(image)) {
        return 'grab';
      }

      return 'pointer';
    };

    if (this.config.cropMode.enabled) {
      image.triggerCrop = () => {
        this.triggerCrop(image, {
          cmdCtrl: {
            triggered: false,
          },
        });
      };

      image.closeCrop = (type: WeaveImageCropEndType) => {
        this.closeCrop(image, type);
      };

      image.resetCrop = () => {
        const stage = this.instance.getStage();
        const image = stage.findOne(`#${id}`) as Konva.Group | undefined;

        if (!image || isBusy(this.instance, image)) {
          return;
        }

        const imageCrop = new WeaveImageCrop(
          this.instance,
          this,
          image,
          internalImage,
          cropGroup
        );

        imageCrop.unCrop();
      };
    }

    image.flipHorizontal = () => {
      this.flipImage(image, { axis: 'horizontal' });
    };

    image.flipVertical = () => {
      this.flipImage(image, { axis: 'vertical' });
    };

    const defaultTransformerProperties = this.defaultGetTransformerProperties(
      this.config.transform
    );

    image.getTransformerProperties = function () {
      return defaultTransformerProperties;
    };

    image.allowedAnchors = function () {
      return ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
    };

    const imagePlaceholder = new Konva.Rect({
      ...groupImageProps,
      id: `${id}-placeholder`,
      nodeId: id,
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      width: imageProps.width || 0,
      height: imageProps.height || 0,
      fill: this.config.style.placeholder.fill,
      strokeWidth: 0,
      draggable: false,
      visible: true,
    });

    image.add(imagePlaceholder);

    const internalImage = new Konva.Image({
      ...internalImageProps,
      ...imageProperties,
      id: `${id}-image`,
      nodeId: id,
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      width: 0,
      height: 0,
      strokeScaleEnabled: true,
      draggable: false,
      visible: false,
      name: undefined,
    });

    image.add(internalImage);

    if (!this.instance.isServerSide()) {
      this.imageLod.attach(
        internalImage,
        () =>
          internalImage.image() as HTMLImageElement | ImageBitmap | undefined,
        (ctx, shape) => {
          if (this.imageLoading.drawPending(ctx, shape, id)) {
            return;
          }
          // a clone has no bitmap to draw: the stored thumbnail is better than
          // a flat box
          if (
            shape.getStage() !== this.instance.getStage() &&
            this.imageLoading.drawThumbnail(ctx, shape, id)
          ) {
            return;
          }
          ctx.save();
          ctx.setAttr('fillStyle', this.config.style.placeholder.fill);
          ctx.fillRect(0, 0, shape.width(), shape.height());
          ctx.restore();
        },
        () => this.instance.getStage(),
        () => this.imagePreview.get(id)
      );

      if (this.imageLoading.isEnabled()) {
        this.imageLoading.attachPlaceholder(imagePlaceholder, id);
        this.imageLoading.attachImage(internalImage, id);
      }
    }

    const cropGroup = new Konva.Group({
      id: `${id}-cropGroup`,
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      visible: false,
    });

    image.add(cropGroup);

    this.setupDefaultNodeEvents(image);

    image.dblClick = () => {
      if (this.imageState[id]?.loaded && !this.imageState[id]?.error) {
        this.config.onDblClick?.(this, image);
      }
    };

    // An image is considered fully loaded only when its state explicitly reflects
    // a successful load. imageSource[id] being set is not sufficient because
    // the HTMLImageElement is created at the start of loading (before onload fires).
    const isImageFullyLoaded =
      this.imageState[id]?.status === 'loaded' &&
      this.imageState[id]?.loaded === true &&
      !this.imageState[id]?.error;

    const hasFinalImageLoaded =
      this.imageSource[id] && imageProps.imageURL && isImageFullyLoaded;

    // Show fallback whenever the final image is not yet fully loaded and a
    // fallback is available. This covers two cases:
    //   1. imageURL not yet set (upload in progress, thumbnail available).
    //   2. imageURL is set but the image is still downloading with a thumbnail.
    const hasFallbackAndFinalImageNotLoaded =
      !isImageFullyLoaded &&
      this.imageFallback[id] !== undefined &&
      this.config.imageFallback.enabled;

    if (hasFinalImageLoaded || hasFallbackAndFinalImageNotLoaded) {
      imagePlaceholder?.destroy();

      const imageSource: HTMLImageElement | ImageBitmap =
        hasFallbackAndFinalImageNotLoaded
          ? this.imageFallback[id]
          : this.imageSource[id];

      internalImage.setAttrs({
        image: imageSource,
        visible: true,
      });

      let sourceImageWidth = imageSource.width;
      let sourceImageHeight = imageSource.height;
      if (image.getAttrs().imageInfo) {
        sourceImageWidth = image.getAttrs().imageInfo.width;
        sourceImageHeight = image.getAttrs().imageInfo.height;
      }

      image.setAttr('imageInfo', {
        width: sourceImageWidth,
        height: sourceImageHeight,
      });
      internalImage.setAttr('imageInfo', {
        width: sourceImageWidth,
        height: sourceImageHeight,
      });
      if (!image.getAttrs().uncroppedImage) {
        image.setAttr('uncroppedImage', {
          width: sourceImageWidth,
          height: sourceImageHeight,
        });
      }

      this.imageState[id] = {
        status: hasFallbackAndFinalImageNotLoaded ? 'loading' : 'loaded',
        loaded: true,
        error: false,
      };

      // When the fallback is showing but a real URL is available (e.g. the node
      // was re-rendered during grouping while the real image was still loading),
      // the previous loadImage closure held references to the now-destroyed Konva
      // node. Restart loading on this new node so the final image still appears.
      if (hasFallbackAndFinalImageNotLoaded && imageProps.imageURL) {
        this.loadImage(imageProps, image, false);
      }

      if (hasFallbackAndFinalImageNotLoaded && !imageProps.imageURL) {
        this.loadImage(imageProps, image, this.config.imageFallback.enabled);
      }

      this.updateImageCrop(image);
    } else {
      this.updatePlaceholderSize(image);
      this.loadImage(imageProps, image, this.config.imageFallback.enabled);
    }

    if (this.config.performance.cache.enabled) {
      image.on('transformend', () => {
        this.cacheNode(image);
      });
    }

    image.setAttr('imageURL', imageProps.imageURL);

    this.setNodeInstanceListener(
      image,
      'onNodeRenderedAdded',
      (node: Konva.Node) => {
        if (
          node.id() === image.id() &&
          node.getParent() !== image.getParent()
        ) {
          if (this.imageCrop) {
            this.closeCrop(image, WEAVE_IMAGE_CROP_END_TYPE.CANCEL);
          }
        }
      }
    );

    image.on('nodeDragStart', () => {
      const utilityLayer = this.instance.getUtilityLayer();

      if (!utilityLayer) {
        return;
      }

      const nodes = utilityLayer?.find('.cropMode') ?? [];
      nodes.forEach((n) => {
        n.destroy();
      });

      const transformer = this.getSelectionPlugin()?.getTransformer();

      if (!transformer) {
        return;
      }

      transformer.show();
    });

    if (this.config.cropMode.enabled && this.config.cropMode.triggers.ctrlCmd) {
      image.on('onCmdCtrlPressed', () => {
        const utilityLayer = this.instance.getUtilityLayer();

        if (!utilityLayer) {
          return;
        }

        if (image.isDragging()) {
          return;
        }

        const transformer = this.getSelectionPlugin()?.getTransformer();

        if (!transformer) {
          return;
        }

        transformer.hide();

        utilityLayer?.destroyChildren();

        this.renderCropMode(utilityLayer, image);

        utilityLayer.show();
        utilityLayer.draw();

        this.updateCropCursorForCurrentPointer();
      });

      image.on('onCmdCtrlReleased', () => {
        const utilityLayer = this.instance.getUtilityLayer();

        if (!utilityLayer) {
          return;
        }

        if (image.isDragging()) {
          return;
        }

        const transformer = this.getSelectionPlugin()?.getTransformer();

        if (!transformer) {
          return;
        }

        transformer.show();

        utilityLayer?.destroyChildren();
      });
    }

    // the preview of an adjustment is for the image that is being adjusted
    this.setNodeInstanceListener(
      image,
      'onNodesChange',
      () => {
        if (this.imagePreview.has(id) && !this.isNodeSelected(image)) {
          this.imagePreview.clear(id);
          this.cacheNode(image);
        }
      },
      'imagePreviewSelection'
    );

    image.on('onSelectionCleared', () => {
      const transformer = this.getSelectionPlugin()?.getTransformer();

      if (!transformer) {
        return;
      }

      transformer.show();

      const utilityLayer = this.instance.getUtilityLayer();

      if (!utilityLayer) {
        return;
      }

      utilityLayer?.destroyChildren();
    });

    return image;
  }

  clearCache(nodeInstance: WeaveElementInstance): void {
    if (this.config.performance.cache.enabled) {
      nodeInstance.clearCache();
    }
  }

  cacheNode(nodeInstance: WeaveElementInstance): void {
    if (
      this.imagePreview.hasAny() &&
      this.imagePreview.has(nodeInstance.getAttrs().id ?? '')
    ) {
      return;
    }

    if (this.config.performance.cache.enabled) {
      nodeInstance.clearCache();
      // a cached node draws into its own canvas, which would freeze the effects
      if (
        this.imageLoading.isEnabled() &&
        this.imageLoading.isBusy(nodeInstance.getAttrs().id ?? '')
      ) {
        return;
      }
      nodeInstance.cache({
        pixelRatio: this.config.performance.cache.pixelRatio,
      });
    }
  }

  private renderCropBorder(layer: Konva.Layer, node: Konva.Group) {
    const stage = this.instance.getStage();
    const stageScale = stage.scaleX();

    const transform = node.getAbsoluteTransform().copy();

    const w = node.width();
    const h = node.height();

    const offsetX = node.offsetX();
    const offsetY = node.offsetY();

    const localCorners = [
      { x: 0, y: 0 }, // top-left
      { x: w, y: 0 }, // top-right
      { x: w, y: h }, // bottom-right
      { x: 0, y: h }, // bottom-left
    ];

    const absoluteCorners = localCorners.map((p) =>
      transform.point({
        x: p.x - offsetX,
        y: p.y - offsetY,
      })
    );

    const rect = new Konva.Rect({
      width: Math.hypot(
        absoluteCorners[1].x - absoluteCorners[0].x,
        absoluteCorners[1].y - absoluteCorners[0].y
      ),
      height: Math.hypot(
        absoluteCorners[3].x - absoluteCorners[0].x,
        absoluteCorners[3].y - absoluteCorners[0].y
      ),
      fill: 'transparent',
      strokeScaleEnabled: false,
      strokeWidth: 2,
      name: 'cropMode',
      stroke: '#1a1aff',
      draggable: false,
      listening: false,
      rotation: node.rotation(),
    });

    layer.add(rect);

    rect.setAbsolutePosition(absoluteCorners[0]);

    rect.scale({
      x: 1 / stageScale,
      y: 1 / stageScale,
    });
  }

  private getCropAnchorCursor(
    position: WeaveImageCropAnchorPosition
  ): string | undefined {
    if (
      position === WEAVE_IMAGE_CROP_ANCHOR_POSITION.BOTTOM_LEFT ||
      position === WEAVE_IMAGE_CROP_ANCHOR_POSITION.TOP_RIGHT
    ) {
      return 'nesw-resize';
    }
    if (
      position === WEAVE_IMAGE_CROP_ANCHOR_POSITION.TOP_LEFT ||
      position === WEAVE_IMAGE_CROP_ANCHOR_POSITION.BOTTOM_RIGHT
    ) {
      return 'nwse-resize';
    }
    if (
      position === WEAVE_IMAGE_CROP_ANCHOR_POSITION.MIDDLE_RIGHT ||
      position === WEAVE_IMAGE_CROP_ANCHOR_POSITION.MIDDLE_LEFT
    ) {
      return 'ew-resize';
    }
    if (
      position === WEAVE_IMAGE_CROP_ANCHOR_POSITION.TOP_CENTER ||
      position === WEAVE_IMAGE_CROP_ANCHOR_POSITION.BOTTOM_CENTER
    ) {
      return 'ns-resize';
    }
    return undefined;
  }

  // When Ctrl/Cmd is pressed while the pointer is already resting on a crop
  // anchor, the anchor did not exist yet when the browser last computed
  // pointerover, so Konva never fires it for the newly created node. Re-check
  // the current pointer position against the freshly drawn hit graph and
  // apply the matching resize cursor directly.
  private updateCropCursorForCurrentPointer(): void {
    const stage = this.instance.getStage();

    const pointerPosition = stage.getPointerPosition?.();

    if (!pointerPosition) {
      return;
    }

    const intersection = stage.getIntersection?.(pointerPosition);

    if (!intersection) {
      return;
    }

    const position = intersection.getAttr('cropAnchorPosition') as
      | WeaveImageCropAnchorPosition
      | undefined;

    if (!position) {
      return;
    }

    const cursor = this.getCropAnchorCursor(position);

    if (cursor) {
      stage.container().style.cursor = cursor;
    }
  }

  private renderCropAnchor(
    position: WeaveImageCropAnchorPosition,
    node: Konva.Group,
    layer: Konva.Layer,
    onClick: () => void
  ) {
    const transform = node.getAbsoluteTransform().copy();

    const stage = this.instance.getStage();
    const stageScale = stage.scaleX();

    const w = node.width();
    const h = node.height();

    const offsetX = node.offsetX();
    const offsetY = node.offsetY();

    const localCorners = [
      { x: 0, y: 0 }, // top-left
      { x: w, y: 0 }, // top-right
      { x: w, y: h }, // bottom-right
      { x: 0, y: h }, // bottom-left
      { x: w / 2, y: 0 }, // top-center
      { x: w, y: h / 2 }, // middle-right
      { x: 0, y: h / 2 }, // middle-left
      { x: w / 2, y: h }, // bottom-center
    ];

    const absoluteCorners = localCorners.map((p) =>
      transform.point({
        x: p.x - offsetX,
        y: p.y - offsetY,
      })
    );

    const anchor = new Konva.Rect({
      draggable: false,
      name: 'cropMode',
      rotation: node.rotation(),
    });

    anchor.setAttr('cropAnchorPosition', position);

    this.config.cropMode.selection.anchorStyleFunc(anchor, position);

    layer.add(anchor);

    anchor.scale({
      x: 1 / stageScale,
      y: 1 / stageScale,
    });

    stage.on('scaleXChange scaleYChange', () => {
      const scale = stage.scaleX();

      anchor.scale({
        x: 1 / scale,
        y: 1 / scale,
      });
    });

    if (position === WEAVE_IMAGE_CROP_ANCHOR_POSITION.TOP_LEFT) {
      anchor.setAbsolutePosition(absoluteCorners[0]);
    }
    if (position === WEAVE_IMAGE_CROP_ANCHOR_POSITION.TOP_RIGHT) {
      anchor.setAbsolutePosition(absoluteCorners[1]);
    }
    if (position === WEAVE_IMAGE_CROP_ANCHOR_POSITION.BOTTOM_RIGHT) {
      anchor.setAbsolutePosition(absoluteCorners[2]);
    }
    if (position === WEAVE_IMAGE_CROP_ANCHOR_POSITION.BOTTOM_LEFT) {
      anchor.setAbsolutePosition(absoluteCorners[3]);
    }
    if (position === WEAVE_IMAGE_CROP_ANCHOR_POSITION.TOP_CENTER) {
      anchor.setAbsolutePosition(absoluteCorners[4]);
    }
    if (position === WEAVE_IMAGE_CROP_ANCHOR_POSITION.MIDDLE_RIGHT) {
      anchor.setAbsolutePosition(absoluteCorners[5]);
    }
    if (position === WEAVE_IMAGE_CROP_ANCHOR_POSITION.MIDDLE_LEFT) {
      anchor.setAbsolutePosition(absoluteCorners[6]);
    }
    if (position === WEAVE_IMAGE_CROP_ANCHOR_POSITION.BOTTOM_CENTER) {
      anchor.setAbsolutePosition(absoluteCorners[7]);
    }

    anchor.on('pointerover', () => {
      const cursor = this.getCropAnchorCursor(position);

      if (cursor) {
        this.instance.getStage().container().style.cursor = cursor;
      }
    });

    anchor.on('pointerdown', () => {
      onClick();
    });

    return anchor;
  }

  private renderCropAnchors(layer: Konva.Layer, node: Konva.Group) {
    const anchors = [
      WEAVE_IMAGE_CROP_ANCHOR_POSITION.TOP_LEFT,
      WEAVE_IMAGE_CROP_ANCHOR_POSITION.TOP_RIGHT,
      WEAVE_IMAGE_CROP_ANCHOR_POSITION.BOTTOM_RIGHT,
      WEAVE_IMAGE_CROP_ANCHOR_POSITION.BOTTOM_LEFT,
      WEAVE_IMAGE_CROP_ANCHOR_POSITION.TOP_CENTER,
      WEAVE_IMAGE_CROP_ANCHOR_POSITION.MIDDLE_RIGHT,
      WEAVE_IMAGE_CROP_ANCHOR_POSITION.BOTTOM_CENTER,
      WEAVE_IMAGE_CROP_ANCHOR_POSITION.MIDDLE_LEFT,
    ];

    for (const anchor of anchors) {
      if (this.config.cropMode.selection.enabledAnchors.includes(anchor)) {
        this.renderCropAnchor(anchor, node, layer, () => {
          this.triggerCrop(node, {
            cmdCtrl: {
              triggered: true,
              corner: anchor,
            },
          });
        });
      }
    }
  }

  renderCropMode(layer: Konva.Layer, node: Konva.Group): void {
    this.renderCropBorder(layer, node);
    this.renderCropAnchors(layer, node);
  }

  getResizedProps(node: Konva.Node, scale: Konva.Vector2d) {
    const { width, height, uncroppedImage } = node.getAttrs() as {
      width: number;
      height: number;
      uncroppedImage?: { width: number; height: number };
    };

    return {
      width: width * scale.x,
      height: height * scale.y,
      ...(uncroppedImage && {
        uncroppedImage: {
          width: uncroppedImage.width * scale.x,
          height: uncroppedImage.height * scale.y,
        },
      }),
    };
  }

  onUpdate(
    nodeInstance: WeaveElementInstance,
    nextProps: WeaveElementAttributes
  ): void {
    const node = nodeInstance as Konva.Group;

    const actualImageURL = `${nodeInstance.getAttrs().imageURL ?? ''}`;

    this.applyNextProps(nodeInstance, nextProps);
    this.handleImageURLChange(nodeInstance, nextProps, actualImageURL);
    this.updateImageShapes(node);

    if (!node.getAttrs().cropping) {
      this.cacheNode(nodeInstance);
    }
  }

  private applyNextProps(
    nodeInstance: WeaveElementInstance,
    nextProps: WeaveElementAttributes
  ): void {
    const isCropping = nodeInstance.getAttrs().cropping === true;

    nodeInstance.setAttrs({
      ...nextProps,
      ...(nextProps.cropInfo
        ? { cropInfo: nextProps.cropInfo }
        : { cropInfo: undefined }),
      ...(nextProps.cropSize
        ? { cropSize: nextProps.cropSize }
        : { cropSize: undefined }),
    });

    // The node keeps an uncropped size the state may not have. Without a crop
    // it is the size of the node: a stale one, left by undoing a resize, would
    // be what is drawn.
    const { uncroppedImage, cropInfo, width, height } = nextProps;
    if (!uncroppedImage && !cropInfo && width && height) {
      nodeInstance.setAttrs({ uncroppedImage: { width, height } });
    }

    // setAttrs only adds: props that left the state (undo of the first Apply,
    // Reset, a remote update) must leave the node, or the next move or resize
    // would write them back
    for (const key of WEAVE_IMAGE_ADJUSTMENT_PROPS) {
      if (nextProps[key] === undefined) {
        delete nodeInstance.attrs[key];
      }
    }

    // The crop mode is local: a state update (for example the saved URL of an
    // upload that finishes) must not take the image out of it.
    if (isCropping) {
      nodeInstance.setAttrs({ cropping: true });
      nodeInstance.listening(false);
    }
  }

  private handleImageURLChange(
    nodeInstance: WeaveElementInstance,
    nextProps: WeaveElementAttributes,
    actualImageURL: string
  ): void {
    const id = nodeInstance.getAttrs().id;
    const node = nodeInstance as Konva.Group;
    const nextImageURL = `${nextProps.imageURL ?? ''}`;

    // the preview was made for the image that is being replaced
    if (actualImageURL !== nextImageURL && nextImageURL !== '') {
      this.imagePreview.clearWhenLoaded(`${id}`);
    }

    if (actualImageURL === '' && nextImageURL !== '') {
      nodeInstance.setAttrs({
        ...nodeInstance.getAttrs(),
        imageURL: nextProps.imageURL,
      });
      this.forceLoadImage(nodeInstance);
    }

    if (
      actualImageURL !== '' &&
      nextImageURL !== '' &&
      actualImageURL !== nextImageURL
    ) {
      this.reloadChangedImage(node);
    }
  }

  private updateImageShapes(node: Konva.Group): void {
    const nodeInstance = node as WeaveElementInstance;
    const id = node.getAttrs().id;

    const imagePlaceholder = node.findOne(`#${id}-placeholder`) as
      | Konva.Rect
      | undefined;
    const internalImage = node.findOne(`#${id}-image`) as
      | Konva.Image
      | undefined;

    const nodeAttrs = node.getAttrs();

    const internalImageProps = {
      ...nodeAttrs,
    };
    delete internalImageProps.nodeType;
    delete internalImageProps.imageProperties;
    delete internalImageProps.imageURL;
    delete internalImageProps.zIndex;

    // Not loaded image
    if (!this.imageState[id ?? '']?.loaded) {
      imagePlaceholder?.setAttrs({
        ...internalImageProps,
        ...(nodeAttrs.imageProperties ?? {}),
        name: undefined,
        id: `${id}-placeholder`,
        nodeId: id,
        x: 0,
        y: 0,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        visible: true,
        fill: this.config.style.placeholder.fill,
        strokeWidth: 0,
        draggable: false,
        zIndex: 0,
      });
      internalImage?.setAttrs({
        ...internalImageProps,
        ...(nodeAttrs.imageProperties ?? {}),
        name: undefined,
        id: `${id}-image`,
        nodeId: id,
        x: 0,
        y: 0,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        visible: false,
        draggable: false,
        zIndex: 1,
      });
    }
    // Loaded but image is corrupted
    if (
      this.imageState[id ?? '']?.loaded &&
      this.imageState[id ?? '']?.error &&
      !this.imageReloadKeepsPrevious[id ?? '']
    ) {
      internalImage?.setAttrs({
        ...internalImageProps,
        ...(nodeAttrs.imageProperties ?? {}),
        name: undefined,
        id: `${id}-image`,
        image: this.imageFallback[id ?? ''],
        nodeId: id,
        x: 0,
        y: 0,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        visible: false,
        draggable: false,
        zIndex: 1,
      });
      internalImage?.visible(true);
      this.updateImageCrop(nodeInstance as Konva.Group);
    }
    // Loaded
    if (
      this.imageState[id ?? '']?.loaded &&
      (!this.imageState[id ?? '']?.error ||
        this.imageReloadKeepsPrevious[id ?? ''])
    ) {
      internalImage?.setAttrs({
        ...internalImageProps,
        ...(nodeAttrs.imageProperties ?? {}),
        name: undefined,
        id: `${id}-image`,
        nodeId: id,
        x: 0,
        y: 0,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        visible: !node.getAttrs().cropping,
        draggable: false,
        zIndex: 0,
      });
      this.updateImageCrop(nodeInstance as Konva.Group);
    }
  }

  preloadFallbackImage(
    imageId: string,
    imageURL: string,
    {
      onLoad,
      onError,
    }: {
      onLoad: () => void;
      onError: (error: Error) => void;
      node?: Konva.Group;
    }
  ): void {
    const imageURLToLoad = imageURL ?? 'http://localhost/false-image';

    this.imageFallback[imageId] = Konva.Util.createImageElement();
    this.imageFallback[imageId].crossOrigin = this.config.crossOrigin;
    this.imageFallback[imageId].onerror = () => {
      this.imageState[imageId] = {
        status: 'error-fallback',
        loaded: false,
        error: true,
      };

      onError(
        new Error(`Failed to load fallback image from provided URL`, {
          cause: 'ErrorLoadingFallbackImage',
        })
      );
    };

    this.imageFallback[imageId].onload = () => {
      if (this.imageFallback[imageId].width === 0) {
        this.imageState[imageId] = {
          status: 'error-fallback',
          loaded: false,
          error: true,
        };

        onError(
          new Error(`Invalid fallback image provided`, {
            cause: 'InvalidFallbackImage',
          })
        );
        return;
      }

      this.imageState[imageId] = {
        status: 'loading',
        loaded: true,
        error: false,
      };

      onLoad();
    };

    this.imageState[imageId] = {
      status: 'loading',
      loaded: false,
      error: false,
    };

    try {
      this.imageFallback[imageId].src = imageURLToLoad;
    } catch (ex) {
      console.error(ex);
    }
  }

  preloadImage(
    imageId: string,
    imageURL: string,
    {
      onLoad,
      onError,
    }: {
      onLoad: () => void;
      onError: (error: Error) => void;
      node?: Konva.Group;
    },
    loadingTryout = false
  ): void {
    const imageURLToLoad = imageURL ?? 'http://localhost/false-image';

    if (imageURLToLoad === '') {
      this.setErrorState(imageId);
      return;
    }

    const imageElement = Konva.Util.createImageElement();
    this.imageSource[imageId] = imageElement;
    this.imageSource[imageId].crossOrigin = this.config.crossOrigin;
    this.imageSource[imageId].onerror = () => {
      if (this.imageSource[imageId] !== imageElement) {
        return;
      }

      const thumbnailShown =
        this.config.imageFallback.enabled && !!this.imageFallback[imageId];

      if (!loadingTryout && !thumbnailShown) {
        const stage = this.instance.getStage();
        const image = stage.findOne(`#${imageId}`);
        if (image) {
          this.setErrorState(imageId, image as Konva.Group);
        }
      }

      onError(
        new Error(`Failed to load image from provided URL`, {
          cause: 'ErrorLoadingImage',
        })
      );
    };

    this.imageSource[imageId].onload = () => {
      if (this.imageSource[imageId] !== imageElement) {
        return;
      }

      if (this.imageSource[imageId].width === 0) {
        onError(
          new Error(`Invalid image provided`, {
            cause: 'InvalidImage',
          })
        );
        return;
      }

      this.imageState[imageId] = {
        status: 'loaded',
        loaded: true,
        error: false,
      };

      onLoad();
    };

    if (this.imageState[imageId]) {
      this.imageState[imageId].status = 'loading';
    } else {
      this.imageState[imageId] = {
        status: 'loading',
        loaded: false,
        error: false,
      };
    }

    try {
      this.imageSource[imageId].src = imageURLToLoad;
    } catch (ex) {
      console.error(ex);
    }
  }

  private loadImage(
    params: WeaveElementAttributes,
    image: Konva.Group,
    useFallbackRequested = false,
    loadTryout = false
  ): void {
    const imageProps = params as ImageProps;
    const { id } = imageProps;

    let realImageURL =
      this.config.urlTransformer?.(imageProps.imageURL ?? '', image) ??
      imageProps.imageURL;

    let preloadFunction = this.preloadImage.bind(this);

    let fallbackImage = undefined;
    if (useFallbackRequested && this.config.imageFallback.enabled) {
      const imageFallbackId = this.config.imageFallback.getId(imageProps);
      if (!this.imageFallbackURL[imageFallbackId]) {
        const dataURL = this.config.imageFallback.getDataURL(imageFallbackId);
        this.cacheImageFallbackURL(imageProps, dataURL);
      }
      if (this.imageFallbackURL[imageFallbackId]) {
        fallbackImage = this.imageFallbackURL[imageFallbackId];
      }
    }

    // Without a stored fallback there is nothing lighter to show first, and
    // loading the real image as its own fallback would download it twice (and
    // again after the retry delay): load the real image directly.
    const useFallback = !!fallbackImage;

    if (fallbackImage) {
      preloadFunction = this.preloadFallbackImage.bind(this);
      realImageURL = fallbackImage;
    }

    this.loadAsyncElement(id);
    this.imageFailed.delete(id);
    this.imageLoading.loadStarted(id);

    preloadFunction(
      id,
      realImageURL ?? '',
      {
        onLoad: () => {
          this.handleImageLoaded(params, image, useFallback, loadTryout);
        },
        onError: (error) => {
          this.handleImageLoadError(
            error,
            params,
            image,
            useFallback,
            loadTryout
          );
        },
      },
      loadTryout
    );
  }

  private handleImageLoaded(
    params: WeaveElementAttributes,
    image: Konva.Group,
    useFallback: boolean,
    loadTryout: boolean
  ): void {
    const imageProps = params as ImageProps;
    const { id } = imageProps;

    const imagePlaceholder = image.findOne(`#${id}-placeholder`) as
      | Konva.Rect
      | undefined;
    const internalImage = image.findOne(`#${id}-image`) as
      | Konva.Image
      | undefined;

    if (useFallback) {
      this.scheduleRealImageLoad(id);
    }

    if (useFallback && loadTryout && this.imageTryoutIds[id]) {
      clearTimeout(this.imageTryoutIds[id]);
      delete this.imageTryoutIds[id];
    }

    if (image && internalImage) {
      imagePlaceholder?.destroy();
      this.showLoadedImage(imageProps, image, internalImage, useFallback);
      this.settleLoadedImage(id, image, internalImage, useFallback);
    }
  }

  private scheduleRealImageLoad(id: string): void {
    // next task, so the thumbnail is set up first; not a retry, so no delay
    this.imageTryoutIds[id] = setTimeout(() => {
      const node = this.instance.getStage().findOne(`#${id}`);

      // The upload is still in progress: saveImageUrl sets the URL
      // and starts the load of the real image.
      if (node && !node.getAttrs().imageURL) {
        return;
      }

      if (node) {
        this.loadImage(node.getAttrs(), node as Konva.Group, false, true);
      }
    }, 0);
  }

  private showLoadedImage(
    imageProps: ImageProps,
    image: Konva.Group,
    internalImage: Konva.Image,
    useFallback: boolean
  ): void {
    const { id } = imageProps;
    const width = imageProps.width
      ? imageProps.width
      : this.imageSource[id].width;
    const height = imageProps.height
      ? imageProps.height
      : this.imageSource[id].height;

    image.setAttrs({ width, height });
    internalImage.setAttrs({
      width,
      height,
      image: useFallback ? this.imageFallback[id] : this.imageSource[id],
      visible: !image.getAttrs().cropping,
    });

    const info = image.getAttrs().imageInfo;
    const imageInfo = {
      width: info ? info.width : width,
      height: info ? info.height : height,
    };
    internalImage.setAttr('imageInfo', { ...imageInfo });
    internalImage.zIndex(0);
    image.setAttr('imageInfo', { ...imageInfo });

    const imageRect = image.getClientRect({
      relativeTo: this.instance.getStage(),
    });

    if (!imageProps.cropInfo && !imageProps.uncroppedImage) {
      image.setAttr('uncroppedImage', {
        width: imageRect.width,
        height: imageRect.height,
      });
    }
  }

  private settleLoadedImage(
    id: string,
    image: Konva.Group,
    internalImage: Konva.Image,
    useFallback: boolean
  ): void {
    if (!useFallback) {
      delete this.imageReloadKeepsPrevious[id];
      this.imageState[id] = {
        status: 'loaded',
        loaded: true,
        error: false,
      };
    }

    this.updateImageCrop(image);

    if (!useFallback) {
      this.imagePreview.imageLoaded(id);
      this.notifyDisplayReady(id, internalImage);
      this.resolveAsyncElement(id);
    }

    if (!image.getAttrs().cropping) {
      this.cacheNode(image);
    }
  }

  private handleImageLoadError(
    error: Error,
    params: WeaveElementAttributes,
    image: Konva.Group,
    useFallback: boolean,
    loadTryout: boolean
  ): void {
    const imageProps = params as ImageProps;
    const { id } = imageProps;

    const isInvalidImage = error.cause === 'InvalidImage';

    if (!isInvalidImage) {
      const tryoutAttempts = this.imageTryoutAttempts[id] ?? 0;

      if (tryoutAttempts - 1 < this.config.imageLoading.maxRetryAttempts) {
        this.loadImageTryout(id);
        return;
      }

      this.imageFailed.add(id);
      this.imageLoading.failed(id);
      this.setErrorState(id, image);

      if (loadTryout) {
        return;
      }
    }

    if (
      this.config.imageFallback.enabled &&
      !useFallback &&
      !loadTryout &&
      imageProps.imageFallback
    ) {
      this.loadImage({ ...params }, image, true);
      return;
    }

    this.imageFailed.add(id);
    this.imageLoading.failed(id);
    this.setErrorState(id, image);

    this.resolveAsyncElement(id);
  }

  updatePlaceholderSize(image: Konva.Group): void {
    const imageAttrs = image.getAttrs();

    if (!this.imageState[imageAttrs.id ?? '']?.loaded) {
      return;
    }
  }

  updateImageCrop(image: Konva.Group): void {
    this.updateImageCropGeometry(image);
    this.applyFlip(image);
  }

  private updateImageCropGeometry(image: Konva.Group): void {
    const imageAttrs = image.getAttrs();

    const internalImage = image?.findOne(`#${imageAttrs.id}-image`) as
      | Konva.Image
      | undefined;

    if (!this.imageState[imageAttrs.id ?? '']?.loaded) {
      return;
    }

    if (
      image &&
      internalImage &&
      !imageAttrs.adding &&
      imageAttrs.cropInfo &&
      imageAttrs.uncroppedImage
    ) {
      const imageId = imageAttrs.id ?? '';
      const originalImageInfo = imageAttrs.imageInfo;
      let actualImageInfo: { width: number; height: number } = {
        width: this.imageSource[imageId]?.width ?? 0,
        height: this.imageSource[imageId]?.height ?? 0,
      };

      if (
        actualImageInfo.width === 0 &&
        actualImageInfo.height === 0 &&
        this.imageFallback[imageId]
      ) {
        // using fallback image
        actualImageInfo = {
          width: this.imageFallback[imageId].width,
          height: this.imageFallback[imageId].height,
        };
      }

      const originalActualDiffScale = originalImageInfo
        ? actualImageInfo.width / originalImageInfo.width
        : 1;

      const actualScale =
        imageAttrs.uncroppedImage.width / imageAttrs.imageInfo.width;
      const cropScale = imageAttrs.cropInfo
        ? imageAttrs.cropInfo.scaleX
        : actualScale;
      internalImage.width(imageAttrs.uncroppedImage.width);
      internalImage.height(imageAttrs.uncroppedImage.height);
      internalImage.rotation(0);
      internalImage.scaleX(1);
      internalImage.scaleY(1);
      internalImage.crop({
        x: (imageAttrs.cropInfo.x / cropScale) * originalActualDiffScale,
        y: (imageAttrs.cropInfo.y / cropScale) * originalActualDiffScale,
        width:
          (imageAttrs.cropInfo.width / cropScale) * originalActualDiffScale,
        height:
          (imageAttrs.cropInfo.height / cropScale) * originalActualDiffScale,
      });
      internalImage.width(
        imageAttrs.cropSize.width * (actualScale / cropScale)
      );
      internalImage.height(
        imageAttrs.cropSize.height * (actualScale / cropScale)
      );
    }
    if (
      image &&
      internalImage &&
      !imageAttrs.adding &&
      !imageAttrs.cropInfo &&
      imageAttrs.uncroppedImage
    ) {
      internalImage.width(imageAttrs.uncroppedImage.width);
      internalImage.height(imageAttrs.uncroppedImage.height);
      internalImage.rotation(0);
      internalImage.scaleX(1);
      internalImage.scaleY(1);
      internalImage.crop(undefined);
      internalImage.width(imageAttrs.uncroppedImage.width);
      internalImage.height(imageAttrs.uncroppedImage.height);
    }
  }

  isImageFallbackEnabled(): boolean {
    return this.config.imageFallback.enabled;
  }

  getFallbackImageSource(imageId: string): HTMLImageElement | undefined {
    return this.imageFallback[imageId];
  }

  getFallbackImageSourceURL(imageId: string): string | undefined {
    return this.imageFallbackURL[imageId];
  }

  getCaptureStatus(node: Konva.Node): 'ready' | 'pending' | 'unavailable' {
    // only the group of the image, not the shapes inside it
    const group = node as Konva.Group;
    const id = group.id();
    const internalImage = group.findOne?.(`#${id}-image`) as
      | Konva.Image
      | undefined;
    if (!internalImage) {
      return 'ready';
    }

    if (this.imageFailed.has(id)) {
      return 'unavailable';
    }

    const state = this.imageState[id];
    const source = this.imageSource[id];
    if (!group.getAttrs().imageURL || state?.status !== 'loaded' || !source) {
      return 'pending';
    }

    return this.imageLod.ensure(id, internalImage, source);
  }

  getImageSource(imageId: string): HTMLImageElement | undefined {
    return this.imageSource[imageId];
  }

  scaleReset(node: Konva.Group): void {
    const scale = node.scale();

    const nodeAttrs = node.getAttrs();

    const widthNotNormalized = node.width();
    const heightNotNormalized = node.height();

    const uncroppedWidth = nodeAttrs.uncroppedImage
      ? nodeAttrs.uncroppedImage.width
      : widthNotNormalized;
    const uncroppedHeight = nodeAttrs.uncroppedImage
      ? nodeAttrs.uncroppedImage.height
      : heightNotNormalized;
    node.setAttrs({
      uncroppedImage: {
        width: uncroppedWidth * node.scaleX(),
        height: uncroppedHeight * node.scaleY(),
      },
    });

    const placeholder = node.findOne(`#${nodeAttrs.id}-placeholder`);
    const internalImage = node.findOne(`#${nodeAttrs.id}-image`);
    const cropGroup = node.findOne(`#${nodeAttrs.id}-cropGroup`);

    if (placeholder) {
      placeholder.width(
        Math.max(5, placeholder.width() * placeholder.scaleX())
      );
      placeholder.height(
        Math.max(5, placeholder.height() * placeholder.scaleY())
      );
      placeholder.scale({ x: 1, y: 1 });
    }

    if (internalImage) {
      // the sign of the internal image scale only carries the flip: bake the
      // magnitude, updateImageCrop reapplies the flip afterwards
      internalImage.offset({ x: 0, y: 0 });
      internalImage.width(
        Math.max(5, internalImage.width() * Math.abs(internalImage.scaleX()))
      );
      internalImage.height(
        Math.max(5, internalImage.height() * Math.abs(internalImage.scaleY()))
      );
      internalImage.scale({ x: 1, y: 1 });
    }

    if (cropGroup) {
      cropGroup.width(Math.max(5, cropGroup.width() * cropGroup.scaleX()));
      cropGroup.height(Math.max(5, cropGroup.height() * cropGroup.scaleY()));
      cropGroup.scale({ x: 1, y: 1 });
    }

    node.width(Math.max(5, node.width() * scale.x));
    node.height(Math.max(5, node.height() * scale.y));

    // reset scale to 1
    node.scale({ x: 1, y: 1 });

    // Synchronously update the internal image dimensions after baking the scale
    // into width/height to prevent a flicker frame where the group is already at
    // the new size but the internalImage still holds the old (pre-transform) dimensions.
    this.updateImageCrop(node);
  }

  serialize(instance: WeaveElementInstance): WeaveStateElement {
    const state = super.serialize(instance);

    if (instance.getAttrs().cropping) {
      state.props.cropping = false;
    }

    return state;
  }

  getIsAsync(): boolean {
    return true;
  }

  forceLoadImage(nodeInstance: WeaveElementInstance): void {
    const nodeId = nodeInstance.getAttrs().id ?? '';
    const node = this.instance.getStage().findOne(`#${nodeId}`);

    if (this.imageTryoutIds[nodeId]) {
      clearTimeout(this.imageTryoutIds[nodeId]);
      delete this.imageTryoutIds[nodeId];
    }

    if (node) {
      this.loadImage(node.getAttrs(), node as Konva.Group, false, false);
    }
  }

  private reloadChangedImage(node: Konva.Group): void {
    const id = node.getAttrs().id ?? '';

    if (this.imageCrop?.isCroppingNode(node)) {
      this.closeCrop(node, WEAVE_IMAGE_CROP_END_TYPE.CANCEL);
    }

    const state = this.imageState[id];
    if (state?.loaded && !state.error) {
      this.imageReloadKeepsPrevious[id] = true;
    }

    this.imageTryoutAttempts[id] = 0;

    this.forceLoadImage(node);
  }

  forceLoadFallbackImage(
    nodeInstance: WeaveElementInstance,
    dataURL: string
  ): void {
    const nodeId = nodeInstance.getAttrs().id ?? '';
    const node = this.instance.getStage().findOne(`#${nodeId}`);

    if (this.imageTryoutIds[nodeId]) {
      clearTimeout(this.imageTryoutIds[nodeId]);
      delete this.imageTryoutIds[nodeId];
    }

    if (node) {
      this.cacheImageFallbackURL(node.getAttrs(), dataURL);
      this.loadImage(node.getAttrs(), node as Konva.Group, true);
    }
  }

  onDestroy(nodeInstance: WeaveElementInstance) {
    const nodeId = nodeInstance.getAttrs().id ?? '';

    const utilityLayer = this.instance.getUtilityLayer();
    const nodes = utilityLayer?.find('.cropMode') ?? [];
    nodes.forEach((n) => {
      n.destroy();
    });

    if (this.imageTryoutIds[nodeId]) {
      clearTimeout(this.imageTryoutIds[nodeId]);
      delete this.imageTryoutIds[nodeId];
    }

    delete this.imageReloadKeepsPrevious[nodeId];

    // clones (exports, thumbnails) share the node id: only the node that is on
    // the stage owns the bitmaps
    if (nodeInstance.getStage?.() === this.instance.getStage()) {
      this.imageLod.release(nodeId);
      this.imagePreview.clear(nodeId);
      this.imageLoading.release(nodeId);
    }

    super.onDestroy(nodeInstance);
  }

  private loadImageTryout(imageId: string): void {
    this.imageTryoutIds[imageId] = setTimeout(() => {
      const node = this.instance.getStage().findOne(`#${imageId}`);
      if (node) {
        const tryoutAttempts = this.imageTryoutAttempts[imageId] ?? 0;
        this.imageTryoutAttempts[imageId] = tryoutAttempts + 1;

        this.loadImage(node.getAttrs(), node as Konva.Group, false, true);
      }
    }, this.config.imageLoading.retryDelayMs);
  }

  private setErrorState(imageId: string, image?: Konva.Group): void {
    this.imageState[imageId] = {
      status: 'loaded',
      loaded: true,
      error: true,
    };

    this.imagePreview.imageLoaded(imageId);
    this.emitDisplayReady(imageId, false, true);
    this.resolveAsyncElement(imageId);

    if (image) {
      this.cacheNode(image);
    }
  }

  // The image is loaded and attached. A large image is shown as the placeholder
  // for a moment more, until its first downscaled bitmap is ready.
  private notifyDisplayReady(
    id: string,
    internalImage: Konva.Image | undefined
  ) {
    const source = this.imageSource[id];

    if (!internalImage || !source) {
      this.emitDisplayReady(id, false, false);
      return;
    }

    const { waits, hasBitmap } = this.imageLod.prepare(
      id,
      internalImage,
      source
    );

    if (waits) {
      this.imageLoading.waiting(id);
    } else {
      this.emitDisplayReady(id, hasBitmap, false);
    }
  }

  // The cursor is only set when the pointer enters a node, so a loading cursor
  // under a resting pointer has to be replaced once its image settles. Any
  // other cursor, like the one of the active tool, is left as it is.
  private refreshLoadingCursor(id: string) {
    if (this.instance.isServerSide()) {
      return;
    }

    const stage = this.instance.getStage();
    const pointer = stage.getPointerPosition();
    const image = stage.findOne(`#${id}`) as Konva.Group | undefined;

    if (!pointer || !image || !this.cursors['loading']) {
      return;
    }

    // the browser rewrites some values, such as url(), when they are set
    const loading = document.createElement('div').style;
    loading.cursor = this.cursors['loading'];
    const style = stage.container().style;

    if (
      style.cursor === loading.cursor &&
      Konva.Util.haveIntersection(image.getClientRect(), {
        ...pointer,
        width: 1,
        height: 1,
      })
    ) {
      style.cursor = image.defineMousePointer();
    }
  }

  private emitDisplayReady(id: string, bitmap: boolean, error: boolean) {
    this.imageLoading.ready(id, error);
    this.refreshLoadingCursor(id);
    this.instance.emitEvent<WeaveImageDisplayReadyEvent>(
      'onImageDisplayReady',
      { id, bitmap, error }
    );
  }

  cropImageWithReference(image: Konva.Group, reference: Konva.Node): void {
    const internalImage = image?.findOne(`#${image.getAttrs().id}-image`);

    const cropGroup = image?.findOne(`#${image.getAttrs().id}-cropGroup`);

    if (!internalImage || !cropGroup) {
      throw new Error('Provided element is not a valid image node.', {
        cause: 'InvalidImageNode',
      });
    }

    this.imageCrop = new WeaveImageCrop(
      this.instance,
      this,
      image,
      internalImage as Konva.Image,
      cropGroup as Konva.Group
    );

    this.instance.stateTransactional(() => {
      this.imageCrop?.handleClipExternal(image, reference);

      const nodeHandler: WeaveNode | undefined = this.instance.getNodeHandler(
        reference.getAttrs().nodeType
      );

      if (nodeHandler) {
        const rectangleState = nodeHandler.serialize(
          reference as WeaveElementInstance
        );
        this.instance.removeNodeNT(rectangleState);
      }
    });

    this.getNodesSelectionPlugin()?.setSelectedNodes([image]);
    this.getNodesSelectionPlugin()?.getHoverTransformer().forceUpdate();
  }

  static defaultState(nodeId: string): WeaveStateElement {
    return {
      ...super.defaultState(nodeId),
      type: WEAVE_IMAGE_NODE_TYPE,
      props: {
        ...super.defaultState(nodeId).props,
        nodeType: WEAVE_IMAGE_NODE_TYPE,
        width: 800,
        height: 600,
        imageURL: 'https://picsum.photos/id/10/800/600',
        adding: false,
        imageWidth: 800,
        imageHeight: 600,
        imageInfo: {
          width: 800,
          height: 600,
        },
        uncroppedImage: {
          width: 800,
          height: 600,
        },
        cropping: false,
        stroke: '#000000',
        fill: '#FFFFFF',
        strokeWidth: 0,
        strokeScaleEnabled: true,
        children: [],
      },
    };
  }

  static addNodeState(
    defaultNodeState: WeaveStateElement,
    props: WeaveElementAttributes
  ): WeaveStateElement {
    return mergeExceptArrays(defaultNodeState, {
      props: {
        x: props.x,
        y: props.y,
        width: props.width,
        height: props.height,
        rotation: props.rotation,
        imageURL: props.imageURL,
        ...(props.imageId && {
          imageId: props.imageId,
        }),
        adding: props.adding,
        imageWidth: props.imageWidth,
        imageHeight: props.imageHeight,
        imageInfo: {
          width: props.imageInfo.width,
          height: props.imageInfo.height,
        },
        uncroppedImage: {
          width: props.uncroppedImage.width,
          height: props.uncroppedImage.height,
        },
        cropping: props.cropping,
        ...(props.flipX !== undefined && { flipX: props.flipX }),
        ...(props.flipY !== undefined && { flipY: props.flipY }),
        ...(props.adjustments && { adjustments: props.adjustments }),
        ...(props.originalImageId && {
          originalImageId: props.originalImageId,
        }),
        ...(props.originalImageURL && {
          originalImageURL: props.originalImageURL,
        }),
      },
    });
  }

  static updateNodeState(
    prevNodeState: WeaveStateElement,
    nextProps: WeaveElementAttributes
  ): WeaveStateElement {
    return mergeExceptArrays(prevNodeState, {
      props: {
        x: nextProps.x,
        y: nextProps.y,
        width: nextProps.width,
        height: nextProps.height,
        rotation: nextProps.rotation,
        imageURL: nextProps.imageURL,
        ...(nextProps.imageId && {
          imageId: nextProps.imageId,
        }),
        adding: nextProps.adding,
        imageWidth: nextProps.imageWidth,
        imageHeight: nextProps.imageHeight,
        ...(nextProps.imageInfo && {
          imageInfo: {
            width: nextProps.imageInfo.width,
            height: nextProps.imageInfo.height,
          },
        }),
        ...(nextProps.uncroppedImage && {
          uncroppedImage: {
            width: nextProps.uncroppedImage?.width,
            height: nextProps.uncroppedImage?.height,
          },
        }),
        cropping: nextProps.cropping,
        ...(nextProps.flipX !== undefined && { flipX: nextProps.flipX }),
        ...(nextProps.flipY !== undefined && { flipY: nextProps.flipY }),
        ...(nextProps.adjustments && { adjustments: nextProps.adjustments }),
        ...(nextProps.originalImageId && {
          originalImageId: nextProps.originalImageId,
        }),
        ...(nextProps.originalImageURL && {
          originalImageURL: nextProps.originalImageURL,
        }),
      },
    });
  }

  static getSchema() {
    const baseSchema = super.getSchema();

    const nodeSchema = baseSchema.extend({
      type: z
        .literal(WEAVE_IMAGE_NODE_TYPE)
        .describe(
          `Type of the node, for a image node it will always be "${WEAVE_IMAGE_NODE_TYPE}"`
        ),
      props: baseSchema.shape.props.extend({
        nodeType: z
          .literal('image')
          .describe(
            `Type of the node, for a image node it will always be "${WEAVE_IMAGE_NODE_TYPE}"`
          ),

        width: z.number().describe('Width of the image in pixels'),
        height: z.number().describe('Height of the image in pixels'),

        imageURL: z
          .string()
          .describe('The URL of the image to be rendered by the node'),

        adding: z.boolean().default(false),

        imageId: z
          .string()
          .optional()
          .describe(
            'The id of the image, used for external management of the node.'
          ),
        imageWidth: z.number().describe('The width of the image in pixels'),
        imageHeight: z.number().describe('The height of the image in pixels'),
        imageInfo: z.object({
          width: z
            .number()
            .describe('The original width of the image in pixels'),
          height: z
            .number()
            .describe('The original height of the image in pixels'),
        }),

        uncroppedImage: z.object({
          width: z
            .number()
            .describe(
              'The width of the image before cropping, used for cropping calculations'
            ),
          height: z
            .number()
            .describe(
              'The height of the image before cropping, used for cropping calculations'
            ),
        }),
        cropping: z
          .boolean()
          .default(false)
          .describe('Whether the image is currently being cropped'),
        flipX: z
          .boolean()
          .optional()
          .describe('Whether the image is flipped horizontally'),
        flipY: z
          .boolean()
          .optional()
          .describe('Whether the image is flipped vertically'),
        adjustments: weaveImageAdjustmentsSchema.optional(),
        originalImageId: z
          .string()
          .optional()
          .describe(
            'The id of the image before any adjustment, used to reset or re-edit the adjustments.'
          ),
        originalImageURL: z
          .string()
          .optional()
          .describe(
            'The URL of the image before any adjustment, used to reset or re-edit the adjustments.'
          ),
      }),
    });

    return nodeSchema;
  }
}
