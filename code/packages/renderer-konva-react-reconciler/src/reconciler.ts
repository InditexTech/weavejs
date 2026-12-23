// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import isEqual from 'lodash/isEqual';
import Konva from 'konva';
import {
  type WeaveElementInstance,
  type WeaveElementAttributes,
} from '@inditextech/weave-types';
import { type Logger } from 'pino';
import { DefaultEventPriority } from './constants';
import { Weave, type WeaveNode } from '@inditextech/weave-sdk';

export class WeaveReactReconcilerReconciler {
  private readonly instance: Weave;
  private readonly logger: Logger;

  constructor(instance: Weave) {
    this.instance = instance;
    this.logger = this.instance.getChildLogger('reconciler');
  }

  addNode(
    parentInstance: WeaveElementInstance | undefined,
    child: WeaveElementInstance | undefined
  ): void {
    if (!parentInstance || !child) {
      return;
    }

    const parentAttrs = parentInstance.getAttrs();

    const childInitialZIndex = child.getAttrs().initialZIndex;

    const type = child.getAttrs().nodeType;

    const handler = this.instance.getNodeHandler<WeaveNode>(type);

    if (!handler) {
      return;
    }

    let nodeAdded = false;

    if (
      parentInstance instanceof Konva.Stage &&
      child instanceof Konva.Layer &&
      !child.isAncestorOf(parentInstance)
    ) {
      parentInstance.add(child);
      handler.onAdd?.(child);
      nodeAdded = true;
    }
    if (
      parentInstance instanceof Konva.Layer &&
      !child.isAncestorOf(parentInstance)
    ) {
      parentInstance.add(child);
      handler.onAdd?.(child);
      nodeAdded = true;
    }
    if (
      parentInstance instanceof Konva.Group &&
      parentAttrs.containerId !== undefined
    ) {
      const realParent = parentInstance.findOne(
        `#${parentAttrs.containerId}`
      ) as Konva.Group | undefined;

      if (realParent && !child.isAncestorOf(realParent)) {
        realParent?.add(child);
        handler.onAdd?.(child);
        nodeAdded = true;
      }
    }
    if (
      parentInstance instanceof Konva.Group &&
      parentAttrs.containerId === undefined &&
      !child.isAncestorOf(parentInstance)
    ) {
      parentInstance.add(child);
      handler.onAdd?.(child);
      nodeAdded = true;
    }

    if (childInitialZIndex) {
      child.zIndex(childInitialZIndex);
    }

    if (nodeAdded) {
      this.instance.emitEvent('onNodeRenderedAdded', child);
    }
  }

  updateNode(
    instance: WeaveElementInstance,
    type: string,
    prevProps: WeaveElementAttributes,
    nextProps: WeaveElementAttributes
  ) {
    if (!isEqual(prevProps, nextProps)) {
      const handler = this.instance.getNodeHandler<WeaveNode>(type);

      if (!handler) {
        return;
      }

      // whether a node listens to events comes from `locked`, never from a
      // `listening` value saved in the state
      const props = { ...nextProps };
      delete props.listening;
      handler.onUpdate(instance, props);
      if (Boolean(prevProps.locked) !== Boolean(nextProps.locked)) {
        instance.listening(!nextProps.locked);
      }

      const childZIndex = nextProps.zIndex;
      if (childZIndex) {
        instance.zIndex(childZIndex as number);
      }

      this.instance.emitEvent('onNodeRenderedUpdated', instance);
    }
  }

  removeNode(node: WeaveElementInstance) {
    this.instance.emitEvent('onNodeRenderedRemoved', node);
  }

  getConfig() {
    const weaveInstance = this.instance;
    const logger = this.logger;
    const addNode = this.addNode.bind(this);
    const updateNode = this.updateNode.bind(this);
    const removeNode = this.removeNode.bind(this);

    return {
      noTimeout: -1,
      isPrimaryRenderer: true,
      supportsPersistence: false,
      supportsHydration: false,
      supportsMutation: true,
      supportsMicrotasks: false,
      getCurrentEventPriority(): number {
        return DefaultEventPriority;
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      getInstanceFromNode(node: any) {
        logger.debug({ node }, 'getInstanceFromNode');
        return null;
      },
      beforeActiveInstanceBlur(): void {
        logger.debug('beforeActiveInstanceBlur');
      },
      afterActiveInstanceBlur(): void {
        logger.debug('afterActiveInstanceBlur');
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      prepareScopeUpdate(scopeInstance: any, instance: any): void {
        logger.debug({ scopeInstance, instance }, 'prepareScopeUpdate');
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      getInstanceFromScope(scopeInstance: any) {
        logger.debug({ scopeInstance }, 'getInstanceFromScope');
        return null;
      },
      getRootHostContext(rootContainer: Weave): Weave {
        logger.debug({ rootContainer }, 'getRootHostContext');
        return rootContainer;
      },
      prepareForCommit(containerInfo: Weave) {
        logger.debug({ containerInfo }, 'prepareForCommit');
        return null;
      },
      scheduleTimeout(
        fn: (...args: unknown[]) => unknown,
        delay?: number
      ): NodeJS.Timeout {
        logger.debug({ fn, delay }, 'scheduleTimeout');
        return setTimeout(fn, delay);
      },
      cancelTimeout(id: NodeJS.Timeout | undefined): void {
        logger.debug({ id }, 'cancelTimeout');
        if (id) {
          clearTimeout(id);
        }
      },
      preparePortalMount(containerInfo: Weave): void {
        logger.debug({ containerInfo }, 'preparePortalMount');
      },
      resetAfterCommit(containerInfo: Weave): void {
        logger.debug({ containerInfo }, 'resetAfterCommit');
      },
      createTextInstance(
        text: string,
        rootContainer: Weave,
        hostContext: Weave
      ) {
        logger.debug(
          { text, rootContainer, hostContext },
          'createTextInstance'
        );
        return null;
      },
      getChildHostContext(
        parentHostContext: Weave,
        type: string,
        rootContainer: Weave
      ): Weave {
        logger.debug(
          { parentHostContext, type, rootContainer },
          'getChildHostContext'
        );
        return parentHostContext;
      },
      shouldSetTextContent(type: string, props: WeaveElementAttributes) {
        logger.debug({ type, props }, 'shouldSetTextContext');
        return false;
      },
      createInstance(
        type: string,
        props: WeaveElementAttributes,
        rootContainer: Weave,
        hostContext: Weave
      ): WeaveElementInstance | undefined {
        logger.debug(
          { type, props, rootContainer, hostContext },
          'createInstance'
        );
        const handler = rootContainer.getNodeHandler<WeaveNode>(type);

        if (!handler) {
          return undefined;
        }

        const newProps = { ...props };
        delete newProps.zIndex;
        newProps.initialZIndex = props.zIndex;

        if (type === 'stage') {
          newProps.container = rootContainer.getStageConfiguration().container;
          newProps.width = rootContainer.getStageConfiguration().width;
          newProps.height = rootContainer.getStageConfiguration().height;
        }

        const element = handler.onRender(newProps);

        hostContext.emitEvent('onNodeRenderedAdded', element);

        return element;
      },
      detachDeletedInstance(node: WeaveElementInstance): void {
        logger.debug({ node }, 'detachDeletedInstance');
      },
      getPublicInstance(instance: WeaveElementInstance): WeaveElementInstance {
        logger.debug({ instance }, 'getPublicInstance');
        return instance;
      },
      appendInitialChild(
        parentInstance: WeaveElementInstance,
        child: WeaveElementInstance
      ): void {
        logger.debug({ parentInstance, child }, 'appendInitialChild');
        addNode(parentInstance, child);
      },
      appendChildToContainer(
        container: Weave,
        child: WeaveElementInstance
      ): void {
        logger.debug({ container, child }, 'appendChildToContainer');
        if (child instanceof Konva.Stage) {
          container.getStageManager().setStage(child);
        }
      },
      insertInContainerBefore(
        container: Weave,
        child: WeaveElementInstance
      ): void {
        logger.debug({ container, child }, 'insertInContainerBefore');
      },
      insertBefore(
        parentInstance: WeaveElementInstance,
        child: WeaveElementInstance,
        beforeChild: WeaveElementInstance
      ): void {
        logger.debug({ parentInstance, child, beforeChild }, 'insertBefore ');

        if (child.getParent() !== parentInstance) {
          addNode(parentInstance, child);
        }

        if (
          parentInstance instanceof Konva.Layer ||
          parentInstance instanceof Konva.Group
        ) {
          const actualChildren = parentInstance.getChildren();

          const toIndex = actualChildren.indexOf(beforeChild);
          child.setZIndex(toIndex);
        }
      },
      appendChild(
        parentInstance: WeaveElementInstance,
        child: WeaveElementInstance
      ): void {
        logger.debug({ parentInstance, child }, 'appendChild');
        addNode(parentInstance, child);
      },
      finalizeInitialChildren() {
        logger.debug('finalizeInitialChildren');
        return false;
      },
      prepareUpdate(
        instance: WeaveElementInstance,
        type: string,
        oldProps: WeaveElementAttributes,
        newProps: WeaveElementAttributes,
        rootContainer: Weave,
        hostContext: Weave
      ) {
        logger.debug(
          { instance, type, oldProps, newProps, rootContainer, hostContext },
          'clearContainer'
        );
        return {};
      },
      clearContainer(container: Weave): void {
        logger.debug({ container }, 'clearContainer');
      },
      setCurrentUpdatePriority(): void {
        logger.debug('setCurrentUpdatePriority');
      },
      getCurrentUpdatePriority(): number {
        logger.debug('getCurrentUpdatePriority');
        return 1;
      },
      resolveUpdatePriority(): number {
        logger.debug('resolveUpdatePriority');
        return 1;
      },
      maySuspendCommit(): void {
        logger.debug('maySuspendCommit');
      },
      commitUpdate(
        instance: WeaveElementInstance,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/naming-convention
        _: any,
        type: string,
        prevProps: WeaveElementAttributes,
        nextProps: WeaveElementAttributes
      ): void {
        logger.debug({ instance, type, prevProps, nextProps }, 'commitUpdate');

        if (instance instanceof Weave) {
          return;
        }

        updateNode(instance, type, prevProps, nextProps);
      },
      removeChildFromContainer(): void {
        logger.debug('removeChildFromContainer');
      },
      removeChild(_: WeaveElementInstance, child: WeaveElementInstance): void {
        logger.debug({ child }, 'removeChild');

        const type = child.getAttrs().nodeType;

        const handler = weaveInstance.getNodeHandler<WeaveNode>(type);

        if (!handler) {
          return;
        }

        handler.onDestroy(child);
        removeNode(child);
      },
    };
  }
}
