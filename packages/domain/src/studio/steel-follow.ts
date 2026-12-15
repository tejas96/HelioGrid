import type { StudioDocument } from './document';
import { panelSizeOf, type RowLay, rowLayOf } from './panel-rows';
import type { PanelRow } from './panels';
import { laidOf, STEEL_PERGOLA_ROWS_MAX, type SteelHand, type SteelRow } from './steel';

/**
 * The steel follows the panels' own acts (`T-M05-005`, §6): a row split, cut by *Take out* or copied
 * keeps its steel, in the same change, so one Undo takes both back, and a page with no steel maker
 * can do it. A row's leg lines are metres from its first panel edge, so a piece keeps the lines that
 * stand on it, measured again from its own first edge; what a hand named on a line that went to
 * another piece goes with that line. A row gone takes its steel with it at the same change
 * (`steelTidied`).
 */

/** A piece of a row, and where its first panel edge stood along the row it was cut from, in metres. */
export interface RowPiece {
  readonly row: PanelRow;
  readonly fromM: number;
}

/** A line standing on a piece's edge is still on it. */
const EDGE_M = 1e-6;
const MM = 1_000;
/** A place along a row, measured again, kept to the millimetre. */
const toMm = (metres: number) => Math.round(metres * MM) / MM;

/**
 * Where a piece's first panel edge stood along the row it was cut from: a piece stands where its own
 * columns stood, so its middle tells which they were (`rowStretch`).
 */
export function pieceFromM(parent: PanelRow, piece: PanelRow, lay: RowLay): number {
  const pitch = lay.size.alongM + lay.gapM;
  const along = lay.sides[0]?.along;
  const flat = along === undefined ? 0 : along.east ** 2 + along.north ** 2;
  if (along === undefined || flat === 0 || pitch <= 0) return 0;
  const by =
    ((piece.at.east - parent.at.east) * along.east +
      (piece.at.north - parent.at.north) * along.north) /
    flat;
  return Math.round(by / pitch + (parent.across - piece.across) / 2) * pitch;
}

/** A list with nothing left in it is left out. */
const some = <Item>(items: readonly Item[] | undefined): readonly Item[] | undefined =>
  items === undefined || items.length === 0 ? undefined : items;

/** A hand's change, kept on a piece: what names a line keeps it where the line went. */
function handOn(hand: SteelHand, piece: PanelRow, fromM: number, lengthM: number): SteelHand {
  const inside = (at: number) => at >= fromM - EDGE_M && at <= fromM + lengthM + EDGE_M;
  const lines = hand.lines
    ?.filter((line) => inside(line.at))
    .map((line) => ({ ...line, at: Math.max(0, toMm(line.at - fromM)) }));
  const ids = new Set<string>((lines ?? []).map((line) => line.id));
  const onPiece = <Item extends { readonly line?: string }>(items: readonly Item[] | undefined) =>
    some(items?.filter((item) => item.line === undefined || ids.has(item.line)));
  const { lines: _lines, sizes, feet, bolts, braces, joins, beams, rods, ...rest } = hand;
  const kept = {
    lines: some(lines),
    sizes: onPiece(sizes),
    feet: onPiece(feet),
    bolts: onPiece(bolts),
    braces: typeof braces === 'string' ? braces : some(braces?.filter((one) => ids.has(one.at))),
    joins: some(
      joins
        ?.filter((join) => inside(join.at))
        .map((join) => ({ ...join, at: Math.max(0, toMm(join.at - fromM)) })),
    ),
    beams: some(beams?.filter((beam) => ids.has(beam.from) && ids.has(beam.to))),
    rods: some(rods?.filter((rod) => ids.has(rod))),
  };
  return {
    ...rest,
    ...(kept.lines === undefined ? {} : { lines: kept.lines }),
    ...(kept.sizes === undefined ? {} : { sizes: kept.sizes }),
    ...(kept.feet === undefined ? {} : { feet: kept.feet }),
    ...(kept.bolts === undefined ? {} : { bolts: kept.bolts }),
    ...(kept.braces === undefined ? {} : { braces: kept.braces }),
    ...(kept.joins === undefined ? {} : { joins: kept.joins }),
    ...(kept.beams === undefined ? {} : { beams: kept.beams }),
    ...(kept.rods === undefined ? {} : { rods: kept.rods }),
    was: { across: piece.across, way: piece.way, up: piece.up },
  };
}

/**
 * The design with the steel of `parent` handed to the pieces it became (`parent`: the row before).
 * A row cut in two or more writes each piece its own `laid`, as the steel followed the cut in this
 * change; a row left whole keeps its own, so the Structure step names it as changed. A sum that was
 * already old stays old on each piece, so that note is never lost.
 */
export function steelSplit(
  document: StudioDocument,
  parent: PanelRow,
  pieces: readonly RowPiece[],
): StudioDocument {
  const { steel, panels } = document;
  const before = steel?.rows.find((row) => row.row === parent.id);
  if (steel === undefined || before === undefined) return document;
  const spec = panels?.kinds.find((kind) => kind.id === parent.kind)?.spec;
  const old = before.laid !== laidOf(parent, spec);
  const steelOf = ({ row, fromM }: RowPiece): SteelRow => {
    const size = spec === undefined ? null : panelSizeOf(spec, row.way);
    // A panel of no known size: every line from the piece's first edge on stays.
    const width = size === null ? Number.POSITIVE_INFINITY : rowLayOf(row, size).wideM;
    const laid = pieces.length > 1 && !old ? laidOf(row, spec) : before.laid;
    const { hand: _hand, ...plain } = before;
    return {
      ...plain,
      row: row.id,
      laid,
      ...(before.hand === undefined ? {} : { hand: handOn(before.hand, row, fromM, width) }),
    };
  };
  const ids = pieces.map(({ row }) => row.id);
  const rows = steel.rows.flatMap((row) => (row === before ? pieces.map(steelOf) : [row]));
  const pergolas = steel.pergolas?.map((pergola) =>
    pergola.rows.includes(parent.id)
      ? {
          ...pergola,
          rows: [
            ...new Set(pergola.rows.flatMap((row) => (row === parent.id ? ids : [row]))),
          ].slice(0, STEEL_PERGOLA_ROWS_MAX),
        }
      : pergola,
  );
  return {
    ...document,
    steel: { ...steel, rows, ...(pergolas === undefined ? {} : { pergolas }) },
  };
}

/**
 * The design with steel for each copy of a row that has steel, as on the row it copies: the same
 * frame, the same hand and the same sum, since its panels are the same.
 */
export function steelCopied(
  document: StudioDocument,
  copies: readonly { readonly row: string; readonly of: string }[],
): StudioDocument {
  const { steel } = document;
  if (steel === undefined || copies.length === 0) return document;
  const of = new Map(steel.rows.map((row) => [row.row, row]));
  const added = copies.flatMap(({ row, of: from }) => {
    const source = of.get(from);
    return source === undefined ? [] : [{ ...source, row }];
  });
  return added.length === 0
    ? document
    : { ...document, steel: { ...steel, rows: [...steel.rows, ...added] } };
}
