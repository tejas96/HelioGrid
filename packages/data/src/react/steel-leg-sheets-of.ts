import {
  isSizedPart,
  LEG_SHAPES,
  type LegShape,
  type PartScope,
  panelsOf,
  partRowsOf,
  partScopesShown,
  SIZED_SCOPES,
  type SizedPart,
  type SteelMarketFacts,
  type SteelPick,
  type SteelSize,
  type StudioDocument,
  steelSectionName,
  steelSizeOf,
} from '@heliogrid/domain';
import {
  barCodeOf,
  barKindOf,
  barSizeKey,
  dot3,
  flat3,
  type HandDesign,
  type HandReady,
  handReadyOf,
  legEndCode,
  minus3,
  pointOf,
  rowNumbersOf,
  rowsNumberHeld,
  rowsShadeOf,
  type SteelMade,
} from '@heliogrid/domain/studio-kernel';
import type { TableAxis } from './steel-leg-of';
import type {
  SteelHeightFigure,
  SteelHeightSheet,
  SteelShapeSheet,
  SteelSizeOffer,
} from './steel-legs-view';
import { steelPartAt } from './steel-pick';

/**
 * The picked leg's two sheets as the step shows them (`T-M05-005`): the sections the
 * market carries for each of the eight shapes, and the row's height read with the Panels step's own
 * numbers, so the two steps say one height.
 */

const RAFTER = barCodeOf('rafter');
const FRONT = legEndCode('front');
const BACK = legEndCode('back');

/** Each leg shape's sections in the pack, lightest first, and what a typed one of it is made of. */
export function legOffersOf(facts: SteelMarketFacts) {
  const offers = {} as Record<LegShape, SteelSizeOffer[]>;
  const like = {} as Record<LegShape, Pick<SteelSize, 'mat' | 'grade'>>;
  for (const shape of LEG_SHAPES) {
    const own = facts.sections.filter((section) => section.shape === shape);
    offers[shape] = own
      .map((section) => {
        const size = steelSizeOf(facts, section.key);
        if (size === null) return null;
        return { key: section.key, size, name: steelSectionName(size), source: section.source };
      })
      .filter((offer) => offer !== null)
      .sort((a, b) => a.size.kgM - b.size.kgM);
    const first = own[0] ?? facts.sections[0];
    like[shape] = { mat: first?.mat ?? 'steel', grade: first?.grade ?? '' };
  }
  return { offers, like };
}

/** Under this many kilos a change is said to a tenth: one leg's new section moves less than a kilo. */
const KG_TENTHS_UNDER = 10;

/** Kilos more or less as the foot of the sheet says them: whole kilos, a small change to a tenth. */
const kgSaid = (kg: number): number =>
  Math.abs(kg) < KG_TENTHS_UNDER ? Math.round(kg * 10) / 10 : Math.round(kg);

/** What the height's switch offers: a height is its row's, so it has no *This leg*. */
const HEIGHT_SCOPES: readonly PartScope[] = ['row', 'all'];

/** The part a section sheet sizes, by the bar picked; `null` for a pick no sheet sizes. */
export function sizedPartOf(pick: SteelPick): SizedPart | null {
  if (pick.part !== 'bar') return null;
  const kind = barKindOf(pick.kind);
  if (kind === 'cross' || kind === 'knee') return 'brace';
  return kind !== null && isSizedPart(kind) ? kind : null;
}

/** The switch as this part reads it: a scope it has no room for starts at its first. */
export function sizedScopeOf(part: SizedPart, scope: PartScope): PartScope {
  const scopes = SIZED_SCOPES[part];
  return scopes.includes(scope) ? scope : (scopes[0] ?? 'row');
}

/** The section sheet for the picked part; `null` where the pick is no part a sheet sizes. */
export function shapeSheetOf(input: {
  readonly made: SteelMade;
  readonly document: StudioDocument | null;
  readonly pick: SteelPick;
  readonly offers: ReturnType<typeof legOffersOf>;
  readonly scope: SteelShapeSheet['scope'];
  readonly kgFrom: number | null;
  readonly kgNow: number | null;
}): SteelShapeSheet | null {
  const { made, pick } = input;
  const part = sizedPartOf(pick);
  const bar = steelPartAt(made, pick);
  const lead = made.rows[pick.row]?.rows[0];
  if (part === null || bar === null || lead === undefined) return null;
  const size = made.sizes[barSizeKey(made.bars, bar)] ?? null;
  const { rows, keep } = partRowsOf(input.document?.steel, lead, part);
  const { kgFrom, kgNow } = input;
  const shown = partScopesShown(SIZED_SCOPES[part], sizedScopeOf(part, input.scope), rows);
  return {
    part,
    size,
    offers: input.offers.offers,
    like: input.offers.like,
    scope: shown.on,
    scopes: shown.scopes,
    rows,
    keep,
    kgMore: kgFrom === null || kgNow === null ? null : kgSaid(kgNow - kgFrom),
  };
}

/** The panel row a table leads with, ready for the Panels step's numbers, with its table's other rows. */
export function heightReadyOf(design: HandDesign, made: SteelMade, table: number) {
  const [lead, ...beside] = made.rows[table]?.rows ?? [];
  return lead === undefined ? null : handReadyOf(design, lead, beside);
}

/** The small side view of the picked line, true to size, from the floor under its front foot. */
function figureOf(made: SteelMade, axis: TableAxis, line: number, lowM: number, tiltDeg: number) {
  const legs = axis.legs.filter((leg) => leg.line === line);
  const front = legs[0];
  if (front === undefined) return null;
  const across = flat3([axis.up[0], axis.up[1], 0]);
  const floor = front.floor[2];
  const xOf = (at: readonly [number, number, number]) => dot3(minus3(at, front.base), across);
  // Each leg is said by its own length, as its mark on the steel and the line under the figure say it,
  // rounded once where it is written; `top` only draws it.
  const shown = legs
    .map((leg) => ({
      x: xOf(leg.base),
      top: leg.top[2] - floor,
      long: made.bars.long[leg.bar] ?? 0,
    }))
    .sort((a, b) => a.x - b.x);
  const row = made.rows[axis.table];
  let span: [number, number] = [(shown[0]?.x ?? 0) - lowM / 2, (shown.at(-1)?.x ?? 0) + lowM / 2];
  for (let i = row?.bars[0] ?? 0; i < (row?.bars[1] ?? 0); i++) {
    if (made.bars.line[i] !== line || made.bars.kind[i] !== RAFTER) continue;
    span = [xOf(pointOf(made.bars.from, i)), xOf(pointOf(made.bars.to, i))];
  }
  const rise = Math.tan((tiltDeg * Math.PI) / 180) * (span[1] - span[0]);
  const figure: SteelHeightFigure = {
    tiltDeg,
    lowM,
    legs: shown,
    panel: [
      [span[0], lowM],
      [span[1], lowM + rise],
    ],
  };
  return figure;
}

/** The row's height sheet for the picked leg's table; `null` where the row cannot be read. */
export function heightSheetOf(input: {
  readonly made: SteelMade;
  readonly ready: HandReady;
  readonly axis: TableAxis;
  readonly pick: SteelPick;
  readonly facts: SteelMarketFacts;
  readonly scope: SteelHeightSheet['scope'];
}): Omit<SteelHeightSheet, 'sun'> & { readonly shaded: number | null } {
  const { made, ready, axis, pick, facts, scope } = input;
  const { row } = ready;
  const low = rowNumbersOf(ready, row).find((number) => number.key === 'low');
  const metres = row.low.metres;
  const leastM = facts.rules.lowEdgeM;
  // The rule's least is the sheet's own floor: the slider never offers a low edge under what it says,
  // unless the row stands lower now, which the slider still holds.
  const min = Math.max(low?.min ?? metres, Math.min(leastM, metres));
  const max = low?.max ?? metres;
  const legs = axis.legs.filter((leg) => leg.line === pick.line);
  const lengthOf = (end: number) => {
    const leg = legs.find((one) => one.end === end);
    return leg === undefined ? null : (made.bars.long[leg.bar] ?? 0);
  };
  const rows = panelsOf(ready.design.document).rows;
  const all = rowsNumberHeld(ready, 'low', metres, true);
  const shown = partScopesShown(HEIGHT_SCOPES, scope, all.length);
  const shade = rowsShadeOf(ready, rows, shown.on === 'all');
  return {
    number: rows.findIndex((one) => one.id === row.id) + 1,
    // The Panels step's own number: typed as far as it slides, as on that step.
    low: { metres, hand: row.low.setBy === 'person', min, max, typed: { min, max } },
    leastM,
    walkUnderM: facts.rules.walkUnderFreeM ?? facts.rules.headRoomM,
    frontM: lengthOf(FRONT),
    backM: lengthOf(BACK),
    figure: pick.line === null ? null : figureOf(made, axis, pick.line, metres, row.tilt.degrees),
    scope: shown.on === 'all' ? 'all' : 'row',
    scopes: shown.scopes,
    rows: all.length,
    shaded: shade?.rows ?? null,
  };
}
