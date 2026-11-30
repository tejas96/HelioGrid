'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type { SteadyStudio, StudioEditing } from '@heliogrid/data/react';
import type { MessageTone, PictureChoice } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import type { ShellGlyphName } from '@heliogrid/ui';

/** What the foot's mark shows in place of the tone's glyph: a check, or Match a corner's step. */
export type FootSign = ShellGlyphName | 1 | 2;

/** One line-up note, as the bar draws any message (`barMessagesOf`). */
export interface LineUpNote {
  readonly tag: string;
  readonly tone: MessageTone;
  readonly line: TranslatedText;
  readonly sign: FootSign;
  readonly act?: { readonly label: TranslatedText; readonly onPress: () => void };
  readonly secondary?: { readonly label: TranslatedText; readonly onPress: () => void };
  readonly onClose: () => void;
  readonly closeLabel?: TranslatedText;
  readonly fades: false;
}

/** A picture's own name, as the Picture menu says it: what Back returns to. */
const PICTURE_NAME: Readonly<Record<PictureChoice, (words: StudioCanvasWords) => TranslatedText>> =
  {
    sky: (words) => words.skyPicture,
    own: (words) => words.yourPicture,
    none: (words) => words.noPicture,
  };

/** Each Match a corner is its own pair of notes: × on one never hides the next one's. */
const MATCH_AT = new WeakMap<object, number>();
let matchCount = 0;
const matchId = (match: object) => {
  const known = MATCH_AT.get(match);
  if (known !== undefined) return known;
  matchCount += 1;
  MATCH_AT.set(match, matchCount);
  return matchCount;
};

/**
 * The foot's line-up notes (board v7, frames 1, 3, 6, 7, 11, 12): said once on the straight-down
 * picture — lined up with Adjust, not lined up with Match a corner, a roof first, or who edits —
 * and Match a corner's two steps, whose × gives the sheet back with nothing moved.
 */
export function lineUpNote(
  studio: SteadyStudio,
  words: StudioCanvasWords,
  editing: StudioEditing,
): LineUpNote | null {
  const { lineUp } = studio;
  const { moves, sheet } = lineUp;
  const match = sheet.open ? sheet.match : null;
  if (match !== null) {
    const second = match.step === 'lines';
    return {
      tag: `line-up-match-${matchId(sheet.match ?? match)}-${match.step}`,
      tone: 'info',
      line: words.lineUpMatchStep(match.step),
      sign: second ? 2 : 1,
      onClose: moves.matchCancel,
      closeLabel: words.lineUpMatchStop,
      fades: false,
    };
  }
  if (lineUp.finish !== null) {
    // Done asked (RFC "Finish the line-up"): Back to the picture before, or Stay; × is Stay.
    return {
      tag: 'line-up-finish',
      tone: 'info',
      line: words.lineUpFinished,
      sign: 'check',
      act: {
        label: words.lineUpBackTo(PICTURE_NAME[lineUp.finish](words)),
        onPress: moves.finishBack,
      },
      secondary: { label: words.lineUpStay, onPress: moves.finishStay },
      onClose: moves.finishStay,
      fades: false,
    };
  }
  const shut = { onClose: moves.shutNote, fades: false } as const;
  switch (lineUp.note) {
    case 'lined_up':
      return {
        ...{ tag: 'line-up-done', tone: 'info', line: words.lineUpLinedUp, sign: 'check' },
        act: { label: words.lineUpAdjust, onPress: () => moves.open(false) },
        ...shut,
      };
    case 'not_lined_up':
      return {
        ...{ tag: 'line-up-off', tone: 'warning', line: words.lineUpNotLinedUp },
        sign: 'alert-triangle',
        act: { label: words.lineUpMatch, onPress: () => moves.open(true) },
        ...shut,
      };
    case 'no_roofs':
      return {
        tag: 'line-up-roofs',
        tone: 'info',
        line: words.lineUpNoRoofs,
        sign: 'info',
        ...shut,
      };
    case 'view_only': {
      const line =
        editing.kind === 'view-only' && editing.editor !== null
          ? words.editingNow(editing.editor.name)
          : words.viewOnly;
      return { tag: 'line-up-view-only', tone: 'info', line, sign: 'info', ...shut };
    }
    default:
      return null;
  }
}
