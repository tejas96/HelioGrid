'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type { ObjectsScreen, SteadyStudio } from '@heliogrid/data/react';
import type { ObjectKind } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button } from '@heliogrid/ui';
import type { ReactNode } from 'react';

/** The kinds the Found note counts as trees and as tanks; a neighbour is its own; the rest are other things. */
const TREES: readonly ObjectKind[] = ['tree', 'palm', 'bush'];
const TANKS: readonly ObjectKind[] = [
  'water_tank',
  'water_tank_stand',
  'water_tank_rcc',
  'solar_heater',
];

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
    case 'found': {
      const count = (kinds: readonly ObjectKind[] | null) =>
        note.counts
          .filter(({ what }) =>
            kinds === null
              ? what !== 'neighbour' && !TREES.includes(what) && !TANKS.includes(what)
              : kinds.includes(what),
          )
          .reduce((sum, { count: n }) => sum + n, 0);
      return {
        tone: 'info',
        line: words.objectsFound({
          trees: count(TREES),
          neighbours: count(['neighbour']),
          tanks: count(TANKS),
          others: count(null),
        }),
        act: { label: words.objectsAddAll, onPress: moves.addAll },
        chips: (
          <Button variant="secondary" size="sm" onClick={moves.checkOneByOne}>
            {words.objectsCheckOne}
          </Button>
        ),
        onClose: moves.closeNote,
      };
    }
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
  readonly screen: ObjectsScreen;
  /** With the Sun on, the share of its roof's yearly sun the picked thing takes (frame 14). */
  readonly sunLabel: TranslatedText | null;
}

const PERCENT = 100;

/** A share as a whole percent, a figure and its sign; a share under half a percent says so. */
const percentOf = (share: number) =>
  share > 0 && share * PERCENT < 1 / 2 ? '<1%' : `${Math.round(share * PERCENT)}%`;

export function objectsInScene(screen: ObjectsScreen, words: StudioCanvasWords): ObjectsInScene {
  const { sunShare } = screen;
  return { screen, sunLabel: sunShare === null ? null : words.objectSunShare(percentOf(sunShare)) };
}
