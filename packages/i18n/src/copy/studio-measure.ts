import type { TranslatedText } from '@heliogrid/contracts';
import { FIGURE_SLOT, type MeasureHint } from '@heliogrid/domain';
import type { Translator } from '../runtime';

type T = Translator['t'];

/**
 * Measure (owner 2026-12-11, board B): its tool, its slim pill and the one hint above it. A figure
 * beside its word is one message with the figure's slot in it, where the reader's language puts it.
 */
const MEASURE = {
  tool: /*i18n*/ { id: 'Measure' },
  close: /*i18n*/ { id: 'Close Measure' },
  undo: /*i18n*/ { id: 'Undo the last point' },
  clear: /*i18n*/ { id: 'Clear the points' },
  hintFirst: /*i18n*/ { id: 'Tap the first point' },
  hintNext: /*i18n*/ { id: 'Tap the next point' },
  hintClose: /*i18n*/ { id: 'Tap the next point, or the first to close the shape' },
  hintDrag: /*i18n*/ { id: 'Drag a point to change it' },
  length: /*i18n*/ { id: 'Length {length}' },
  area: /*i18n*/ { id: 'Area {area}' },
  around: /*i18n*/ { id: 'around {perimeter}' },
  height: /*i18n*/ { id: 'Height {height}' },
  flat: /*i18n*/ { id: 'flat {flat}' },
} as const;

const HINT = {
  first: MEASURE.hintFirst,
  next: MEASURE.hintNext,
  close: MEASURE.hintClose,
  drag: MEASURE.hintDrag,
} as const satisfies Record<MeasureHint, unknown>;

export function studioMeasureWords(t: T) {
  return {
    measureTool: t(MEASURE.tool),
    measureClose: t(MEASURE.close),
    measureUndo: t(MEASURE.undo),
    measureClear: t(MEASURE.clear),
    measureHint: (hint: MeasureHint): TranslatedText => t(HINT[hint]),
    /** The pill's reading, its figure's place marked by `FIGURE_SLOT`, to be drawn apart. */
    measureLength: t(MEASURE.length, { length: FIGURE_SLOT }),
    measureArea: t(MEASURE.area, { area: FIGURE_SLOT }),
    measureHeight: t(MEASURE.height, { height: FIGURE_SLOT }),
    /** The quiet words after the reading: the perimeter of an area, the flat run of a height. */
    measureAround: (perimeter: string): TranslatedText => t(MEASURE.around, { perimeter }),
    measureFlat: (flat: string): TranslatedText => t(MEASURE.flat, { flat }),
  };
}
