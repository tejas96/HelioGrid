'use client';
import {
  type Coordinate,
  type History,
  historyAfter,
  OBJECT_KIND_FACTS,
  OBJECT_ROWS_START,
  OBJECTS_STEP_START,
  type ObjectKind,
  type ObjectRows,
  objectKindOf,
  objectNumberReset,
  objectOfKind,
  objectReseated,
  objectSized,
  objectSpotAt,
  objectSwitched,
  objectsAdded,
  objectsOf,
  objectsRemoved,
  objectsSettled,
  objectsStepAfter,
  type Roof,
  type RoofScene,
  type SightAt,
  type SiteObject,
  type StudioDocument,
} from '@heliogrid/domain';
import { useEffect, useMemo, useReducer, useState } from 'react';
import { aKey } from '../client/creation-key';
import { copiesMoves, useObjectsReads } from './objects-copies-moves';
import { foundMoves } from './objects-found-moves';
import {
  COPY_GAP_M,
  derived,
  type FoundRead,
  type HeldNumber,
  type HoverSpot,
  hitOf,
  neighbourAt,
  noteOf,
  offeredOf,
  pickedOf,
  shiftsOf,
  turned,
} from './objects-screen-of';
import type { ObjectsDrawn, ObjectsMoves, ObjectsScreen } from './objects-screen-view';
import { shownOf } from './objects-shown';
import { useStableMoves } from './stable-moves';

export interface ObjectsInput {
  readonly document: StudioDocument | null;
  readonly latest: { readonly current: History<StudioDocument> | null };
  readonly change: (next: History<StudioDocument>) => void;
  readonly editable: boolean;
  /** The Objects step is in hand, and how to change it. */
  readonly here: boolean;
  readonly setHere: (here: boolean) => void;
  /** The 3D model as drawn, at the places on screen. */
  readonly scene: RoofScene;
  readonly shownRoofs: readonly Roof[];
  readonly found: FoundRead;
  /** Into the 3D view: the step opens there. */
  readonly toThreeD: () => void;
  /** The Roof step's open parts close: its sheet, its panels, LiDAR. */
  readonly closeOthers: () => void;
  /** The save would still be under the api's size limit. */
  readonly fits: (document: StudioDocument) => boolean;
  /** The site's place, for the sun Best spot reads. */
  readonly place: Coordinate | null;
  /** The time strip is open: the picked thing's Sun label shows. */
  readonly sunOpen: boolean;
}

/** No thing on the design: one list for every render. */
const NO_THINGS: readonly SiteObject[] = [];

/** The Objects step: its view and its acts (`T-M05-003`). Each change is one Undo step. */
export function useObjectsStep(input: ObjectsInput): {
  readonly screen: ObjectsScreen;
  readonly drawn: ObjectsDrawn;
} {
  const { document, latest, change, editable, here, scene, shownRoofs, found, fits } = input;
  const [state, dispatch] = useReducer(objectsStepAfter, OBJECTS_STEP_START);
  const [hover, setHover] = useState<HoverSpot | null>(null);
  const [held, setHeld] = useState<HeldNumber | null>(null);
  const [full, setFull] = useState(false);
  const [rows, setRows] = useState<ObjectRows>(OBJECT_ROWS_START);
  const [preview, setPreview] = useState<readonly SiteObject[]>([]);
  const [checkTotal, setCheckTotal] = useState(0);
  const offered = useMemo(() => offeredOf(document, found), [document, found]);
  const objects = useMemo(() => (document === null ? NO_THINGS : objectsOf(document)), [document]);

  // A thing taken away by Undo, or by a roof that went, is no longer picked.
  const pick = state.picked;
  const pickedGone = pick?.kind === 'placed' && !objects.some((object) => object.id === pick.id);
  useEffect(() => {
    if (!pickedGone) return;
    setPreview([]);
    dispatch({ type: 'pick', pick: null });
  }, [pickedGone]);

  const shown = useMemo(
    () =>
      document === null
        ? []
        : shownOf({ document, shownRoofs, scene, objects, offered, state, held, hover, preview }),
    [document, shownRoofs, scene, objects, offered, state, held, hover, preview],
  );
  const picked = useMemo(
    () => pickedOf(state.picked, objects, offered, held),
    [state.picked, objects, offered, held],
  );

  /** One change of the design: refused for a reader, past the cap or past the save's size. */
  const commit = (next: StudioDocument | null): boolean => {
    const now = latest.current;
    if (!editable || now === null) return false;
    if (next === null || !fits(next)) {
      setFull(true);
      return false;
    }
    setFull(false);
    change(historyAfter(now, next));
    return true;
  };
  const present = () => latest.current?.present ?? null;
  const pickedObject = (): SiteObject | null => {
    const doc = present();
    const pick = state.picked;
    if (doc === null || pick?.kind !== 'placed') return null;
    return objectsOf(doc).find((object) => object.id === pick.id) ?? null;
  };
  const placeAt = (doc: StudioDocument, kind: ObjectKind, sight: SightAt) => {
    const spot = objectSpotAt(scene, sight);
    if (spot === null) return;
    const roofId = spot.roof === null ? null : (doc.roofs[spot.roof]?.id ?? null);
    const shift = shiftsOf(doc, shownRoofs)(roofId);
    const at = { east: spot.at.east - shift.east, north: spot.at.north - shift.north };
    const object = neighbourAt(kind, at, offered) ?? objectOfKind(aKey(), kind, { at, on: roofId });
    if (!commit(objectsAdded(doc, [object]))) return;
    setHover(null);
    dispatch({ type: 'placed', id: object.id, kind });
  };
  const withPicked = (next: (doc: StudioDocument, object: SiteObject) => StudioDocument) => {
    const doc = present();
    const object = pickedObject();
    if (doc !== null && object !== null) commit(next(doc, object));
  };

  const copies = copiesMoves({
    ...{ present, picked: pickedObject, commit, dispatch, rows, setRows, preview, setPreview },
    ...{ scene, place: input.place },
  });
  const finds = foundMoves({ present, commit, dispatch, state, offered, setCheckTotal });
  const moves: ObjectsMoves = useStableMoves({
    ...copies,
    ...finds,
    open: () => {
      input.closeOthers();
      input.setHere(true);
      input.toThreeD();
      dispatch({ type: 'reset' });
    },
    leave: () => {
      input.setHere(false);
      setHover(null);
      dispatch({ type: 'reset' });
    },
    openKinds: () => {
      setPreview([]);
      dispatch({ type: 'open_kinds' });
    },
    changeKind: () => dispatch({ type: 'open_kinds', change: true }),
    openList: () => {
      setPreview([]);
      dispatch({ type: 'open_list' });
    },
    closePanel: () => {
      setPreview([]);
      dispatch({ type: 'close_panel' });
    },
    tab: (tab) => dispatch({ type: 'tab', tab }),
    // A stair or lift room is the Roof step's (owner ruling): its tile goes there.
    pickKind: (kind) =>
      OBJECT_KIND_FACTS[kind].inRoofStep === true
        ? input.setHere(false)
        : dispatch({ type: 'pick_kind', kind }),
    stop: () => {
      setHover(null);
      setPreview([]);
      dispatch({ type: 'stop' });
    },
    hoverAt: (sight) => {
      if (sight === null || state.job?.kind !== 'placing') {
        setHover(null);
        return;
      }
      const spot = objectSpotAt(scene, sight);
      setHover(spot === null ? null : { ...spot.at, roof: spot.roof, up: spot.upM });
    },
    tapAt: (sight) => {
      if (!here) return false;
      const doc = present();
      if (doc === null) return true;
      if (state.job?.kind === 'placing' && editable) placeAt(doc, state.job.what, sight);
      else if (state.job?.kind === 'mirror') copies.mirrorAt(sight);
      else {
        setPreview([]);
        dispatch({ type: 'pick', pick: hitOf(shown, sight) });
      }
      return true;
    },
    pick: (id) => {
      setPreview([]);
      dispatch({ type: 'pick', pick: id === null ? null : { kind: 'placed', id } });
    },
    copy: () => {
      const doc = present();
      const object = pickedObject();
      if (doc === null || object === null) return;
      const step = turned(object.width.metres + COPY_GAP_M, 0, object.turnDeg);
      const { found: _key, ...plain } = object;
      const copy = objectReseated(doc, {
        ...plain,
        id: aKey(),
        at: { east: object.at.east + step.east, north: object.at.north + step.north },
      });
      if (commit(objectsAdded(doc, [copy]))) {
        dispatch({ type: 'placed', id: copy.id, kind: objectKindOf(copy.kind) });
      }
    },
    remove: () => {
      const doc = present();
      const pick = state.picked;
      if (doc === null || pick === null) return;
      if (pick.kind === 'found') {
        finds.removeFound();
        return;
      }
      const object = pickedObject();
      if (object === null) return;
      const without = objectsRemoved(doc, [object.id]);
      // A found thing a person removed never comes back when the scan is read again.
      const next = object.found === undefined ? without : objectsSettled(without, [object.found]);
      if (commit(next)) dispatch({ type: 'pick', pick: null });
    },
    openSheet: () => dispatch({ type: 'open_sheet' }),
    slide: (number, metres) => setHeld({ number, metres }),
    keep: () => {
      if (held !== null)
        withPicked((doc, object) => objectSized(doc, object.id, held.number, held.metres));
      setHeld(null);
    },
    set: (number, metres) =>
      withPicked((doc, object) => objectSized(doc, object.id, number, metres)),
    reset: (number) =>
      withPicked((doc, object) => {
        const scan =
          found.kind === 'ready' ? found.value.find((t) => t.key === object.found) : undefined;
        const system = number === 'keepClear' || scan === undefined ? null : derived(scan[number]);
        return objectNumberReset(doc, object.id, number, system);
      }),
    switchTo: (name, on) => withPicked((doc, object) => objectSwitched(doc, object.id, name, on)),
    closeNote: () => {
      setFull(false);
      dispatch({ type: 'found_seen' });
    },
  });

  const note = useMemo(
    () => noteOf({ state, offered, found, full, picked, checkTotal }),
    [state, offered, found, full, picked, checkTotal],
  );
  const { kinds, shadeCuts, sunShare } = useObjectsReads(state, document, scene, input);
  const count = objects.length;
  const previewCount = preview.length;
  const list = useMemo(
    () => objects.map(({ id, kind }) => ({ id, kind: objectKindOf(kind) })),
    [objects],
  );
  const parts = {
    here,
    list,
    count,
    state,
    kinds,
    picked,
    note,
    rows,
    previewCount,
    sunShare,
    moves,
  };
  // The same object while each of its parts is, so the studio's memoised parts stay put.
  // biome-ignore lint/correctness/useExhaustiveDependencies: every part of the screen is a dependency
  const screen = useMemo(() => parts, Object.values(parts));
  const drawn = useMemo(() => ({ shown, shadeCuts }), [shown, shadeCuts]);
  return { screen, drawn };
}
