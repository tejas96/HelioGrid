import type { FaceEdgeKind } from './roof-scene';
import type { SteelSize } from './steel';
import {
  placeOn,
  type SteelNote,
  type SteelPieces,
  type SteelSpotKind,
  type SteelTable,
} from './steel-maker';
import { jointClamp } from './steel-maker-bars';
import type { P2, SteelBand, SteelRowAsk } from './steel-maker-input';
import type { RoofSide, SideGrid } from './steel-maker-roof-site';

/**
 * One stretch of a table lying on a sloped roof (`T-M05-005`), as its rails and short rails read it:
 * the roof's foot, the side's grids, the spacing, and where its clamps hold the panels — two a tier
 * along the row for upright panels, at a quarter of each panel up the tilt for sideways ones.
 */

/** What holds a rail to the roof: the part, the lines it stands on, the fixings each one takes. */
export interface RoofFoot {
  readonly spot: SteelSpotKind;
  /** Rafters or seams the supports stand on, along the eave; purlins up the slope; or anywhere. */
  readonly grid: 'rafters' | 'seams' | 'purlins' | null;
  readonly screws: number;
}

/** One stretch of a table with its panels, and everything its rails read. */
export interface RoofRun {
  readonly pieces: SteelPieces;
  readonly ask: SteelRowAsk;
  readonly table: SteelTable;
  readonly side: RoofSide;
  readonly band: SteelBand;
  readonly x0: number;
  readonly x1: number;
  readonly rail: SteelSize;
  readonly spacing: { readonly every: number; readonly edge: number | null };
  readonly footM: number;
  readonly barM: number;
  readonly foot: RoofFoot;
  /** The side's grid of the foot, where a person gave it: rafters or seams along, purlins up. */
  readonly grid: SideGrid | null;
  /** Ribs to snap a rail's foot to the crest, where a person gave them. */
  readonly ribs: SideGrid | null;
  /** The side's outline seen from above, and what each of its edges is: no bar crosses a ridge, valley or hip. */
  readonly face: { readonly ring: readonly P2[]; readonly edges: readonly FaceEdgeKind[] } | null;
  readonly notes: SteelNote[];
}

const pitchOf = (band: SteelBand) => band.size.alongM + band.gapM;
export const deepOf = (band: SteelBand) => band.tiers * (band.size.upM + band.gapM) - band.gapM;

/** The places of a band's clamp lines up the table: two a tier, a quarter of the panel in. */
export function clampLines(run: RoofRun): number[] {
  const { band } = run;
  const share = run.ask.frame.clampShare.share;
  return Array.from({ length: band.tiers }, (_, k) => {
    const low = band.s + k * (band.size.upM + band.gapM);
    return [low + band.size.upM * share, low + band.size.upM * (1 - share)];
  }).flat();
}

/** A sideways band's rails up the tilt: at a quarter of each panel in from both its ends. */
export function quarterPoints(run: RoofRun): number[] {
  const { band } = run;
  const share = run.ask.frame.clampShare.share;
  const out: number[] = [];
  for (let p = 0; p < band.across; p++) {
    const left = band.x + p * pitchOf(band);
    if (left + band.size.alongM < run.x0 - 1e-6 || left > run.x1 + 1e-6) continue;
    let any = false;
    for (let k = 0; k < band.tiers; k++) any ||= band.filled.has(k * band.across + p);
    if (any) out.push(left + band.size.alongM * share, left + band.size.alongM * (1 - share));
  }
  return out;
}

/** The clamps along a rail at `s`, at each joint between panels of the tier it holds. */
export function clampsAlong(run: RoofRun, s: number) {
  const { band, table, pieces } = run;
  const tier = Math.min(band.tiers - 1, Math.floor((s - band.s) / (band.size.upM + band.gapM)));
  const filled = (p: number) =>
    p >= 0 && p < band.across && band.filled.has(tier * band.across + p);
  for (let j = 0; j <= band.across; j++) {
    const x = band.x + j * pitchOf(band);
    if (x < run.x0 - pitchOf(band) || x > run.x1 + pitchOf(band)) continue;
    const at = (offset: number) => placeOn(table, x + offset, s, 0);
    jointClamp(pieces, { l: filled(j - 1), r: filled(j), gap: band.gapM }, at, table.n, table.a);
  }
}

/** The clamps up a rail at `x`, at each joint between the tiers of its panel. */
export function clampsUp(run: RoofRun, x: number) {
  const { band, table, pieces } = run;
  const p = Math.floor((x - band.x) / pitchOf(band));
  const pd = band.size.upM + band.gapM;
  const filled = (k: number) => k >= 0 && k < band.tiers && band.filled.has(k * band.across + p);
  for (let k = 0; k <= band.tiers; k++) {
    const at = (offset: number) => placeOn(table, x, band.s + k * pd + offset, 0);
    jointClamp(pieces, { l: filled(k - 1), r: filled(k), gap: band.gapM }, at, table.n, table.u);
  }
}

/** Where a clamp stands from the joint's far side: in the gap between two panels, else at the one's edge. */
export const clampIn = (l: boolean, r: boolean, gap: number): number =>
  l && r ? gap / 2 : l ? gap : 0;
