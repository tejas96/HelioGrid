import {
  type GroundPoint,
  type History,
  historyAfter,
  historyWithObjectsRiding,
  historyWithPlacesKept,
  type LidarEvent,
  type PictureChoice,
  pictureSwitched,
  pictureUpdatedOver,
  type RoofStepEvent,
  type RoofStepState,
  type SkyPictureRead,
  type StudioDocument,
  type StudioView,
  type ViewPlace,
} from '@heliogrid/domain';
import { useMemo } from 'react';
import type { StudioPicture } from './studio-document-state';

/**
 * The camera's view picked (`T-M05-002`, part a): a view that waits for a roof is not taken,
 * whoever asks for it. LiDAR is 3D only (`T-M05-002g`): the top view turns it off, and the LiDAR
 * button brings it back. A new roof is drawn, or typed, in the top view only: leaving it drops the
 * draft. A roof's sheet stays open in either view: its height in hand is kept first, and a height
 * that is refused keeps the view, with its reason showing.
 */
export function seeOf(input: {
  readonly views: readonly ViewPlace[];
  readonly step: { readonly current: RoofStepState };
  readonly act: (event: RoofStepEvent) => void;
  readonly sheet: { readonly viewing: (next: StudioView) => boolean };
  readonly setView: (next: StudioView) => void;
  readonly setSeen3d: (seen: boolean) => void;
  readonly lidarAct: (event: LidarEvent) => void;
}): (next: StudioView) => void {
  return (next) => {
    if (!input.views.some((place) => place.view === next && place.lock === null)) return;
    if (next === 'top') input.lidarAct({ kind: 'off' });
    const held = input.step.current.kind;
    if (next !== 'top' && (held === 'drawing' || held === 'typing')) input.act({ kind: 'cancel' });
    if (next === '3d') input.setSeen3d(true);
    if (!input.sheet.viewing(next)) return;
    input.setView(next);
  };
}

/** The picture the roofs were drawn on is newer now (board 5.1). */
export function pictureUpdatedFor(
  document: StudioDocument | null,
  sky: SkyPictureRead,
  picture: StudioPicture,
): boolean {
  return pictureUpdatedOver(
    document?.drawnOn ?? null,
    sky.kind === 'ready' ? sky.takenOn : null,
    picture.kind === 'own' ? picture.takenOn : null,
  );
}

/**
 * Drawing happens in the top view only: the camera flies there first. A roof's sheet is the 3D
 * view's: its height is kept and it closes, as when the top view is picked; a height that is
 * refused keeps the sheet, and nothing is drawn. With `corners` the drawing starts from them,
 * ready for Close shape: a stair or lift room the Objects step found (`T-M05-003`, owner ruling).
 */
export function drawOf(
  sheet: { readonly moves: { readonly done: () => boolean } },
  setView: (next: StudioView) => void,
  moves: {
    readonly draw: () => void;
    readonly drawFrom: (corners: readonly GroundPoint[]) => void;
  },
): (corners?: readonly GroundPoint[] | null) => void {
  return (corners) => {
    if (!sheet.moves.done()) return;
    setView('top');
    // Only a list of corners starts from them: a press handed in (an event) draws as the pencil.
    if (Array.isArray(corners)) moves.drawFrom(corners);
    else moves.draw();
  };
}

/**
 * A person's change: shown and saved, refused where the reader may not edit. A roof moved whole
 * moves on the picture on screen alone (RFC "Lines go with the picture").
 */
export function changeOf(
  editable: boolean,
  latest: { readonly current: History<StudioDocument> | null },
  setHistory: (next: History<StudioDocument>) => void,
  queue: { readonly put: (document: StudioDocument) => void },
): (next: History<StudioDocument>) => void {
  return (next) => {
    if (!editable || next === latest.current) return;
    // A thing rides with its roof in the same step (`T-M05-003`), so one Undo brings both back.
    const kept = historyWithObjectsRiding(
      latest.current,
      historyWithPlacesKept(latest.current, next),
    );
    setHistory(kept);
    queue.put(kept.present);
  };
}

/** A person's change and a system value, each made once for what it writes to. */
export function useStudioChanges(
  editable: boolean,
  latest: { readonly current: History<StudioDocument> | null },
  setHistory: (next: History<StudioDocument>) => void,
  queue: { readonly put: (document: StudioDocument) => void },
) {
  const change = useMemo(
    () => changeOf(editable, latest, setHistory, queue),
    [editable, latest, setHistory, queue],
  );
  const system = useMemo(
    () => systemChangeOf(editable, setHistory, queue),
    [editable, setHistory, queue],
  );
  return { change, system };
}

/**
 * A system value written in — the system's place on the scan: shown, and for an editor saved in one
 * quiet write; never an Undo step, and never saved for a reader.
 */
export function systemChangeOf(
  editable: boolean,
  setHistory: (next: History<StudioDocument>) => void,
  queue: { readonly put: (document: StudioDocument) => void },
): (next: History<StudioDocument>) => void {
  return (next) => {
    setHistory(next);
    if (editable) queue.put(next.present);
  };
}

/**
 * A picture picked: one change of the design, each roof at its place there; none when it is the
 * one shown.
 */
export function pickPictureOf(
  latest: { readonly current: History<StudioDocument> | null },
  change: (next: History<StudioDocument>) => void,
): (choice: PictureChoice) => void {
  return (choice) => {
    const at = latest.current;
    if (at === null) return;
    const next = pictureSwitched(at.present, choice);
    if (next !== at.present) change(historyAfter(at, next));
  };
}

/** Roofs and a roof's sheet close; `false` when the sheet keeps a refused height in hand. */
export function allClosed(
  panel: { readonly moves: { readonly closePanel: () => void } },
  sheet: { readonly moves: { readonly done: () => boolean } },
): boolean {
  panel.moves.closePanel();
  return sheet.moves.done();
}
