import { describe, expect, it } from 'vitest';
import { browserCheck, OLD_BROWSER, type CheckedWindow } from './browserCheck.ts';

/** Just enough of a browser for the check: a root, <html> attributes, CSS.supports. */
function fakeWindow(supports: (a: string, b?: string) => boolean, rootFull = false) {
  const nodes: unknown[] = [];
  const attrs = new Set<string>();
  const listeners: (() => void)[] = [];
  const el = () => ({ setAttribute() {}, appendChild() {} });
  const root = { firstChild: rootFull ? {} : null, appendChild: (n: unknown) => nodes.push(n) };
  const win = {
    document: {
      getElementById: () => root,
      documentElement: { setAttribute: (a: string) => attrs.add(a) },
      createElement: el,
      createTextNode: (t: string) => t,
    },
    indexedDB: {},
    Promise,
    HTMLScriptElement: { prototype: { noModule: false } },
    CSS: { supports },
    addEventListener: (_: string, f: () => void) => listeners.push(f),
  };
  return { win: win as unknown as CheckedWindow, nodes, attrs, listeners, root };
}

const texts = { title: 'title', body: 'body' };
// as index.html runs it: on its own, with nothing from this module around it
const inlined = new Function(`return ${browserCheck.toString()}`)() as typeof browserCheck;

describe('the old-browser check', () => {
  it('lets a browser with everything through, saying nothing', () => {
    const w = fakeWindow(() => true);
    inlined(w.win, texts, OLD_BROWSER);
    expect(w.nodes).toEqual([]);
    expect(w.attrs.has(OLD_BROWSER)).toBe(false);
  });

  it('speaks to the parent where :has or zoom is missing', () => {
    for (const missing of ['selector(:has(a))', 'zoom']) {
      const w = fakeWindow((a) => a !== missing);
      inlined(w.win, texts, OLD_BROWSER);
      expect(w.nodes).toHaveLength(1);
      expect(w.attrs.has(OLD_BROWSER)).toBe(true);
    }
  });

  it('speaks up when the app fails before drawing, not once it is on screen', () => {
    const w = fakeWindow(() => true);
    inlined(w.win, texts, OLD_BROWSER);
    w.root.firstChild = {};
    w.listeners.forEach((f) => f());
    expect(w.nodes).toEqual([]);
    w.root.firstChild = null;
    w.listeners.forEach((f) => f());
    expect(w.nodes).toHaveLength(1);
  });
});
