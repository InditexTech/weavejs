// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment node

import { describe, it, expect, vi } from 'vitest';
import * as Y from 'yjs';
import { WeaveStateManipulation } from '@/state.manipulation';
import {
  removeStoredContainerGuides,
  removeStoredGuide,
  saveStoredGuide,
  updateStoredGuide,
} from '../nodes-snapping.guides-storage';
import type { Guide } from '../types';

// ─── helpers ──────────────────────────────────────────────────────────────────

function makeGuide(
  guideId: string,
  containerId = 'mainLayer',
  value = 100
): Guide {
  return {
    guideId,
    orientation: 'V',
    value,
    kind: 'custom',
    containerId,
    persist: true,
  };
}

const metadata = (doc: Y.Doc) => doc.getMap<unknown>('weaveMetadata');

function stored(doc: Y.Doc): Record<string, Guide[]> | undefined {
  return (metadata(doc).get('guides') as Y.Map<unknown> | undefined)?.toJSON();
}

// ids of the stored guides of each container, in a stable order
function storedIds(doc: Y.Doc): Record<string, string[]> {
  return Object.fromEntries(
    Object.entries(stored(doc) ?? {}).map(([containerId, guides]) => [
      containerId,
      guides.map((guide) => guide.guideId).sort(),
    ])
  );
}

function change(doc: Y.Doc, operation: (doc: Y.Doc) => void): void {
  doc.transact(() => operation(doc), 'user');
}

const add = (doc: Y.Doc, guide: Guide) =>
  change(doc, (d) => saveStoredGuide(d, guide));
const move = (doc: Y.Doc, guide: Guide, value: number) =>
  change(doc, (d) => updateStoredGuide(d, { ...guide, value }));
const remove = (doc: Y.Doc, guide: Guide) =>
  change(doc, (d) => removeStoredGuide(d, guide.containerId, guide.guideId));

function sync(...docs: Y.Doc[]): void {
  for (const target of [...docs, ...docs]) {
    for (const source of docs) {
      Y.applyUpdate(target, Y.encodeStateAsUpdate(source));
    }
  }
}

function makeDoc(clientID: number): Y.Doc {
  const doc = new Y.Doc();
  doc.clientID = clientID;
  return doc;
}

// ─── tests ────────────────────────────────────────────────────────────────────

describe.each([
  ['the first user wins', [2, 1]],
  ['the second user wins', [1, 2]],
])('guides changed at the same moment, when %s', (_, ids) => {
  function twoUsers(seed: (doc: Y.Doc) => void = () => {}) {
    const first = makeDoc(ids[0]);
    const second = makeDoc(ids[1]);
    seed(first);
    sync(first, second);
    return [first, second];
  }

  const expectIds = (docs: Y.Doc[], expected: Record<string, string[]>) => {
    for (const doc of docs) {
      expect(storedIds(doc)).toEqual(expected);
    }
  };

  it('keeps two guides added to a canvas with guides', () => {
    const [first, second] = twoUsers((doc) => add(doc, makeGuide('a')));

    add(first, makeGuide('b'));
    add(second, makeGuide('c'));
    sync(first, second);

    expectIds([first, second], { mainLayer: ['a', 'b', 'c'] });
  });

  it('keeps the first guides of a room', () => {
    const [first, second] = twoUsers();

    add(first, makeGuide('a'));
    add(second, makeGuide('b'));
    sync(first, second);

    expectIds([first, second], { mainLayer: ['a', 'b'] });
  });

  it('keeps the first guides of a frame', () => {
    const [first, second] = twoUsers((doc) => add(doc, makeGuide('a')));

    add(first, makeGuide('b', 'frame'));
    add(second, makeGuide('c', 'frame'));
    sync(first, second);

    expectIds([first, second], { mainLayer: ['a'], frame: ['b', 'c'] });
  });

  it('keeps two guides moved', () => {
    const a = makeGuide('a');
    const b = makeGuide('b');
    const [first, second] = twoUsers((doc) => {
      add(doc, a);
      add(doc, b);
    });

    move(first, a, 1);
    move(second, b, 2);
    sync(first, second);

    for (const doc of [first, second]) {
      expect(stored(doc)?.mainLayer.map((guide) => guide.value)).toEqual([
        1, 2,
      ]);
    }
  });

  it('keeps a guide added while another is deleted', () => {
    const a = makeGuide('a');
    const [first, second] = twoUsers((doc) => add(doc, a));

    add(first, makeGuide('b'));
    remove(second, a);
    sync(first, second);

    expectIds([first, second], { mainLayer: ['b'] });
  });

  it('keeps a guide added to a frame whose last guide is deleted', () => {
    const a = makeGuide('a', 'frame');
    const [first, second] = twoUsers((doc) => add(doc, a));

    remove(first, a);
    add(second, makeGuide('b', 'frame'));
    sync(first, second);

    expectIds([first, second], { frame: ['b'] });
  });

  it('leaves a guide deleted when it is moved too', () => {
    const a = makeGuide('a');
    const [first, second] = twoUsers((doc) => add(doc, a));

    move(first, a, 1);
    remove(second, a);
    sync(first, second);

    expectIds([first, second], { mainLayer: [] });
  });

  it('keeps a canvas guide added while a frame is deleted', () => {
    const [first, second] = twoUsers((doc) => {
      add(doc, makeGuide('a'));
      add(doc, makeGuide('b', 'frame'));
    });

    change(first, (doc) => removeStoredContainerGuides(doc, 'frame'));
    add(second, makeGuide('c'));
    sync(first, second);

    expectIds([first, second], { mainLayer: ['a', 'c'] });
  });

  it('keeps guides saved as text, without duplicates', () => {
    const [first, second] = twoUsers((doc) => {
      metadata(doc).set(
        'guides',
        JSON.stringify({ mainLayer: [makeGuide('a')] })
      );
    });

    add(first, makeGuide('b'));
    add(second, makeGuide('c'));
    sync(first, second);

    expectIds([first, second], { mainLayer: ['a', 'b', 'c'] });
  });
});

describe('guides storage', () => {
  it('keeps the guides an earlier version saved, in the same shape', () => {
    const doc = makeDoc(1);
    metadata(doc).set(
      'guides',
      WeaveStateManipulation.mapValueToYjs({ mainLayer: [makeGuide('a')] })
    );

    add(doc, makeGuide('b'));

    expect(stored(doc)).toEqual({
      mainLayer: [makeGuide('a'), makeGuide('b')],
    });
  });

  it('converts a text saved by an earlier version to delete one of its guides', () => {
    const doc = makeDoc(1);
    const a = makeGuide('a');
    metadata(doc).set('guides', JSON.stringify({ mainLayer: [a] }));

    remove(doc, a);

    expect(stored(doc)).toEqual({ mainLayer: [] });
  });

  it.each([
    ['text that cannot be read', 'not json'],
    ['a number', 5],
    ['a list', ['a']],
  ])('replaces %s', (_name, value) => {
    const doc = makeDoc(1);
    metadata(doc).set('guides', value);

    add(doc, makeGuide('a'));

    expect(storedIds(doc)).toEqual({ mainLayer: ['a'] });
  });

  it('saves a stored guide once', () => {
    const doc = makeDoc(1);

    add(doc, makeGuide('a'));
    add(doc, makeGuide('a', 'mainLayer', 5));

    expect(stored(doc)).toEqual({
      mainLayer: [makeGuide('a', 'mainLayer', 5)],
    });
  });

  it('removes from a guide the values it no longer has', () => {
    const doc = makeDoc(1);
    const a = makeGuide('a');
    add(doc, { ...a, renderValue: 3 });

    change(doc, (d) => updateStoredGuide(d, a));

    expect(stored(doc)).toEqual({ mainLayer: [a] });
  });

  it('changes and removes guides stored as plain objects', () => {
    const doc = makeDoc(1);
    const a = makeGuide('a');
    const b = makeGuide('b');
    const guides = new Y.Map<unknown>();
    metadata(doc).set('guides', guides);
    guides.set('mainLayer', [a, b]);

    move(doc, a, 1);
    remove(doc, b);

    expect(stored(doc)).toEqual({ mainLayer: [{ ...a, value: 1 }] });
  });

  it('writes nothing to change or remove guides that are not stored', () => {
    const doc = makeDoc(1);
    const onUpdate = vi.fn();
    doc.on('update', onUpdate);

    move(doc, makeGuide('a'), 1);
    remove(doc, makeGuide('a'));
    change(doc, (d) => removeStoredContainerGuides(d, 'frame'));

    expect(onUpdate).not.toHaveBeenCalled();
    expect(stored(doc)).toBeUndefined();
  });

  it('uses a list again after it was deleted with its frame', () => {
    const first = makeDoc(1);
    const second = makeDoc(2);
    add(first, makeGuide('a', 'frame'));
    change(first, (doc) => removeStoredContainerGuides(doc, 'frame'));
    sync(first, second);

    add(first, makeGuide('b', 'frame'));
    add(second, makeGuide('c', 'frame'));
    sync(first, second);

    for (const doc of [first, second]) {
      expect(storedIds(doc)).toEqual({ frame: ['b', 'c'] });
    }
  });

  it('stores a guide when the id of the new list is already taken', () => {
    const other = makeDoc(1);
    add(other, makeGuide('a'));
    const taken = (metadata(other).get('guides') as Y.Map<unknown>)._item!.id
      .client;
    const writer = makeDoc(taken);
    writer.getMap('other').set('key', 'value');
    const doc = makeDoc(1);
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(writer));

    add(doc, makeGuide('a'));

    expect(storedIds(doc)).toEqual({ mainLayer: ['a'] });
  });

  it('keeps the client id and writes everything in one change', () => {
    const doc = makeDoc(1);
    const onUpdate = vi.fn();
    const onTransaction = vi.fn();
    doc.on('update', onUpdate);
    doc.on('afterTransaction', onTransaction);

    change(doc, (d) => {
      metadata(d).set('title', 'mine');
      saveStoredGuide(d, makeGuide('a'));
      saveStoredGuide(d, makeGuide('b', 'frame'));
    });

    expect(doc.clientID).toBe(1);
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onTransaction).toHaveBeenCalledTimes(1);
    expect(onTransaction.mock.calls[0][0].local).toBe(true);
    expect(onTransaction.mock.calls[0][0].origin).toBe('user');
  });
});

// ─── random sessions ──────────────────────────────────────────────────────────

// mulberry32, so a failing session can be run again
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function runSession(seed: number): void {
  const next = random(seed);
  const pick = <T>(items: T[]) => items[Math.floor(next() * items.length)];
  const docs = [1, 2, 3].map((id) => makeDoc(id));
  const added = new Set<string>();
  const deleted = new Set<string>();

  for (let step = 0; step < 60; step++) {
    const doc = pick(docs);
    const seen = Object.values(stored(doc) ?? {}).flat();
    const action = next();

    if (action < 0.35) {
      const id = `guide-${step}`;
      add(doc, makeGuide(id, pick(['mainLayer', 'frame1', 'frame2'])));
      added.add(id);
    } else if (action < 0.55 && seen.length > 0) {
      move(doc, pick(seen), step);
    } else if (action < 0.75 && seen.length > 0) {
      const guide = pick(seen);
      remove(doc, guide);
      deleted.add(guide.guideId);
    } else if (action >= 0.75) {
      sync(doc, pick(docs));
    }
  }

  sync(...docs);

  const expected = [...added].filter((id) => !deleted.has(id)).sort();

  for (const doc of docs) {
    expect(Object.values(storedIds(doc)).flat().sort()).toEqual(expected);
    expect(stored(doc)).toEqual(stored(docs[0]));
  }
}

describe('guides changed by three users at random', () => {
  it('loses no guide, returns none and ends equal for every user', () => {
    for (let seed = 1; seed <= 300; seed++) {
      runSession(seed);
    }
  }, 60_000);
});
