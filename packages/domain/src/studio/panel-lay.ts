import type { PanelMarketFacts } from '../format/panel-facts';
import { savedPoint } from './ground';
import { type FillAsk, type Filled, panelsFilled, tierMiddle } from './panel-fill';
import { alongOf, backOf, groundAt } from './panel-fill-ground';
import type { LaidTable, TableKind } from './panel-fill-tables';
import type { PanelRoom } from './panel-room';
import type { RoomBlock } from './panel-room-blocks';
import { type PanelSize, panelSizeOf } from './panel-rows';
import type { PanelSunMap } from './panel-sun-map';
import type { WinterGap } from './panel-winter-gap';
import { PANELS_UP_MAX, type PanelHold, type PanelKind, type PanelRow } from './panels';

/**
 * One room filled with rows of one panel model (`T-M05-004`): the tables its hold and its layout
 * allow, laid by the smart fill, and handed back as the rows a design saves.
 */

/** How a flat roof's rows lie; a side of a sloped roof has no choice. */
export const PANEL_LIES = ['house', 'east_west', 'sun', 'block'] as const;
export type PanelLie = (typeof PANEL_LIES)[number];

export interface LayAsk {
  readonly room: PanelRoom;
  readonly kind: PanelKind;
  readonly hold: PanelHold;
  /** On a flat roof: how its rows lie; on a sloped one the panels follow its side. */
  readonly lie: PanelLie;
  /** Panels lie on the roof itself: a side of a sloped roof, or a flat sheet. */
  readonly flatOn: boolean;
  /** The compass way the rows' low edge looks; a tent's first side. */
  readonly turnDeg: number;
  /** A person's choice; absent, the fill picks for each row. */
  readonly way?: PanelRow['way'];
  /** The heights a low edge may stand at, over the surface. */
  readonly lows: readonly number[];
  readonly facts: PanelMarketFacts;
  readonly wayM: number;
  readonly winterGap: WinterGap;
  readonly more: readonly RoomBlock[];
  readonly sun: PanelSunMap | null;
  /** Places with less of their sun than the market's limit are used too. */
  readonly shady: boolean;
  /** Rows stand as near as a person can pass, whatever the winter shade. */
  readonly closer: boolean;
}

const RADIANS = Math.PI / 180;
const UPRIGHT = 'upright' as const;
const SIDEWAYS = 'sideways' as const;

/** The tilt rows of a layout start at, from the surface. */
export function tiltOf(ask: Pick<LayAsk, 'flatOn' | 'lie' | 'facts'>): number {
  if (ask.flatOn) return 0;
  const { rows, tents, block } = ask.facts.tiltDeg;
  return ask.lie === 'east_west' ? tents : ask.lie === 'block' ? block : rows;
}

/** A table of these tiers, from the front one back. */
function tableOf(
  ways: readonly PanelRow['way'][],
  sizes: Readonly<Record<'upright' | 'sideways', PanelSize>>,
  at: {
    readonly lowM: number;
    readonly tiltDeg: number;
    readonly slopeDeg: number;
    readonly gapM: number;
  },
  form: 'row' | 'tent',
): TableKind {
  // From above a panel is shorter by its whole pitch: its side's slope and its own tilt.
  const seen = Math.cos((at.tiltDeg + at.slopeDeg) * RADIANS);
  let inM = 0;
  let up = 0;
  const tiers = ways.map((way) => {
    const size = sizes[way === SIDEWAYS ? SIDEWAYS : UPRIGHT];
    const tier = { way, alongM: size.alongM, deepM: size.upM * seen, inM };
    // The two sides of a tent stand a panel gap apart; tiers on one plane, a panel gap along it.
    inM += tier.deepM + (form === 'tent' ? at.gapM : at.gapM * seen);
    up += size.upM + at.gapM;
    return tier;
  });
  const last = tiers.at(-1) as (typeof tiers)[number];
  const slant = form === 'tent' ? (tiers[0]?.deepM ?? 0) / seen : up - at.gapM;
  return {
    form,
    tiers,
    deepM: last.inM + last.deepM,
    lowM: at.lowM,
    highM: at.lowM + slant * Math.sin(at.tiltDeg * RADIANS),
  };
}

type Ways = readonly ('upright' | 'sideways')[];
const ONE_DEEP: readonly Ways[] = [[UPRIGHT], [SIDEWAYS]];
const TWO_DEEP: readonly Ways[] = [
  [UPRIGHT, UPRIGHT],
  [SIDEWAYS, SIDEWAYS],
];
const MIXED: readonly Ways[] = [
  [UPRIGHT, SIDEWAYS],
  [SIDEWAYS, UPRIGHT],
];

/** The tables a layout is made of: none on a flat roof is deeper than two panels. */
function shapesOf(ask: LayAsk): readonly Ways[] {
  if (ask.flatOn) return ONE_DEEP;
  if (ask.lie === 'east_west') return TWO_DEEP;
  if (ask.lie === 'block') return [...ONE_DEEP, ...TWO_DEEP, ...MIXED];
  return ask.hold === 'walk_under' ? [...ONE_DEEP, ...TWO_DEEP] : ONE_DEEP;
}

/** The kinds of table the fill may lay, at each height; each neat layout is of one way alone. */
function kindsOf(ask: LayAsk): FillAsk['kinds'] | null {
  const upright = panelSizeOf(ask.kind.spec, UPRIGHT);
  const sideways = panelSizeOf(ask.kind.spec, SIDEWAYS);
  if (upright === null || sideways === null) return null;
  const sizes = { upright, sideways };
  const form = !ask.flatOn && ask.lie === 'east_west' ? 'tent' : 'row';
  const shapes = shapesOf(ask).filter(
    (ways) => ask.way === undefined || ways.every((way) => way === ask.way),
  );
  const { slopeDeg } = ask.room.ground;
  const at = { tiltDeg: tiltOf(ask), slopeDeg, gapM: ask.facts.gapM };
  return ask.lows.flatMap((lowM) =>
    shapes.map((ways, i) => ({
      ...tableOf(ways, sizes, { ...at, lowM }, form),
      neat: ways.every((way) => way === UPRIGHT)
        ? 0
        : ways.every((way) => way === SIDEWAYS)
          ? 1
          : i,
    })),
  );
}

/** The gap from the end of one table to the start of the next. */
function betweenOf(ask: LayAsk): FillAsk['betweenM'] {
  const gapM = ask.facts.gapM * Math.cos(ask.room.ground.slopeDeg * RADIANS);
  if (ask.flatOn) return () => gapM;
  const rows = ask.lie === 'house' || ask.lie === 'sun';
  return (front, behind) => {
    const shade = rows && !ask.closer ? ask.winterGap(front.highM - behind.lowM, ask.turnDeg) : 0;
    return Math.max(ask.wayM, shade);
  };
}

/** A row as the fill lays it, before it has a name. */
export type RowDraft = Omit<PanelRow, 'id'>;

/** Tables of one way that stand against each other with their columns in line are one taller table. */
function merged(tables: readonly LaidTable[], kinds: readonly TableKind[], stepM: number) {
  const piles: LaidTable[][] = [];
  for (const table of [...tables].sort((a, b) => a.front - b.front)) {
    const kind = kinds[table.kind] as TableKind;
    const pile = piles.find((each) => {
      const top = each.at(-1) as LaidTable;
      return (
        each.length < PANELS_UP_MAX &&
        top.kind === table.kind &&
        top.counts[0] === table.counts[0] &&
        Math.abs((top.starts[0] as number) - (table.starts[0] as number)) < LINED_UP_M &&
        Math.abs(table.front - top.front - kind.deepM - stepM) < LINED_UP_M
      );
    });
    if (pile === undefined) piles.push([table]);
    else pile.push(table);
  }
  return piles;
}
/** Two columns, or two touching rows, within this are in line. */
const LINED_UP_M = 0.015;

/** The rows a filled room holds, as a design saves them. */
function rowsOf(ask: LayAsk, filled: Filled, kinds: readonly TableKind[]): RowDraft[] {
  const { facts } = ask;
  const tiltDeg = tiltOf(ask);
  const base = {
    on: ask.room.on,
    kind: ask.kind.id,
    out: [],
    tilt: { degrees: tiltDeg, setBy: 'system' as const },
    gap: { metres: facts.gapM, setBy: 'system' as const },
    hold: ask.hold,
    setBy: 'system' as const,
  };
  const turnDeg = ((ask.turnDeg % 360) + 360) % 360;
  const low = (metres: number) => ({
    metres: Math.round(metres * 100) / 100,
    setBy: 'system' as const,
  });
  const stepM = facts.gapM * Math.cos(ask.room.ground.slopeDeg * RADIANS);
  const piles = ask.flatOn
    ? merged(filled.tables, kinds, stepM)
    : filled.tables.map((table) => [table]);
  return piles.flatMap((pile): RowDraft[] => {
    const first = pile[0] as LaidTable;
    const kind = kinds[first.kind] as TableKind;
    const across = first.counts[0] as number;
    const oneWay = kind.tiers.every((tier) => tier.way === kind.tiers[0]?.way);
    if (oneWay) {
      const front = tierMiddle(filled, kind, first, facts.gapM, 0);
      const last = pile.at(-1) as LaidTable;
      const behind = tierMiddle(filled, kind, last, facts.gapM, kind.tiers.length - 1);
      const at = { east: (front.east + behind.east) / 2, north: (front.north + behind.north) / 2 };
      const form = kind.form;
      const up = form === 'tent' ? 1 : pile.length * kind.tiers.length;
      const way = kind.tiers[0]?.way ?? UPRIGHT;
      return [{ ...base, form, at: savedPoint(at), turnDeg, way, across, up, low: low(kind.lowM) }];
    }
    // A table of two ways is two rows on one plane: the one behind starts where the first ends.
    let lowM = kind.lowM;
    return kind.tiers.map((tier, i): RowDraft => {
      const at = savedPoint(tierMiddle(filled, kind, first, facts.gapM, i));
      const row = {
        ...base,
        ...{ form: 'row' as const, at, turnDeg, way: tier.way, up: 1 },
        across: first.counts[i] as number,
        low: low(lowM),
      };
      const slant = tier.deepM / Math.cos(tiltDeg * RADIANS) + facts.gapM;
      lowM += slant * Math.sin(tiltDeg * RADIANS);
      return row;
    });
  });
}

/** One room filled: the most panels that keep every rule, as rows. */
export function roomLaid(ask: LayAsk): readonly RowDraft[] {
  const kinds = kindsOf(ask);
  if (kinds === null || kinds.length === 0) return [];
  const filled = panelsFilled({
    room: ask.room,
    turnDeg: ask.turnDeg,
    kinds,
    gapM: ask.facts.gapM,
    betweenM: betweenOf(ask),
    leastPanels: LEAST_PANELS,
    more: ask.more,
    sun: ask.sun,
    leastSun: ask.shady ? 0 : ask.facts.shadeLimitPercent / 100,
    mixGain: ask.facts.mixGainPercent / 100,
    columns: ask.flatOn,
  });
  return rowsOf(ask, filled, kinds);
}
/** A table has two panels or more. */
const LEAST_PANELS = 2;

/**
 * The ways across a room, each a strip `wayM` wide square to its rows: one at least every so often
 * along them, and on a slope every so often up it.
 */
export function crossWaysOf(
  room: PanelRoom,
  frame: Filled['frame'],
  wayM: number,
  every: { readonly alongM: number; readonly upM: number | null; readonly least: number },
): readonly RoomBlock[] {
  const points = room.usable.flat();
  if (points.length === 0) return [];
  const us = points.map((at) => alongOf(frame, at));
  const vs = points.map((at) => backOf(frame, at));
  const [u0, u1] = [Math.min(...us), Math.max(...us)];
  const [v0, v1] = [Math.min(...vs), Math.max(...vs)];
  const ring = (a: number, b: number, c: number, d: number) => [
    groundAt(frame, a, c),
    groundAt(frame, b, c),
    groundAt(frame, b, d),
    groundAt(frame, a, d),
  ];
  const parts = (length: number, step: number) => Math.max(Math.ceil(length / step - 1e-6), 1);
  const half = wayM / 2;
  const across = Math.max(parts(u1 - u0, every.alongM) - 1, every.least);
  const ways = Array.from({ length: across }, (_, i): RoomBlock => {
    const u = u0 + ((u1 - u0) * (i + 1)) / (across + 1);
    return { why: 'cross_way', ring: ring(u - half, u + half, v0, v1), id: `across-${i}` };
  });
  if (every.upM === null) return ways;
  const slope = Math.cos(room.ground.slopeDeg * RADIANS);
  const up = parts((v1 - v0) / slope, every.upM) - 1;
  const level = Array.from({ length: up }, (_, i): RoomBlock => {
    const v = v0 + ((v1 - v0) * (i + 1)) / (up + 1);
    return {
      why: 'cross_way',
      ring: ring(u0, u1, v - half * slope, v + half * slope),
      id: `up-${i}`,
    };
  });
  return [...ways, ...level];
}
