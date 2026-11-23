// The number line: tap anywhere along its tall strip and the marker snaps to the
// nearest number, so a tick being narrow does not make it hard to hit. Each number owns
// a band of the strip (half way to its neighbours, the ends out to the edges), so a tap
// needs no coordinate maths: that would go wrong in browsers whose CSS zoom (src/app/fit.ts)
// reports positions in a different scale from the tap.

import { t } from '../i18n.ts';
import { formatNumber } from '../math-core/format.ts';
import type { LineLabels } from '../math-core/generators/types.ts';
import type { Manipulative, ManipulativeViewProps } from './types.ts';

export interface NumberLineConfig {
  max: number;
  labels: LineLabels;
  /** where the marker starts */
  mark: number | null;
  target: number;
}

export interface NumberLineState {
  max: number;
  labels: LineLabels;
  at: number | null;
}

/** Space kept clear at each end of the strip, in pixels, so the end labels fit. */
const INSET = 28;

/** The stretch of the line that answers for a number, in numbers: the ends reach the edges. */
export function band(tick: number, max: number): [number, number] {
  return [tick === 0 ? -Infinity : tick - 0.5, tick === max ? Infinity : tick + 0.5];
}

export function showsLabel(tick: number, max: number, labels: LineLabels): boolean {
  if (tick === 0 || tick === max) return true;
  return labels === 'all' || (labels === 'fives' && tick % 5 === 0);
}

function View({ state, onChange, readOnly, highlight = [] }: ManipulativeViewProps<NumberLineState>) {
  const { max, labels, at } = state;
  const ticks = Array.from({ length: max + 1 }, (_, i) => i);
  const position = (tick: number) => `calc(${INSET}px + (100% - ${2 * INSET}px) * ${tick} / ${max})`;


  return (
    <div className={`number-line ${readOnly ? '' : 'number-line--active'}`} role="img" aria-label={numberLine.describe(state)}>
      {!readOnly &&
        ticks.map((tick) => {
          const [from, to] = band(tick, max);
          return (
            <span
              key={tick}
              className="line-band"
              style={{ left: from === -Infinity ? 0 : position(from), right: to === Infinity ? 0 : `calc(100% - ${position(to)})` }}
              onClick={() => onChange({ ...state, at: tick })}
            />
          );
        })}
      <span className="line-track" style={{ left: INSET, right: INSET }} />
      {ticks.map((tick) => (
        <span key={tick} className="line-tick" style={{ left: position(tick) }}>
          {showsLabel(tick, max, labels) && <span className="line-label">{formatNumber(tick)}</span>}
        </span>
      ))}
      {highlight.map((h) => (
        <span key={h} className="line-marker line-marker--hint" style={{ left: position(Number(h)) }} />
      ))}
      {at !== null && <span className="line-marker" style={{ left: position(at) }} />}
    </div>
  );
}

export const numberLine: Manipulative<NumberLineState, NumberLineConfig> = {
  kind: 'numberLine',
  init: ({ max, labels, mark }) => ({ max, labels, at: mark }),
  View,
  read: (state) => (state.at === null ? null : String(state.at)),
  showSolution: ({ max, labels, target }) => ({ max, labels, at: target }),
  highlightOf: (state) => (state.at === null ? [] : [String(state.at)]),
  demo: ({ max, labels, target }) => [target === 1 ? 2 : 1, target === 3 ? 4 : 3, null].map((at) => ({ max, labels, at })),
  describe: (state) => (state.at === null ? t('manipulative.line.empty') : t('manipulative.line', { n: formatNumber(state.at) })),
};
