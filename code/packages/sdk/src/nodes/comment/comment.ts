// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Konva from 'konva';
import {
  WEAVE_COMMENT_CREATE_ACTION,
  WEAVE_COMMENT_NODE_ACTION,
  WEAVE_COMMENT_NODE_DEFAULTS,
  WEAVE_COMMENT_NODE_TYPE,
  WEAVE_COMMENT_STATUS,
  WEAVE_COMMENT_VIEW_ACTION,
} from './constants';
import type {
  WeaveCommentNodeParams,
  WeaveCommentNodeConfig,
  WeaveCommentNodeOnFinishCreateEvent,
  WeaveCommentNodeAction,
  WeaveCommentNodeViewAction,
  WeaveCommentNodeCreateAction,
  WeaveCommentNodeOnViewEvent,
  WeaveCommentNodeOnDragEndEvent,
  WeaveCommentNodeOnCreateCommentEvent,
} from './types';
import { CreateTextWithMaxLines } from './text-max-lines';
import type {
  WeaveElementAttributes,
  WeaveElementInstance,
} from '@inditextech/weave-types';
import { WeaveNode } from '../node';
import { mergeExceptArrays } from '@/utils/utils';
import type { KonvaEventObject } from 'konva/lib/Node';

export class WeaveCommentNode<T> extends WeaveNode {
  protected nodeType = WEAVE_COMMENT_NODE_TYPE;
  protected config: WeaveCommentNodeConfig<T>;
  protected commentDomAction!: WeaveCommentNodeAction | null;
  protected commentDomVisibleId!: string | null;
  protected commentDomVisible!: boolean;
  protected showResolved!: boolean;
  private avatarImages!: Map<string, Promise<HTMLImageElement | null>>;
  private avatarPending!: Map<string, () => void>;

  constructor(params: WeaveCommentNodeParams<T>) {
    super();

    this.config = mergeExceptArrays(WEAVE_COMMENT_NODE_DEFAULTS, params.config);

    this.initialize();
  }

  initialize(): void {
    this.commentDomVisibleId = null;
    this.commentDomVisible = false;
    this.commentDomAction = null;
    this.showResolved = false;
    this.avatarImages = new Map();
    this.avatarPending = new Map();
  }

  onRender(props: WeaveElementAttributes) {
    const { id } = props;

    const commentParams = {
      ...props,
    };
    delete commentParams.zIndex;

    const widthContracted = this.config.style.contracted.width;
    const heightContracted = this.config.style.contracted.height;
    const circlePaddingContracted = this.config.style.contracted.circlePadding;
    const widthExpanded = this.config.style.expanded.width;
    const userNameLeftMargin = this.config.style.expanded.userNameLeftMargin;
    const dateLeftMargin = this.config.style.expanded.dateLeftMargin;
    const contentTopMargin = this.config.style.expanded.contentTopMargin;
    const contentBottomMargin = this.config.style.expanded.contentBottomMargin;
    const userNameShortFontFamily =
      this.config.style.contracted.userName.fontFamily;
    const userNameShortFontSize =
      this.config.style.contracted.userName.fontSize;
    const userNameShortFontStyle =
      this.config.style.contracted.userName.fontStyle;
    const userNameFontFamily = this.config.style.expanded.userName.fontFamily;
    const userNameFontSize = this.config.style.expanded.userName.fontSize;
    const userNameFontStyle = this.config.style.expanded.userName.fontStyle;
    const userNameColor = this.config.style.expanded.userName.color;
    const dateFontFamily = this.config.style.expanded.date.fontFamily;
    const dateFontSize = this.config.style.expanded.date.fontSize;
    const dateFontStyle = this.config.style.expanded.date.fontStyle;
    const dateColor = this.config.style.expanded.date.color;
    const contentMaxLines = this.config.style.expanded.content.maxLines;
    const contentFontFamily = this.config.style.expanded.content.fontFamily;
    const contentFontSize = this.config.style.expanded.content.fontSize;
    const contentFontStyle = this.config.style.expanded.content.fontStyle;
    const contentColor = this.config.style.expanded.content.color;

    const commentNode = new Konva.Group({
      ...commentParams,
      name: 'comment',
      canBeTargeted: false,
      isExpanded: false,
      commentAction: null,
      listening: true,
      draggable: this.config.model.canUserDrag(commentParams.commentModel),
    });

    this.setupDefaultNodeAugmentation(commentNode);

    const background = new Konva.Shape({
      id: `${id}-bg`,
      x: 0,
      y: -heightContracted,
      canBeTargeted: false,
      // dragging the pin must not also start an area selection
      ownsDrag: true,
      fill: commentParams.userBackgroundColor ?? '#0000FF',
      stroke: this.config.style.stroke,
      strokeWidth: this.config.style.strokeWidth,
      width: widthContracted,
      height: heightContracted,
      shadowColor: this.config.style.shadowColor,
      shadowBlur: this.config.style.shadowBlur,
      shadowOffsetX: this.config.style.shadowOffsetX,
      shadowOffsetY: this.config.style.shadowOffsetY,
      shadowOpacity: this.config.style.shadowOpacity,
      strokeScaleEnabled: true,
      listening: true,
      draggable: false,
      hitFunc: (ctx: Konva.Context, shape: Konva.Shape) => {
        ctx.beginPath();
        ctx.rect(0, 0, shape.width(), shape.height());
        ctx.closePath();
        ctx.fillStrokeShape(shape);
      },
      sceneFunc: (ctx: Konva.Context, shape: Konva.Shape) => {
        ctx.imageSmoothingEnabled = false;

        const w = shape.width();
        const h = shape.height();
        const rWant = shape.getParent()?.getAttrs().isExpanded
          ? widthContracted / 2
          : shape.width() / 2;
        const r = Math.min(rWant, w / 2, h / 2);

        ctx.beginPath();

        // Start at top-left, offset by radius (for the rounded TL corner)
        ctx.moveTo(r, 0);

        // Top edge → top-right (rounded)
        ctx.lineTo(w - r, 0);
        ctx.arcTo(w, 0, w, r, r);

        // Right edge → bottom-right (rounded)
        ctx.lineTo(w, h - r);
        ctx.arcTo(w, h, w - r, h, r);

        // Bottom edge → bottom-left (SHARP)
        ctx.lineTo(0, h); // straight to the BL corner (sharp)
        ctx.lineTo(0, r); // up the left edge

        // Left edge → top-left (rounded)
        ctx.arcTo(0, 0, r, 0, r);

        ctx.closePath();
        ctx.fillStrokeShape(shape);
      },
    });

    commentNode.add(background);

    const internalCircleBigName = new Konva.Circle({
      id: `${id}-circle-big-name`,
      x: widthContracted / 2,
      y: -(heightContracted / 2),
      fill: commentParams.userBackgroundColor ?? '#0000FF',
      radius: widthContracted / 2 - 2 * circlePaddingContracted,
      listening: false,
      draggable: false,
    });

    internalCircleBigName.hide();

    commentNode.add(internalCircleBigName);

    const internalBigName = new Konva.Text({
      id: `${id}-big-name`,
      x: circlePaddingContracted,
      y: -(heightContracted - circlePaddingContracted),
      text: this.config.model.getUserShortName(commentParams.commentModel),
      fontFamily: userNameShortFontFamily,
      fontSize: userNameShortFontSize,
      fontStyle: userNameShortFontStyle,
      fill: commentParams.userForegroundColor ?? '#FFFFFF',
      align: 'center',
      verticalAlign: 'middle',
      width: widthContracted - 2 * circlePaddingContracted,
      height: heightContracted - 2 * circlePaddingContracted,
      listening: false,
      draggable: false,
    });

    internalBigName.hide();

    commentNode.add(internalBigName);

    const internalUserName = new Konva.Text({
      id: `${id}-user-name`,
      x: widthContracted - 2 * circlePaddingContracted + userNameLeftMargin,
      text: this.config.model.getUserFullName(commentParams.commentModel),
      wrap: 'none',
      ellipsis: true,
      fontFamily: userNameFontFamily,
      fontSize: userNameFontSize,
      fontStyle: userNameFontStyle,
      fill: userNameColor,
      align: 'left',
      verticalAlign: 'middle',
      width:
        (widthExpanded - (widthContracted - 2 * circlePaddingContracted) - 8) /
        2,
      height: heightContracted - 2 * circlePaddingContracted,
      listening: false,
      draggable: false,
    });

    internalUserName.hide();

    commentNode.add(internalUserName);

    const commentDate = this.config.formatDate(
      this.config.model.getDate(commentParams.commentModel)
    );

    const internalDate = new Konva.Text({
      id: `${id}-date`,
      x:
        widthContracted -
        2 * circlePaddingContracted +
        userNameLeftMargin +
        (widthExpanded - (widthContracted - 2 * circlePaddingContracted) - 8) /
          2,
      text: commentDate,
      ellipsis: true,
      fontFamily: dateFontFamily,
      fontStyle: dateFontStyle,
      fontSize: dateFontSize,
      fill: dateColor,
      align: 'left',
      verticalAlign: 'middle',
      width:
        (widthExpanded - (widthContracted - 2 * circlePaddingContracted) - 8) /
        2,
      height: heightContracted - 2 * circlePaddingContracted,
      listening: false,
      draggable: false,
    });

    internalDate.hide();

    commentNode.add(internalDate);

    const dateWidth = internalDate.measureSize(commentDate);

    internalDate.setAttrs({
      x:
        widthExpanded -
        circlePaddingContracted -
        dateWidth.width -
        userNameLeftMargin,
      width: dateWidth.width,
    });
    internalUserName.setAttrs({
      width:
        widthExpanded -
        (widthContracted - 2 * circlePaddingContracted) -
        userNameLeftMargin -
        dateLeftMargin -
        dateWidth.width,
    });

    const commentContent = this.config.model.getContent(
      commentParams.commentModel
    );

    const internalComment = new (CreateTextWithMaxLines())({
      id: `${id}-comment`,
      x: widthContracted - 2 * circlePaddingContracted + userNameLeftMargin,
      text: commentContent,
      wrap: 'word',
      ellipsis: true,
      fontFamily: contentFontFamily,
      fontSize: contentFontSize,
      maxLines: contentMaxLines,
      fontStyle: contentFontStyle,
      lineHeight: 1.2,
      fill: contentColor,
      align: 'left',
      verticalAlign: 'top',
      width:
        widthExpanded -
        (widthContracted - 2 * circlePaddingContracted) -
        userNameLeftMargin -
        dateLeftMargin,
      height: heightContracted - 2 * circlePaddingContracted,
      listening: false,
      draggable: false,
    });

    internalComment.hide();

    commentNode.add(internalComment);

    const expandedHeight =
      internalCircleBigName.getClientRect().height +
      internalComment.getClientRect().height +
      contentBottomMargin;

    internalUserName.setAttrs({
      y: -expandedHeight + circlePaddingContracted,
    });
    internalDate.setAttrs({
      y: -expandedHeight + circlePaddingContracted,
    });
    internalComment.setAttrs({
      y:
        -expandedHeight +
        circlePaddingContracted +
        heightContracted -
        contentTopMargin,
    });

    commentNode.getTransformerProperties = () => {
      const baseConfig = this.defaultGetTransformerProperties({});
      return {
        ...baseConfig,
        resizeEnabled: false,
        rotateEnabled: false,
        enabledAnchors: [] as string[],
        borderStrokeWidth: 0,
        padding: 0,
      };
    };

    commentNode.allowedAnchors = () => {
      return [];
    };

    commentNode.on('dragstart', (e: KonvaEventObject<DragEvent>) => {
      this.contractNode(e.target as Konva.Group);

      e.target.setAttrs({
        isDragging: true,
      });

      this.onUpdate(e.target, {});
    });

    commentNode.on('dragend', (e: KonvaEventObject<DragEvent>) => {
      e.target.setAttrs({
        isDragging: false,
      });

      this.onUpdate(e.target as WeaveElementInstance, {});

      this.normalizeNodeSize(e.target as Konva.Node);

      this.instance.emitEvent<WeaveCommentNodeOnDragEndEvent>(
        'onCommentDragEnd',
        {
          node: e.target,
        }
      );
    });

    commentNode.on('pointerup', (e: Konva.KonvaEventObject<PointerEvent>) => {
      const node = e.target.getParent() as Konva.Group;

      if (this.commentDomVisible) {
        const nodeToClose = this.instance
          .getStage()
          .findOne(`#${this.commentDomVisibleId}`);

        if (nodeToClose) {
          this.closeCommentDOM(nodeToClose as WeaveElementInstance);
          this.contractNode(nodeToClose as Konva.Group);
        }
      }

      this.openCommentDOM(node);
    });

    commentNode.on('pointermove', (e: Konva.KonvaEventObject<PointerEvent>) => {
      const stage = this.instance.getStage();
      stage.container().style.cursor = 'pointer';
      e.cancelBubble = true;
    });

    commentNode.on(
      'pointerenter',
      (e: Konva.KonvaEventObject<PointerEvent>) => {
        const node = e.target.getParent() as Konva.Group;

        const commentAction = node.getAttrs().commentAction;

        if (commentAction !== WEAVE_COMMENT_NODE_ACTION.IDLE) {
          return;
        }

        if (
          this.commentDomVisible &&
          this.commentDomVisibleId === node.getAttrs().id
        ) {
          return;
        }

        node.setAttrs({
          isHovered: true,
        });

        this.expandNode(node);
      }
    );

    commentNode.on(
      'pointerleave',
      (e: Konva.KonvaEventObject<PointerEvent>) => {
        const node = e.target.getParent() as Konva.Group;

        const commentAction = node.getAttrs().commentAction;

        if (commentAction !== WEAVE_COMMENT_NODE_ACTION.IDLE) {
          return;
        }

        if (
          this.commentDomVisible &&
          this.commentDomVisibleId === node.getAttrs().id
        ) {
          return;
        }

        node.setAttrs({
          isHovered: false,
        });

        this.contractNode(node);
      }
    );

    const stage = this.instance.getStage();
    stage?.on('scaleXChange scaleYChange', () => {
      this.normalizeNodeSize(commentNode);
    });

    commentNode.getNodeAnchors = function () {
      return [];
    };

    this.applyAvatar(commentNode);

    return commentNode;
  }

  // comments are sized for the screen: captured at the size they have at 100%
  prepareForCapture(node: Konva.Node): (() => void) | void {
    if (!node.hasName('comment')) {
      return;
    }

    const restores: (() => void)[] = [];
    const reset = (current: Konva.Node) => {
      const scale = current.scale();
      current.scale({ x: 1, y: 1 });
      restores.push(() => current.scale(scale));
      (current as Konva.Group).getChildren?.().forEach(reset);
    };
    reset(node);

    return () => restores.forEach((restore) => restore());
  }

  private loadAvatarImage(url: string): Promise<HTMLImageElement | null> {
    const { crossOrigin } = this.config;
    const key = `${crossOrigin}|${url}`;

    let pending = this.avatarImages.get(key);
    if (!pending) {
      pending = new Promise<HTMLImageElement | null>((resolve) => {
        const image = Konva.Util.createImageElement();
        image.crossOrigin = crossOrigin;
        image.onload = () => resolve(image);
        image.onerror = () => resolve(null);
        image.src = url;
      });
      this.avatarImages.set(key, pending);
    }

    return pending;
  }

  private clearAvatar(commentNode: Konva.Group) {
    const circle = commentNode.findOne(
      `#${commentNode.id()}-circle-big-name`
    ) as Konva.Circle | undefined;
    const initials = commentNode.findOne(`#${commentNode.id()}-big-name`);

    this.avatarPending.get(commentNode.id())?.();

    if (circle?.getAttr('avatarUrl') === undefined) {
      return;
    }

    circle.setAttrs({
      avatarUrl: undefined,
      fillPriority: 'color',
      fillPatternImage: undefined,
    });
    initials?.setAttrs({ opacity: 1 });
  }

  private applyAvatar(commentNode: Konva.Group) {
    const circle = commentNode.findOne(
      `#${commentNode.id()}-circle-big-name`
    ) as Konva.Circle | undefined;
    const initials = commentNode.findOne(`#${commentNode.id()}-big-name`);

    if (!circle) {
      return;
    }

    const url = this.config.model.getUserImage?.(
      commentNode.getAttrs().commentModel
    );

    if (!url) {
      this.clearAvatar(commentNode);
      return;
    }

    if (circle.getAttr('avatarUrl') === url) {
      return;
    }

    this.clearAvatar(commentNode);
    circle.setAttr('avatarUrl', url);

    const settle = this.trackAvatarLoad(commentNode.id());

    void this.loadAvatarImage(url).then((image) => {
      try {
        if (
          image &&
          circle.getParent() &&
          circle.getAttr('avatarUrl') === url
        ) {
          this.paintAvatar(circle, initials, image);
        }
      } finally {
        settle();
      }
    });
  }

  private paintAvatar(
    circle: Konva.Circle,
    initials: Konva.Node | undefined,
    image: HTMLImageElement
  ) {
    // Server-side canvases (skia-canvas) only expose width and height
    const width = image.naturalWidth ?? image.width;
    const height = image.naturalHeight ?? image.height;

    if (!width || width <= 0 || !height || height <= 0) {
      return;
    }

    const diameter = circle.radius() * 2;
    const scale = diameter / Math.min(width, height);

    circle.setAttrs({
      fillPatternImage: image,
      fillPriority: 'pattern',
      fillPatternRepeat: 'no-repeat',
      fillPatternScale: { x: scale, y: scale },
      fillPatternOffset: { x: width / 2, y: height / 2 },
      fillPatternX: 0,
      fillPatternY: 0,
    });
    initials?.setAttrs({ opacity: 0 });

    circle.getLayer()?.batchDraw();
  }

  private trackAvatarLoad(commentId: string): () => void {
    const asyncId = `${commentId}-avatar`;
    let settled = false;

    const timer = setTimeout(() => settle(), this.config.avatarLoadTimeoutMs);

    const settle = () => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      if (this.avatarPending.get(commentId) === settle) {
        this.avatarPending.delete(commentId);
      }
      this.instance.resolveAsyncElement(asyncId, WEAVE_COMMENT_NODE_TYPE);
    };

    this.instance.loadAsyncElement(asyncId, WEAVE_COMMENT_NODE_TYPE);
    this.avatarPending.set(commentId, settle);

    return settle;
  }

  onUpdate(
    nodeInstance: WeaveElementInstance,
    nextProps: WeaveElementAttributes
  ) {
    const commentNode = nodeInstance as Konva.Group;

    commentNode.setAttrs({
      ...nextProps,
    });

    const commentAction = commentNode.getAttrs().commentAction;

    if (
      this.config.model.getStatus(commentNode.getAttrs()?.commentModel) ===
        'resolved' &&
      !commentNode.getAttrs().isExpanded &&
      commentNode.getAttrs().commentAction !== WEAVE_COMMENT_NODE_ACTION.VIEWING
    ) {
      commentNode.setAttrs({
        opacity: 0.5,
      });
    } else {
      commentNode.setAttrs({
        opacity: 1,
      });
    }

    if (
      this.showResolved &&
      this.config.model.getStatus(commentNode.getAttrs()?.commentModel) ===
        WEAVE_COMMENT_STATUS.RESOLVED
    ) {
      commentNode.show();
    }

    if (
      !this.showResolved &&
      this.config.model.getStatus(commentNode.getAttrs()?.commentModel) ===
        WEAVE_COMMENT_STATUS.RESOLVED
    ) {
      commentNode.hide();
    }

    const background = commentNode.findOne(`#${commentNode.id()}-bg`);

    if (
      background &&
      commentNode.getAttrs().commentAction === WEAVE_COMMENT_NODE_ACTION.VIEWING
    ) {
      background.setAttrs({
        stroke: this.config.style.viewing.stroke,
        strokeWidth: this.config.style.viewing.strokeWidth,
      });
    }
    if (
      background &&
      commentNode.getAttrs().commentAction ===
        WEAVE_COMMENT_NODE_ACTION.CREATING
    ) {
      background.setAttrs({
        stroke: this.config.style.creating.stroke,
        strokeWidth: this.config.style.creating.strokeWidth,
      });
    }
    if (
      background &&
      commentNode.getAttrs().commentAction === WEAVE_COMMENT_NODE_ACTION.IDLE
    ) {
      background.setAttrs({
        stroke: this.config.style.stroke,
        strokeWidth: this.config.style.strokeWidth,
      });
    }
    if (background && commentNode.getAttrs().isDragging) {
      background.setAttrs({
        stroke: this.config.style.viewing.stroke,
        strokeWidth: this.config.style.viewing.strokeWidth,
      });
    }

    if (commentAction === WEAVE_COMMENT_NODE_ACTION.CREATING) {
      const commentDomElement = this.createCommentDOM(commentNode);

      commentNode.setAttrs({
        commentAction: WEAVE_COMMENT_NODE_ACTION.CREATING,
      });

      this.commentDomAction = WEAVE_COMMENT_NODE_ACTION.CREATING;
      this.commentDomVisibleId = commentNode.id();
      this.commentDomVisible = true;

      void this.config.createComment(
        commentDomElement,
        commentNode,
        (
          node: WeaveElementInstance,
          content: string,
          action: WeaveCommentNodeCreateAction
        ) => {
          this.finishCreateCommentDOM(node as Konva.Group);

          if (action === WEAVE_COMMENT_CREATE_ACTION.CLOSE) {
            this.onDestroy(node);

            this.instance.emitEvent<WeaveCommentNodeOnFinishCreateEvent>(
              'onCommentFinishCreate',
              { node, action }
            );
            return;
          }

          if (action === WEAVE_COMMENT_CREATE_ACTION.CREATE && content !== '') {
            this.instance.emitEvent<WeaveCommentNodeOnCreateCommentEvent>(
              'onCommentCreate',
              {
                node,
                position: { x: node.x(), y: node.y() },
                content,
              }
            );

            this.onUpdate(node, {
              commentModel: this.config.model.setContent(
                node.getAttrs().commentModel ?? {},
                content
              ),
              commentAction: WEAVE_COMMENT_NODE_ACTION.IDLE,
            });

            this.contractNode(node as Konva.Group);

            this.instance.emitEvent<WeaveCommentNodeOnFinishCreateEvent>(
              'onCommentFinishCreate',
              { node, action }
            );
          }
        }
      );

      this.normalizeNodeSize(commentNode);

      return;
    }

    if (commentAction === WEAVE_COMMENT_NODE_ACTION.IDLE) {
      this.commentDomAction = 'idle';
      this.commentDomVisibleId = null;
      this.commentDomVisible = false;

      const internalRect = commentNode.findOne(`#${commentNode.id()}-bg`);
      internalRect?.setAttrs({
        fill: '#FFFFFF',
      });

      const internalCircleBigName = commentNode.findOne(
        `#${commentNode.id()}-circle-big-name`
      );
      internalCircleBigName?.show();

      const internalBigName = commentNode.findOne(
        `#${commentNode.id()}-big-name`
      );
      internalBigName?.show();

      this.normalizeNodeSize(commentNode);

      return;
    }

    this.applyAvatar(commentNode);

    this.normalizeNodeSize(commentNode);
  }

  onDestroyInstance(): void {
    super.onDestroyInstance();
    for (const settle of this.avatarPending.values()) {
      settle();
    }
    this.avatarPending.clear();
    this.avatarImages.clear();
  }

  onDestroy(nodeInstance: WeaveElementInstance) {
    this.avatarPending.get(nodeInstance.id())?.();
    super.onDestroy(nodeInstance);
  }

  private expandNode(commentNode: Konva.Group) {
    const widthExpanded = this.config.style.expanded.width;
    const circlePaddingContracted = this.config.style.contracted.circlePadding;

    const stage = this.instance.getStage();
    const upscaleScale = stage.getAttr('upscaleScale');

    const internalCircleBigName = commentNode.findOne(
      `#${commentNode.id()}-circle-big-name`
    ) as Konva.Circle | undefined;
    const internalComment = commentNode.findOne(`#${commentNode.id()}-comment`);

    const heightExpanded =
      ((internalCircleBigName?.getClientRect().height ?? 0) +
        (internalComment?.getClientRect().height ?? 0)) *
        upscaleScale +
      12;

    const background = commentNode.findOne(`#${commentNode.id()}-bg`);
    background?.setAttrs({
      y: -heightExpanded,
      width: widthExpanded,
      height: heightExpanded,
    });

    internalCircleBigName?.setAttrs({
      y:
        -heightExpanded +
        circlePaddingContracted * 2 +
        internalCircleBigName.radius(),
    });

    const internalBigName = commentNode.findOne(
      `#${commentNode.id()}-big-name`
    );
    internalBigName?.setAttrs({
      y: -heightExpanded + circlePaddingContracted,
    });

    const internalUserName = commentNode.findOne(
      `#${commentNode.id()}-user-name`
    );
    internalUserName?.show();

    const internalDateName = commentNode.findOne(`#${commentNode.id()}-date`);
    internalDateName?.show();

    internalComment?.show();

    commentNode.setAttrs({
      isExpanded: true,
      opacity: 1,
    });

    const actualZIndex = commentNode.zIndex();
    commentNode.setAttrs({
      contractedZIndex: actualZIndex,
    });
    commentNode.moveToTop();

    this.normalizeNodeSize(commentNode);
  }

  private contractNode(commentNode: Konva.Group) {
    const widthContracted = this.config.style.contracted.width;
    const heightContracted = this.config.style.contracted.height;
    const circlePaddingContracted = this.config.style.contracted.circlePadding;

    const background = commentNode.findOne(`#${commentNode.id()}-bg`);
    background?.setAttrs({
      y: -heightContracted,
      width: widthContracted,
      height: heightContracted,
    });

    const internalCircleBigName = commentNode.findOne(
      `#${commentNode.id()}-circle-big-name`
    );
    internalCircleBigName?.setAttrs({
      y: -(heightContracted / 2),
    });

    const internalBigName = commentNode.findOne(
      `#${commentNode.id()}-big-name`
    );
    internalBigName?.setAttrs({
      y: -(heightContracted - circlePaddingContracted),
    });

    const internalUserName = commentNode.findOne(
      `#${commentNode.id()}-user-name`
    );
    internalUserName?.hide();

    const internalDateName = commentNode.findOne(`#${commentNode.id()}-date`);
    internalDateName?.hide();

    const internalComment = commentNode.findOne(`#${commentNode.id()}-comment`);
    internalComment?.hide();

    if (
      this.config.model.getStatus(commentNode.getAttrs()?.commentModel) ===
        WEAVE_COMMENT_STATUS.RESOLVED &&
      commentNode.getAttrs().commentAction !== WEAVE_COMMENT_NODE_ACTION.VIEWING
    ) {
      commentNode.setAttrs({
        opacity: 0.5,
      });
    }

    commentNode.setAttrs({
      isExpanded: false,
    });

    if (commentNode.getAttrs().contractedZIndex) {
      commentNode.zIndex(commentNode.getAttrs().contractedZIndex);
      commentNode.setAttrs({
        contractedZIndex: undefined,
      });
    }

    this.normalizeNodeSize(commentNode);
  }

  finishCreateCommentDOM(commentNode: Konva.Group) {
    this.instance.removeEventListener(
      'onZoomChange',
      this.onZoomChangeHandler(commentNode).bind(this)
    );
    this.instance.removeEventListener(
      'onStageMove',
      this.onStageMoveHandler(commentNode).bind(this)
    );

    const superContainer = document.getElementById(
      `${commentNode.id()}_supercontainer`
    );

    if (!superContainer) {
      return;
    }

    superContainer.remove();

    this.commentDomAction = null;
    this.commentDomVisibleId = null;
    this.commentDomVisible = false;
  }

  private setCommentDOMPosition(
    commentNode: Konva.Group,
    commentAction: WeaveCommentNodeAction
  ) {
    const stage = this.instance.getStage();

    this.normalizeNodeSize(commentNode);

    const rect = commentNode.getClientRect({
      relativeTo: stage,
      skipShadow: true,
      skipStroke: true,
    });

    const scaleX = stage.scaleX();
    const scaleY = stage.scaleY();
    const stagePos = stage.position(); // panning offset

    const widthContracted = this.config.style.contracted.width;

    // project node rect into DOM coords
    let paddingX = 8;
    let paddingY = 0;
    if (commentAction === WEAVE_COMMENT_NODE_ACTION.CREATING) {
      paddingX = this.config.style.creating.paddingX;
      paddingY = this.config.style.creating.paddingY;
    }
    if (commentAction === WEAVE_COMMENT_NODE_ACTION.VIEWING) {
      paddingX = this.config.style.viewing.paddingX;
      paddingY = this.config.style.viewing.paddingY;
    }

    const upscaleScale = stage.getAttr('upscaleScale');
    const x =
      stagePos.x * upscaleScale +
      rect.x * scaleX * upscaleScale +
      widthContracted +
      paddingX;
    const y =
      stagePos.y * upscaleScale + rect.y * scaleY * upscaleScale + paddingY;

    const position: Konva.Vector2d = { x, y };

    const container = document.getElementById(`${commentNode.id()}_container`);

    if (!container) {
      return;
    }

    container.style.position = 'absolute';
    container.style.top = position.y + 'px';
    container.style.left = position.x + 'px';
  }

  private createCommentDOM(commentNode: Konva.Group) {
    const stage = this.instance.getStage();

    const superContainer = document.createElement('div');
    superContainer.id = `${commentNode.id()}_supercontainer`;
    superContainer.style.position = 'absolute';
    superContainer.style.top = '0px';
    superContainer.style.left = '0px';
    superContainer.style.bottom = '0px';
    superContainer.style.right = '0px';
    superContainer.style.overflow = 'hidden';
    superContainer.style.pointerEvents = 'none';

    const container = document.createElement('div');
    container.id = `${commentNode.id()}_container`;

    superContainer.appendChild(container);
    stage.container().appendChild(superContainer);

    this.setCommentDOMPosition(
      commentNode,
      commentNode.getAttrs().commentAction
    );

    this.instance.addEventListener(
      'onZoomChange',
      this.onZoomChangeHandler(commentNode).bind(this)
    );
    this.instance.addEventListener(
      'onStageMove',
      this.onStageMoveHandler(commentNode).bind(this)
    );

    return container;
  }

  private readonly onZoomChangeHandler = (commentNode: Konva.Group) => () => {
    if (!this.commentDomVisible) {
      return;
    }

    this.setCommentDOMPosition(
      commentNode,
      commentNode.getAttrs().commentAction
    );
  };

  private normalizeNodeSize(node: Konva.Node) {
    const stage = this.instance.getStage();

    const upscaleScale = stage.getAttr('upscaleScale');

    const abs = node.getAbsoluteScale();
    node.scale({
      x: node.scaleX() / upscaleScale / abs.x,
      y: node.scaleY() / upscaleScale / abs.y,
    });

    if (node instanceof Konva.Group) {
      node
        .getChildren()
        .forEach((child: Konva.Node) => this.normalizeNodeSize(child));
    }
  }

  private readonly onStageMoveHandler = (commentNode: Konva.Group) => () => {
    if (!this.commentDomVisible) {
      return;
    }

    this.setCommentDOMPosition(
      commentNode,
      commentNode.getAttrs().commentAction
    );
  };

  private openCommentDOM(commentNode: WeaveElementInstance) {
    this.contractNode(commentNode as Konva.Group);

    commentNode.setAttrs({
      commentAction: WEAVE_COMMENT_NODE_ACTION.VIEWING,
    });

    this.onUpdate(commentNode, {
      commentAction: WEAVE_COMMENT_NODE_ACTION.VIEWING,
    });

    if (
      this.commentDomVisible &&
      this.commentDomVisibleId === commentNode.id()
    ) {
      return;
    }
    this.commentDomAction = WEAVE_COMMENT_NODE_ACTION.VIEWING;
    this.commentDomVisibleId = commentNode.id();
    this.commentDomVisible = true;

    const commentDomElement = this.createCommentDOM(commentNode as Konva.Group);

    this.instance.emitEvent<WeaveCommentNodeOnViewEvent>('onCommentView', {
      node: commentNode,
    });

    void this.config.viewComment(
      commentDomElement,
      commentNode,
      (
        nodeF: WeaveElementInstance,
        content: string,
        action: WeaveCommentNodeViewAction
      ) => {
        switch (action) {
          case WEAVE_COMMENT_VIEW_ACTION.REPLY: {
            break;
          }

          case WEAVE_COMMENT_VIEW_ACTION.MARK_RESOLVED: {
            this.finishCreateCommentDOM(nodeF as Konva.Group);

            this.onUpdate(nodeF, {
              commentModel: this.config.model.setMarkResolved(
                nodeF.getAttrs().commentModel ?? {}
              ),
            });

            break;
          }

          case WEAVE_COMMENT_VIEW_ACTION.EDIT: {
            nodeF.setAttrs({
              content,
            });

            this.onUpdate(nodeF, {
              commentAction: WEAVE_COMMENT_NODE_ACTION.IDLE,
            });

            break;
          }

          case WEAVE_COMMENT_VIEW_ACTION.DELETE: {
            this.finishCreateCommentDOM(nodeF as Konva.Group);

            nodeF.destroy();

            break;
          }

          case WEAVE_COMMENT_VIEW_ACTION.CLOSE: {
            this.finishCreateCommentDOM(nodeF as Konva.Group);

            this.contractNode(nodeF as Konva.Group);

            nodeF.setAttrs({
              commentAction: WEAVE_COMMENT_NODE_ACTION.IDLE,
            });

            this.onUpdate(nodeF, {
              commentAction: WEAVE_COMMENT_NODE_ACTION.IDLE,
            });

            this.instance.emitEvent<WeaveCommentNodeOnFinishCreateEvent>(
              'onCommentFinishCreate',
              { node: nodeF, action }
            );

            break;
          }
          default:
            break;
        }
      }
    );
  }

  private closeCommentDOM(commentNode: WeaveElementInstance) {
    this.finishCreateCommentDOM(commentNode as Konva.Group);

    if (commentNode.getAttrs().isHovered) {
      this.expandNode(commentNode as Konva.Group);
    }

    this.commentDomVisible = false;
    this.commentDomVisibleId = null;

    commentNode.setAttrs({
      commentAction: WEAVE_COMMENT_NODE_ACTION.IDLE,
    });

    this.onUpdate(commentNode, {
      commentAction: WEAVE_COMMENT_NODE_ACTION.IDLE,
    });
  }

  setCommentModel(commentNode: WeaveElementInstance, comment: T) {
    commentNode.setAttrs({
      commentModel: comment,
    });

    this.normalizeNodeSize(commentNode);
  }

  focusOn(nodeId: string, duration = 0.5) {
    const stage = this.instance.getStage();
    const stageActualX = stage.x();
    const stageActualY = stage.y();

    const node = this.instance.getStage().findOne(`#${nodeId}`);

    if (node) {
      const stage = this.instance.getStage();

      const stageWidth = stage.width();
      const stageHeight = stage.height();
      const scale = stage.scaleX(); // assume uniform scale

      const box = node.getClientRect({ relativeTo: stage });

      // center of the node
      const nodeCenterX = box.x + box.width / 2;
      const nodeCenterY = box.y + box.height / 2;

      // target position (pan so node is in center of viewport)
      const targetX = stageWidth / 2 - nodeCenterX * scale;
      const targetY = stageHeight / 2 - nodeCenterY * scale;

      if (
        this.commentDomVisible &&
        this.commentDomVisibleId &&
        (targetX !== stageActualX || targetY !== stageActualY)
      ) {
        const commentNode = this.instance
          .getStage()
          .findOne(`#${this.commentDomVisibleId}`);

        if (commentNode) {
          this.closeCommentDOM(commentNode as WeaveElementInstance);
          this.contractNode(commentNode as Konva.Group);
        }
      }

      const tween = new Konva.Tween({
        node: stage,
        duration: duration,
        x: targetX,
        y: targetY,
        easing: Konva.Easings.EaseInOut,
        onFinish: () => {
          this.openCommentDOM(node as WeaveElementInstance);
        },
      });

      tween.play();
    }
  }

  setCommentViewing(commentId: string | null) {
    this.commentDomAction = commentId ? 'viewing' : 'idle';
    this.commentDomVisible = !!commentId;
    this.commentDomVisibleId = commentId;
  }

  isCommentViewing() {
    return (
      this.commentDomAction === WEAVE_COMMENT_NODE_ACTION.VIEWING &&
      this.commentDomVisible
    );
  }

  isCommentCreating() {
    return (
      this.commentDomAction === WEAVE_COMMENT_NODE_ACTION.CREATING &&
      this.commentDomVisible
    );
  }

  getCommentId(node: WeaveElementInstance): string {
    return this.config.model.getId(node.getAttrs().commentModel);
  }

  setShowResolved(show: boolean) {
    this.showResolved = show;
  }
}
