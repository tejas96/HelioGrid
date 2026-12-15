import type { StudioDocument } from './document';
import type { SteelPergola, SteelWalk, StudioSteel } from './steel';

/**
 * The design without what its steel keeps for a row, a roof or a frame that is gone (`T-M05-005`,
 * §5): a save never refuses one, a reader draws none, and the next change drops it here. A row's steel
 * goes with its panel row or its frame; a floor and a walkway with their roof; a pergola keeps the
 * rows that stand, and goes with the last of them. A walkway forgets a join to one that is gone, and
 * a lifeline that is gone. The frames stay: they are the person's choice. The very same design when
 * there is nothing to drop.
 */
export function steelTidied(document: StudioDocument): StudioDocument {
  const { steel } = document;
  if (steel === undefined) return document;
  const roofs = new Set(document.roofs.map((roof) => roof.id));
  const rows = new Set((document.panels?.rows ?? []).map((row) => row.id));
  const frames = new Set<string>(steel.frames.map((frame) => frame.id));
  const lifelines = new Set((document.panels?.safety.lines ?? []).map((line) => line.id));
  let changed = false;
  const only = <Item>(items: readonly Item[], stands: (item: Item) => boolean): readonly Item[] => {
    const left = items.filter(stands);
    if (left.length !== items.length) changed = true;
    return left;
  };
  const walks = only(steel.walks, (walk) => roofs.has(walk.on));
  const walkIds = new Set<string>(walks.map((walk) => walk.id));
  const walkTidied = (walk: SteelWalk): SteelWalk => {
    const { joins, restraint, ...rest } = walk;
    const kept = joins === undefined ? undefined : only(joins, (join) => walkIds.has(join.walk));
    const tied = restraint !== undefined && lifelines.has(restraint);
    if (restraint !== undefined && !tied) changed = true;
    return {
      ...rest,
      ...(kept === undefined ? {} : { joins: kept }),
      ...(tied ? { restraint } : {}),
    };
  };
  const pergolaTidied = (pergola: SteelPergola): SteelPergola => ({
    ...pergola,
    rows: only(pergola.rows, (row) => rows.has(row)),
  });
  const kept: StudioSteel = {
    ...steel,
    rows: only(steel.rows, (row) => rows.has(row.row) && frames.has(row.frame)),
    floors: only(steel.floors, (floor) => roofs.has(floor.on)),
    walks: walks.map(walkTidied),
    ...(steel.pergolas === undefined
      ? {}
      : {
          pergolas: only(steel.pergolas.map(pergolaTidied), (pergola) => pergola.rows.length > 0),
        }),
  };
  return changed ? { ...document, steel: kept } : document;
}
