// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type Konva from 'konva';
import type { Weave } from '@/weave';

// The two questions every interaction asks before touching a node.

const busyNodeIds = (instance: Weave): string[] =>
  instance.getBusyNodeIds?.() ?? [];

/** The node, or a container of it, is busy: it cannot be interacted with. */
export function isBusy(instance: Weave, node: Konva.Node): boolean {
  const ids = busyNodeIds(instance);

  let current: Konva.Node | null | undefined = ids.length ? node : null;
  while (current) {
    if (ids.includes(current.getAttrs().id ?? '')) {
      return true;
    }
    current = current.getParent?.();
  }

  return false;
}

/**
 * The node is busy or holds a busy node: moving, resizing or deleting it would
 * change that node.
 */
export function holdsBusy(instance: Weave, node: Konva.Node): boolean {
  return (
    isBusy(instance, node) ||
    busyNodeIds(instance).some((id) => {
      let current = instance.getStage().findOne(`#${id}`)?.getParent();
      while (current && current !== node) {
        current = current.getParent();
      }
      return !!current;
    })
  );
}
