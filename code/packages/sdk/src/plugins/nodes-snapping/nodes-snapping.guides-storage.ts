// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// The guides of a room live in `weaveMetadata.guides`, one list per container.
// Users change them at the same moment, so every operation writes only its own
// guide. Call them inside a transaction.

import * as Y from 'yjs';
import { WeaveStateManipulation } from '@/state.manipulation';
import { hash } from '@/stores/initial-state';
import type { Guide } from './types';

// Above the client ids of the initial states, see `stores/initial-state`
const FIRST_CLIENT_ID = 2 ** 22;
const CLIENT_IDS = 2 ** 32 - FIRST_CLIENT_ID;

type FindParent = (doc: Y.Doc) => Y.Map<unknown>;

const getMetadata: FindParent = (doc) => doc.getMap<unknown>('weaveMetadata');

// `applyUpdate` marks the running transaction as remote, and Yjs then takes the
// local writes of that transaction for another client using the same client id
function applyWithinTransaction(doc: Y.Doc, update: Uint8Array): void {
  const transaction = doc._transaction;
  const local = transaction?.local;

  Y.applyUpdate(doc, update);

  if (transaction && local !== undefined) {
    transaction.local = local;
  }
}

// Of two values put under the same key at the same moment Yjs keeps one, with
// all its content. So the value is written on a copy of the document whose
// client id depends only on where it goes: the users who create it write the
// same change, and Yjs merges it
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function createShared<T extends Y.AbstractType<any>>(
  doc: Y.Doc,
  findParent: FindParent,
  key: string,
  build: () => T
): T {
  const parent = findParent(doc);
  const parentId = parent._item?.id;
  // a key deleted and created again must not get the client id it had before
  const previousId = parent._map.get(key)?.lastId;
  const place = JSON.stringify([
    parentId?.client,
    parentId?.clock,
    key,
    previousId?.client,
    previousId?.clock,
  ]);

  const copy = new Y.Doc();
  // set before the content: a copy that already holds changes of this id takes
  // a random one instead
  copy.clientID =
    FIRST_CLIENT_ID + (hash(new TextEncoder().encode(place)) % CLIENT_IDS);
  Y.applyUpdate(copy, Y.encodeStateAsUpdate(doc));
  findParent(copy).set(key, build());

  applyWithinTransaction(
    doc,
    Y.encodeStateAsUpdate(copy, Y.encodeStateVector(doc))
  );
  copy.destroy();

  return parent.get(key) as T;
}

// Earlier data can hold the guides as JSON text
function parseGuides(value: unknown): Record<string, unknown> {
  let guides = value;

  if (typeof value === 'string') {
    try {
      guides = JSON.parse(value);
    } catch {
      guides = undefined;
    }
  }

  const isRecord =
    typeof guides === 'object' &&
    guides !== null &&
    !Array.isArray(guides) &&
    !(guides instanceof Y.AbstractType);

  return isRecord ? (guides as Record<string, unknown>) : {};
}

function openGuides(doc: Y.Doc): Y.Map<unknown> {
  const guides = getMetadata(doc).get('guides');

  if (guides instanceof Y.Map) {
    return guides;
  }

  return createShared(
    doc,
    getMetadata,
    'guides',
    () =>
      WeaveStateManipulation.mapValueToYjs(
        parseGuides(guides)
      ) as Y.Map<unknown>
  );
}

function openList(doc: Y.Doc, containerId: string): Y.Array<unknown> {
  const list = openGuides(doc).get(containerId);

  if (list instanceof Y.Array) {
    return list;
  }

  return createShared(
    doc,
    openGuides,
    containerId,
    () =>
      WeaveStateManipulation.mapValueToYjs(
        Array.isArray(list) ? list : []
      ) as Y.Array<unknown>
  );
}

function findList(
  doc: Y.Doc,
  containerId: string
): Y.Array<unknown> | undefined {
  if (!getMetadata(doc).has('guides') || !openGuides(doc).has(containerId)) {
    return undefined;
  }

  return openList(doc, containerId);
}

function getGuideId(entry: unknown): unknown {
  return entry instanceof Y.Map
    ? entry.get('guideId')
    : (entry as Guide | undefined)?.guideId;
}

function findIndex(list: Y.Array<unknown>, guideId: string): number {
  return list.toArray().findIndex((entry) => getGuideId(entry) === guideId);
}

function writeGuide(list: Y.Array<unknown>, index: number, guide: Guide): void {
  const entry = list.get(index);

  if (!(entry instanceof Y.Map)) {
    list.delete(index);
    list.insert(index, [WeaveStateManipulation.mapValueToYjs(guide)]);
    return;
  }

  for (const key of Array.from(entry.keys())) {
    if (!(key in guide)) {
      entry.delete(key);
    }
  }

  for (const [key, value] of Object.entries(guide)) {
    if (entry.get(key) !== value) {
      entry.set(key, WeaveStateManipulation.mapValueToYjs(value));
    }
  }
}

/** Stores a guide, adding it when it is not stored yet. */
export function saveStoredGuide(doc: Y.Doc, guide: Guide): void {
  const list = openList(doc, guide.containerId);
  const index = findIndex(list, guide.guideId);

  if (index === -1) {
    list.push([WeaveStateManipulation.mapValueToYjs(guide)]);
  } else {
    writeGuide(list, index, guide);
  }
}

/** Changes a stored guide. A guide that was deleted stays deleted. */
export function updateStoredGuide(doc: Y.Doc, guide: Guide): void {
  const list = findList(doc, guide.containerId);
  const index = list ? findIndex(list, guide.guideId) : -1;

  if (list && index !== -1) {
    writeGuide(list, index, guide);
  }
}

/**
 * Removes a stored guide. Its list stays, even empty, so a guide another user
 * adds to it at the same moment is not lost.
 */
export function removeStoredGuide(
  doc: Y.Doc,
  containerId: string,
  guideId: string
): void {
  const list = findList(doc, containerId);

  if (!list) {
    return;
  }

  for (let index = list.length - 1; index >= 0; index--) {
    if (getGuideId(list.get(index)) === guideId) {
      list.delete(index);
    }
  }
}

/** Removes the guides of a container that no longer exists. */
export function removeStoredContainerGuides(
  doc: Y.Doc,
  containerId: string
): void {
  if (getMetadata(doc).has('guides')) {
    openGuides(doc).delete(containerId);
  }
}
