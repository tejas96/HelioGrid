import {
  type GroundBox,
  type ModelPoint,
  type ObjectKind,
  objectKindOf,
  objectsOf,
  type StudioDocument,
} from '@heliogrid/domain';
import type { SteelAnswer, SteelClash } from '@heliogrid/domain/studio-kernel';
import { legsOf } from './steel-legs-of';
import type { FeetThing, SteelThingsView } from './steel-roofs-view';

/**
 * The legs of the design's own steel that met a thing on the floor (`T-M05-005`, `E01`, `E02`): the
 * lines moved off one, and the legs with no free place — counted leg by leg, the thing the first stands
 * on named by its kind, and where the camera looks and the thing's name stands.
 */

/** What a leg met, in the words a line says. */
const THING: Readonly<Record<SteelClash, FeetThing>> = {
  thing: 'thing',
  opening: 'opening',
  edge: 'edge',
  drain: 'drain',
  joint: 'joint',
  house_end: 'edge',
  keep_free: 'free',
  safety: 'safety',
  walk: 'walk',
};

/** The ground the camera frames round a leg and what it stands on: a few metres each way. */
const AROUND_M = 2.5;

type Stuck = Extract<SteelAnswer['made']['rows'][number]['notes'][number], { kind: 'stuck' }>;
type Table = SteelAnswer['made']['rows'][number];

/** The box round a point, grown to hold a thing's own footprint. */
function boxAround(at: ModelPoint, reachM: number): GroundBox {
  const r = Math.max(AROUND_M, reachM);
  return { west: at.east - r, east: at.east + r, south: at.north - r, north: at.north + r };
}

/** Where the first stuck leg looks: over the thing it stands on, by its top; else at the leg's foot. */
function lookOf(
  answer: SteelAnswer,
  table: Table,
  note: Stuck,
  document: StudioDocument | null,
): { look: NonNullable<SteelThingsView['stuck']>['look']; named: ObjectKind | null } {
  const leg = legsOf(answer.made, table).find(
    (one) => one.line === note.line && one.end === note.end,
  );
  const thing =
    note.thing === undefined || document === null
      ? undefined
      : objectsOf(document).find((one) => one.id === note.thing);
  const named = thing === undefined ? null : objectKindOf(thing.kind);
  if (leg === undefined) return { look: null, named };
  const [east, north, up] = leg.floor;
  if (thing === undefined) {
    const at = { east, north, up };
    return { look: { at, box: boxAround(at, 0), upM: up }, named };
  }
  const at = { ...thing.at, up: up + thing.height.metres };
  const reach = Math.max(thing.width.metres, thing.depth.metres);
  const box = boxAround(at, reach);
  // The leg itself stays in the frame beside the thing.
  const held = {
    west: Math.min(box.west, east - 1),
    east: Math.max(box.east, east + 1),
    south: Math.min(box.south, north - 1),
    north: Math.max(box.north, north + 1),
  };
  return { look: { at, box: held, upM: up }, named };
}

/** The legs of the design's own steel that met a thing: moved off it, or with no free place. */
export function steelFeetOf(
  answer: SteelAnswer | null,
  document: StudioDocument | null,
): SteelThingsView | null {
  const tables = answer?.made.rows ?? [];
  const notes = tables.flatMap((table) => table.notes.map((note) => ({ table, note })));
  const moved = notes.flatMap(({ note }) => (note.kind === 'moved' ? [note] : []));
  const stuck = notes.flatMap(({ table, note }) =>
    note.kind === 'stuck'
      ? [{ table, note, beam: note.line > 0 && note.line + 1 < table.lines.length }]
      : [],
  );
  const [firstMoved] = moved;
  const [firstStuck] = stuck;
  if (answer === null || (firstMoved === undefined && firstStuck === undefined)) return null;
  const sameAsFirst = (note: Stuck) =>
    firstStuck !== undefined &&
    THING[note.why] === THING[firstStuck.note.why] &&
    note.thing === firstStuck.note.thing;
  return {
    moved:
      firstMoved === undefined
        ? null
        : { lines: moved.length, thing: THING[firstMoved.why], byM: Math.abs(firstMoved.by) },
    stuck:
      firstStuck === undefined
        ? null
        : {
            legs: stuck.reduce((sum, { note }) => sum + note.legs, 0),
            thing: THING[firstStuck.note.why],
            others: stuck.some(({ note }) => !sameAsFirst(note)),
            beam: firstStuck.beam,
            ...lookOf(answer, firstStuck.table, firstStuck.note, document),
          },
  };
}
