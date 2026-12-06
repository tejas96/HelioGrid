'use client';
import {
  type Coordinate,
  type FoundObject,
  type GroundPoint,
  type History,
  historyAfter,
  OBJECT_ROWS_START,
  OBJECTS_STEP_START,
  type ObjectRows,
  objectKindOf,
  objectSpotAt,
  objectsOf,
  objectsStepAfter,
  type Roof,
  type RoofScene,
  type SightAt,
  type SiteObject,
  type StudioDocument,
} from '@heliogrid/domain';
import { useEffect, useMemo, useReducer, useState } from 'react';
import { copiesMoves, NO_CUTS, useObjectsReads } from './objects-copies-moves';
import { foundMoves } from './objects-found-moves';
import { handMoves, useDragHeld } from './objects-hand-moves';
import { hitOf } from './objects-hits';
import { kindsMoves } from './objects-kinds-moves';
import { objectGuidesOf, objectLengthsOf } from './objects-lengths';
import {
  type FoundRead,
  type HeldNumber,
  type HoverSpot,
  noteOf,
  offeredOf,
  outlineOfFound,
  pickedOf,
} from './objects-screen-of';
import type { ObjectsDrawn, ObjectsMoves, ObjectsScreen } from './objects-screen-view';
import { shownOf } from './objects-shown';
import { thingMoves } from './objects-thing-moves';
import { measureShownOf, standsOf, viewMoves } from './objects-view-moves';
import { useStableMoves } from './stable-moves';
import type { BuildingReader, BumpReader, GroundReader } from './use-found-objects';

export interface ObjectsInput {
  readonly document: StudioDocument | null;
  readonly latest: { readonly current: History<StudioDocument> | null };
  /** One change of the design; `false` where it was refused (a reader, or the save's size). */
  readonly change: (next: History<StudioDocument>) => boolean;
  readonly editable: boolean;
  /** The Objects step is in hand, and how to change it. */
  readonly here: boolean;
  /**
   * The step in hand shows the things (`stepShows`): the Objects step and every later one. The Roof
   * step draws none and cuts no shade for them; they stay on the design, unseen.
   */
  readonly shows: boolean;
  readonly setHere: (here: boolean) => void;
  /** The 3D model as drawn, at the places on screen. */
  readonly scene: RoofScene;
  readonly shownRoofs: readonly Roof[];
  readonly found: FoundRead;
  /** What the scan shows raised at a point on screen (tap a bump); `null` with no height data. */
  readonly bumpAt: BumpReader | null;
  /** The scan building a sight meets (a neighbour by hand); `null` with no height data. */
  readonly buildingAt: BuildingReader | null;
  /** The scan's ground at a point on screen: where a neighbour's block stands. */
  readonly groundAt: GroundReader;
  /** Into the 3D view: the step opens there. */
  readonly toThreeD: () => void;
  /** Into the Roof step, drawing a roof — from these corners, ready for Close shape, if any. */
  /** `false` when the Roof step could not start drawing (a sheet that would not close). */
  readonly toRoof: (corners: readonly GroundPoint[] | null) => boolean;
  /** The Roof step's open parts close: its sheet, its panels, LiDAR. */
  readonly closeOthers: () => void;
  /** A change was refused for the save's size: the design is full; and that note put away. */
  readonly designFull: boolean;
  readonly closeFull: () => void;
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
  const { document, latest, change, editable, here, scene, shownRoofs, found } = input;
  const [state, dispatch] = useReducer(objectsStepAfter, OBJECTS_STEP_START);
  const [hover, setHover] = useState<HoverSpot | null>(null);
  const { drag, dragNow, setDrag } = useDragHeld();
  const [held, setHeld] = useState<HeldNumber | null>(null);
  const [full, setFull] = useState(false);
  const [rows, setRows] = useState<ObjectRows>(OBJECT_ROWS_START);
  const [preview, setPreview] = useState<readonly SiteObject[]>([]);
  const [checkTotal, setCheckTotal] = useState(0);
  const objects = useMemo(() => (document === null ? NO_THINGS : objectsOf(document)), [document]);
  // A bump a tap named (frame 8) stands with the finds, glass, until it is added or let go: a
  // person's own tap names it even where a find there was removed before.
  const [bump, setBump] = useState<FoundObject | null>(null);
  const offered = useMemo(() => {
    const finds = offeredOf(document, found);
    if (bump === null || finds.some((thing) => thing.key === bump.key)) return finds;
    return objects.some((object) => object.found === bump.key) ? finds : [...finds, bump];
  }, [document, found, bump, objects]);

  // A thing taken away by Undo, or by a roof that went, is no longer picked.
  const pick = state.picked;
  const pickedGone = pick?.kind === 'placed' && !objects.some((object) => object.id === pick.id);
  // The bump goes once something else is picked, or once it is answered.
  const bumpLetGo = bump !== null && (pick?.kind !== 'found' || pick.key !== bump.key);
  useEffect(() => {
    if (bumpLetGo) setBump(null);
  }, [bumpLetGo]);
  // A value held on a slider or a handle belongs to the thing it was held on.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new pick is the reason to let go
  useEffect(() => setHeld(null), [state.picked]);
  useEffect(() => {
    if (!pickedGone) return;
    setDrag(null);
    setPreview([]);
    dispatch({ type: 'pick', pick: null });
  }, [pickedGone, setDrag]);

  const { groundAt } = input;
  const shown = useMemo(
    () =>
      document === null || state.hidden || !input.shows
        ? []
        : shownOf({
            ...{ document, shownRoofs, scene, objects, offered, state },
            ...{ held, hover, preview, drag, groundAt },
          }),
    // biome-ignore format: one line per group of what the drawing reads
    [document, shownRoofs, scene, objects, offered, state, held, hover, preview, drag, groundAt, input.shows],
  );
  const lengths = useMemo(() => objectLengthsOf(shown, scene), [shown, scene]);
  const picked = useMemo(
    () => pickedOf(state.picked, objects, offered, held),
    [state.picked, objects, offered, held],
  );

  /**
   * One change of the design: refused for a reader, past the cap on things, or past the save's size
   * (the studio's change path, `changeOf`).
   */
  const commit = (next: StudioDocument | null): boolean => {
    const now = latest.current;
    if (!editable || now === null) return false;
    setFull(next === null);
    return next !== null && change(historyAfter(now, next));
  };
  const present = () => latest.current?.present ?? null;
  /** A tap with nothing in hand: the thing it meets, else the bump the scan shows there, picked. */
  const pickAt = (sight: SightAt) => {
    setPreview([]);
    const hit = hitOf(shown, sight);
    const named = hit === null && editable ? bumpUnder(sight) : null;
    if (named !== null) setBump(named);
    dispatch({ type: 'pick', pick: named === null ? hit : { kind: 'found', key: named.key } });
  };
  /** The bump the scan shows raised on a roof under a tap; `null` off the roofs or with none. */
  const bumpUnder = (sight: SightAt): FoundObject | null => {
    const spot = input.bumpAt === null ? null : objectSpotAt(scene, sight);
    return spot === null || spot.roof === null
      ? null
      : (input.bumpAt?.(spot.at, spot.roof) ?? null);
  };
  const pickedObject = (): SiteObject | null => {
    const doc = present();
    const pick = state.picked;
    if (doc === null || pick?.kind !== 'placed') return null;
    return objectsOf(doc).find((object) => object.id === pick.id) ?? null;
  };

  const hand = handMoves({
    ...{ present, commit, dispatch, state, here, editable, scene, shownRoofs, shown },
    ...{ hover, setHover, drag: dragNow, setDrag, lengths, buildingAt: input.buildingAt },
  });
  const copies = copiesMoves({
    ...{ present, picked: pickedObject, commit, dispatch, rows, setRows, preview, setPreview },
    ...{ scene, place: input.place },
  });
  const finds = foundMoves({ present, commit, dispatch, state, offered, setCheckTotal });
  const things = thingMoves({
    ...{ present, commit, dispatch, state, picked: pickedObject },
    ...{ removeFound: finds.removeFound, held, setHeld, found, shown, toRoof: input.toRoof },
  });
  const { placeAt, ...handOwn } = hand;
  const { measureAt, ...view } = viewMoves({ dispatch, scene });
  const listMoves = kindsMoves({
    ...{ state, dispatch, toRoof: input.toRoof, keepFoundAs: finds.keepFoundAs },
    clearPreview: () => setPreview([]),
    clearHover: () => setHover(null),
  });
  const moves: ObjectsMoves = useStableMoves({
    ...copies,
    ...finds,
    ...handOwn,
    ...things,
    ...listMoves,
    ...view,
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
    openList: () => {
      setPreview([]);
      dispatch({ type: 'open_list' });
    },
    closePanel: () => {
      setPreview([]);
      dispatch({ type: 'close_panel' });
    },
    stop: () => {
      setHover(null);
      setPreview([]);
      dispatch({ type: 'stop' });
    },
    tapAt: (sight, scale) => {
      if (!here) return false;
      const doc = present();
      if (doc === null) return true;
      if (state.job?.kind === 'measure') measureAt(sight);
      else if (state.job?.kind === 'placing' && editable) placeAt(doc, sight, scale);
      else if (state.job?.kind === 'mirror') copies.mirrorAt(sight);
      else pickAt(sight);
      return true;
    },
    // Go to Roof: a found stair or lift room is drawn there from its outline, ready to add.
    toRoof: () => {
      const pick = state.picked;
      const thing = pick?.kind === 'found' ? offered.find((t) => t.key === pick.key) : undefined;
      input.toRoof(thing === undefined ? null : outlineOfFound(thing));
    },
    pick: (id) => {
      setPreview([]);
      dispatch({ type: 'pick', pick: id === null ? null : { kind: 'placed', id } });
    },
    closeNote: () => {
      setFull(false);
      input.closeFull();
      dispatch({ type: 'found_seen' });
    },
  });

  const note = useMemo(
    () =>
      noteOf({
        ...{ state, offered, found, picked, checkTotal },
        ...{ full: full || input.designFull, bumpKey: bump?.key ?? null },
      }),
    [state, offered, found, full, input.designFull, picked, checkTotal, bump],
  );
  const reads = { ...input, shown, pickedId: picked?.id ?? null };
  const { kinds, shadeCuts: cuts, sunShare } = useObjectsReads(state, document, scene, reads);
  // No shade cut in a step that shows no thing: the Roof step shows the scan's shade as it is.
  const shadeCuts = input.shows ? cuts : NO_CUTS;
  const count = objects.length;
  const previewCount = preview.length;
  const aimed = state.job?.kind === 'placing' && hover !== null;
  const aimedBlockM = aimed ? (hover?.block?.height ?? null) : null;
  const list = useMemo(
    () => objects.map(({ id, kind }) => ({ id, kind: objectKindOf(kind) })),
    [objects],
  );
  const stands = useMemo(() => standsOf(shown), [shown]);
  const parts = {
    here,
    list,
    count,
    state,
    kinds,
    picked,
    stands,
    note,
    rows,
    previewCount,
    aimed,
    aimedBlockM,
    sunShare,
    moves,
  };
  // The same object while each of its parts is, so the studio's memoised parts stay put.
  // biome-ignore lint/correctness/useExhaustiveDependencies: every part of the screen is a dependency
  const screen = useMemo(() => parts, Object.values(parts));
  const inHand = drag ?? (state.job?.kind === 'placing' ? hover : null);
  const guides = useMemo(() => objectGuidesOf(inHand), [inHand]);
  const measure = useMemo(() => measureShownOf(state), [state]);
  const drawn = useMemo(
    () => ({ shown, shadeCuts, lengths, guides, measure }),
    [shown, shadeCuts, lengths, guides, measure],
  );
  return { screen, drawn };
}
