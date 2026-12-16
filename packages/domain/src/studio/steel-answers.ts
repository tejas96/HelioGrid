import type { StudioDocument } from './document';
import { rowMovedTo } from './panel-row-edit';
import { panelSizeOf, rowLayOf } from './panel-rows';
import type { PanelFacts } from './panels';
import { panelsOf, rowsMoved } from './panels-edit';
import type { RoofMaterial } from './roof-material';
import { roofMaterialPicked } from './roof-material-set';
import {
  type LegEnd,
  type PartId,
  type PergolaRain,
  partIdOf,
  STEEL_FLOORS_MAX,
  STEEL_MAKER,
  STEEL_PERGOLA_SPAN_M,
  type SteelFloor,
  type SteelHand,
  type SteelLine,
  type SteelSize,
  type StudioSteel,
} from './steel';

/**
 * What a person answers in the Structure step before and after its yes (`T-M05-005`, §5, §7.1): the
 * facts of a roof's floor, a panel's clamp range from its manual, and a beam over a thing a leg cannot
 * stand on. Each is one change of the design, one Undo step. An answer given before any steel is chosen
 * is kept in a steel with no frame and no row yet, so the yes later finds it.
 */

/** What a person says of a floor: each fact, or `null` to take it back. */
export type FloorSaid = {
  readonly [Fact in Exclude<keyof SteelFloor, 'on' | 'side'>]?: SteelFloor[Fact] | null;
};

const EMPTY_STEEL: StudioSteel = {
  maker: STEEL_MAKER,
  frames: [],
  rows: [],
  floors: [],
  walks: [],
};

/** The floor with what was said: a fact given set, a `null` one gone. */
function floorWith(floor: SteelFloor, said: FloorSaid): SteelFloor {
  const next: Record<string, unknown> = { ...floor };
  for (const [fact, value] of Object.entries(said)) {
    if (value === null) delete next[fact];
    else if (value !== undefined) next[fact] = value;
  }
  return next as unknown as SteelFloor;
}

/**
 * The design with the same facts said of each roof's own floor; a roof with none yet gets one. The same
 * document past the floors a design keeps.
 */
export function steelFloorsSaid(
  document: StudioDocument,
  roofs: readonly string[],
  said: FloorSaid,
): StudioDocument {
  const steel = document.steel ?? EMPTY_STEEL;
  const own = (floor: SteelFloor) => floor.side === undefined && roofs.includes(floor.on);
  const had = new Set(steel.floors.filter(own).map((floor) => floor.on));
  const added = roofs.filter((roof) => !had.has(roof)).map((on) => floorWith({ on }, said));
  const floors = [
    ...steel.floors.map((floor) => (own(floor) ? floorWith(floor, said) : floor)),
    ...added,
  ];
  if (floors.length > STEEL_FLOORS_MAX) return document;
  return { ...document, steel: { ...steel, floors } };
}

/** The clamp facts a panel's manual gives, as the design keeps them. */
const CLAMP_FACTS = ['clampFromMm', 'clampToMm'] as const satisfies readonly (keyof PanelFacts)[];

/**
 * The design with a panel's clamp range typed from its manual (§5, §7.7): where a clamp may hold it on
 * its clamped edge, from its corner, in mm. It joins the facts a person filled in, as any missing
 * datasheet fact does; the smaller number is always the start.
 */
export function panelClampSaid(
  document: StudioDocument,
  kindIds: readonly string[],
  fromMm: number,
  toMm: number,
): StudioDocument {
  const panels = panelsOf(document);
  const [from, to] = fromMm <= toMm ? [fromMm, toMm] : [toMm, fromMm];
  const kinds = panels.kinds.map((kind) =>
    kindIds.includes(kind.id)
      ? {
          ...kind,
          spec: { ...kind.spec, clampFromMm: Math.round(from), clampToMm: Math.round(to) },
          filledIn: [...new Set([...kind.filledIn, ...CLAMP_FACTS])],
        }
      : kind,
  );
  return { ...document, panels: { ...panels, kinds } };
}

/**
 * A row's hand with every leg line written down, each with an id that never changes (§5): a change that
 * names a line needs them. `lines` are the maker's, metres along the row.
 */
export function handWithLines(
  hand: SteelHand | undefined,
  was: SteelHand['was'],
  lines: readonly number[],
): SteelHand | null {
  if (hand?.lines !== undefined) return hand;
  const written: SteelLine[] = [];
  for (const [i, at] of lines.entries()) {
    const id = partIdOf(i + 1);
    if (id === null) return null;
    written.push({ id, at });
  }
  const last = written.at(-1)?.id;
  const { spanM: _span, endM: _end, ...rest } = hand ?? { was };
  return { ...rest, was: hand?.was ?? was, lines: written, ...(last && { last }) };
}

/**
 * *Put a beam over it* (`E02`, `E29`): the two legs beside a leg that has no free place carry a beam
 * from one to the other over the thing. The row's lines are written down first, so the beam stays on
 * its legs whatever the row does later. `null` where the leg has no line on each side, or nothing changes.
 */
export function steelBeamPut(
  document: StudioDocument,
  row: string,
  lines: readonly number[],
  line: number,
  end: LegEnd,
  size: SteelSize,
): StudioDocument | null {
  const steel = document.steel;
  const own = steel?.rows.find((one) => one.row === row);
  const panels = document.panels?.rows.find((one) => one.id === row);
  if (steel === undefined || own === undefined || panels === undefined) return null;
  const was = { across: panels.across, way: panels.way, up: panels.up };
  const hand = handWithLines(own.hand, was, lines);
  const ids = hand?.lines?.map((one) => one.id) ?? [];
  const from: PartId | undefined = ids[line - 1];
  const to: PartId | undefined = ids[line + 1];
  if (hand === null || from === undefined || to === undefined) return null;
  const beams = hand.beams ?? [];
  if (beams.some((beam) => beam.from === from && beam.to === to && beam.end === end)) return null;
  const next: SteelHand = { ...hand, beams: [...beams, { from, to, end, size }] };
  return {
    ...document,
    steel: {
      ...steel,
      rows: steel.rows.map((one) => (one === own ? { ...one, hand: next } : one)),
    },
  };
}

/** What a person sets of a pergola (`R18`): its posts apart at most, and how rain goes. */
export interface PergolaSaid {
  readonly spanM?: number;
  readonly rain?: PergolaRain;
}

/** The design with every pergola frame's posts apart and rain as said, inside what a reader takes. */
export function steelPergolaSaid(document: StudioDocument, said: PergolaSaid): StudioDocument {
  const steel = document.steel;
  if (steel === undefined) return document;
  const frames = steel.frames.map((frame) => {
    if (frame.pergola === undefined) return frame;
    const span =
      said.spanM === undefined
        ? frame.pergola.spanM
        : {
            metres: Math.min(
              STEEL_PERGOLA_SPAN_M.max,
              Math.max(STEEL_PERGOLA_SPAN_M.min, said.spanM),
            ),
            setBy: 'person' as const,
          };
    const pergola = { ...frame.pergola, spanM: span, rain: said.rain ?? frame.pergola.rain };
    return { ...frame, spanM: span, pergola };
  });
  return { ...document, steel: { ...steel, frames } };
}

/**
 * *Fit to the ribs* (`R23`): each row slid along itself by its own offset, the Panels step's move, so
 * the most clamp points land on a rib. A row moved whole keeps its steel.
 */
export function rowsSlidAlong(
  document: StudioDocument,
  slides: ReadonlyMap<string, number>,
): StudioDocument {
  const panels = panelsOf(document);
  const moved = panels.rows.flatMap((row) => {
    const by = slides.get(row.id);
    const spec = panels.kinds.find((kind) => kind.id === row.kind)?.spec;
    const size = spec === undefined ? null : panelSizeOf(spec, row.way);
    if (by === undefined || by === 0 || size === null) return [];
    const { along } = rowLayOf(row, size).sides[0] ?? { along: null };
    if (along === null) return [];
    const flat = Math.hypot(along.east, along.north) || 1;
    const at = {
      east: row.at.east + (along.east / flat) * by,
      north: row.at.north + (along.north / flat) * by,
    };
    return [rowMovedTo(row, at)];
  });
  return moved.length === 0 ? document : rowsMoved(document, moved);
}

/**
 * The roofs read as another material, as a person picks it (§13): *Plan a new metal sheet* makes an
 * asbestos roof a trapezoidal sheet in this design, and *I have a lab paper* makes it fibre cement.
 */
export function roofsMadeOf(
  document: StudioDocument,
  roofs: readonly number[],
  type: RoofMaterial,
): StudioDocument {
  return roofs.reduce((now, index) => roofMaterialPicked(now, index, { type }), document);
}
