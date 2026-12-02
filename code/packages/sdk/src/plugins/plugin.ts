// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { Weave } from '@/weave';
import { type WeavePluginBase } from '@inditextech/weave-types';
import { type Logger } from 'pino';

/**
 * Base class for every plugin. A plugin adds canvas behavior or rendering
 * (zoom, snapping, selection, presence) without touching the core. Extend it
 * to create a custom plugin and register it in the `plugins` configuration of
 * {@link Weave}.
 *
 * @see https://inditextech.github.io/weavejs/latest/sdk/api-reference/plugins/plugin/
 */
export abstract class WeavePlugin implements WeavePluginBase {
  protected instance!: Weave;
  protected name!: string;
  protected enabled: boolean = true;
  private logger!: Logger;

  /**
   * Binds the plugin to a Weave instance and creates its logger. Called by
   * the instance when the plugin is registered.
   *
   * @param instance - The Weave instance.
   * @returns This plugin.
   */
  register(instance: Weave): WeavePlugin {
    this.instance = instance;
    this.logger = this.instance.getChildLogger(this.getName());
    this.instance
      .getChildLogger('plugin')
      .debug(`Plugin with name [${this.getName()}] registered`);

    return this;
  }

  /**
   * Returns the name the plugin is registered with, used to look it up with
   * `getPlugin`.
   *
   * @returns The plugin name.
   */
  getName(): string {
    return this.name;
  }

  /**
   * Returns the logger of the plugin.
   *
   * @returns The logger.
   */
  getLogger(): Logger {
    return this.logger;
  }

  /**
   * Tells whether the plugin is enabled. Plugins are enabled by default.
   *
   * @returns `true` if enabled.
   */
  isEnabled(): boolean {
    return this.enabled;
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
   * Optional hook for a plugin to draw or redraw its content. The core does
   * not call it; plugins invoke it themselves when needed.
   */
  onRender?(): void;

  /**
   * Enables the plugin. Implement it to start the behavior the plugin
   * provides.
   */
  abstract enable(): void;

  /**
   * Disables the plugin. Implement it to stop the behavior and release what
   * `enable` set up.
   */
  abstract disable(): void;
}
