// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

export type WeaveDuplicateNodeOptions = {
  /** Distance of the copy from the original. `{ x: 20, y: 20 }` by default. */
  offset?: { x: number; y: number };
  /**
   * Properties to change on the copy. A property set to `undefined` is left
   * out. `id`, `nodeType` and `children` cannot be changed.
   */
  props?: Record<string, unknown>;
  /** Whether to select the copy. `true` by default. */
  select?: boolean;
};
