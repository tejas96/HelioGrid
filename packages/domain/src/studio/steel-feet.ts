import { barKg, spotKg } from './steel-list';
import {
  barKindOf,
  dot3,
  flat3,
  placeOn,
  pointOf,
  type SteelBarKind,
  type SteelMade,
  type SteelRowMade,
  type V3,
} from './steel-maker';
import type { SteelRowAsk } from './steel-maker-input';

/**
 * What rests on each foot when nothing blows (`T-M05-005`, §7.3): the panels from their datasheet,
 * the bars over it, and the leg, its plate, its braces and its cleats, shared by the place of the
 * legs. The feet of a table add up to its panels and its steel. Words on the screen say "no wind
 * counted": this is a weight, never a check.
 */

export interface SteelFootLoad {
  /** The leg, by its place in `made.bars`. */
  readonly bar: number;
  readonly row: number;
  readonly kg: number;
}

export interface SteelTableLoad {
  readonly row: number;
  readonly panelsKg: number;
  readonly steelKg: number;
  /** What the feet carry together: the panels and the steel, both ways. */
  readonly feetKg: number;
  /** The whole load on each square metre the table covers, seen from above. */
  readonly kgM2: number;
  /** A panel with no weight in its datasheet: its kilos are left out, and the screen says so. */
  readonly panelKgKnown: boolean;
}

/** Bars that lie along the row, their weight spread along it with the panels'. */
const ALONG: readonly SteelBarKind[] = ['purlin', 'long', 'rail', 'shield', 'rod', 'beam'];
/** Bars that stand on one line: their weight goes to that line's legs. */
const ON_LINE: readonly SteelBarKind[] = ['rafter', 'base'];

/** One side's panels: their kilos, and where their weight stands up the table, seen from above. */
function sidePanels(ask: SteelRowAsk, k: number, up: V3, origin: V3) {
  const side = ask.sides[k];
  let kg = 0;
  let moment = 0;
  let known = true;
  for (const band of side?.bands ?? []) {
    if (band.panelKg === null) known = false;
    const each = band.panelKg ?? 0;
    for (const cell of band.filled) {
      const tier = Math.floor(cell / band.across);
      const s = band.s + tier * (band.size.upM + band.gapM) + band.size.upM / 2;
      const at = side === undefined ? origin : placeOn(side.table, band.x, s, 0);
      kg += each;
      moment += each * dot3([at[0] - origin[0], at[1] - origin[1], 0], up);
    }
  }
  return { kg, at: kg > 0 ? moment / kg : 0, known };
}

/** A load at `at` up the table, shared by the two legs either side of it; past the last, all on it. */
function shared(legs: readonly { t: number; kg: number }[], at: number, kg: number) {
  const after = legs.findIndex((leg) => leg.t >= at);
  const [a, b] = [legs[after - 1], legs[after]];
  if (a !== undefined && b !== undefined && b.t > a.t) {
    const onB = (at - a.t) / (b.t - a.t);
    a.kg += kg * (1 - onB);
    b.kg += kg * onB;
    return;
  }
  const near = after < 0 ? legs.at(-1) : (a ?? b);
  if (near !== undefined) near.kg += kg;
}

/** A table's weights: its panels side by side, the bars along it, each line's own, and its legs. */
function tableLoads(made: SteelMade, ask: SteelRowAsk, row: SteelRowMade) {
  const first = ask.sides[0];
  if (first === undefined) return null;
  const up = flat3(first.table.u);
  const origin = first.table.corner;
  const panels = ask.sides.map((_, k) => sidePanels(ask, k, up, origin));
  let alongKg = 0;
  let extra = 0;
  const lineKg = new Map<number, number>();
  const legs: { bar: number; line: number; t: number; kg: number }[] = [];
  for (let i = row.bars[0]; i < row.bars[1]; i++) {
    const kind = barKindOf(made.bars.kind[i] as number);
    if (kind === null) continue;
    const kg = barKg(made, i);
    const line = made.bars.line[i] as number;
    if (kind === 'leg') {
      const base = pointOf(made.bars.from, i);
      legs.push({ bar: i, line, t: dot3([base[0] - origin[0], base[1] - origin[1], 0], up), kg });
    } else if (ON_LINE.includes(kind)) lineKg.set(line, (lineKg.get(line) ?? 0) + kg);
    else if (ALONG.includes(kind)) alongKg += kg;
    else extra += kg;
  }
  for (let i = row.spots[0]; i < row.spots[1]; i++) extra += spotKg(made, i);
  const band = first.bands[0];
  const wide =
    band === undefined
      ? 0
      : Math.max(
          ...first.bands.map((one) => one.x + one.across * (one.size.alongM + one.gapM) - one.gapM),
        );
  return { panels, alongKg, extra, lineKg, legs, wide };
}

/** The panels' plan area of a table, seen from above. */
const planOf = (ask: SteelRowAsk) =>
  ask.sides.reduce((sum, side) => {
    const flatShare = Math.hypot(side.table.u[0], side.table.u[1]);
    const area = side.bands.reduce(
      (q, band) => q + band.filled.size * band.size.alongM * band.size.upM,
      0,
    );
    return sum + area * flatShare;
  }, 0);

/** The weight on each foot of one table: each line its share along the row, shared up it by the legs. */
function tableFeet(made: SteelMade, ask: SteelRowAsk, row: SteelRowMade) {
  const loads = tableLoads(made, ask, row);
  if (loads === null || loads.legs.length === 0) return null;
  const { panels, alongKg, extra, lineKg, wide } = loads;
  const legs = loads.legs.map((leg) => ({ ...leg, kg: leg.kg + extra / loads.legs.length }));
  const panelKg = panels.reduce((sum, side) => sum + side.kg, 0);
  const xs = row.lines;
  xs.forEach((x, line) => {
    // Each line carries the row from half way to its neighbours, the ends to the panels' edges.
    const from = line === 0 ? 0 : (x + (xs[line - 1] as number)) / 2;
    const to = line === xs.length - 1 ? wide : (x + (xs[line + 1] as number)) / 2;
    const share = wide > 0 ? (to - from) / wide : 1;
    const onLine = legs.filter((leg) => leg.line === line).sort((p, q) => p.t - q.t);
    for (const side of panels) {
      // Along steel goes with each side's panels; a line's own bars, half each side.
      const along = panelKg > 0 ? (alongKg * side.kg) / panelKg : alongKg / panels.length;
      const own = (lineKg.get(line) ?? 0) / panels.length;
      shared(onLine, side.at, (side.kg + along) * share + own);
    }
  });
  const feetKg = legs.reduce((sum, leg) => sum + leg.kg, 0);
  const table: SteelTableLoad = {
    row: row.index,
    panelsKg: panelKg,
    steelKg: feetKg - panelKg,
    feetKg,
    kgM2: feetKg / Math.max(planOf(ask), 1e-6),
    panelKgKnown: panels.every((side) => side.known),
  };
  return { legs, table };
}

/** The weight on each foot of each table, and each table's sum both ways. */
export function steelFeetOf(
  made: SteelMade,
  asks: readonly SteelRowAsk[],
): { readonly feet: readonly SteelFootLoad[]; readonly tables: readonly SteelTableLoad[] } {
  const feet: SteelFootLoad[] = [];
  const tables: SteelTableLoad[] = [];
  made.rows.forEach((row, k) => {
    const ask = asks[k];
    const got = ask === undefined ? null : tableFeet(made, ask, row);
    if (got === null) return;
    for (const leg of got.legs) feet.push({ bar: leg.bar, row: row.index, kg: leg.kg });
    tables.push(got.table);
  });
  return { feet, tables };
}
