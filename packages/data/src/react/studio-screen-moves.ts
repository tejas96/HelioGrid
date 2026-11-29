'use client';
import type { History, StudioDocument } from '@heliogrid/domain';
import type { RefObject } from 'react';
import type { LineUpScreen } from './line-up-view';
import type { roofPlaceMoves } from './roof-place-moves';
import { useStableMoves } from './stable-moves';
import type { useStudioDocument } from './studio-document-state';
import type { studioFacesMoves } from './studio-faces-moves';
import type { StudioMoves, StudioScreen } from './studio-screen-view';
import { menusBack, studioBack, type undoRedoMoves } from './studio-undo-back';
import { pickPictureOf } from './studio-views';
import type { useLidar } from './use-lidar';
import type { useRoofStep } from './use-roof-step';
import type { useRoofsPanel } from './use-roofs-panel';
import type { useSession } from './use-session';
import type { useStudioSheet } from './use-studio-sheet';
import type { useStudioStairs } from './use-studio-stairs';
import { sunBackOf, type useSunBar } from './use-sun-bar';

type RoofStep = ReturnType<typeof useRoofStep>;

/** Esc or the phone's back with the line-up sheet open: `false` with it closed. */
function lineUpBack(lineUp: LineUpScreen): boolean {
  if (lineUp.sheet.match !== null) lineUp.moves.matchCancel();
  else if (lineUp.sheet.open) lineUp.moves.close();
  else return false;
  return true;
}

/** What the studio's moves are made from: the parts' own moves and the state the way back reads. */
export interface StudioMovesParts {
  readonly roof: RoofStep;
  readonly sheet: ReturnType<typeof useStudioSheet>;
  readonly place: ReturnType<typeof roofPlaceMoves>;
  readonly panel: ReturnType<typeof useRoofsPanel>;
  readonly stairs: ReturnType<typeof useStudioStairs>;
  readonly sun: ReturnType<typeof useSunBar>;
  readonly numbers: ReturnType<RoofStep['numbersNow']>;
  readonly latest: RefObject<History<StudioDocument> | null>;
  readonly change: (next: History<StudioDocument>) => void;
  readonly faces: ReturnType<typeof studioFacesMoves>;
  readonly undoRedo: ReturnType<typeof undoRedoMoves>;
  readonly lidar: ReturnType<typeof useLidar>;
  readonly session: ReturnType<typeof useSession>;
  readonly documentQuery: ReturnType<typeof useStudioDocument>['documentQuery'];
  readonly queue: ReturnType<typeof useStudioDocument>['queue'];
  readonly see: StudioMoves['see'];
  readonly draw: StudioMoves['draw'];
  readonly step: RoofStep['step'];
  readonly act: RoofStep['act'];
  readonly roofSheet: StudioScreen['roofSheet'];
  readonly setPictureSeen: (seen: boolean) => void;
  readonly picturesOpen: boolean;
  readonly setPicturesOpen: (open: boolean) => void;
  readonly viewOpen: boolean;
  readonly setViewOpen: (open: boolean) => void;
  readonly lineUp: LineUpScreen;
}

/** The studio's moves, made once (`useStableMoves`): each acts on the newest state when it runs. */
export function useStudioScreenMoves(parts: StudioMovesParts): StudioMoves {
  const { roof, sheet, place, panel, stairs, sun, numbers, latest, change, faces, undoRedo } =
    parts;
  const { lidar, session, documentQuery, queue, see, draw, step, act, roofSheet } = parts;
  const { setPictureSeen, picturesOpen, setPicturesOpen, viewOpen, setViewOpen } = parts;
  return useStableMoves<StudioMoves>({
    ...roof.moves,
    ...sheet.moves,
    ...place,
    ...panel.moves,
    ...stairs.moves,
    ...sun.moves,
    chooseNumberEntry: numbers.chooseNumberEntry,
    pickPicture: pickPictureOf(latest, change),
    ...undoRedo,
    drawFaces: faces.drawFaces,
    pickShape: faces.pickShape,
    chooseUnits: (system) => void session.setUnitPreference(system),
    openTheirs: () => void documentQuery.refetch(),
    retry: () => void queue.flush(),
    pictureChecked: () => setPictureSeen(true),
    see,
    draw,
    showPictures: setPicturesOpen,
    showView: setViewOpen,
    back: () =>
      // The line-up sheet takes Esc first: Match a corner's steps, then the sheet. LiDAR next
      // (Move, then the scan); placing the stairs stops next.
      lineUpBack(parts.lineUp) ||
      lidar.back() ||
      stairs.moves.stopPlacingStairs() ||
      studioBack({
        panelOpen: panel.view.panel.open !== 'none',
        closePanel: panel.moves.closePanel,
        ...menusBack(picturesOpen, setPicturesOpen, viewOpen, setViewOpen),
        ...sunBackOf(sun.view.sunBar, sun.moves),
        sheetOpen: roofSheet !== null,
        // A side's sheet and a face's go back to the roof's; the roof's sheet closes.
        closeSheet: sheet.back,
        step: step.current,
        act,
      }),
  });
}
