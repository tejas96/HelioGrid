import type { StudioDocument } from './document';
import { tidying } from './panels-ride';
import { STEEL_ROWS_READ_MAX, type SteelPergola, type SteelWalk, type StudioSteel } from './steel';

type Tidying = Pick<ReturnType<typeof tidying>, 'only' | 'drop'>;

/** A walkway without its joins to walkways that are gone, and without a lifeline or wire that is gone. */
function walkKept(
  walk: SteelWalk,
  walkIds: ReadonlySet<string>,
  lifelines: ReadonlySet<string>,
  { only, drop }: Tidying,
): SteelWalk {
  const { joins, restraint, wires, ...rest } = walk;
  const kept = joins === undefined ? undefined : only(joins, (join) => walkIds.has(join.walk));
  const tied = restraint !== undefined && lifelines.has(restraint);
  if (restraint !== undefined && !tied) drop();
  // A lifeline that is gone takes its wires' ids with it; one wire gone leaves the others.
  const strung = !tied || wires === undefined ? [] : only(wires, (wire) => lifelines.has(wire));
  if (!tied && wires !== undefined) drop();
  return {
    ...rest,
    ...(kept === undefined ? {} : { joins: kept }),
    ...(tied ? { restraint } : {}),
    ...(strung.length > 0 ? { wires: strung } : {}),
  };
}

/**
 * The design without what its steel keeps for a row, a roof or a frame that is gone (`T-M05-005`): a
 * save never refuses one, a reader draws none, and the next change drops it here. A row's steel goes
 * with its frame, and with its panel row unless a hand changed it: that one stays, kept and not
 * drawn, until the Structure step names it ("Row 4 is gone with its panels") and drops it. Rows kept
 * so never take the steel past the most rows a reader takes: past it, the later of them go. A floor
 * and a walkway go with their roof; a pergola keeps the rows that stand, and goes with the last of
 * them. A walkway forgets a join to one that is gone, and a lifeline or a wire that is gone. The frames stay:
 * they are the person's choice. The very same design when there is nothing to drop.
 */
export function steelTidied(document: StudioDocument): StudioDocument {
  const { steel } = document;
  if (steel === undefined) return document;
  const roofs = new Set(document.roofs.map((roof) => roof.id));
  const rows = new Set((document.panels?.rows ?? []).map((row) => row.id));
  const frames = new Set<string>(steel.frames.map((frame) => frame.id));
  const lifelines = new Set((document.panels?.safety.lines ?? []).map((line) => line.id));
  const { only, drop, dropped } = tidying();
  const walks = only(steel.walks, (walk) => roofs.has(walk.on));
  const walkIds = new Set<string>(walks.map((walk) => walk.id));
  const walkTidied = (walk: SteelWalk) => walkKept(walk, walkIds, lifelines, { only, drop });
  const pergolaTidied = (pergola: SteelPergola): SteelPergola => ({
    ...pergola,
    rows: only(pergola.rows, (row) => rows.has(row)),
  });
  const framed = only(steel.rows, (row) => frames.has(row.frame));
  const standing = framed.filter((row) => rows.has(row.row)).length;
  let room = STEEL_ROWS_READ_MAX - standing;
  const steelRows = only(framed, (row) => {
    if (rows.has(row.row)) return true;
    if (row.hand === undefined || room <= 0) return false;
    room -= 1;
    return true;
  });
  const kept: StudioSteel = {
    ...steel,
    rows: steelRows,
    floors: only(steel.floors, (floor) => roofs.has(floor.on)),
    walks: walks.map(walkTidied),
    ...(steel.pergolas === undefined
      ? {}
      : {
          pergolas: only(steel.pergolas.map(pergolaTidied), (pergola) => pergola.rows.length > 0),
        }),
  };
  return dropped() ? { ...document, steel: kept } : document;
}
