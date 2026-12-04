import type { TranslatedText } from '@heliogrid/contracts';
import type { RoofName } from '@heliogrid/domain';
import type { Translator } from '../runtime';
import { roofNameWord } from './studio-roof-kinds';

type T = Translator['t'];

/**
 * Lines traced on a roof with the pencil (`T-M05-002`, M04-22, the pencil plan's 4.1–4.3): the
 * pill's Finish line and what it names, the hint that a line can be traced, and a picked line's
 * words.
 */
const LINE = {
  finish: /*i18n*/ { id: 'Finish line' },
  on: /*i18n*/ { id: 'Line on {roof}' },
  hint: /*i18n*/ { id: 'Tap each corner of a roof, or trace a line across one' },
  picked: /*i18n*/ { id: 'Line picked. Tap × to remove it, or drag an end.' },
  removed: /*i18n*/ { id: 'Line removed. Undo puts it back.' },
  moved: /*i18n*/ { id: 'Line moved.' },
  remove: /*i18n*/ { id: 'Remove line {number}' },
  line: /*i18n*/ { id: 'Line {number}' },
  end: /*i18n*/ { id: 'End of line {number}' },
  turnFace: /*i18n*/ { id: 'Turn face {number}' },
} as const;

/** The lines' words, part of the roof step's (`studioRoofWords`). */
export function studioRoofLinesWords(t: T) {
  return {
    /** The pill's act that ends a line. */
    finishLine: t(LINE.finish),
    /** The pill's status while the drawing may be a line: the roof it is on. */
    lineOn: (roof: RoofName): TranslatedText => t(LINE.on, { roof: roofNameWord(t, roof) }),
    /** The one line before the first corner, once a roof stands: a line can be traced too. */
    drawLineHint: t(LINE.hint),
    linePicked: t(LINE.picked),
    lineRemoved: t(LINE.removed),
    lineMoved: t(LINE.moved),
    /** A line's name, its ×, its ends and a face's arrow, as a screen reader says them. */
    lineName: (number: number) => t(LINE.line, { number }),
    lineRemove: (number: number) => t(LINE.remove, { number }),
    lineEnd: (number: number) => t(LINE.end, { number }),
    turnFace: (number: number) => t(LINE.turnFace, { number }),
  };
}
