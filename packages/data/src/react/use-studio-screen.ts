'use client';
import {
  type FormatPack,
  groundRoofHeightM,
  type History,
  LIDAR_START,
  lidarViewAfter,
  OPENING_VIEW,
  roofFactsOf,
  roofsBox,
  roofsWithSheet,
  type StudioDocument,
  type StudioView,
  stepRail,
  viewsOffered,
} from '@heliogrid/domain';
import { useCallback, useInsertionEffect, useMemo, useReducer, useRef, useState } from 'react';
import { planOutlinesOf } from './own-picture-view';
import { useRead } from './read';
import { closingOf, roofPlaceMoves } from './roof-place-moves';
import { type RoofModelSeen, roofModelIn, sheetHeightsWith, useRoofModel } from './roof-scene-view';
import { arrivalOf, framedWithCard, useSizeCardOpens } from './size-card';
import { useStableMoves } from './stable-moves';
import {
  editingOf,
  skyFactsOf,
  useEditTurn,
  useSaveRetries,
  useStudioDocument,
} from './studio-document-state';
import { framedForFaces, studioFacesMoves } from './studio-faces-moves';
import { heldViewOf } from './studio-held-view';
import { studioFocusOf } from './studio-screen-focus';
import { useStudioScreenMoves } from './studio-screen-moves';
import type { StudioScreen } from './studio-screen-view';
import { undoRedoMoves, undoRedoOf, useUndoSlots } from './studio-undo-back';
import { allClosed, drawOf, pictureUpdatedFor, seeOf } from './studio-views';
import { useStudioPicture } from './use-design-picture';
import { useDesignScreen } from './use-design-screen';
import { useLidar } from './use-lidar';
import { useOwnPictureScreen } from './use-own-picture-screen';
import { useRoofStep } from './use-roof-step';
import { useRoofsPanel } from './use-roofs-panel';
import { useSession } from './use-session';
import { useSiteHeights } from './use-site-heights';
import { useStudioSheet } from './use-studio-sheet';
import { useStudioStairs } from './use-studio-stairs';
import { useSunBar, viewSetterOf } from './use-sun-bar';

/**
 * The studio's canvas (`T-M05-002a`): the design, its document and the sky picture under it; each
 * change saved the moment it is made, one editor at a time, Undo and Redo through every change
 * since the design opened; the reader's metres or feet.
 */
export function useStudioScreen(designId: string, formats: FormatPack): StudioScreen {
  const session = useSession();
  const { read } = useDesignScreen(designId);
  const ready = read.kind === 'ready';
  const opened = ready ? read.value : null;
  const canEdit = opened?.canEdit === true;

  const opening = useStudioDocument(designId, ready);
  const { documentQuery, skyQuery, history, latest, setHistory, saving, queue } = opening;
  const [pictureSeen, setPictureSeen] = useState(false);
  const [view, setView] = useState<StudioView>(OPENING_VIEW);
  const units = session.user?.unitPreference ?? 'metric';
  const [seen3d, setSeen3d] = useState(false);
  const [picturesOpen, setPicturesOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const pin = opened === null ? null : opened.site.pin;
  const turn = useEditTurn(canEdit, designId, queue, documentQuery.refetch);
  useSaveRetries(queue, saving);

  const hasHistory = history !== null;
  const editing = useMemo(
    () => editingOf(ready ? canEdit : null, saving, turn, hasHistory),
    [ready, canEdit, saving, turn, hasHistory],
  );
  const editable = editing.kind === 'editor' && saving.kind !== 'saved-first';

  const change = useCallback(
    (next: History<StudioDocument>) => {
      if (!editable || next === latest.current) return;
      setHistory(next);
      queue.put(next.present);
    },
    [editable, latest, setHistory, queue],
  );

  const document = history?.present ?? null;
  const skyRead = useRead(skyQuery);
  const { sky, picture } = useStudioPicture(designId, document, skyRead);
  const own = useOwnPictureScreen({ designId, document, picture, latest, change, editable });
  /** The views and the rail wait for a roof that stands. */
  const roofClosed = (document?.roofs.length ?? 0) > 0;
  const views = useMemo(() => viewsOffered(roofClosed), [roofClosed]);
  const rail = useMemo(() => stepRail(roofClosed), [roofClosed]);
  const fit = useMemo(() => roofsBox(document?.roofs ?? []), [document]);

  const facts = useMemo(() => roofFactsOf(formats), [formats]);
  const [lidarView, lidarAct] = useReducer(lidarViewAfter, LIDAR_START); // this opening's
  const sunlightOn = lidarView.on && lidarView.sunlight;
  const site = useSiteHeights({
    ...opening,
    designId,
    ready,
    facts,
    change,
    pin,
    picture,
    sunlightOn,
  });
  const sun = useSunBar({ pin, read: site.read, zone: formats.timeZone });
  const toView = viewSetterOf(setView, sun.moves.closeSun);
  const roof = useRoofStep({
    document,
    latest,
    change,
    editable,
    units,
    picture,
    helpersOff: session.user?.studioHelpersOff ?? [],
    setHelpersOff: (off) => void session.setStudioPicks({ studioHelpersOff: off }),
    helpersRefused: session.refusedPreferences.includes('studio'),
    startHeightM: groundRoofHeightM(formats),
    facts,
    typedStart: { length: formats.typedRoofLengthM, width: formats.typedRoofWidthM },
    planOutlines: planOutlinesOf(own.view.plan),
    closingOf: closingOf(facts, opened?.subject.siteRoof, pin),
  });
  const { step, act } = roof;
  const { roofStep } = roof.view;

  useSizeCardOpens(arrivalOf(document, picture, editing, editable, view), roof.moves.typeSize);
  // A tap reads the model drawn, which is built after the sheet: it is read when the tap comes.
  const seen = useRef<RoofModelSeen['hitAt']>(() => null);
  const sheet = useStudioSheet({
    document,
    latest,
    change,
    act,
    editable,
    facts,
    units,
    pin,
    ...sheetHeightsWith(facts, roof.magnetNow, site),
    hitAt: (at, beside, open) => seen.current(at, beside, open),
    magnetOn: roof.magnetNow,
  });
  const { roofSheet, numberInHand } = sheet.state;
  const numbers = roof.numbersNow(roofSheet, sheet.state.sheetPart);
  const lidar = useLidar({
    ...{ designId, history, latest, change, editable, facts, site },
    view: lidarView,
    dispatch: lidarAct,
    heights: roof.view.heights,
    undo: () => undoRedo.undo(),
    see: (to) => see(to),
    topView: view === 'top',
    closeOpen: () => allClosed(panel, sheet),
    hitAt: (at, beside) => seen.current(at, beside, null)?.roof ?? null,
    magnet: roof.magnetNow,
  });
  const shown = lidar.preview ?? roof.view.shown;
  const stairs = useStudioStairs({
    latest,
    change,
    editable,
    magnetOn: roof.magnetNow,
    // Outside: the sheet closes, and the next tap on an edge in the top view places the stairs.
    toTop: () => {
      const closed = sheet.moves.done();
      if (closed) toView('top');
      return closed;
    },
  });
  const { hitAt, ...model } = useRoofModel(
    shown,
    facts,
    roofSheet,
    pin,
    sheet.side,
    numberInHand,
    stairs.inHand,
    sheet.state.heightHeld,
    sheet.face,
  );
  // The model a tap reads is the one shown: kept after the render is committed.
  useInsertionEffect(() => {
    seen.current = hitAt;
  });
  const stairsMoment = stairs.seen(model);
  const place = roofPlaceMoves({ latest, step, act, facts });
  const draw = drawOf(sheet, toView, roof.moves.draw);
  const faces = studioFacesMoves({
    latest,
    change,
    editable,
    step,
    act,
    closeSheet: sheet.moves.done,
    toTop: () => toView('top'),
    startFaces: roof.startFaces,
    pickShape: sheet.moves.pickShape,
    sheet: roofSheet,
  });
  const panel = useRoofsPanel({
    document,
    facts,
    drawing: roofStep.kind === 'drawing',
    sheet: roofSheet,
    bar: roof.view.bar,
    act,
    draw,
    stopDrawing: roof.moves.cancel,
    openSheet: sheet.moves.openRoof,
    closeSheet: sheet.moves.done,
    copyRoof: place.copyRoof,
    deleteRoof: place.deleteRoofAt,
  });

  const slots = useUndoSlots(editable, roofStep, history);
  const undoRedo = undoRedoMoves({ dropInHand: sheet.dropInHand, step, act, walk: faces.walk });
  // A view that waits for a roof is not taken, whoever asks for it.
  const see = seeOf({ views, step, act, sheet, setView: toView, setSeen3d, lidarAct });
  const moves = useStudioScreenMoves({
    ...{ roof, sheet, place, panel, stairs, sun, numbers, latest, change, faces, undoRedo, lidar },
    ...{ session, documentQuery, queue, see, draw, step, act, roofSheet },
    ...{ setPictureSeen, picturesOpen, setPicturesOpen, viewOpen, setViewOpen },
  });
  const ownMoves = useStableMoves(own.moves);
  const { job } = roof.view;
  const roofsOpen = panel.view.panel.open === 'roofs' || panel.view.panel.open === 'picker';
  const sheetOpen = roofSheet !== null;
  const { cardOpen } = own.view;
  const menuOpen = picturesOpen || viewOpen;
  const focus = useMemo(
    () =>
      studioFocusOf({
        job,
        open: { roofs: roofsOpen, sheet: sheetOpen, picture: cardOpen, menu: menuOpen },
        view,
        canEdit: editable,
        hasRoof: roofClosed,
        saving,
        slots,
        lidar: lidarView.on,
      }),
    [
      job,
      roofsOpen,
      sheetOpen,
      cardOpen,
      menuOpen,
      view,
      editable,
      roofClosed,
      saving,
      slots,
      lidarView.on,
    ],
  );
  return {
    read,
    document,
    picture,
    own: own.view,
    ownMoves,
    pictureUpdated: !pictureSeen && pictureUpdatedFor(document, sky, picture),
    skyFacts: skyFactsOf(skyRead),
    site,
    lidar: lidar.screen,
    editing,
    saving,
    unsent: saving.kind === 'offline' || saving.kind === 'failed',
    units,
    rail,
    view,
    views,
    ...roof.view,
    ...sheet.state,
    ...roofModelIn(model, units),
    ...stairs.view,
    stairsMoment,
    ...panel.view,
    numberEntry: numbers.numberEntry,
    ...roofsWithSheet(
      roof.view.heights,
      framedWithCard(framedForFaces(fit, document, roofStep), document, roof.view.sizeCard),
      roofSheet,
      document,
      model.scene.levels,
    ),
    offer3d: roofClosed && !seen3d,
    heldView: heldViewOf(fit, roofStep, panel.view.panel),
    picturesOpen,
    viewOpen,
    ...sun.view,
    ...undoRedoOf(editable, roofStep, history),
    focus,
    moves,
  };
}
