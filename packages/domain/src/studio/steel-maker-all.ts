import {
  OVERHEAD_BARS,
  pointOf,
  type SteelMade,
  type SteelPieces,
  type SteelRowMade,
} from './steel-maker';
import { blocksJoined, type RowFall } from './steel-maker-blocks';
import { frameSteel, type TableMade } from './steel-maker-frame';
import { floorAt, type SteelRowAsk, type SteelSite } from './steel-maker-input';
import { lowSteel } from './steel-maker-low';
import { steelPiecesOf } from './steel-maker-pieces';

/**
 * The steel of every table asked (`T-M05-005`, §7), each by the maker of its hold: a tilted frame on
 * legs, a low frame held by weight, or a sloped roof's own frame. Blocks that would touch join last,
 * across rows, and each table learns the lowest steel over its floor (the free height under a
 * walk-under frame, knees counted).
 */

/** A table no maker of this build makes. */
const NOT_MADE: TableMade = {
  lines: [],
  ids: [],
  spans: [],
  legs: 0,
  notes: [{ kind: 'not_made' }],
};

/** The maker of a table, by how its row is held. A sloped roof's frame (`flat_on`) joins here. */
function tableSteel(pieces: SteelPieces, site: SteelSite, ask: SteelRowAsk): TableMade {
  switch (ask.hold) {
    case 'blocks':
    case 'bolted':
    case 'walk_under':
      return frameSteel(pieces, site, ask);
    case 'weights':
      return lowSteel(pieces, site, ask);
    default:
      return NOT_MADE;
  }
}

/** The lowest steel over the floor under it, of one table's bars. */
function lowestOf(made: SteelMade, site: SteelSite, ask: SteelRowAsk, row: SteelRowMade) {
  const { bars } = made;
  const deck = ask.sides[0]?.table.deck;
  if (deck === undefined) return null;
  let lowest: number | null = null;
  for (let i = row.bars[0]; i < row.bars[1]; i++) {
    if (!OVERHEAD_BARS.has(bars.kind[i] as number)) continue;
    for (const p of [pointOf(bars.from, i), pointOf(bars.to, i)]) {
      const over = p[2] - floorAt(site.roofs[ask.roof], deck, p[0], p[1]);
      if (lowest === null || over < lowest) lowest = over;
    }
  }
  return lowest;
}

/** How each table's floor falls, for the blocks that would join. */
function fallsOf(site: SteelSite, asks: readonly SteelRowAsk[]) {
  const byIndex = new Map(asks.map((ask) => [ask.index, ask]));
  return (index: number): RowFall => {
    const ask = byIndex.get(index);
    const fall = ask === undefined ? null : site.roofs[ask.roof]?.fall;
    if (!fall) return 'level';
    return fall.down ?? 'drains';
  };
}

/** Every table's steel, in the order asked: the rows in sight first, where the asker put them first. */
export function steelMadeOf(site: SteelSite, asks: readonly SteelRowAsk[]): SteelMade {
  const pieces = steelPiecesOf();
  const rows: SteelRowMade[] = [];
  for (const ask of asks) {
    pieces.row(ask.index);
    const start = pieces.counts();
    const table = tableSteel(pieces, site, ask);
    const end = pieces.counts();
    rows.push({
      rows: ask.rows,
      index: ask.index,
      frame: ask.frame.id,
      bars: [start.bars, end.bars],
      spots: [start.spots, end.spots],
      lines: table.lines,
      ids: table.ids,
      spans: table.spans,
      legs: table.legs,
      lowestM: null,
      notes: table.notes,
    });
  }
  const made = blocksJoined(pieces.made(rows), fallsOf(site, asks));
  return {
    ...made,
    rows: made.rows.map((row, k) => {
      const ask = asks[k];
      return ask === undefined ? row : { ...row, lowestM: lowestOf(made, site, ask, row) };
    }),
  };
}
