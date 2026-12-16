import {
  LEG_SHAPES,
  type LegShape,
  legRowsOf,
  panelsOf,
  type SteelMarketFacts,
  type SteelPick,
  type SteelSize,
  type StudioDocument,
  steelSectionName,
  steelSizeOf,
} from '@heliogrid/domain';
import {
  barCodeOf,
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
import { pickedLeg, type TableAxis } from './steel-leg-of';
import type {
  SteelHeightFigure,
  SteelHeightSheet,
  SteelShapeSheet,
  SteelSizeOffer,
} from './steel-legs-view';

/**
 * The picked leg's two sheets as the step shows them (`T-M05-005`, `M08`, `M19`): the sections the
 * market carries for each of the eight shapes, and the row's height read with the Panels step's own
 * numbers, so the two steps say one height.
 */

const MM = 1_000;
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

/** The legs' section sheet (`M08`) for the picked leg; `null` where the pick is no leg. */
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
  const leg = pickedLeg(made, pick);
  const lead = made.rows[pick.row]?.rows[0];
  if (leg === null || lead === undefined) return null;
  const size = made.sizes[barSizeKey(made.bars, leg.bar)] ?? null;
  const { rows, keep } = legRowsOf(input.document?.steel, lead);
  const { kgFrom, kgNow } = input;
  return {
    size,
    offers: input.offers.offers,
    like: input.offers.like,
    scope: input.scope,
    rows,
    keep,
    kgMore: kgFrom === null || kgNow === null ? null : Math.round(kgNow - kgFrom),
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
  const shown = legs
    .map((leg) => ({ x: xOf(leg.base), top: leg.top[2] - floor }))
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

/** The row's height sheet (`M19`) for the picked leg's table; `null` where the row cannot be read. */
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
  const min = low?.min ?? metres;
  const max = low?.max ?? metres;
  const legs = axis.legs.filter((leg) => leg.line === pick.line);
  const lengthOf = (end: number) => {
    const leg = legs.find((one) => one.end === end);
    return leg === undefined ? null : Math.round((made.bars.long[leg.bar] ?? 0) * MM) / MM;
  };
  const rows = panelsOf(ready.design.document).rows;
  const all = rowsNumberHeld(ready, 'low', metres, true);
  const shade = rowsShadeOf(ready, rows, scope === 'all');
  return {
    number: rows.findIndex((one) => one.id === row.id) + 1,
    low: { metres, hand: row.low.setBy === 'person', min, max, slideMin: min, slideMax: max },
    leastM: facts.rules.lowEdgeM,
    walkUnderM: facts.rules.walkUnderFreeM ?? facts.rules.headRoomM,
    frontM: lengthOf(FRONT),
    backM: lengthOf(BACK),
    figure: pick.line === null ? null : figureOf(made, axis, pick.line, metres, row.tilt.degrees),
    scope,
    rows: all.length,
    shaded: shade?.rows ?? null,
  };
}
