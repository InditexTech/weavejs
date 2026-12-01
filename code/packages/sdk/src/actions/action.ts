// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import {
  type WeaveActionBase,
  type WeaveElementAttributes,
} from '@inditextech/weave-types';
import { Weave } from '@/weave';
import { type Logger } from 'pino';
import type { WeaveActionPropsChangeEvent } from './types';
import type { KonvaEventObject } from 'konva/lib/Node';
import type Konva from 'konva';

/**
 * Base class for every action. An action handles one user interaction (a tool
 * such as selecting, drawing a shape or zooming): it is triggered by name,
 * runs until it finishes or is cancelled, and changes the canvas through the
 * {@link Weave} instance. Extend it to create a custom action and register it
 * in the `actions` configuration.
 *
 * @see https://inditextech.github.io/weavejs/latest/sdk/api-reference/actions/action/
 */
export abstract class WeaveAction implements WeaveActionBase {
  protected instance!: Weave;
  protected name!: string;
  protected forceExecution!: boolean;
  protected tapStart: { x: number; y: number; time: number } | null;
  /**
   * Properties of the action. Assigning any property of the action emits
   * `onPropsChange`.
   */
  props!: WeaveElementAttributes;
  private logger!: Logger;

  /**
   * Creates the action and wraps it so that any property change calls
   * {@link WeaveAction.onPropsChange} and emits the `onPropsChange` event.
   */
  constructor() {
    this.tapStart = { x: 0, y: 0, time: 0 };

    return new Proxy<this>(this, {
      set: (
        target: WeaveAction,
        key: keyof WeaveAction,
        value: keyof typeof WeaveAction
      ) => {
        Reflect.set(target, key, value);
        this.onPropsChange?.();
        this.instance?.emitEvent<WeaveActionPropsChangeEvent>('onPropsChange', {
          instance: this,
          props: this.props,
        });
        return true;
      },
    });
  }

  /**
   * Returns the name the action is registered and triggered with.
   *
   * @returns The action name.
   */
  getName(): string {
    return this.name;
  }

  /**
   * Tells whether the action is also reachable under other names. `false` by
   * default; override it together with {@link WeaveAction.getAliases}.
   *
   * @returns `true` if the action has aliases.
   */
  hasAliases(): boolean {
    return false;
  }

  /**
   * Sets whether the next trigger runs without cancelling the active action.
   * Used by the instance when triggering.
   *
   * @param forceExecution - Whether to force execution.
   */
  setForceExecution(forceExecution: boolean) {
    this.forceExecution = forceExecution;
  }

  /**
   * Returns the alternative names the action is registered under. Empty by
   * default.
   *
   * @returns The aliases.
   */
  getAliases(): string[] {
    return [];
  }

  /**
   * Returns the logger of the action.
   *
   * @returns The logger.
   */
  getLogger(): Logger {
    return this.logger;
  }

  /**
   * Binds the action to a Weave instance and creates its logger. Called by
   * the instance when the action is registered.
   *
   * @param instance - The Weave instance.
   * @returns This action.
   */
  register(instance: Weave): WeaveAction {
    this.instance = instance;
    this.logger = this.instance.getChildLogger(this.getName());
    this.instance
      .getChildLogger('action')
      .debug(`Action handler with name [${this.getName()}] registered`);

    return this;
  }

  /**
   * Merges properties into the action's current properties.
   *
   * @param props - Properties to set.
   */
  updateProps(props: WeaveElementAttributes): void {
    this.props = {
      ...this.props,
      ...props,
    };
  }

  /**
   * Returns the action's current properties.
   *
   * @returns The properties.
   */
  getProps(): WeaveElementAttributes {
    return this.props;
  }

  /**
   * Tells whether any pointer button is pressed in a pointer event.
   *
   * @param e - The Konva pointer event.
   * @returns `true` if a button is pressed.
   */
  isPressed(e: KonvaEventObject<PointerEvent, Konva.Stage>): boolean {
    return e.evt.buttons > 0;
  }

  /**
   * Records where and when a pointer interaction started, to detect taps with
   * {@link WeaveAction.isTap}.
   *
   * @param e - The Konva pointer event.
   */
  setTapStart(e: KonvaEventObject<PointerEvent, Konva.Stage>): void {
    this.tapStart = {
      x: e.evt.clientX,
      y: e.evt.clientY,
      time: performance.now(),
    };
  }

  /**
   * Tells whether a pen or touch interaction counts as a tap: moved less than
   * 10 px and lasted less than 300 ms since {@link WeaveAction.setTapStart}.
   *
   * @param e - The Konva pointer event.
   * @returns `true` if it is a tap.
   */
  isTap(e: KonvaEventObject<PointerEvent, Konva.Stage>): boolean {
    if (!this.tapStart) {
      return false;
    }

    const dx = e.evt.clientX - this.tapStart.x;
    const dy = e.evt.clientY - this.tapStart.y;
    const dist = Math.hypot(dx, dy);
    const dt = performance.now() - this.tapStart.time;

    const TAP_DISTANCE = 10; // px
    const TAP_TIME = 300; // ms

    return (
      (e.evt.pointerType === 'pen' || e.evt.pointerType === 'touch') &&
      dist < TAP_DISTANCE &&
      dt < TAP_TIME
    );
  }

  /**
   * Optional hook run when the instance resets its registered handlers (for
   * example when switching room). Override it to clear internal state.
   */
  initialize?(): void;

  /**
   * Optional hook run once when the instance finishes its first render.
   * Override it to attach stage listeners.
   */
  onInit?(): void;

  /**
   * Starts the action. Implement it in every action.
   *
   * @param cancelAction - Callback the action must call when it finishes or
   *   cancels, so the instance clears the active action.
   * @param params - Optional parameters passed by the caller of
   *   `triggerAction`.
   * @returns A value returned to the caller of `triggerAction`.
   */
  abstract trigger(cancelAction: () => void, params?: unknown): unknown;

  /**
   * Optional hook run whenever a property of the action changes.
   */
  onPropsChange?(): void;

  /**
   * Optional hook run when the action is cancelled, including when the action
   * calls the callback it received in `trigger`. Override it to remove
   * listeners and temporary nodes.
   */
  cleanup?(): void;
}
