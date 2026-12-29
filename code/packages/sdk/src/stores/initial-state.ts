// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { Doc } from 'yjs';
import isEqual from 'lodash/isEqual';
import isEqualWith from 'lodash/isEqualWith';
import Y from './../yjs.js';
import { defaultInitialState } from './default-initial-state';

type InitialState = (doc: Doc) => void;

// The initial state is built by every side that opens a room, and of two writes
// to the same key Yjs keeps the one with the higher client id. So the id says
// which state prevails: client functions < default < server functions < the
// random ids of sessions and of rooms stored by earlier versions
const RANK_SIZE = 2 ** 20;
const DEFAULT_CLIENT_ID = RANK_SIZE;
const PROBE_CLIENT_ID = 1;

// Returns nothing when the function can only work on the room document
function buildUpdate(
  initialState: InitialState,
  clientID: number
): Uint8Array | undefined {
  const doc = new Y.Doc();
  doc.clientID = clientID;

  const result = initialState(doc) as unknown;
  if (typeof (result as PromiseLike<unknown> | undefined)?.then === 'function') {
    // Its rejection is reported by the run on the room document
    (result as PromiseLike<unknown>).then(undefined, () => {});
    return undefined;
  }

  const update = Y.encodeStateAsUpdate(doc);
  return Y.decodeUpdate(update).structs.length > 0 ? update : undefined;
}

function applyDefault(doc: Doc): void {
  Y.applyUpdate(doc, buildUpdate(defaultInitialState, DEFAULT_CLIENT_ID)!);
}

function isDefault(update: Uint8Array, clientID: number): boolean {
  return isEqual(update, buildUpdate(defaultInitialState, clientID));
}

// FNV-1a: it has to be synchronous, unlike the Web Crypto digests
export function hash(bytes: Uint8Array): number {
  let value = 0x811c9dc5;
  for (const byte of bytes) {
    value = Math.imul(value ^ byte, 0x01000193);
  }
  return value >>> 0;
}

function describeUpdate(update: Uint8Array, clientID: number) {
  const { structs, ds } = Y.decodeUpdate(update);

  return {
    structs,
    deleted: [...ds.clients].map(([client, items]) => [
      client === clientID ? 'own' : client,
      items,
    ]),
  };
}

// Whether two updates differ only in the client id that wrote them
function isSameContent(
  first: Uint8Array,
  firstClientID: number,
  second: Uint8Array,
  secondClientID: number
): boolean {
  return isEqualWith(
    describeUpdate(first, firstClientID),
    describeUpdate(second, secondClientID),
    (a: unknown, b: unknown) => {
      if (a instanceof Y.ID && b instanceof Y.ID) {
        const client = a.client === firstClientID ? secondClientID : a.client;
        return a.clock === b.clock && client === b.client;
      }
      // A decoded shared type is empty, only its kind tells it apart. Reading
      // it, as a deep comparison would, makes Yjs log a warning
      if (a instanceof Y.AbstractType && b instanceof Y.AbstractType) {
        return (
          a.constructor === b.constructor &&
          (a as Y.XmlElement).nodeName === (b as Y.XmlElement).nodeName &&
          (a as Y.XmlHook).hookName === (b as Y.XmlHook).hookName
        );
      }
      return undefined;
    }
  );
}

/**
 * Builds the initial state of a room on a client. It never replaces content the
 * room already has.
 */
export function applyClientInitialState(
  doc: Doc,
  initialState: InitialState = defaultInitialState
): void {
  // A random id of the lowest rank, so it does not need the same result on
  // every run
  const clientID = new Y.Doc().clientID % RANK_SIZE;
  const update = buildUpdate(initialState, clientID);

  if (!update) {
    initialState(doc);
  } else if (isDefault(update, clientID)) {
    applyDefault(doc);
  } else {
    Y.applyUpdate(doc, update);
  }
}

/**
 * Builds the initial state of a room on a server, so that the instances that
 * build it with a function that produces the same result on every run can merge
 * their copies. The function receives an empty document that is not the room
 * document, and runs more than once.
 */
export function applyServerInitialState(
  doc: Doc,
  initialState: InitialState = defaultInitialState
): void {
  const probe = buildUpdate(initialState, PROBE_CLIENT_ID);

  if (!probe) {
    initialState(doc);
    return;
  }

  if (isDefault(probe, PROBE_CLIENT_ID)) {
    applyDefault(doc);
    return;
  }

  // Different content never shares an id: Yjs would not reconcile the copies
  const clientID = RANK_SIZE + 1 + (hash(probe) % RANK_SIZE);
  const update = buildUpdate(initialState, clientID);

  if (update && isSameContent(probe, PROBE_CLIENT_ID, update, clientID)) {
    Y.applyUpdate(doc, update);
  } else {
    initialState(doc);
  }
}
