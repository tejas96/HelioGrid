import type { TranslatedText } from '@heliogrid/contracts';
import type { PanelLineSaid } from '@heliogrid/domain';
import type { Translator } from '../runtime';
import { roofMaterialWord } from './studio-roof-list';

type T = Translator['t'];

/** What the card that offers a layout says of it, one line each (`T-M05-004`, `panelLinesOf`). */
const LINE = {
  openEdge: /*i18n*/ { id: 'No safe wall at the edge. Plan a rail.' },
  openEdgeShort: /*i18n*/ { id: 'No safe wall at the edge' },
  checkWall: /*i18n*/ { id: 'Check the wall at the edge on site.' },
  checkWallShort: /*i18n*/ { id: 'Check the wall at the edge' },
  shut: /*i18n*/ {
    id: '{count, plural, one {# panel cannot be reached.} other {# panels cannot be reached.}}',
  },
  engineer: /*i18n*/ { id: 'An engineer must sign this frame.' },
  fragile: /*i18n*/ { id: '{material} breaks under a foot. Plan a walk board.' },
  asbestos: /*i18n*/ {
    id: '{material} breaks under a foot, and drilling it frees asbestos dust.',
  },
  check: /*i18n*/ {
    id: 'Over {kw} kW. The power company must check first, up to {days} days.',
  },
  checkShort: /*i18n*/ { id: 'Over {kw} kW: the power company checks first' },
  nowhereShort: /*i18n*/ { id: 'No {mark} mark in your catalog' },
  noMark: /*i18n*/ { id: 'This panel has no {mark} mark. Net metering needs one.' },
  noIncentive: /*i18n*/ { id: 'No {mark} mark. The subsidy asks for one.' },
  loadUp: /*i18n*/ { id: 'The load goes from {from} to {to} kW. The fixed charge can go up.' },
  side: /*i18n*/ { id: 'This side gets {percent} % of the best sun.' },
  ladder: /*i18n*/ { id: 'Cleaning needs a ladder or a walkway.' },
  flatRain: /*i18n*/ { id: 'Rain does not clean a flat panel.' },
  wayUp: /*i18n*/ { id: 'Show where people come up' },
} as const;

/** The figures a line holds: the market's own numbers, and when a panel's cells need a mark too. */
export interface LineFigures {
  readonly number: (value: number) => string;
  readonly date: string | null;
}

/** "2 panels cannot be reached." */
export const panelsShutWord = (t: T, count: number): TranslatedText => t(LINE.shut, { count });

export function panelLineWord(
  t: T,
  unmarked: (mark: string, date: string | null) => TranslatedText,
  line: PanelLineSaid,
  figures: LineFigures,
  short: boolean,
): TranslatedText {
  switch (line.kind) {
    case 'open_edge':
      return t(short ? LINE.openEdgeShort : LINE.openEdge);
    case 'check_wall':
      return t(short ? LINE.checkWallShort : LINE.checkWall);
    case 'shut':
      return t(LINE.shut, { count: line.count });
    case 'engineer':
      return t(LINE.engineer);
    case 'fragile':
      return t(line.material === 'ac_sheet' ? LINE.asbestos : LINE.fragile, {
        material: roofMaterialWord(t, line.material),
      });
    case 'power_check':
      return t(short ? LINE.checkShort : LINE.check, {
        kw: figures.number(line.upToKw),
        days: line.days,
      });
    case 'no_mark':
      if (!line.nowhere) return t(LINE.noMark, { mark: line.mark });
      return short ? t(LINE.nowhereShort, { mark: line.mark }) : unmarked(line.mark, figures.date);
    case 'no_incentive_mark':
      return t(LINE.noIncentive, { mark: line.mark });
    case 'load_goes_up':
      return t(LINE.loadUp, {
        from: figures.number(line.fromKw),
        to: figures.number(line.toKw),
      });
    case 'side_sun':
      return t(LINE.side, { percent: line.percent });
    case 'ladder':
      return t(LINE.ladder);
    case 'flat_rain':
      return t(LINE.flatRain);
    case 'way_up':
      return t(LINE.wayUp);
  }
}
