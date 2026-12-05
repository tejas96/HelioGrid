import {
  type GroundPoint,
  mirroredOf,
  type ObjectRows,
  type ObjectsStepEvent,
  type ObjectsStepState,
  objectKeepClearOf,
  objectKindsOn,
  objectMoved,
  objectReseated,
  objectRowsKept,
  objectSpanOf,
  objectSpotAt,
  objectsAdded,
  objectWithRows,
  type Roof,
  type RoofScene,
  type SightAt,
  type SiteObject,
  type StudioDocument,
} from '@heliogrid/domain';
import { bestSpotOf, objectShadeOf, sunTakenMostOf } from '@heliogrid/domain/studio-kernel';
import { useDeferredValue, useMemo } from 'react';
import { aKey } from '../client/creation-key';
import type { ObjectShadeCut } from './site-layer';

/**
 * Rows, Mirror and Best spot (`T-M05-003`, chunk 5): each shows its glass copies first; one act
 * places them, one Undo takes them back.
 */
export interface CopiesContext {
  readonly present: () => StudioDocument | null;
  readonly picked: () => SiteObject | null;
  readonly commit: (next: StudioDocument | null) => boolean;
  readonly dispatch: (event: ObjectsStepEvent) => void;
  readonly rows: ObjectRows;
  readonly setRows: (rows: ObjectRows) => void;
  readonly preview: readonly SiteObject[];
  readonly setPreview: (preview: readonly SiteObject[]) => void;
  readonly scene: RoofScene;
  readonly place: { readonly latitude: number; readonly longitude: number } | null;
}

/** The thing as Rows would keep it now, as glass (`objectWithRows`). */
export function rowsPreview(object: SiteObject, rows: ObjectRows): SiteObject[] {
  return [{ ...objectWithRows(object, rows), id: 'ghost:rows' }];
}

export function copiesMoves(context: CopiesContext) {
  const { present, picked, commit, dispatch, setPreview } = context;
  const roofOf = (object: SiteObject): readonly GroundPoint[] | null =>
    present()?.roofs.find((roof) => roof.id === object.on)?.corners ?? null;
  return {
    openRows: () => {
      const object = picked();
      if (object === null) return;
      // A row opens on its own numbers; a thing alone on the last ones used.
      const rows = object.rows ?? context.rows;
      context.setRows(rows);
      dispatch({ type: 'open_rows' });
      setPreview(rowsPreview(object, rows));
    },
    setRows: (rows: ObjectRows) => {
      const object = picked();
      context.setRows(rows);
      if (object !== null) setPreview(rowsPreview(object, rows));
    },
    /** Rows kept on the thing: one thing, so many as one, one Undo step. */
    placeRows: () => {
      const doc = present();
      const object = picked();
      if (doc === null || object === null) return;
      if (commit(objectRowsKept(doc, object.id, context.rows))) {
        setPreview([]);
        dispatch({ type: 'close_panel' });
      }
    },
    mirror: () => {
      setPreview([]);
      dispatch({ type: 'start', job: 'mirror' });
    },
    /** While Mirror waits: a tap on a roof side or the middle line shows the glass copy. */
    mirrorAt: (sight: SightAt) => {
      const object = picked();
      const corners = object === null ? null : roofOf(object);
      const spot = objectSpotAt(context.scene, sight);
      if (object === null || corners === null || spot === null) return;
      setPreview([mirroredOf(object, corners, spot.at, 'ghost:mirror')]);
    },
    bestSpot: () => {
      const object = picked();
      const corners = object === null ? null : roofOf(object);
      if (object === null || corners === null || context.place === null) return;
      dispatch({ type: 'start', job: 'best' });
      // A row moves whole: its spot is worked for the whole of it.
      const span = objectSpanOf(
        { width: object.width.metres, depth: object.depth.metres },
        object.rows,
      );
      const best = bestSpotOf({
        at: object.at,
        halfWidth: span.width / 2,
        halfDepth: span.depth / 2,
        heightM: object.height.metres,
        keepClearM: objectKeepClearOf(object),
        roof: corners,
        place: context.place,
        year: new Date().getUTCFullYear(),
      });
      setPreview(best === null ? [] : [{ ...object, id: 'ghost:best', at: best }]);
    },
    /** The glass copies of Mirror or Best spot become real: one Undo step. */
    placePreview: () => {
      const doc = present();
      const object = picked();
      const [first] = context.preview;
      if (doc === null || object === null || first === undefined) return;
      const next =
        first.id === 'ghost:best'
          ? objectMoved(doc, object.id, { at: first.at, on: object.on ?? null })
          : objectsAdded(doc, [objectReseated(doc, { ...first, id: aKey() })]);
      if (commit(next)) {
        setPreview([]);
        dispatch({ type: 'stop' });
      }
    },
  };
}

/** A thing as the scene shows it: where it stands, its size, its foot above the datum, its roof. */
interface ThingStanding {
  readonly id: string;
  readonly at: GroundPoint;
  readonly width: number;
  readonly depth: number;
  readonly height: number;
  readonly footM: number;
  readonly roof: number | null;
}

/**
 * The most of one roof's yearly sun the picked thing takes, wherever it stands — on a roof, on the
 * ground beside one, found by the scan (frames 14, 15). Worked out behind the frames a drag or a
 * slide draws (`useDeferredValue`), so the thing in hand never waits for the year's sun.
 */
export function useSunTaken(
  pickedId: string | null,
  shown: readonly ThingStanding[],
  roofs: { readonly shown: readonly Roof[]; readonly levels: RoofScene['levels'] },
  place: { readonly latitude: number; readonly longitude: number } | null,
): number | null {
  const thing = pickedId === null ? undefined : shown.find((each) => each.id === pickedId);
  const found = thing !== undefined;
  const east = thing?.at.east ?? 0;
  const north = thing?.at.north ?? 0;
  const width = thing?.width ?? 0;
  const depth = thing?.depth ?? 0;
  const footM = thing?.footM ?? 0;
  const heightM = thing?.height ?? 0;
  const on = thing?.roof ?? null;
  const id = found ? pickedId : null;
  const standing = useMemo(
    () => (id === null ? null : { id, at: { east, north }, width, depth, footM, heightM, on }),
    [id, east, north, width, depth, footM, heightM, on],
  );
  const later = useDeferredValue(standing);
  const { shown: drawn, levels } = roofs;
  const share = useMemo(() => {
    if (later === null || place === null) return null;
    const { id: _, width: w, depth: d, ...rest } = later;
    return sunTakenMostOf({
      ...rest,
      ...{ halfWidth: w / 2, halfDepth: d / 2, roofs: drawn, levels, place },
      year: new Date().getUTCFullYear(),
    });
  }, [later, drawn, levels, place]);
  // Only the thing picked now: a share still worked for the one before is never shown on it.
  return standing === null || later?.id !== standing.id ? null : share;
}

/** No cut: one list for every render. */
const NO_CUTS: readonly ObjectShadeCut[] = [];

/** What the step reads off the design each change: the + list's kinds, the shade cuts, the Sun label. */
export function useObjectsReads(
  state: ObjectsStepState,
  document: StudioDocument | null,
  scene: RoofScene,
  input: {
    readonly sunOpen: boolean;
    readonly place: { readonly latitude: number; readonly longitude: number } | null;
    readonly shownRoofs: readonly Roof[];
    /** The things as the scene shows them, and the picked one's id. */
    readonly shown: readonly ThingStanding[];
    readonly pickedId: string | null;
  },
) {
  const kinds = useMemo(() => {
    const inTab = objectKindsOn(state.tab);
    const recent = state.recent.filter((kind) => inTab.includes(kind));
    return [...recent, ...inTab.filter((kind) => !recent.includes(kind))];
  }, [state.tab, state.recent]);
  const objects = document?.objects;
  const shadeCuts = useMemo(
    () =>
      document === null || (objects?.length ?? 0) === 0
        ? NO_CUTS
        : objectShadeOf(document, scene).cuts,
    [document, objects, scene],
  );
  const roofs = useMemo(
    () => ({ shown: input.shownRoofs, levels: scene.levels }),
    [input.shownRoofs, scene.levels],
  );
  const sunShare = useSunTaken(
    input.sunOpen ? input.pickedId : null,
    input.shown,
    roofs,
    input.place,
  );
  return { kinds, shadeCuts, sunShare };
}
