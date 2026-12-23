// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

export type WeaveMutexLockChangeEvent = { locks: string[] };

/** A lock on some nodes, held until it is released. */
export type WeaveNodesLock = {
  release: () => void;
};

export type WeaveNodesBusyChangeEvent = {
  nodeIds: string[];
  busy: boolean;
  /** Only when the current user marks them: whether to keep the selection. */
  keepSelected?: boolean;
};
