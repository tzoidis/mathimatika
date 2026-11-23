// Before the app: a check that this browser can run it, so that on an old tablet or phone
// the parent reads what to do instead of looking at an empty screen. The floors are the
// build targets in vite.config.ts: Safari 15.4 (iPad Air 2 and mini 4 stay on iOS 15),
// Chrome and Edge 105 (:has), Firefox 126 (CSS zoom, which src/app/fit.ts needs).
//
// vite.config.ts inlines this function into index.html as a classic script, so it must run
// in any browser: only `var`, `function` and old APIs here, no newer syntax, no imports.
// It also shows the message if the app fails before it draws anything (a script this
// browser cannot read). main.tsx does not start the app once the message is up.

export interface OldBrowserTexts {
  title: string;
  body: string;
}

/** What the check uses of a browser window; typed here because vite.config.ts has no DOM types. */
interface CheckedNode {
  firstChild?: unknown;
  setAttribute(name: string, value: string): void;
  appendChild(child: unknown): unknown;
}
export interface CheckedWindow {
  document: {
    getElementById(id: string): CheckedNode | null;
    documentElement: Pick<CheckedNode, 'setAttribute'>;
    createElement(tag: string): CheckedNode;
    createTextNode(text: string): unknown;
  };
  indexedDB?: unknown;
  Promise?: unknown;
  HTMLScriptElement: { prototype: object };
  CSS?: { supports?(property: string, value?: string): boolean };
  addEventListener(type: string, listener: () => void): void;
}

/** The attribute on <html> that says the message is showing. */
export const OLD_BROWSER = 'data-old-browser';

export function browserCheck(win: CheckedWindow, texts: OldBrowserTexts, flag: string): void {
  var doc = win.document;
  var root = doc.getElementById('root');

  function show() {
    if (!root || root.firstChild) return;
    doc.documentElement.setAttribute(flag, '');
    var box = doc.createElement('div');
    box.setAttribute('style', 'max-width:32em;margin:15vh auto 0;padding:0 24px;font:20px/1.5 system-ui,sans-serif;color:#2b2b2b');
    var title = doc.createElement('p');
    title.setAttribute('style', 'font-weight:bold;font-size:24px');
    title.appendChild(doc.createTextNode(texts.title));
    var body = doc.createElement('p');
    body.appendChild(doc.createTextNode(texts.body));
    box.appendChild(title);
    box.appendChild(body);
    root.appendChild(box);
  }

  var css = win.CSS;
  var supported = !!(
    win.indexedDB &&
    win.Promise &&
    'noModule' in win.HTMLScriptElement.prototype &&
    typeof ([] as unknown[]).at === 'function' &&
    css &&
    css.supports &&
    css.supports('selector(:has(a))') &&
    css.supports('zoom', '1')
  );
  if (!supported) {
    show();
    return;
  }
  // the app failed before drawing anything: most likely a script this browser cannot read
  win.addEventListener('error', function () {
    show();
  });
}
