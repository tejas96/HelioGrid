'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type {
  ObjectLengthShown,
  ObjectShown,
  SteadyStudio,
  StudioScreen,
} from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, useFormat } from '@heliogrid/ui';
import { type ReactNode, useMemo } from 'react';

/** One note as the foot's bar takes it (`StudioBarViews.tsx`'s candidate). */
export interface ObjectsNoteCandidate {
  readonly tone: 'info' | 'warning';
  readonly line: TranslatedText;
  readonly act?: { readonly label: TranslatedText; readonly onPress: () => void };
  readonly chips?: ReactNode;
  readonly onClose?: () => void;
  readonly fades?: boolean;
}

/**
 * The Objects step's one note at the foot (`T-M05-003`, frames 1, 3, 5, 17, 18): what was found,
 * with Add all and Check one by one; the thing being checked, with Keep, Remove and Change kind; a
 * found stair room, with Go to Roof; nothing found, or no height data, said once; the design full.
 * A reader gets the words alone (`barMessagesOf`).
 */
export function objectsCandidate(
  studio: SteadyStudio,
  words: StudioCanvasWords,
): ObjectsNoteCandidate | null {
  const { note, moves } = studio.objects;
  if (note === null) return null;
  switch (note.kind) {
    case 'found':
      return {
        tone: 'info',
        line: words.objectsFound(note.counts),
        act: { label: words.objectsAddAll, onPress: moves.addAll },
        chips: (
          <Button variant="secondary" size="sm" onClick={moves.checkOneByOne}>
            {words.objectsCheckOne}
          </Button>
        ),
        onClose: moves.closeNote,
      };
    case 'checking':
      return {
        tone: note.check ? 'warning' : 'info',
        line: words.objectsChecking(note.at, note.of, note.what, note.check),
        act: { label: words.objectsKeep, onPress: moves.keepFound },
        chips: (
          <>
            <Button variant="secondary" size="sm" onClick={moves.removeFound}>
              {words.objectsRemove}
            </Button>
            <Button variant="secondary" size="sm" onClick={moves.changeKind}>
              {words.objectsChangeKind}
            </Button>
          </>
        ),
        onClose: () => moves.pick(null),
      };
    case 'roof_part':
      return {
        tone: 'info',
        line: words.objectsRoofPart(note.what),
        act: { label: words.objectsToRoof, onPress: moves.leave },
      };
    case 'nothing_found':
      return { tone: 'info', line: words.objectsNothing, onClose: moves.closeNote };
    case 'no_height_data':
      return { tone: 'info', line: words.objectsNoData, fades: false, onClose: moves.closeNote };
    case 'full':
      return { tone: 'warning', line: words.objectsFull, onClose: moves.closeNote };
    case 'placing':
      return null;
  }
}

/** What the scene draws of the Objects step: its things, and the picked thing's Sun label. */
export interface ObjectsInScene {
  readonly shown: readonly ObjectShown[];
  /** With the Sun on, the share of its roof's yearly sun the picked thing takes (frame 14). */
  readonly sunLabel: TranslatedText | null;
  /** The lengths to the two nearest sides of the thing in hand, each with its words. */
  readonly lengths: readonly ObjectLengthInScene[];
}

/** A length as the scene draws it, its figure written out. */
export interface ObjectLengthInScene extends ObjectLengthShown {
  readonly text: string;
}

const PERCENT = 100;

/** A share as a whole percent, a figure and its sign; a share under half a percent says so. */
const percentOf = (share: number) =>
  share > 0 && share * PERCENT < 1 / 2 ? '<1%' : `${Math.round(share * PERCENT)}%`;

export function useObjectsInScene(
  studio: Pick<StudioScreen, 'objects' | 'objectsDrawn' | 'units'>,
  words: StudioCanvasWords,
): ObjectsInScene {
  const format = useFormat();
  const { sunShare } = studio.objects;
  const { shown, lengths } = studio.objectsDrawn;
  const { units } = studio;
  const sunLabel = sunShare === null ? null : words.objectSunShare(percentOf(sunShare));
  return useMemo(
    () => ({
      shown,
      sunLabel,
      lengths: lengths.map((length) => ({
        ...length,
        text: format.roofLength(length.metres, units, false),
      })),
    }),
    [shown, sunLabel, lengths, format, units],
  );
}
