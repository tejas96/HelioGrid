import {
  type History,
  handFacesDrawn,
  historyRedone,
  historySeenAfter,
  historyUndone,
  linesRedo,
  linesWalk,
  NOTHING_SEEN,
  type RoofStepEvent,
  type RoofStepState,
  type StudioChange,
  type StudioDocument,
  studioChangeOf,
  type UndoSlots,
  undoSlotsOf,
} from '@heliogrid/domain';
import { useMemo, useState } from 'react';
import { type StudioOnTop, type StudioOpenFacts, studioOnTop } from './studio-on-top';

/** What stepping back does in the studio: Undo and Redo, and the phone's system back. */

/** What is open over the studio (`StudioOpenFacts`), and the acts that close each. */
export interface StudioBackFacts extends StudioOpenFacts {
  /** Match a corner, then the line-up sheet. */
  closeLineUp(): void;
  /** LiDAR's rows at a phone's foot, then LiDAR. */
  closeLidar(): void;
  closePanel(): void;
  closePictures(): void;
  closeView(): void;
  closeSunCalendar(): void;
  closeSunChart(): void;
  closeSun(): void;
  closeSheet(): void;
  stopStairs(): void;
  /** A Your picture card closes, or a file read stops. */
  closeOwnPicture(): void;
  /** The road view's own way back: its sheet, the big view, then the road view. */
  roadBack(): void;
  act(event: RoofStepEvent): void;
}

/**
 * The phone's system back, as Esc is the desktop's: the top thing open closes, in the one order
 * the foot is held in (`studioOnTop`), down to the job in hand, a picked corner and a picked roof.
 * `false` with nothing open: the way back leaves the studio.
 */
export function studioBack(facts: StudioBackFacts): boolean {
  const top = studioOnTop(facts)[0];
  if (top === undefined) return false;
  const close: Readonly<Record<StudioOnTop, () => void>> = {
    roadlineup: facts.roadBack,
    roadbig: facts.roadBack,
    match: facts.closeLineUp,
    lineup: facts.closeLineUp,
    // The picker goes back to Roofs, Roofs closes.
    picker: facts.closePanel,
    roofs: facts.closePanel,
    pictures: facts.closePictures,
    view: facts.closeView,
    own: facts.closeOwnPicture,
    // A height the sheet refuses keeps it open, as Done does.
    sheet: facts.closeSheet,
    // A phone's rows close first, then LiDAR goes off: LiDAR's own back.
    rows: facts.closeLidar,
    // The calendar stands over the strip and the chart: it closes first.
    calendar: facts.closeSunCalendar,
    // The chart stands above the bar: it closes, and the bar next.
    chart: facts.closeSunChart,
    // A strip LiDAR holds open is LiDAR's own: back turns LiDAR off. One the person opened closes.
    sun: facts.sunHeld ? facts.closeLidar : facts.closeSun,
    lidar: facts.closeLidar,
    road: facts.roadBack,
    stairs: facts.stopStairs,
    job: () => facts.act({ kind: 'cancel' }),
    corner: () => facts.act({ kind: 'pick_corner', corner: null }),
    roof: () => facts.act({ kind: 'let_go' }),
  };
  close[top]();
  return true;
}

/** The acts that close the pictures and the View panel, for the way back. */
export function menusBack(
  showPictures: (open: boolean) => void,
  showView: (open: boolean) => void,
): Pick<StudioBackFacts, 'closePictures' | 'closeView'> {
  return { closePictures: () => showPictures(false), closeView: () => showView(false) };
}

/**
 * What Undo and Redo can do now: while drawing, Undo takes the last corner off; with nothing in
 * hand, they walk the design's history; Redo waits while a roof is drawn, sized or dragged.
 */
export function undoRedoOf(
  editable: boolean,
  roofStep: RoofStepState,
  history: History<StudioDocument> | null,
): { canUndo: boolean; canRedo: boolean } {
  // The size card's rectangle is not in the history: Undo has nothing to take while it is open.
  if (!editable || roofStep.kind === 'typing') return { canUndo: false, canRedo: false };
  // While drawing, Undo takes a corner off or brings wiped ones back; just after a stop, it takes
  // the stopped drawing up again.
  // Between the faces drawn by hand, with no corner in hand, they walk the history: Undo takes the
  // last face back, and drawing goes on.
  // So do they between lines traced on a roof: Undo takes the last cut back.
  const walks = roofStep.kind === 'idle' || facesBetween(roofStep) || linesBetween(roofStep);
  // A length in the box or a drag in hand: Undo puts it back, with or without a past.
  const inHand = roofStep.kind === 'sizing' || roofStep.kind === 'dragging';
  const back =
    inHand ||
    (roofStep.kind === 'drawing' && !walks
      ? roofStep.corners.length > 0 ||
        roofStep.wiped !== null ||
        (roofStep.lines !== undefined && !linesWalk(roofStep.lines))
      : (roofStep.kind === 'idle' && Boolean(roofStep.left)) || (history?.past.length ?? 0) > 0);
  // While lines are traced, Redo waits for a cut Undo took back: a loose line since drops it.
  const redoes =
    roofStep.kind !== 'drawing' || roofStep.lines === undefined || linesRedo(roofStep.lines);
  return { canUndo: back, canRedo: walks && redoes && (history?.future.length ?? 0) > 0 };
}

/**
 * Which of Undo and Redo have come (`undoSlotsOf`), from what the history has held this session:
 * kept when "Open theirs" starts the history again, so they keep their places in the tools.
 */
export function useUndoSlots(
  editable: boolean,
  roofStep: RoofStepState,
  history: History<StudioDocument> | null,
): UndoSlots {
  // What the history has held, carried from render to render as state, never a ref written
  // while rendering: a render thrown away forgets nothing that was shown.
  const [seen, setSeen] = useState(() => historySeenAfter(NOTHING_SEEN, history));
  const now = historySeenAfter(seen, history);
  if (now !== seen) setSeen(now);
  const shown = editable ? now : NOTHING_SEEN;
  return useMemo(() => undoSlotsOf(roofStep, shown), [roofStep, shown]);
}

/** Drawing faces by hand, between two faces: no corner placed and none wiped to bring back. */
export function facesBetween(step: RoofStepState): boolean {
  return (
    step.kind === 'drawing' &&
    step.faces !== undefined &&
    step.corners.length === 0 &&
    step.wiped === null
  );
}

/**
 * Tracing lines on a roof, between two lines: nothing drawn, none wiped, and the last line not one
 * that waits loose; Undo and Redo walk the design, and a line that cut the roof goes back.
 */
export function linesBetween(step: RoofStepState): boolean {
  return (
    step.kind === 'drawing' &&
    linesWalk(step.lines) &&
    step.corners.length === 0 &&
    step.wiped === null
  );
}

/**
 * Faces are drawn on a roof only while it is of any shape with ground left to cover: a step
 * through the history that leaves it otherwise ends the drawing.
 */
export function facesStillDrawn(document: StudioDocument, roof: number): boolean {
  const held = document.roofs[roof];
  return held?.shape?.is === 'any' && handFacesDrawn(held) !== 'whole';
}

/** One step back or on through the design's history, and what that step changes, for the bar. */
export function historyStep(
  history: History<StudioDocument>,
  undone: boolean,
): { readonly next: History<StudioDocument>; readonly change: StudioChange } {
  const next = undone ? historyUndone(history) : historyRedone(history);
  // The change named is the one as it was made: Undo takes back the step into the present.
  const change = undone
    ? studioChangeOf(next.present, history.present)
    : studioChangeOf(history.present, next.present);
  return { next, change };
}

/**
 * Undo and Redo. A height, a number, a length or a drag in hand is put back first; while drawing,
 * Undo takes the last corner off; between faces drawn by hand, and with nothing in hand, they walk
 * the design's history (`walk`).
 */
export function undoRedoMoves(args: {
  dropInHand: () => boolean;
  step: { readonly current: RoofStepState };
  act: (event: RoofStepEvent) => void;
  walk: (undone: boolean) => void;
}) {
  const { step, act, walk } = args;
  return {
    undo: () => {
      if (args.dropInHand()) return;
      const now = step.current;
      const left = now.kind === 'idle' && Boolean(now.left);
      if (facesBetween(now) || linesBetween(now)) walk(true);
      else if (now.kind === 'drawing' || left) act({ kind: 'undo_corner' });
      else if (now.kind === 'sizing' || now.kind === 'dragging' || now.kind === 'typing')
        act({ kind: 'cancel' });
      else walk(true);
    },
    redo: () => {
      const now = step.current;
      const lines = now.kind === 'drawing' && now.lines !== undefined;
      if (now.kind === 'idle' || facesBetween(now) || (lines && linesRedo(now.lines))) walk(false);
    },
  };
}
