// The child's screens are laid out for a tablet and checked at 1024×768 and 768×1024.
// Any other screen shows the same layout scaled as a whole (CSS zoom), so nothing has to
// be laid out twice and nothing spills off the edge: down to a phone, and up on a larger
// tablet (up to MAX_GROW), so the layout fills it instead of floating in the middle. The
// scale changes only when the screen does (a rotation), never from question to question.
// The parent's screens are documents and are not scaled.
//
// Two scales: `fit` for the questions, which need a whole tablet, and `fit-light` for the
// simple screens (home, break, end, Workshop), which fit in far less and so keep bigger
// buttons on a phone; on a larger tablet they grow with the questions.

import { useEffect } from 'react';

interface Size {
  w: number;
  h: number;
}

/** The smallest screen each kind of layout is checked at, per orientation. */
const QUESTION = { landscape: { w: 1024, h: 768 }, portrait: { w: 768, h: 1024 } };
const LIGHT = { landscape: { w: 640, h: 560 }, portrait: { w: 360, h: 560 } };

/** at most this much bigger than the tablet layout (a large tablet, a desktop, a TV) */
export const MAX_GROW = 1.5;

function scaleFor(ref: { landscape: Size; portrait: Size }, width: number, height: number, max: number): number {
  const r = height > width ? ref.portrait : ref.landscape;
  return Math.min(max, width / r.w, height / r.h);
}

/** How much to scale a question for a screen of this size: 1 on a 1024×768 tablet, about 0.5 on a phone, up to 1.5 on a large tablet. */
export const fitScale = (width: number, height: number) => scaleFor(QUESTION, width, height, MAX_GROW);

/** The same for the simple screens: smaller only when they need it, bigger along with the questions. */
export const fitLightScale = (width: number, height: number) => {
  const grow = fitScale(width, height);
  return grow > 1 ? grow : scaleFor(LIGHT, width, height, 1);
};

/** Keeps --fit, --fit-light and the scaled sizes on <html> in step with the screen. */
export function useFit() {
  useEffect(() => {
    const root = document.documentElement;
    const set = (name: string, scale: number, w: number, h: number) => {
      root.style.setProperty(`--${name}`, String(scale));
      root.style.setProperty(`--${name}-w`, String(w / scale) + 'px');
      root.style.setProperty(`--${name}-h`, String(h / scale) + 'px');
    };
    const update = () => {
      // the layout viewport: unlike innerWidth, it does not grow when something spills over
      const w = root.clientWidth;
      const h = root.clientHeight;
      if (w <= 0 || h <= 0) return; // not laid out yet (a hidden tab): wait for a real size
      set('fit', fitScale(w, h), w, h);
      set('fit-light', fitLightScale(w, h), w, h);
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
}
