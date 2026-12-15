import { placeOn, type SteelBarKind, type SteelNote, sizeH, type V3 } from './steel-maker';
import { barCuts, joinSpots } from './steel-maker-bars';
import { inRing, type P2, toSegment } from './steel-maker-input';
import { stationsOf } from './steel-maker-lines';
import {
  clampLines,
  clampsAlong,
  clampsUp,
  deepOf,
  quarterPoints,
  type RoofRun,
} from './steel-maker-roof-run';
import {
  gridOnPath,
  onRoof,
  pathAlong,
  pathUp,
  stripsOn,
  supportsOf,
} from './steel-maker-roof-site';
import { BAR_PAST_M } from './steel-maker-run';

/**
 * Rails on a sloped roof's own feet (`T-M05-005`): one layer along the row, or two — on tiles and seams the lower one along the row across the
 * rafters or seams for sideways panels; on sheets with purlins the lower one up the slope on each
 * purlin. Each support stands on the roof's own line where a person gave it (a rafter, a seam, a
 * purlin, a rib's crest), at the rail maker's spacing, closer in the edge strip.
 */

/** A rail end stays this far inside its side's edge. */
const EDGE_IN_M = 0.02;

/**
 * A rail's ends, kept on its own side: an end past a ridge, a valley or a hip comes back to the side's
 * edge, and the table says which edge it would have crossed.
 */
function onSide(run: RoofRun, at: (q: number) => V3, q0: number, q1: number): [number, number] {
  const face = run.face;
  if (face === null) return [q0, q1];
  const inside = (q: number) => {
    const p = at(q);
    if (!inRing(face.ring, p[0], p[1])) return false;
    return face.ring.every((a, i) => {
      const kind = face.edges[i];
      const b = face.ring[(i + 1) % face.ring.length] as P2;
      return kind !== 'ridge' && kind !== 'hip' && kind !== 'valley'
        ? true
        : toSegment(a, b, p[0], p[1]) >= EDGE_IN_M;
    });
  };
  const mid = (q0 + q1) / 2;
  if (!inside(mid)) return [q0, q1];
  const pull = (end: number) => {
    if (inside(end)) return end;
    let [good, bad] = [mid, end];
    for (let k = 0; k < 30; k++) {
      const m = (good + bad) / 2;
      if (inside(m)) good = m;
      else bad = m;
    }
    const p = at(bad);
    const edge = face.ring.reduce(
      (best, a, i) => {
        const far = toSegment(a, face.ring[(i + 1) % face.ring.length] as P2, p[0], p[1]);
        return far < best.far ? { far, i } : best;
      },
      { far: Number.POSITIVE_INFINITY, i: 0 },
    );
    const kind = face.edges[edge.i] ?? 'ridge';
    if (!run.notes.some((note) => note.kind === 'crosses'))
      run.notes.push({ kind: 'crosses', edge: kind });
    return good;
  };
  return [pull(q0), pull(q1)];
}

/** A rail from `q0` to `q1` of a path, in pieces of one bar joined clear of its supports. */
function rail(
  run: RoofRun,
  kind: SteelBarKind,
  at: (q: number) => V3,
  ends: readonly [number, number],
  holds: readonly number[],
  used: number[],
) {
  const { pieces, rail: size, table } = run;
  const [q0, q1] = onSide(run, at, ends[0], ends[1]);
  const cuts = barCuts(q0, q1, joinSpots(holds, holds), run.barM, used);
  for (let i = 0; i + 1 < cuts.length; i++) {
    pieces.bar(kind, size, at(cuts[i] as number), at(cuts[i + 1] as number), table.n);
    if (i > 0)
      pieces.spot('splice', at(cuts[i] as number), table.n, table.a, {
        key: pieces.sizeKey(size),
      });
  }
}

/** One support on the roof and its fixings, under a rail running the way `along`. */
function support(run: RoofRun, under: V3, along: V3) {
  const { pieces, table, foot } = run;
  pieces.spot(foot.spot, under, table.n, along);
  for (let k = 0; k < foot.screws; k++) pieces.spot('screw', under, table.n, along);
}

/** A run of supports along the row at `s`, `h` under the panels, on the side's rafters or seams. */
function supportsAlong(run: RoofRun, s: number, h: number, ends: readonly [number, number]) {
  const path = pathAlong(run.table, s, h);
  const grid =
    run.grid === null || run.foot.grid === 'purlins'
      ? null
      : gridOnPath(run.side, run.grid, path, run.side.along, ends);
  return supportsOf(ends, run.spacing, stripsOn(run.side, path, ends), grid);
}

/** Supports up the table at `x`: on each purlin it crosses, else at the rule's spacing for rail feet. */
function supportsUp(run: RoofRun, x: number, h: number, ends: readonly [number, number]) {
  const path = pathUp(run.table, x, h);
  if (run.foot.grid === 'purlins' && run.grid !== null) {
    const at = gridOnPath(run.side, run.grid, path, run.side.up, ends);
    return { at, wide: 0, hang: 0 };
  }
  const spacing = run.foot.grid === 'purlins' ? { every: run.footM, edge: null } : run.spacing;
  return supportsOf(ends, spacing, stripsOn(run.side, path, ends), null);
}

/** The widest gap and the longest end of a table's supports past the rule, said once each. */
function noteWide(run: RoofRun, { wide, hang }: { readonly wide: number; readonly hang: number }) {
  const had = (kind: 'grid_wide' | 'hang_long') =>
    run.notes.find((note): note is Extract<SteelNote, { kind: typeof kind }> => note.kind === kind);
  for (const [kind, m] of [
    ['grid_wide', wide],
    ['hang_long', hang],
  ] as const) {
    if (m <= 0) continue;
    const note = had(kind);
    if (note === undefined) run.notes.push({ kind, m });
    else if (m > note.m) run.notes[run.notes.indexOf(note)] = { kind, m };
  }
}

/** Upright panels on one layer: a rail along each clamp line, on the roof's feet. */
export function oneLayerAlong(run: RoofRun) {
  const h = -sizeH(run.rail) / 2;
  const ends = [run.x0 - BAR_PAST_M, run.x1 + BAR_PAST_M] as const;
  const used: number[] = [];
  for (const s of clampLines(run)) {
    const { at, ...past } = supportsAlong(run, s, h, ends);
    noteWide(run, past);
    for (const x of at) support(run, onRoof(run.table, run.ask.lowM, x, s), run.table.a);
    rail(run, 'roof_rail', (x) => placeOn(run.table, x, s, h), ends, at, used);
    clampsAlong(run, s);
  }
}

/** A rail's feet snap to the nearest rib's crest, where the ribs are known. */
function crested(run: RoofRun, x: number, s: number): number {
  if (run.ribs === null) return x;
  const path = pathAlong(run.table, s, 0);
  const near = gridOnPath(run.side, run.ribs, path, run.side.along, [x - 1, x + 1]);
  return near.reduce((best, q) => (Math.abs(q - x) < Math.abs(best - x) ? q : best), x);
}

/** Upright panels on a sheet with purlins: rails up the slope on each purlin, rails along the row on them. */
export function twoLayersOnPurlins(run: RoofRun) {
  const { band, table } = run;
  const [hTop, hLow] = [-sizeH(run.rail) / 2, -sizeH(run.rail) * 1.5];
  const deep = deepOf(band);
  const mid = band.s + deep / 2;
  const across = [run.x0 - BAR_PAST_M, run.x1 + BAR_PAST_M] as const;
  const stations = supportsOf(
    across,
    run.spacing,
    stripsOn(run.side, pathAlong(table, mid, hLow), across),
    null,
  ).at.map((x) => crested(run, x, mid));
  const ups = [band.s - BAR_PAST_M, band.s + deep + BAR_PAST_M] as const;
  const usedUp: number[] = [];
  for (const x of stations) {
    const { at } = supportsUp(run, x, hLow, ups);
    for (const s of at) support(run, onRoof(table, run.ask.lowM, x, s), table.u);
    rail(run, 'under_rail', (s) => placeOn(table, x, s, hLow), ups, at, usedUp);
  }
  const used: number[] = [];
  const cleat = run.pieces.sizeKey(run.rail);
  for (const s of clampLines(run)) {
    rail(run, 'roof_rail', (x) => placeOn(table, x, s, hTop), across, stations, used);
    for (const x of stations)
      run.pieces.spot('cleat', placeOn(table, x, s, -sizeH(run.rail)), table.n, table.a, {
        key: cleat,
      });
    clampsAlong(run, s);
  }
}

/** Sideways panels on one layer: rails up the slope at each panel's quarter points, on the roof's feet. */
export function oneLayerUp(run: RoofRun) {
  const { band, table } = run;
  const h = -sizeH(run.rail) / 2;
  const ups = [band.s - BAR_PAST_M, band.s + deepOf(band) + BAR_PAST_M] as const;
  const used: number[] = [];
  for (const x of quarterPoints(run)) {
    const { at, ...past } = supportsUp(run, x, h, ups);
    noteWide(run, past);
    for (const s of at) support(run, onRoof(table, run.ask.lowM, x, s), table.u);
    rail(run, 'roof_rail', (s) => placeOn(table, x, s, h), ups, at, used);
    clampsUp(run, x);
  }
}

/**
 * Sideways panels on tiles or seams: the lower rails along the row across the rafters or seams, on
 * their feet; the rails up the slope on them, at each panel's quarter points.
 */
export function twoLayersAcross(run: RoofRun) {
  const { band, table } = run;
  const [hTop, hLow] = [-sizeH(run.rail) / 2, -sizeH(run.rail) * 1.5];
  const deep = deepOf(band);
  const share = run.ask.frame.endShare.share;
  const lows = stationsOf(deep, run.footM, share, null).map((s) => band.s + s);
  const across = [run.x0 - BAR_PAST_M, run.x1 + BAR_PAST_M] as const;
  const used: number[] = [];
  for (const s of lows) {
    const { at, ...past } = supportsAlong(run, s, hLow, across);
    noteWide(run, past);
    for (const x of at) support(run, onRoof(table, run.ask.lowM, x, s), table.a);
    rail(run, 'under_rail', (x) => placeOn(table, x, s, hLow), across, at, used);
  }
  const ups = [band.s - BAR_PAST_M, band.s + deep + BAR_PAST_M] as const;
  const usedUp: number[] = [];
  const cleat = run.pieces.sizeKey(run.rail);
  for (const x of quarterPoints(run)) {
    rail(run, 'roof_rail', (s) => placeOn(table, x, s, hTop), ups, lows, usedUp);
    for (const s of lows)
      run.pieces.spot('cleat', placeOn(table, x, s, -sizeH(run.rail)), table.n, table.u, {
        key: cleat,
      });
    clampsUp(run, x);
  }
}
