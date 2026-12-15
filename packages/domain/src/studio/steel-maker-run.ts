import type { LegEnd, PartId, SteelSize } from './steel';
import { type SteelTable, sizeH } from './steel-maker';
import { type PartPlace, sizeFor } from './steel-maker-hand';
import type { SteelBand, SteelRoofSite, SteelRowAsk, SteelSite } from './steel-maker-input';

/**
 * One run of a tilted frame (`T-M05-005`, §7.1): a stretch of a table's side with no empty column,
 * where its bars run whole, and the places up the tilt every part of it stands at. The frame maker
 * reads it; the legs, the braces and the bars each read only it.
 */

/** Bars pass the outer panels by this much. */
export const BAR_PAST_M = 0.05;
/** A foot keeps this far from what it must not stand on, beside its own half (§7.4: a foot 5 cm). */
export const FOOT_CLEAR_M = 0.05;
/** A leg stands this far inside the first and the last purlin. */
const LEG_IN_M = 0.06;
/** A sideways row's long bars stand this share of a panel in from its low and high edge, legs 0.1 m more. */
const SIDEWAYS_IN_SHARE = 0.1;
const SIDEWAYS_LEG_IN_M = 0.1;
/** A tent's rafters stop this short of its top. */
const RIDGE_GAP_M = 0.02;
const MM = 1_000;

/** The sections of a row's frame, a hand's change for the whole row in. */
export interface FrameSizes {
  readonly leg: SteelSize;
  readonly rafter: SteelSize;
  readonly purlin: SteelSize;
  readonly brace: SteelSize;
}

/** A bar along the run, `s` up the table, from `x0` to `x1` along it (panel edges). */
export interface RunBar {
  readonly s: number;
  readonly x0: number;
  readonly x1: number;
  readonly id: PartId | null;
}

/** A line along the purlins, where clamps hold one tier of one band. */
export interface ClampLine {
  readonly s: number;
  readonly band: SteelBand;
  readonly tier: number;
}

export interface FrameRun {
  readonly ask: SteelRowAsk;
  readonly side: number;
  readonly table: SteelTable;
  readonly roof: SteelRoofSite | undefined;
  /** The run along the table, from the first panel edge to the last. */
  readonly x0: number;
  readonly x1: number;
  readonly bands: readonly SteelBand[];
  readonly sizes: FrameSizes;
  readonly tall: boolean;
  /** One band of sideways panels: long bars on the legs, short rails up the tilt. */
  readonly sideways: boolean;
  readonly tent: boolean;
  readonly span: number;
  /** The purlins up the table, or a sideways row's long bars: where each runs, its hand's id. */
  readonly bars: readonly RunBar[];
  readonly clamps: readonly ClampLine[];
  /** Where the rafter runs, and its legs stand: front, the middles, back (on a tent, its top). */
  readonly sR0: number;
  readonly sR1: number;
  readonly legsAt: readonly { readonly s: number; readonly end: LegEnd; readonly mid: number }[];
  /** The rafter's middle under the panels' back. */
  readonly hRaf: number;
  /** A foot's half-width and its clear gap. */
  readonly half: number;
  readonly barM: number;
}

/** The longest panel edge to edge of a band, along the table. */
const pitchOf = (band: SteelBand) => band.size.alongM + band.gapM;
const deepOf = (band: SteelBand) => band.tiers * (band.size.upM + band.gapM) - band.gapM;

/** The columns of a band with a panel in any tier, as stretches along the table. */
function bandRuns(band: SteelBand): [number, number][] {
  const runs: [number, number][] = [];
  let from = -1;
  for (let p = 0; p <= band.across; p++) {
    let full = false;
    for (let k = 0; k < band.tiers && p < band.across; k++)
      full ||= band.filled.has(k * band.across + p);
    if (full && from < 0) from = p;
    if (!full && from >= 0) {
      runs.push([band.x + from * pitchOf(band), band.x + p * pitchOf(band) - band.gapM]);
      from = -1;
    }
  }
  return runs;
}

/** The runs of a side: the stretches of every band, joined where they meet. */
export function runsOf(bands: readonly SteelBand[]) {
  const all = bands
    .flatMap((band) => bandRuns(band).map(([x0, x1]) => ({ x0, x1, band })))
    .sort((p, q) => p.x0 - q.x0);
  const runs: { x0: number; x1: number; bands: SteelBand[] }[] = [];
  for (const one of all) {
    const last = runs.at(-1);
    if (last !== undefined && one.x0 <= last.x1 + one.band.gapM + 1e-6) {
      last.x1 = Math.max(last.x1, one.x1);
      if (!last.bands.includes(one.band)) last.bands.push(one.band);
    } else runs.push({ x0: one.x0, x1: one.x1, bands: [one.band] });
  }
  return runs;
}

/** Where the purlins of one tier hold its panels: at the hole spacing, or between the clamp shares. */
function tierPurlins(ask: SteelRowAsk, band: SteelBand, tier: number): number[] {
  const { frame } = ask;
  const low = band.s + tier * (band.size.upM + band.gapM);
  const { upM } = band.size;
  if (frame.hold === 'bolts' && band.holeSpacingM !== null) {
    return [low + (upM - band.holeSpacingM) / 2, low + (upM + band.holeSpacingM) / 2];
  }
  const share = frame.clampShare.share;
  const n = frame.purlins;
  return Array.from({ length: n }, (_, i) => low + upM * (share + ((1 - 2 * share) * i) / (n - 1)));
}

type Stretch = { readonly x0: number; readonly x1: number };

/** Purlins and the lines their clamps stand on: a hand's places, or each tier's own. */
function purlinsOf(ask: SteelRowAsk, bands: readonly SteelBand[], run: Stretch) {
  const hand = ask.hand?.purlins;
  const clamps: ClampLine[] = [];
  const bars: RunBar[] = [];
  for (const band of bands) {
    // A band's purlins run where its own panels stand in the run.
    const along = {
      x0: Math.max(run.x0, band.x),
      x1: Math.min(run.x1, band.x + band.across * pitchOf(band) - band.gapM),
    };
    for (let tier = 0; tier < band.tiers; tier++) {
      const own = tierPurlins(ask, band, tier);
      if (hand === undefined) bars.push(...own.map((s) => ({ s, ...along, id: null })));
      // Clamps hold a tier on its outer purlins: a hand's own, where it placed them under the tier.
      const low = band.s + tier * (band.size.upM + band.gapM);
      const under =
        hand?.map(({ at }) => at).filter((s) => s >= low && s <= low + band.size.upM) ?? own;
      const ends = under.length === 0 ? [] : [under[0] as number, under.at(-1) as number];
      if (ask.frame.hold === 'clamps')
        clamps.push(...[...new Set(ends)].map((s) => ({ s, band, tier })));
    }
  }
  if (hand !== undefined) bars.push(...hand.map(({ at, id }) => ({ s: at, ...run, id })));
  return { bars: bars.sort((p, q) => p.s - q.s), clamps };
}

/** Where the legs stand along the rafter: front, back, and the fewest middles that keep each span (rule 9). */
function legPlaces(sF: number, sB: number, most: number, top: boolean) {
  const spans = Math.max(1, Math.ceil((sB - sF) / most - 1e-9));
  const middles = Array.from({ length: spans - 1 }, (_, k) => ({
    s: sF + ((k + 1) * (sB - sF)) / spans,
    end: 'middle' as const,
    mid: k,
  }));
  return [
    { s: sF, end: 'front' as const, mid: 0 },
    ...middles,
    { s: sB, end: top ? ('top' as const) : ('back' as const), mid: 0 },
  ];
}

function sizesOf(ask: SteelRowAsk): FrameSizes | null {
  const at = (part: 'leg' | 'rafter' | 'purlin' | 'brace') => sizeFor(ask.frame, ask.hand, part);
  const [leg, rafter, purlin, brace] = [at('leg'), at('rafter'), at('purlin'), at('brace')];
  return leg && rafter && purlin && brace ? { leg, rafter, purlin, brace } : null;
}

/** Half a foot, and the gap it keeps. */
function halfOf(ask: SteelRowAsk): number {
  const { foot } = ask.frame;
  const side = foot.kind === 'bolt' || foot.kind === 'roof' ? foot.plateMm[0] : foot.sizeMm[0];
  return side / MM / 2 + FOOT_CLEAR_M;
}

/** The run's places up the tilt, for upright panels or for one sideways band. */
function upTheTilt(
  ask: SteelRowAsk,
  run: Stretch & { readonly bands: readonly SteelBand[] },
  sideways: boolean,
) {
  const { bands } = run;
  const tent = ask.form === 'tent';
  const first = bands[0] as SteelBand;
  const ridge = tent ? deepOf(first) + first.gapM / 2 : null;
  const { bars, clamps } = purlinsOf(ask, bands, run);
  const sFirst = bars[0]?.s ?? 0;
  const sLast = bars.at(-1)?.s ?? deepOf(first);
  const rules = ask.frame.rules;
  const sR0 = sideways ? first.size.upM * SIDEWAYS_IN_SHARE : sFirst - rules.rafterPastM;
  const highEnd = sideways
    ? deepOf(first) - first.size.upM * SIDEWAYS_IN_SHARE
    : sLast + rules.rafterPastM;
  const sR1 = ridge === null ? highEnd : ridge - RIDGE_GAP_M;
  const sF = sideways ? sR0 + SIDEWAYS_LEG_IN_M : sFirst + LEG_IN_M;
  const sB = ridge ?? (sideways ? sR1 - SIDEWAYS_LEG_IN_M : sLast - LEG_IN_M);
  const legsAt = legPlaces(sF, sB, rules.rafterSpanM, tent);
  // A sideways row's long bars lie on its legs, a line of them for each line of legs up the tilt.
  const longBars = legsAt.map(({ s }) => ({ s, x0: run.x0, x1: run.x1, id: null }));
  return { sR0, sR1, legsAt, bars: sideways ? longBars : bars, clamps: sideways ? [] : clamps };
}

/** One run of a side, or `null` where the frame names no section for a part it needs. */
export function frameRunOf(
  site: SteelSite,
  ask: SteelRowAsk,
  side: number,
  run: { readonly x0: number; readonly x1: number; readonly bands: readonly SteelBand[] },
): FrameRun | null {
  const sizes = sizesOf(ask);
  const own = ask.sides[side];
  if (sizes === null || own === undefined) return null;
  const sideways = run.bands.length === 1 && isSideways(run.bands[0] as SteelBand);
  const { frame, hand } = ask;
  return {
    ask,
    side,
    table: own.table,
    roof: site.roofs[ask.roof],
    ...run,
    sizes,
    tall: ask.hold === 'walk_under',
    sideways,
    tent: ask.form === 'tent',
    span: (hand?.lines === undefined ? hand?.spanM?.metres : undefined) ?? frame.spanM.metres,
    ...upTheTilt(ask, run, sideways),
    hRaf: -sizeH(sizes.purlin) - sizeH(sizes.rafter) / 2,
    half: halfOf(ask),
    // The longest piece a bar gives: its ragged end stays (§7.2), and no piece is longer than one carried up.
    barM: Math.min(
      frame.barM.metres - frame.rules.sawRestMm / MM,
      site.carryM ?? Number.POSITIVE_INFINITY,
    ),
  };
}

/** Sideways panels: their long side along the row. */
export const isSideways = (band: SteelBand): boolean => band.size.alongM > band.size.upM;

/** A part's place for the hand: its line's id where the row's lines are written down. */
export const placeOf = (id: PartId | null, end?: LegEnd, mid?: number): PartPlace => ({
  line: id,
  ...(end === undefined ? {} : { end }),
  ...(mid === undefined ? {} : { mid }),
});
