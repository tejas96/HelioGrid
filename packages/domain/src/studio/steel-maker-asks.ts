import { MM_PER_M } from '../format/measurement';
import type { StudioDocument } from './document';
import { tableFrontOf } from './panel-holds';
import {
  filledCells,
  normalOf,
  panelSizeOf,
  type RowLay,
  type RowSide,
  rowLayOf,
  type Way,
} from './panel-rows';
import { type RowSurface, rowSurfaceOf } from './panel-stand';
import type { PanelKind, PanelRow } from './panels';
import { upOn } from './roof-cuts';
import type { RoofScene, SceneFace } from './roof-scene';
import type { SteelFrame, SteelRow, StudioSteel } from './steel';
import { minus3, plus3, type SteelNote, type SteelTable, times3, type V3 } from './steel-maker';
import {
  bandDeepOf,
  bandWideOf,
  type SteelBand,
  type SteelRowAsk,
  type SteelSideAsk,
} from './steel-maker-input';

/**
 * Each table of panels as the steel maker reads it (`T-M05-005`), from the app's own reading of a row
 * (`rowLayOf`, `rowSurfaceOf`): a row's sides in its own ways, from the low-left corner of its panels'
 * back. Two rows that stand as one table of two ways (`tableFrontOf`) become one table, the row in
 * front leading: its frame and its hand make the table.
 */

const v3 = (way: Way): V3 => [way.east, way.north, way.up];

/** A row laid out on its surface, with the facts of its panel. */
interface Laid {
  readonly row: PanelRow;
  readonly kind: PanelKind;
  readonly lay: RowLay;
  readonly surface: RowSurface;
  readonly roof: number;
}

/**
 * The low-left corner of a side's panels, on their back: its middle stands where the 3D model puts
 * the panels (`panelUpM`), less half the table along the row and up its tilt.
 */
function cornerOf({ row, lay, surface }: Laid, side: RowSide): V3 {
  const out = normalOf(surface.ground);
  const east = row.at.east + side.off.east;
  const north = row.at.north + side.off.north;
  const square = side.off.east * out.east + side.off.north * out.north + side.off.up * out.up;
  const over = (row.low.metres + lay.riseM / 2 + square) / Math.max(out.up, 1e-6);
  const middle: V3 = [east, north, upOn(surface.deck, { east, north }) + over];
  const wide = bandWideOf(lay);
  const deep = bandDeepOf(lay);
  return minus3(middle, plus3(times3(v3(side.along), wide / 2), times3(v3(side.up), deep / 2)));
}

/** Where a clamp may hold the panel, from its datasheet; `null` until both ends of its range are known. */
function clampOf({ spec }: PanelKind): SteelBand['clamp'] {
  const { clampFromMm: from, clampToMm: to } = spec;
  if (from === undefined || from === null || to === undefined || to === null) return null;
  return { fromM: from / MM_PER_M, toM: to / MM_PER_M, shortSide: spec.clampShortSide === true };
}

function bandOf(laid: Laid, side: number, at: { x: number; s: number }): SteelBand {
  const { row, lay, kind } = laid;
  const holes = kind.spec.holeSpacingMm;
  const perSide = row.across * row.up;
  const filled = new Set(
    filledCells(row)
      .filter((cell) => Math.floor(cell / perSide) === side)
      .map((cell) => cell - side * perSide),
  );
  return {
    ...at,
    size: lay.size,
    gapM: lay.gapM,
    across: row.across,
    tiers: row.up,
    filled,
    panelKg: kind.spec.weightKg,
    holeSpacingM: holes === undefined || holes === null ? null : holes / MM_PER_M,
    frameMm: kind.spec.frameMm ?? null,
    clamp: clampOf(kind),
  };
}

function sidesOf(laid: Laid, behind: Laid | null): SteelSideAsk[] {
  return laid.lay.sides.map((side, k): SteelSideAsk => {
    const table: SteelTable = {
      corner: cornerOf(laid, side),
      a: v3(side.along),
      u: v3(side.up),
      n: v3(side.normal),
      deck: laid.surface.deck,
    };
    const bands = [bandOf(laid, k, { x: 0, s: 0 })];
    const back = behind?.lay.sides[0];
    if (behind !== null && back !== undefined) {
      // The row behind, in the lead's own ways: they lie on one plane.
      const off = minus3(cornerOf(behind, back), table.corner);
      const x = off[0] * table.a[0] + off[1] * table.a[1] + off[2] * table.a[2];
      const s = off[0] * table.u[0] + off[1] * table.u[1] + off[2] * table.u[2];
      bands.push(bandOf(behind, 0, { x, s }));
    }
    return { table, bands };
  });
}

function laidOf(
  document: StudioDocument,
  scene: Pick<RoofScene, 'faces' | 'levels'>,
  row: PanelRow,
): Laid | null {
  const kind = document.panels?.kinds.find((each) => each.id === row.kind);
  const roof = document.roofs.findIndex((each) => each.id === row.on);
  const size = kind === undefined ? null : panelSizeOf(kind.spec, row.way);
  if (kind === undefined || roof < 0 || size === null) return null;
  const surface = rowSurfaceOf(scene, roof, row.at);
  return { row, kind, roof, surface, lay: rowLayOf(row, size, surface.ground) };
}

/** The side of its roof a row lies on, as the model draws it; `null` on a flat roof. */
function faceOf(scene: Pick<RoofScene, 'faces'>, { roof, surface }: Laid): SceneFace | null {
  if (surface.side === null) return null;
  return scene.faces.filter((face) => face.roof === roof)[surface.side] ?? null;
}

const frameOf = (steel: StudioSteel, own: SteelRow): SteelFrame | undefined =>
  steel.frames.find((frame) => frame.id === own.frame);

/** The rows that stand behind another in one table of two ways, by the row they stand behind. */
function tablesOf(rows: readonly PanelRow[], kinds: readonly PanelKind[]): Map<string, PanelRow> {
  const among = { kinds, among: rows };
  const behindOf = new Map<string, PanelRow>();
  for (const row of rows) {
    const front = row.form === 'row' ? tableFrontOf(row, among) : undefined;
    if (front?.form === 'row' && !behindOf.has(front.id)) behindOf.set(front.id, row);
  }
  return behindOf;
}

/**
 * The back row's own frame or hand, which a table its front row leads does not use: the front row's
 * hand holds every change of the table, so any hand on the back row is never read.
 */
function backNotes(own: SteelRow, back: SteelRow | undefined): SteelNote[] {
  if (back === undefined) return [];
  const notes: SteelNote[] = [];
  if (back.frame !== own.frame) notes.push({ kind: 'back_own', row: back.row, what: 'frame' });
  if (back.hand !== undefined) notes.push({ kind: 'back_own', row: back.row, what: 'hand' });
  return notes;
}

/** One table's ask; `null` where its row, panel, roof or frame is gone. */
function askOf(
  document: StudioDocument,
  scene: Pick<RoofScene, 'faces' | 'levels'>,
  table: {
    readonly own: SteelRow | undefined;
    readonly row: PanelRow | undefined;
    readonly back: PanelRow | undefined;
    readonly backOwn: SteelRow | undefined;
  },
  steel: StudioSteel,
  index: number,
): SteelRowAsk | null {
  const { own, row, back } = table;
  const frame = own === undefined ? undefined : frameOf(steel, own);
  const laid = row === undefined ? null : laidOf(document, scene, row);
  if (own === undefined || frame === undefined || laid === null) return null;
  const behind = back === undefined ? null : laidOf(document, scene, back);
  return {
    rows: behind === null || back === undefined ? [own.row] : [own.row, back.id],
    index,
    roof: laid.roof,
    hold: laid.row.hold,
    form: laid.row.form,
    lowM: laid.row.low.metres,
    sides: sidesOf(laid, behind),
    frame,
    hand: own.hand ?? null,
    face: faceOf(scene, laid),
    notes: behind === null ? [] : backNotes(own, table.backOwn),
  };
}

/**
 * Every table of the design's rows with steel, in the order of `steel.rows`; with `only`, the tables
 * of those rows alone, in that order (the rows in sight first). A row whose panel, roof or frame is
 * gone is passed by: it is not drawn, and is dropped once the Structure step names it (`steelTidied`).
 */
export function steelAsksOf(
  document: StudioDocument,
  scene: Pick<RoofScene, 'faces' | 'levels'>,
  steel: StudioSteel,
  only?: readonly string[],
): SteelRowAsk[] {
  const rows = document.panels?.rows ?? [];
  const steelOf = new Map(steel.rows.map((own) => [own.row, own]));
  const behindOf = tablesOf(
    rows.filter((row) => steelOf.has(row.id)),
    document.panels?.kinds ?? [],
  );
  // A row behind another is asked as the table its front row leads.
  const leadOf = new Map([...behindOf].map(([lead, back]) => [back.id, lead]));
  const order = new Set(
    (only ?? steel.rows.map((own) => own.row)).map((id) => leadOf.get(id) ?? id),
  );
  const byId = new Map(rows.map((row) => [row.id, row]));
  const asks: SteelRowAsk[] = [];
  for (const id of order) {
    const back = behindOf.get(id);
    const table = {
      own: steelOf.get(id),
      row: byId.get(id),
      back,
      backOwn: back === undefined ? undefined : steelOf.get(back.id),
    };
    const ask = askOf(document, scene, table, steel, asks.length);
    if (ask !== null) asks.push(ask);
  }
  return asks;
}
