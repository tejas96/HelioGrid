import {
  type GroundPoint,
  mirroredOf,
  type ObjectPick,
  type ObjectRows,
  type ObjectsStepEvent,
  type ObjectsStepState,
  objectKeepClearOf,
  objectKindsOn,
  objectMoved,
  objectReseated,
  objectSpotAt,
  objectsAdded,
  objectsOf,
  type RoofScene,
  rowsCount,
  rowsOf,
  type SightAt,
  type SiteObject,
  type StudioDocument,
} from '@heliogrid/domain';
import { bestSpotOf, objectShadeOf, sunTakenOf } from '@heliogrid/domain/studio-kernel';
import { useMemo } from 'react';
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

/** The copies rows would make now, as glass. */
export function rowsPreview(object: SiteObject, rows: ObjectRows): SiteObject[] {
  return rowsOf(
    object,
    rows,
    Array.from({ length: rowsCount(rows) }, (_, i) => `ghost:${i}`),
  );
}

export function copiesMoves(context: CopiesContext) {
  const { present, picked, commit, dispatch, setPreview } = context;
  const roofOf = (object: SiteObject): readonly GroundPoint[] | null =>
    present()?.roofs.find((roof) => roof.id === object.on)?.corners ?? null;
  return {
    openRows: () => {
      const object = picked();
      if (object === null) return;
      dispatch({ type: 'open_rows' });
      setPreview(rowsPreview(object, context.rows));
    },
    setRows: (rows: ObjectRows) => {
      const object = picked();
      context.setRows(rows);
      if (object !== null) setPreview(rowsPreview(object, rows));
    },
    placeRows: () => {
      const doc = present();
      const object = picked();
      if (doc === null || object === null) return;
      const ids = Array.from({ length: rowsCount(context.rows) }, () => aKey());
      const copies = rowsOf(object, context.rows, ids).map((copy) => objectReseated(doc, copy));
      if (commit(objectsAdded(doc, copies))) {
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
      const best = bestSpotOf({
        at: object.at,
        halfWidth: object.width.metres / 2,
        halfDepth: object.depth.metres / 2,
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

/** The share of its roof's yearly sun the picked thing takes, worked out once per change. */
export function useSunTaken(
  pick: ObjectPick | null,
  document: StudioDocument | null,
  place: { readonly latitude: number; readonly longitude: number } | null,
): number | null {
  return useMemo(() => {
    if (pick?.kind !== 'placed' || document === null || place === null) return null;
    const object = objectsOf(document).find((thing) => thing.id === pick.id);
    const roof = document.roofs.find((each) => each.id === object?.on);
    if (object === undefined || roof === undefined) return null;
    return sunTakenOf({
      at: object.at,
      halfWidth: object.width.metres / 2,
      halfDepth: object.depth.metres / 2,
      heightM: object.height.metres,
      keepClearM: 0,
      roof: roof.corners,
      place,
      year: new Date().getUTCFullYear(),
    });
  }, [pick, document, place]);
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
  const sunShare = useSunTaken(input.sunOpen ? state.picked : null, document, input.place);
  return { kinds, shadeCuts, sunShare };
}
