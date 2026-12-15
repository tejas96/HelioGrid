import type { SteelSize } from './steel';
import {
  dot3,
  flat3,
  legEndCode,
  minus3,
  placeOn,
  plus3,
  raised3,
  type SteelNote,
  type SteelPieces,
  type SteelTable,
  sizeH,
  times3,
  UP,
  type V3,
} from './steel-maker';
import { barCuts, joinSpots, jointClamp } from './steel-maker-bars';
import { raiseOf } from './steel-maker-braces';
import type { TableMade } from './steel-maker-frame';
import { floorAt, inRing, type P2, type SteelRowAsk, type SteelSite } from './steel-maker-input';
import { stationsOf } from './steel-maker-lines';
import { overThings, type PergolaPlan, rain } from './steel-maker-pergola-under';

export type { PergolaPlan } from './steel-maker-pergola-under';

import { BAR_PAST_M } from './steel-maker-run';

/**
 * A pergola: the walk-under frame shaped for people (`T-M05-005`). Rows of one height and tilt side by
 * side in one line, less than its span apart, make one pergola. It has posts only on its front and back
 * lines, at most its span apart, inside the parapet's outer face, and none inside, so the floor under
 * it stays free; a beam from each front post to its back post carries the purlins. A beam has no size
 * unless the frame's source names one: an engineer sizes it. Every steel keeps the free height under it.
 */

/** Rows this near in height, turn and front line stand in one pergola. */
const SAME_M = 0.02;
const SAME_SIN = 0.02;
/** A post moves in from the outer face in these steps, at most this far. */
const IN_STEP_M = 0.05;
const IN_MOST_M = 2;
/** A beam with no size is drawn as deep as this, for its place only. */
const BEAM_DRAWN_M = 0.1;
const MM = 1_000;

const wideOf = (ask: SteelRowAsk) => {
  const band = ask.sides[0]?.bands[0];
  return band === undefined ? 0 : band.across * (band.size.alongM + band.gapM) - band.gapM;
};
const deepOf = (ask: SteelRowAsk) => {
  const band = ask.sides[0]?.bands[0];
  return band === undefined ? 0 : band.tiers * (band.size.upM + band.gapM) - band.gapM;
};

/** Where another row's first corner stands in a row's own ways: along it and up it. */
function placeIn(table: SteelTable, other: SteelTable): readonly [number, number] {
  const off = minus3(other.corner, table.corner);
  return [dot3(off, table.a), dot3(off, table.u)];
}

/** Whether a row stands in one pergola with a lead: one roof, height, turn and front line. */
function inLine(lead: SteelRowAsk, ask: SteelRowAsk): boolean {
  const [table, own] = [lead.sides[0]?.table, ask.sides[0]?.table];
  if (table === undefined || own === undefined || ask.roof !== lead.roof) return false;
  const [, s] = placeIn(table, own);
  return (
    Math.abs(ask.lowM - lead.lowM) <= SAME_M &&
    Math.abs(s) <= SAME_M &&
    Math.abs(1 - dot3(own.a, table.a)) <= SAME_SIN &&
    Math.abs(1 - dot3(own.u, table.u)) <= SAME_SIN
  );
}

/** A lead's pergola: the rows in line with it, grown while one stands within the span of either end. */
function grown(lead: SteelRowAsk, free: readonly SteelRowAsk[], taken: ReadonlySet<number>) {
  const table = lead.sides[0]?.table;
  const span = lead.frame.pergola?.spanM.metres ?? lead.frame.spanM.metres;
  const group = [lead];
  let [x0, x1] = [0, wideOf(lead)];
  const near = (ask: SteelRowAsk) => {
    const own = ask.sides[0]?.table;
    if (table === undefined || own === undefined) return false;
    const [x] = placeIn(table, own);
    return x <= x1 + span && x + wideOf(ask) >= x0 - span;
  };
  for (let grew = true; grew; ) {
    const next = free.find(
      (ask) => !taken.has(ask.index) && !group.includes(ask) && inLine(lead, ask) && near(ask),
    );
    grew = next !== undefined;
    if (next === undefined || table === undefined) continue;
    const [x] = placeIn(table, next.sides[0]?.table ?? table);
    group.push(next);
    [x0, x1] = [Math.min(x0, x), Math.max(x1, x + wideOf(next))];
  }
  return { group, x0, x1 };
}

/** The pergolas of the rows of pergola frames: groups side by side in one line, each led by its first. */
export function pergolasOf(asks: readonly SteelRowAsk[]): Map<number, PergolaPlan> {
  const out = new Map<number, PergolaPlan>();
  const free = asks.filter((ask) => ask.hold === 'walk_under' && ask.frame.ready === 'pergola');
  const taken = new Set<number>();
  for (const lead of free) {
    const table = lead.sides[0]?.table;
    if (taken.has(lead.index) || table === undefined) continue;
    const { group, x0, x1 } = grown(lead, free, taken);
    for (const ask of group) {
      taken.add(ask.index);
      const at = placeIn(table, ask.sides[0]?.table ?? table)[0];
      out.set(ask.index, { lead: lead.index, x0, x1, deep: deepOf(lead), at });
    }
  }
  return out;
}

/** A post's foot, moved in from past the roof's outer face along `inward`; how far it moved. */
function footIn(ring: readonly P2[], at: V3, inward: V3): { readonly at: V3; readonly by: number } {
  for (let by = 0; by <= IN_MOST_M + 1e-9; by += IN_STEP_M) {
    const p = plus3(at, times3(inward, by));
    if (inRing(ring, p[0], p[1])) return { at: p, by };
  }
  return { at, by: 0 };
}

/** The purlins of one row of a pergola, on its beams, and their clamps. */
function purlins(
  pieces: SteelPieces,
  ask: SteelRowAsk,
  size: SteelSize,
  beamsAt: readonly number[],
) {
  const side = ask.sides[0];
  const band = side?.bands[0];
  if (side === undefined || band === undefined) return;
  const { table } = side;
  const share = ask.frame.clampShare.share;
  const pitch = band.size.alongM + band.gapM;
  const ends = [band.x - BAR_PAST_M, band.x + wideOf(ask) + BAR_PAST_M] as const;
  const used: number[] = [];
  for (let k = 0; k < band.tiers; k++) {
    const low = band.s + k * (band.size.upM + band.gapM);
    for (const s of [low + band.size.upM * share, low + band.size.upM * (1 - share)]) {
      const at = (x: number) => placeOn(table, x, s, -sizeH(size) / 2);
      const cuts = barCuts(
        ends[0],
        ends[1],
        joinSpots(beamsAt, beamsAt),
        ask.frame.barM.metres,
        used,
      );
      for (let i = 0; i + 1 < cuts.length; i++)
        pieces.bar('purlin', size, at(cuts[i] as number), at(cuts[i + 1] as number), table.n);
      const filled = (p: number) =>
        p >= 0 && p < band.across && band.filled.has(k * band.across + p);
      for (let j = 0; j <= band.across; j++) {
        const place = (offset: number) => placeOn(table, band.x + j * pitch + offset, s, 0);
        jointClamp(
          pieces,
          { l: filled(j - 1), r: filled(j), gap: band.gapM },
          place,
          table.n,
          table.a,
        );
      }
    }
  }
}

/** The free height a pergola keeps: the market's subsidy figure where asked, else its head room. */
const freeOf = (site: SteelSite, ask: SteelRowAsk) =>
  Math.max(ask.frame.rules.headRoomM, site.freeM ?? ask.frame.rules.walkUnderFreeM ?? 0);

/** One row of a pergola: the lead draws the posts, beams and rain; every row its own purlins. */
export function pergolaSteel(
  pieces: SteelPieces,
  site: SteelSite,
  ask: SteelRowAsk,
  plans: ReadonlyMap<number, PergolaPlan>,
): TableMade {
  const notes: SteelNote[] = [];
  const plan = plans.get(ask.index);
  const side = ask.sides[0];
  const kit = ask.frame.pergola;
  const purlin = ask.frame.parts.purlin;
  const empty = { lines: [], ids: [], spans: [], legs: 0, notes };
  if (plan === undefined || side === undefined || kit === undefined || purlin === null) {
    notes.push({ kind: 'no_size', part: kit === undefined ? 'pergola' : 'purlin' });
    return empty;
  }
  const lead = plan.lead === ask.index;
  const roof = site.roofs[ask.roof];
  const { table } = side;
  const beam = kit.beams;
  const beamH = beam === null ? BEAM_DRAWN_M : sizeH(beam);
  const span = kit.spanM.metres;
  const stations = stationsOf(plan.x1 - plan.x0, span, ask.frame.endShare.share, null).map(
    (x) => x + plan.x0,
  );
  // The lead's stations, in this row's own ways: rows of one pergola stand in one line.
  purlins(
    pieces,
    ask,
    purlin,
    stations.map((x) => x - plan.at),
  );
  if (!lead || roof === undefined) return empty;
  if (beam === null) notes.push({ kind: 'engineer', why: 'beams' });
  const hang = Math.max((stations[0] ?? plan.x0) - plan.x0, plan.x1 - (stations.at(-1) ?? plan.x1));
  let overhang = hang;
  const hBeam = -sizeH(purlin) - beamH / 2;
  const away = flat3(table.u);
  let lowest = Number.POSITIVE_INFINITY;
  const foot = pieces.footKey(ask.frame.foot);
  const anchor = pieces.boltKey(ask.frame.bolts.anchor);
  const upPlan = Math.hypot(table.u[0], table.u[1]) || 1;
  stations.forEach((x, line) => {
    const ends = [
      ['front', 0, away],
      ['back', plan.deep, times3(away, -1)],
    ] as const;
    for (const [end, s, inward] of ends) {
      const head = placeOn(table, x, s, hBeam);
      const floorZ = floorAt(roof, table.deck, head[0], head[1]);
      const moved = footIn(roof.ring, [head[0], head[1], floorZ], inward);
      overhang = Math.max(overhang, moved.by);
      const ds = dot3(minus3(moved.at, [head[0], head[1], floorZ]), away) / upPlan;
      const top = raised3(placeOn(table, x, s + ds, hBeam), -beamH / 2);
      const base = raised3(moved.at, ask.frame.foot.plateMm[2] / MM);
      const more = { line, end: legEndCode(end) };
      pieces.bar('leg', ask.frame.parts.leg, base, top, table.a, line, legEndCode(end));
      pieces.spot('plate', moved.at, UP, flat3(table.a), {
        ...more,
        key: foot,
        long: ask.frame.foot.plateMm[0] / MM,
      });
      for (let k = 0; k < ask.frame.bolts.anchor.n; k++)
        pieces.spot('anchor', moved.at, UP, flat3(table.a), { ...more, key: anchor });
      lowest = Math.min(lowest, top[2] - floorZ);
    }
    pieces.bar(
      'beam',
      beam,
      placeOn(table, x, 0, hBeam),
      placeOn(table, x, plan.deep, hBeam),
      table.a,
      line,
    );
  });
  if (overhang > kit.overhangM.metres + 1e-6) notes.push({ kind: 'engineer', why: 'overhang' });
  const free = freeOf(site, ask);
  if (lowest < free - 1e-6)
    notes.push({ kind: 'head_room', m: lowest, raiseM: raiseOf(lowest, free) });
  overThings(site, ask, plan, hBeam - beamH / 2, notes);
  rain(pieces, ask, roof, plan, stations[0] ?? plan.x0, hBeam);
  return {
    lines: stations,
    ids: stations.map(() => null),
    spans: stations.slice(1).map((x, i) => x - (stations[i] as number)),
    legs: 2 * stations.length,
    notes,
  };
}
