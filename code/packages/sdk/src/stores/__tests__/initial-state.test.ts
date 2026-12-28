// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { defaultInitialState } from '../default-initial-state';
import {
  applyClientInitialState,
  applyServerInitialState,
} from '../initial-state';

type InitialState = (doc: Y.Doc) => void;

const DEFAULT_LAYERS = [
  'gridLayer',
  'mainLayer',
  'selectionLayer',
  'usersPointersLayer',
  'utilityLayer',
];
const DEFAULT_CLIENT_ID = 2 ** 20;

// Session ids are random: fixed and increasing ones make the newest document
// win every conflict, so a lost node is lost on every run
let sessionId = 3_000_000_000;
function makeDoc(): Y.Doc {
  const doc = new Y.Doc();
  doc.clientID = sessionId++;
  return doc;
}

function server(initialState?: InitialState): Y.Doc {
  const doc = makeDoc();
  applyServerInitialState(doc, initialState);
  return doc;
}

function client(initialState?: InitialState): Y.Doc {
  const doc = makeDoc();
  applyClientInitialState(doc, initialState);
  return doc;
}

// A room built before the initial state was identical on every side
function earlierRoom(): Y.Doc {
  const doc = makeDoc();
  defaultInitialState(doc);
  return doc;
}

function sync(a: Y.Doc, b: Y.Doc): void {
  const fromA = Y.encodeStateAsUpdate(a, Y.encodeStateVector(b));
  const fromB = Y.encodeStateAsUpdate(b, Y.encodeStateVector(a));
  Y.applyUpdate(b, fromA);
  Y.applyUpdate(a, fromB);
}

function layers(doc: Y.Doc): Y.Array<Y.Map<unknown>> {
  const props = doc.getMap('weave').get('props') as Y.Map<unknown>;
  return props.get('children') as Y.Array<Y.Map<unknown>>;
}

function layerIds(doc: Y.Doc): unknown[] {
  return layers(doc)
    .toArray()
    .map((layer) => layer.get('key'));
}

function mainNodes(doc: Y.Doc): Y.Array<string> {
  const main = layers(doc)
    .toArray()
    .find((layer) => layer.get('key') === 'mainLayer')!;
  return (main.get('props') as Y.Map<unknown>).get('children') as Y.Array<string>;
}

function addNode(doc: Y.Doc, id: string): void {
  mainNodes(doc).push([id]);
}

function nodes(doc: Y.Doc): string[] {
  return mainNodes(doc).toArray().sort();
}

function content(doc: Y.Doc): unknown {
  return doc.getMap('weave').toJSON();
}

function makeLayer(id: string): Y.Map<unknown> {
  const layer = new Y.Map<unknown>();
  layer.set('key', id);
  layer.set('type', 'layer');
  const props = new Y.Map<unknown>();
  props.set('id', id);
  props.set('children', new Y.Array());
  layer.set('props', props);
  return layer;
}

function withLayers(...ids: string[]): InitialState {
  return (doc) => {
    doc.transact(() => {
      const children = new Y.Array();
      children.push(ids.map(makeLayer));
      const props = new Y.Map();
      props.set('id', 'stage');
      props.set('children', children);
      doc.getMap('weave').set('key', 'stage');
      doc.getMap('weave').set('type', 'stage');
      doc.getMap('weave').set('props', props);
    });
  };
}

const extraLayer: InitialState = (doc) => {
  withLayers('mainLayer', 'extraLayer')(doc);
  addNode(doc, 'welcome');
};

const defaultAndNode: InitialState = (doc) => {
  defaultInitialState(doc);
  addNode(doc, 'welcome');
};

describe('copies of the default initial state merge', () => {
  it('keeps the nodes added on two server instances', () => {
    const a = server();
    const b = server();
    addNode(a, 'a');
    addNode(b, 'b');

    sync(a, b);

    expect(layerIds(a)).toEqual(DEFAULT_LAYERS);
    expect(nodes(a)).toEqual(['a', 'b']);
    expect(nodes(b)).toEqual(['a', 'b']);
  });

  it('keeps a node a client drew before the first sync', () => {
    const joining = client();
    addNode(joining, 'early');
    const room = server();

    sync(room, joining);

    expect(nodes(room)).toEqual(['early']);
    expect(nodes(joining)).toEqual(['early']);
  });

  it('gives a function that only calls the default the default id', () => {
    const room = server((doc) => defaultInitialState(doc));

    const vector = Y.decodeStateVector(Y.encodeStateVector(room));

    expect([...vector.keys()]).toEqual([DEFAULT_CLIENT_ID]);
  });

  it('gives a client function that only calls the default the default id', () => {
    const joining = client((doc) => defaultInitialState(doc));

    const vector = Y.decodeStateVector(Y.encodeStateVector(joining));

    expect([...vector.keys()]).toEqual([DEFAULT_CLIENT_ID]);
  });
});

describe('copies of a deterministic server initial state merge', () => {
  it('keeps one copy of the layers and nodes the function adds', () => {
    const a = server(extraLayer);
    const b = server(extraLayer);
    addNode(a, 'a');
    addNode(b, 'b');

    sync(a, b);

    expect(layerIds(a)).toEqual(['mainLayer', 'extraLayer']);
    expect(nodes(a)).toEqual(['a', 'b', 'welcome']);
    expect(content(b)).toEqual(content(a));
  });

  it('keeps one copy when the function calls the default and adds to it', () => {
    const a = server(defaultAndNode);
    const b = server(defaultAndNode);
    addNode(a, 'a');
    addNode(b, 'b');

    sync(a, b);

    expect(layerIds(a)).toEqual(DEFAULT_LAYERS);
    expect(nodes(a)).toEqual(['a', 'b', 'welcome']);
    expect(nodes(b)).toEqual(['a', 'b', 'welcome']);
  });

  it('logs nothing', () => {
    const warn = vi.spyOn(console, 'warn');

    server(extraLayer);

    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("a client's initial state does not replace room content", () => {
  it.each([
    ['the default', undefined],
    ['a function of its own', withLayers('mainLayer', 'ownLayer')],
  ])('keeps the content when the client builds %s', (_, initialState) => {
    const room = server();
    addNode(room, 'node');

    const joining = client(initialState);
    sync(room, joining);

    expect(nodes(room)).toEqual(['node']);
    expect(nodes(joining)).toEqual(['node']);
    expect(layerIds(room)).toEqual(DEFAULT_LAYERS);
  });

  it.each([
    ['the default', undefined],
    ['a function of its own', withLayers('mainLayer', 'ownLayer')],
  ])(
    'keeps a room stored by an earlier version when it builds %s',
    (_, initialState) => {
      const room = earlierRoom();
      addNode(room, 'node');

      const joining = client(initialState);
      sync(room, joining);

      expect(nodes(room)).toEqual(['node']);
      expect(nodes(joining)).toEqual(['node']);
      expect(layerIds(room)).toEqual(DEFAULT_LAYERS);
    }
  );
});

describe("a room built again keeps the clients' content", () => {
  it.each([
    ['a room built by this version', () => server()],
    ['a room built by an earlier version', earlierRoom],
  ])('after a restart without stored data, for %s', (_, makeRoom) => {
    const before = makeRoom();
    const connected = makeDoc();
    sync(before, connected);
    addNode(connected, 'node');

    const after = server();
    sync(after, connected);

    expect(nodes(after)).toEqual(['node']);
    expect(nodes(connected)).toEqual(['node']);
  });
});

describe("a server's custom initial state prevails over a client's", () => {
  it('keeps the server layers against a client default', () => {
    const room = server(extraLayer);
    const joining = client();

    sync(room, joining);

    expect(layerIds(room)).toEqual(['mainLayer', 'extraLayer']);
    expect(content(joining)).toEqual(content(room));
  });
});

describe('the comparison of the two runs of a server function', () => {
  const rank = (doc: Y.Doc): number[] => [
    ...Y.decodeStateVector(Y.encodeStateVector(doc)).keys(),
  ];

  // Calls the function on the room document when its runs are not the same
  const appliedAtAFixedId = (initialState: InitialState) => {
    const spy = vi.fn(initialState);
    const room = makeDoc();
    applyServerInitialState(room, spy);
    return spy.mock.lastCall![0] !== room;
  };

  it('accepts every kind of content a function writes the same way', () => {
    const rich: InitialState = (doc) => {
      withLayers('mainLayer')(doc);
      const weave = doc.getMap('weave');
      weave.set('bytes', new Uint8Array([1, 2]));
      weave.set('values', { big: 1n, none: null, list: [1, 'a', Number.NaN] });
      weave.set('replaced', 'first');
      weave.set('replaced', 'second');
      weave.set('gone', 'soon');
      weave.delete('gone');

      const text = new Y.Text();
      weave.set('text', text);
      text.insert(0, 'hello');
      text.format(0, 2, { bold: true });

      const element = new Y.XmlElement('paragraph');
      weave.set('element', element);
      element.insert(0, [new Y.XmlText('a'), new Y.XmlHook('hook')]);
    };
    const warn = vi.spyOn(console, 'warn');

    const a = server(rich);
    const b = server(rich);

    expect(appliedAtAFixedId(rich)).toBe(true);
    expect(rank(a)).toEqual(rank(b));
    expect(rank(a)[0]).toBeGreaterThan(DEFAULT_CLIENT_ID);
    expect(rank(a)[0]).toBeLessThanOrEqual(2 ** 21);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  const changingText = (write: (text: Y.Text, run: number) => void) => {
    let run = 0;
    return (doc: Y.Doc) => {
      const text = new Y.Text();
      doc.getMap('weave').set('text', text);
      text.insert(0, 'ab');
      write(text, run++);
    };
  };

  it.each([
    [
      'the formatting of a text',
      changingText((text, run) => text.format(0, 1, { color: run })),
    ],
    [
      'what is deleted',
      changingText((text, run) => text.delete(run % 2, 1)),
    ],
    [
      'the order of the writes',
      changingText((text, run) => {
        const keys = run % 2 ? ['a', 'b'] : ['b', 'a'];
        keys.forEach((key) => text.setAttribute(key, 1));
      }),
    ],
    [
      'the kind of a shared type',
      (() => {
        let run = 0;
        return (doc: Y.Doc) => {
          const type = run++ % 2 ? new Y.Map() : new Y.Array();
          doc.getMap('weave').set('type', type);
        };
      })(),
    ],
  ])('rejects a function that changes %s', (_, initialState) => {
    expect(appliedAtAFixedId(initialState)).toBe(false);
  });

  it('keeps the ids of an update the function applies', () => {
    const template = earlierRoom();
    const update = Y.encodeStateAsUpdate(template);
    const fromTemplate: InitialState = (doc) => Y.applyUpdate(doc, update);

    const a = server(fromTemplate);
    const b = server(fromTemplate);

    expect(rank(a)).toEqual([template.clientID]);
    expect(content(b)).toEqual(content(a));
  });
});

describe('the default initial state', () => {
  // Copies built by different versions merge only while their bytes are the
  // same. If the default has to change, it needs a new client id
  it('does not change', () => {
    const room = server();

    expect(
      Buffer.from(Y.encodeStateAsUpdate(room)).toString('base64')
    ).toMatchInlineSnapshot(`"ASiAgEAAKAEFd2VhdmUDa2V5AXcFc3RhZ2UoAQV3ZWF2ZQR0eXBlAXcFc3RhZ2UnAQV3ZWF2ZQVwcm9wcwEoAICAQAICaWQBdwVzdGFnZScAgIBAAghjaGlsZHJlbgAHAICAQAQBKACAgEAFA2tleQF3CWdyaWRMYXllcigAgIBABQR0eXBlAXcFbGF5ZXInAICAQAUFcHJvcHMBKACAgEAIAmlkAXcJZ3JpZExheWVyKACAgEAICG5vZGVUeXBlAXcFbGF5ZXInAICAQAgIY2hpbGRyZW4Ah4CAQAUBKACAgEAMA2tleQF3CW1haW5MYXllcigAgIBADAR0eXBlAXcFbGF5ZXInAICAQAwFcHJvcHMBKACAgEAPAmlkAXcJbWFpbkxheWVyKACAgEAPCG5vZGVUeXBlAXcFbGF5ZXInAICAQA8IY2hpbGRyZW4Ah4CAQAwBKACAgEATA2tleQF3DnNlbGVjdGlvbkxheWVyKACAgEATBHR5cGUBdwVsYXllcicAgIBAEwVwcm9wcwEoAICAQBYCaWQBdw5zZWxlY3Rpb25MYXllcigAgIBAFghub2RlVHlwZQF3BWxheWVyJwCAgEAWCGNoaWxkcmVuAIeAgEATASgAgIBAGgNrZXkBdxJ1c2Vyc1BvaW50ZXJzTGF5ZXIoAICAQBoEdHlwZQF3BWxheWVyJwCAgEAaBXByb3BzASgAgIBAHQJpZAF3EnVzZXJzUG9pbnRlcnNMYXllcigAgIBAHQhub2RlVHlwZQF3BWxheWVyJwCAgEAdCGNoaWxkcmVuAIeAgEAaASgAgIBAIQNrZXkBdwx1dGlsaXR5TGF5ZXIoAICAQCEEdHlwZQF3BWxheWVyJwCAgEAhBXByb3BzASgAgIBAJAJpZAF3DHV0aWxpdHlMYXllcigAgIBAJAhub2RlVHlwZQF3BWxheWVyJwCAgEAkCGNoaWxkcmVuAAA="`);
  });
});

describe('initial states that differ still converge', () => {
  const randomIds: InitialState = (doc) => {
    withLayers('mainLayer', crypto.randomUUID())(doc);
  };

  it.each([
    ['a function with random ids', randomIds, randomIds],
    [
      'two different functions',
      withLayers('mainLayer', 'one'),
      withLayers('mainLayer', 'other'),
    ],
  ])('converges with %s', (_, first, second) => {
    const a = server(first);
    const b = server(second);

    sync(a, b);

    expect(content(b)).toEqual(content(a));
  });

  it.each([
    ['server', applyServerInitialState],
    ['client', applyClientInitialState],
  ])('applies what an async function writes on the %s', async (_, apply) => {
    const doc = makeDoc();
    let done: Promise<void> | undefined;
    const asyncState = () => {
      return (target: Y.Doc) => {
        done = Promise.resolve().then(() => {
          target.getMap('weave').set('late', true);
        });
        return done;
      };
    };

    apply(doc, asyncState());
    await done;

    expect(doc.getMap('weave').get('late')).toBe(true);
  });
});

describe('what an initial state function receives', () => {
  it('puts in the room what the function wrote to the document it got', () => {
    const initialState = vi.fn((doc: Y.Doc) => {
      expect(doc.getMap('weave').size).toBe(0);
      doc.getMap('weave').set('custom', true);
    });

    const room = server(initialState);

    expect(room.getMap('weave').get('custom')).toBe(true);
  });

  it.each([
    ['server', applyServerInitialState],
    ['client', applyClientInitialState],
  ])(
    'runs a function that writes nothing on the %s room document',
    (_, apply) => {
      const doc = makeDoc();
      const initialState = vi.fn();

      apply(doc, initialState);

      expect(initialState).toHaveBeenLastCalledWith(doc);
    }
  );

  it.each([
    ['server', applyServerInitialState],
    ['client', applyClientInitialState],
  ])('propagates what the function throws on the %s', (_, apply) => {
    const error = new Error('broken');

    expect(() =>
      apply(makeDoc(), () => {
        throw error;
      })
    ).toThrow(error);
  });
});
