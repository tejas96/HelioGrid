import { placeOn, sizeH, type V3 } from './steel-maker';
import { jointClamp } from './steel-maker-bars';
import { clampIn, clampLines, quarterPoints, type RoofRun } from './steel-maker-roof-run';
import { gridOnPath, onRoof, pathAlong } from './steel-maker-roof-site';
import { isSideways } from './steel-maker-run';

/**
 * Short rails (`T-M05-005`): one under each clamp place, always across the ribs — along the row,
 * for upright and sideways panels alike — reaching over two ribs and screwed to each. Where the ribs
 * are known each short rail is centred between the two nearest its place; where not, the paper says to
 * slide each to the nearest crest. A curved roof takes short rails only, so no bar is bent, each on two
 * crest brackets into its purlins.
 */

/** The short rail's length and its screws: the pack's sheet rail (300 mm, 4), until the frame copies it. */
const SHORT_RAIL_M = 0.3;
const SHORT_SCREWS = 4;
/** A short rail passes each rib it is screwed to by this much. */
const RIB_PAST_M = 0.05;

/** Where a short rail at a place stands along the row, how long it is, and the two places it is screwed. */
function placed(run: RoofRun, x: number, s: number) {
  if (run.ribs === null)
    return { mid: x, long: SHORT_RAIL_M, at: [x - SHORT_RAIL_M / 3, x + SHORT_RAIL_M / 3] };
  const near = gridOnPath(run.side, run.ribs, pathAlong(run.table, s, 0), run.side.along, [
    x - 2 * run.ribs.every - 1,
    x + 2 * run.ribs.every + 1,
  ]);
  let best: readonly [number, number] | null = null;
  for (let i = 0; i + 1 < near.length; i++) {
    const pair = [near[i] as number, near[i + 1] as number] as const;
    if (
      best === null ||
      Math.abs((pair[0] + pair[1]) / 2 - x) < Math.abs((best[0] + best[1]) / 2 - x)
    )
      best = pair;
  }
  if (best === null)
    return { mid: x, long: SHORT_RAIL_M, at: [x - SHORT_RAIL_M / 3, x + SHORT_RAIL_M / 3] };
  const mid = (best[0] + best[1]) / 2;
  return { mid, long: Math.max(SHORT_RAIL_M, best[1] - best[0] + 2 * RIB_PAST_M), at: [...best] };
}

/** One short rail along the row at a place, its screws on the ribs, and on a curved roof its brackets. */
function shortRail(run: RoofRun, x: number, s: number, curved: boolean) {
  const { pieces, table, ask } = run;
  const h = -sizeH(run.rail) / 2;
  const one = placed(run, x, s);
  const end = (q: number): V3 => placeOn(table, q, s, h);
  pieces.bar(
    'short_rail',
    run.rail,
    end(one.mid - one.long / 2),
    end(one.mid + one.long / 2),
    table.n,
  );
  for (const q of one.at) {
    const under = onRoof(table, ask.lowM, q, s);
    for (let k = 0; k < SHORT_SCREWS / 2; k++) pieces.spot('screw', under, table.n, table.a);
    if (curved) pieces.spot('bracket', under, table.n, table.a);
  }
}

/** A sideways band's clamped long sides run along the row: a short rail at each quarter point of each joint up it. */
function sidewaysShort(run: RoofRun, curved: boolean) {
  const { band, table, pieces } = run;
  const pd = band.size.upM + band.gapM;
  for (const x of quarterPoints(run)) {
    const p = Math.floor((x - band.x) / (band.size.alongM + band.gapM));
    const filled = (k: number) => k >= 0 && k < band.tiers && band.filled.has(k * band.across + p);
    for (let k = 0; k <= band.tiers; k++) {
      const [l, r] = [filled(k - 1), filled(k)];
      if (!l && !r) continue;
      const joint = band.s + k * pd;
      shortRail(run, x, joint - clampIn(l, r, band.gapM), curved);
      const at = (offset: number) => placeOn(table, x, joint + offset, 0);
      jointClamp(pieces, { l, r, gap: band.gapM }, at, table.n, table.u);
    }
  }
}

/** An upright band: a short rail at each joint along each clamp line. */
function uprightShort(run: RoofRun, curved: boolean) {
  const { band, table, pieces } = run;
  const pitch = band.size.alongM + band.gapM;
  for (const s of clampLines(run)) {
    const tier = Math.min(band.tiers - 1, Math.floor((s - band.s) / (band.size.upM + band.gapM)));
    const filled = (p: number) =>
      p >= 0 && p < band.across && band.filled.has(tier * band.across + p);
    for (let j = 0; j <= band.across; j++) {
      const joint = band.x + j * pitch;
      const [l, r] = [filled(j - 1), filled(j)];
      const outside = joint < run.x0 - pitch || joint > run.x1 + pitch;
      if ((!l && !r) || outside) continue;
      shortRail(run, joint - clampIn(l, r, band.gapM), s, curved);
      const at = (offset: number) => placeOn(table, joint + offset, s, 0);
      jointClamp(pieces, { l, r, gap: band.gapM }, at, table.n, table.a);
    }
  }
}

/** The short rails of one stretch of a table, and the clamps on them. */
export function shortRails(run: RoofRun, curved: boolean) {
  const asked = run.notes.some((note) => note.kind === 'asks' && note.fact === 'ribs');
  if (run.ribs === null && !asked) run.notes.push({ kind: 'asks', fact: 'ribs' });
  if (isSideways(run.band)) sidewaysShort(run, curved);
  else uprightShort(run, curved);
}
