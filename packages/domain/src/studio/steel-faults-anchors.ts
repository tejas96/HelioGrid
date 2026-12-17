import { MM_PER_M } from '../format/measurement';
import { distanceToSegment } from './roof-shape';
import type { SteelFault } from './steel-faults-kinds';
import {
  footAt,
  pointOf,
  type SteelMade,
  type SteelRowMade,
  spotFootKey,
  spotKindOf,
} from './steel-maker';
import { groundRing, type SteelMakerSite, type SteelRowAsk } from './steel-maker-input';

/**
 * Where the checker finds a bolted foot's anchors against its slab (`T-M05-005`, plan §7.4 and §7.5):
 * reaching past the pack's share of the slab's thickness a person gave, or nearer the slab's edge than
 * the anchor's edge distance. Its own reading of the parts and the roof, not the maker's.
 */

/** How far a point stands from a roof's outline, m. */
function toOutline(ring: ReturnType<typeof groundRing>, east: number, north: number): number {
  let best = Number.POSITIVE_INFINITY;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length] ?? a;
    best = Math.min(best, distanceToSegment({ east, north }, a, b));
  });
  return best;
}

/** The slab a table stands on: its thickness as a person gave it, mm; `undefined`: not given. */
const slabOf = (site: SteelMakerSite, ask: SteelRowAsk): number | undefined => {
  const floors = site.roofs[ask.roof]?.floors ?? [];
  return (floors.find((one) => one.side === undefined) ?? floors[0])?.slabMm?.value;
};

/** A table's bolted feet, by their place (`line|end`), each with its anchors' depth, mm. */
function boltedOf(made: SteelMade, row: SteelRowMade): Map<string, number> {
  const { spots } = made;
  const bolted = new Map<string, number>();
  for (let i = row.spots[0]; i < row.spots[1]; i++) {
    if (spotKindOf(spots.kind[i] as number) !== 'plate') continue;
    const foot = footAt(made, spotFootKey(spots, i));
    if (foot?.kind === 'bolt') bolted.set(`${spots.line[i]}|${spots.end[i]}`, foot.anchorMm);
  }
  return bolted;
}

/** The nearest anchor of each bolted foot to the roof's outline, where nearer than `leastMm`. */
function nearEdge(
  made: SteelMade,
  row: SteelRowMade,
  bolted: ReadonlyMap<string, number>,
  { ring, leastMm }: { readonly ring: ReturnType<typeof groundRing>; readonly leastMm: number },
): Map<string, number> {
  const { spots } = made;
  const near = new Map<string, number>();
  for (let i = row.spots[0]; i < row.spots[1]; i++) {
    const key = `${spots.line[i]}|${spots.end[i]}`;
    if (spotKindOf(spots.kind[i] as number) !== 'anchor' || !bolted.has(key)) continue;
    const [e, n] = pointOf(spots.at, i);
    const mm = toOutline(ring, e, n) * MM_PER_M;
    if (mm < leastMm) near.set(key, Math.min(near.get(key) ?? mm, mm));
  }
  return near;
}

/** A table's bolted feet: anchors deeper than the slab's share (once a table), or near its edge (each foot). */
export function anchorFaults(
  made: SteelMade,
  site: SteelMakerSite,
  row: SteelRowMade,
  ask: SteelRowAsk,
  out: SteelFault[],
) {
  const roof = site.roofs[ask.roof];
  const bolted = boltedOf(made, row);
  if (roof === undefined || bolted.size === 0) return;
  const slab = slabOf(site, ask);
  const mostMm = slab === undefined ? null : Math.round(slab * site.slabDepthShare);
  const deepest = Math.max(...bolted.values());
  if (mostMm !== null && deepest > mostMm)
    out.push({ kind: 'anchor_deep', row: row.index, mm: deepest, mostMm });
  const leastMm = site.fixingSizes.anchorEdgeMm;
  const near = nearEdge(made, row, bolted, { ring: groundRing(roof.ring), leastMm });
  for (const [key, mm] of near) {
    const [line, end] = key.split('|').map(Number);
    out.push({
      kind: 'anchor_edge',
      ...{ row: row.index, line: line ?? 0, end: end ?? 0 },
      ...{ mm: Math.round(mm), leastMm },
    });
  }
}
