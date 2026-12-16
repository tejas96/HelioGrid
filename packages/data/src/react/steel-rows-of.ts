import {
  filledCells,
  frameOfRow,
  type PanelRow,
  type PartScope,
  panelSizeOf,
  roofNameOf,
  rowLayOf,
  rowsWithLines,
  STEEL_FALL_IN,
  STEEL_PURLIN_COUNTS,
  type SteelFrame,
  type SteelHand,
  type SteelMarketFacts,
  type StructureFoot,
  type StudioDocument,
  slabJointCutOf,
} from '@heliogrid/domain';
import { barSizeKey, legEndCode, type SteelMade } from '@heliogrid/domain/studio-kernel';
import { frontOf, legsOf } from './steel-legs-of';
import { apartOf, rowEndsOf } from './steel-marks-of';
import { steelLengthOf, steelRowAt } from './steel-number-of';
import type { SteelBracesWay } from './steel-rows-moves-view';
import type {
  SteelRowLine,
  SteelRowSheetView,
  SteelRowsView,
  SteelScopeView,
  SteelSlopeView,
  SteelSplitView,
} from './steel-rows-view';
import { shownOf } from './steel-shown';

/**
 * What the sheets of a row, of All steel, of the floor's fall and of a slab joint show
 * (`T-M05-005`), from the design and the steel its maker made.
 */

/** What the sheets read: the design, its made steel, and the market's facts. */
export interface RowsSource {
  readonly document: StudioDocument | null;
  readonly made: SteelMade | null;
  readonly facts: SteelMarketFacts;
}

/** A row's number as the list says it: its table's place, from 1. */
export const rowNameOf = (table: number): number => table + 1;

/** The panels a row holds. */
const rowPanels = (document: StudioDocument | null, row: string | undefined): number => {
  const panel = document?.panels?.rows.find((one) => one.id === row);
  return panel === undefined ? 0 : filledCells(panel).length;
};

/** The switch of a sheet: what *All rows* reaches, and the rows that keep their own. */
export function scopeOf(
  document: StudioDocument | null,
  scopes: readonly PartScope[],
  on: PartScope,
  own: (hand: SteelHand) => boolean,
): SteelScopeView {
  const rows = document?.steel?.rows ?? [];
  const keep = rows.filter((row) => row.hand !== undefined && own(row.hand)).length;
  return { scopes, on, rows: rows.length, keep };
}

/** The braces a sheet shows: the row's own word, else its frame's for every row, else the rule. */
const bracesOf = (frame: SteelFrame, hand: SteelHand | undefined): SteelBracesWay => {
  const word = typeof hand?.braces === 'string' ? hand.braces : frame.braces;
  return word ?? 'rule';
};

/** How many tiers of panels a row stands in. */
const tiersOf = (document: StudioDocument | null, row: string): number =>
  document?.panels?.rows.find((one) => one.id === row)?.up ?? 1;

/** Purlins under each panel: a hand's, counted under its tiers, else the frame's; and the counts beside it. */
function purlinsOf(frame: SteelFrame, hand: SteelHand | undefined, tiers: number) {
  if (frame.parts.purlin === null) return null;
  const each =
    hand?.purlins === undefined ? frame.purlins : hand.purlins.length / Math.max(1, tiers);
  const n = STEEL_PURLIN_COUNTS.reduce((best, count) =>
    Math.abs(count - each) < Math.abs(best - each) ? count : best,
  );
  const [fewest, most] = [STEEL_PURLIN_COUNTS[0], STEEL_PURLIN_COUNTS.at(-1)];
  return { n, fewer: n !== fewest, more: n !== most };
}

/** A row's spacing and ends as its sheet shows them: every frame's for all, else its own hand's. */
function numbersOf(frame: SteelFrame, hand: SteelHand | undefined, all: boolean) {
  if (all) return { span: frame.spanM, end: frame.endM };
  if (hand?.lines !== undefined) return { span: undefined, end: undefined };
  return { span: hand?.spanM ?? frame.spanM, end: hand?.endM ?? frame.endM };
}

/**
 * A new spacing asks first where any row it reaches has its legs written down, not only the first:
 * every row, or these tables' rows.
 */
function linesAsked(
  document: StudioDocument | null,
  made: SteelMade,
  to: 'all' | readonly number[],
): boolean {
  if (document === null) return false;
  const rows = to === 'all' ? to : to.flatMap((table) => made.rows[table]?.rows[0] ?? []);
  return rowsWithLines(document, rows).length > 0;
}

/** A row's sheet, or the rows picked in All steel (every number the first one's). */
export function rowSheetOf(
  { document, made }: RowsSource,
  foot: StructureFoot | null,
  picked: readonly number[] | null,
): SteelRowSheetView | null {
  if (foot?.kind !== 'row' || made === null) return null;
  const table = picked?.[0] ?? foot.row;
  const at = steelRowAt(document, made, table);
  const row = made.rows[table];
  if (at === null || row === undefined) return null;
  const { own, frame } = at;
  const all = picked === null && foot.scope === 'all';
  const lines = linesAsked(document, made, all ? 'all' : (picked ?? [table]));
  const hand = all ? undefined : own.hand;
  const { span, end } = numbersOf(frame, hand, all);
  const apart = apartOf(row);
  const scope = scopeOf(document, ['row', 'all'], foot.scope, (one) => one.spanM !== undefined);
  return {
    table,
    name: rowNameOf(table),
    panels: rowPanels(document, own.row),
    picked: picked?.length ?? null,
    span: steelLengthOf('span', span, apart ?? frame.spanM.metres),
    apart: apart === null ? null : { pairs: row.lines.length, apartM: apart },
    end: steelLengthOf('end', end, rowEndsOf(made, table)[0] ?? 0),
    purlins: purlinsOf(frame, hand, tiersOf(document, own.row)),
    braces: bracesOf(frame, hand),
    shield: hand?.shield ?? frame.shield,
    lines,
    scope: picked === null ? scope : null,
  };
}

/** A table's own steel, kg: each bar's length by its section's weight a metre. */
function kgOf(made: SteelMade, table: number): number | null {
  const row = made.rows[table];
  if (row === undefined) return null;
  let kg = 0;
  for (let i = row.bars[0]; i < row.bars[1]; i++)
    kg += (made.bars.long[i] as number) * (made.sizes[barSizeKey(made.bars, i)]?.kgM ?? 0);
  return Math.round(kg);
}

/** All steel, rows grouped by roof, and the rows picked. */
export function rowsListOf(
  { document, made }: RowsSource,
  foot: StructureFoot | null,
  picked: readonly number[] | null,
  lit: number | null,
  /** The panel rows whose walkway offer was put off (*Not now*), by id. */
  later: readonly string[] = [],
): SteelRowsView | null {
  if (foot?.kind !== 'rows' || made === null || document === null) return null;
  const steel = document.steel;
  const frames = new Map((steel?.frames ?? []).map((frame) => [frame.id, frame]));
  const ownOf = new Map((steel?.rows ?? []).map((row) => [row.row, row]));
  const roofOf = new Map((document.panels?.rows ?? []).map((row) => [row.id, row.on]));
  const groups = new Map<string, SteelRowLine[]>();
  made.rows.forEach((row, table) => {
    const lead = row.rows[0];
    const own = lead === undefined ? undefined : ownOf.get(lead);
    const roof = (lead === undefined ? undefined : roofOf.get(lead)) ?? '';
    const line: SteelRowLine = {
      table,
      name: rowNameOf(table),
      panels: row.rows.reduce((sum, id) => sum + rowPanels(document, id), 0),
      legs: row.legs,
      kg: kgOf(made, table),
      changed: own?.hand !== undefined,
      size: shownOf(frames.get(row.frame)),
      walkLater: row.rows.some((id) => later.includes(id)),
    };
    groups.set(roof, [...(groups.get(roof) ?? []), line]);
  });
  const changed = (steel?.rows ?? []).filter((row) => row.hand !== undefined).length;
  return {
    groups: [...groups].map(([roof, rows]) => ({
      roof: roofNameOf(
        document,
        document.roofs.findIndex((each) => each.id === roof),
      ),
      rows,
    })),
    count: made.rows.length,
    changed,
    picked,
    lit,
  };
}

/** The front legs of the rows on a roof, shortest and longest; `null` with none made. */
function frontLegsOf(made: SteelMade, document: StudioDocument, roof: string) {
  const on = new Set(
    (document.panels?.rows ?? []).filter((row) => row.on === roof).map((r) => r.id),
  );
  const front = legEndCode('front');
  const lengths = made.rows.flatMap((row) =>
    on.has(row.rows[0] ?? '')
      ? frontOf(legsOf(made, row))
          .filter((leg) => leg.end === front)
          .map((leg) => leg.top[2] - leg.floor[2])
      : [],
  );
  return lengths.length === 0
    ? null
    : ([Math.min(...lengths), Math.max(...lengths)] as const satisfies readonly [number, number]);
}

/** A floor's fall. */
export function slopeOf(
  { document, made, facts }: RowsSource,
  foot: StructureFoot | null,
): SteelSlopeView | null {
  if (foot?.kind !== 'slope' || document === null) return null;
  const floor = document.steel?.floors.find(
    (one) => one.on === foot.roof && one.side === undefined,
  );
  return {
    roof: foot.roof,
    fallIn: floor?.fallIn?.value ?? null,
    start: facts.fallIn,
    min: STEEL_FALL_IN.min,
    max: STEEL_FALL_IN.max,
    legsM: made === null ? null : frontLegsOf(made, document, foot.roof),
  };
}

/** The cut a slab joint of its floor makes in a row, not said to be elsewhere; `null` with none. */
function rowCutOf(document: StudioDocument, row: PanelRow, notHere: readonly string[]) {
  const spec = document.panels?.kinds.find((kind) => kind.id === row.kind)?.spec;
  const size = spec === undefined ? null : panelSizeOf(spec, row.way);
  const floor = document.steel?.floors.find((one) => one.on === row.on && one.side === undefined);
  if (size === null) return null;
  for (const [i, joint] of (floor?.joints ?? []).entries()) {
    const key = `${row.id}|${row.on}|${i}`;
    const first = notHere.includes(key) ? null : slabJointCutOf(row, rowLayOf(row, size), joint);
    if (first !== null) return { key, first };
  }
  return null;
}

/** The first row with steel a marked slab joint crosses, not said to be elsewhere. */
export function splitOf(
  { document, facts }: RowsSource,
  notHere: readonly string[],
): SteelSplitView | null {
  const steel = document?.steel;
  if (document === null || steel === undefined) return null;
  const frameOf = frameOfRow(document);
  for (const own of steel.rows) {
    const row = document.panels?.rows.find((one) => one.id === own.row);
    const cut = row === undefined ? null : rowCutOf(document, row, notHere);
    if (row === undefined || cut === null) continue;
    const apartM = frameOf(row.id)?.rules.splitGapM ?? facts.rules.splitGapM;
    return { key: cut.key, row: row.id, first: cut.first, second: row.across - cut.first, apartM };
  }
  return null;
}
