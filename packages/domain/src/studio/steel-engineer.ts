import type { StudioDocument } from './document';
import { roofMaterialLike } from './panel-holds';
import { panelsOf } from './panels-edit';
import type { SteelFloor, SteelFrame, SteelFrameId, SteelLimits, SteelReady } from './steel';
import { floorOn } from './steel-card';
import { floorIsSlab } from './steel-floor-asks';
import type { SteelCardNote } from './steel-notes';
import { rowsOnFrames } from './steel-own-frames';
import { frameNamedBy } from './steel-ready';

/**
 * The list an engineer checks (`T-M05-005`): each line one fact and where it comes from — the
 * frames and the source of their sizes, every start value nobody changed, every note the maker raised,
 * the facts of the place, the weight on the feet. It judges nothing: never safe, never enough. Who
 * signs, and the papers, are the Result step's; this list only shows.
 */

/** A start value of the product's own or the pack's that a person left as it came: ours, confirm. */
export const ENGINEER_STARTS = [
  'sizes',
  'spacing',
  'clamp',
  'blocks',
  'bolts',
  'braces',
  'zinc',
  'level',
  'coat',
] as const;
export type EngineerStart = (typeof ENGINEER_STARTS)[number];

/** What the maker and the design raise for an engineer, beside the card's own notes. */
export type EngineerNote =
  | SteelCardNote
  /** Rows whose low edge stands under the pack's least. */
  | { readonly kind: 'low_edge'; readonly rows: number; readonly leastM: number }
  /** Rows people walk under: the free height under the beams. */
  | { readonly kind: 'walk_under'; readonly rows: number; readonly freeM: number | null }
  /** A frame on weights with no weight from a maker's table yet. */
  | { readonly kind: 'weights' }
  /** Rail-less brackets on a sheet: its thickness and its ribs. */
  | { readonly kind: 'railless'; readonly sheetMm: number; readonly ribMm: number }
  /** A cable frame's pull, and what takes it. */
  | {
      readonly kind: 'cable';
      readonly maker: string;
      readonly anchor: NonNullable<SteelFloor['cableAnchor']> | null;
    }
  /** An in-roof kit: heat behind the panels, and the maker's test papers. */
  | { readonly kind: 'in_roof'; readonly maker: string }
  /** A pergola whose beams no source sizes. */
  | { readonly kind: 'pergola' }
  /** Walkways: their loads and anchors. */
  | { readonly kind: 'walks'; readonly count: number }
  /** Caps on column stubs carry the frame. */
  | { readonly kind: 'caps' }
  /** A waterproof coat round the blocks, made good by others. */
  | { readonly kind: 'coat_others'; readonly roofs: number }
  /** No wind shield at the high edge where the market's rule asks one. */
  | { readonly kind: 'shield'; readonly rows: number };

/** A frame of the design as the list names it: its kind, its own name, its source and limits. */
export interface EngineerFrame {
  readonly id: SteelFrameId;
  readonly ready: SteelReady;
  readonly name: string | null;
  /** The kind it is named by: a frame on legs by its real legs (`frameNamedBy`). */
  readonly named: SteelReady;
  /** The company frame it came from, by its row's id. */
  readonly own: string | null;
  readonly limits: SteelLimits;
  readonly rows: number;
}

export interface EngineerList {
  readonly frames: readonly EngineerFrame[];
  readonly starts: readonly EngineerStart[];
  /** The torque the pack's table gives the frame's main joint, Nm; `null`: the maker's value. */
  readonly torqueNm: number | null;
  readonly notes: readonly EngineerNote[];
}

/** What the list reads besides the design. */
export interface EngineerInput {
  /** The card's notes of the design's own steel, as the maker answered it. */
  readonly notes: readonly SteelCardNote[];
  /** The market asks a wind shield on this job (an Indian subsidy job). */
  readonly shieldAsked: boolean;
  /** The free height the market asks under a walk-under frame; `null`: none. */
  readonly walkUnderFreeM: number | null;
  /** The parts list counts caps on column stubs. */
  readonly caps: boolean;
}

/** Every value of a frame that came with it, nobody changed: the list's start values. */
function startsOf(frames: readonly SteelFrame[], document: StudioDocument): EngineerStart[] {
  const steel = document.steel;
  const rows = steel?.rows ?? [];
  const system = (set: { readonly setBy: string } | null) => set !== null && set.setBy === 'system';
  const handed = (key: 'sizes' | 'feet' | 'bolts' | 'braces') =>
    rows.some((row) => row.hand?.[key] !== undefined);
  // A level floor and bare concrete are a slab's own starts: a sheet or tiled roof has neither.
  const onSteel = new Set(rows.map((row) => row.row));
  const steelRoofs = new Set(
    panelsOf(document).rows.flatMap((row) => (onSteel.has(row.id) ? [row.on] : [])),
  );
  const slabs = document.roofs
    .filter((roof) => steelRoofs.has(roof.id) && floorIsSlab(roofMaterialLike(roof, steel?.floors)))
    .map((roof) => floorOn(document, roof.id));
  const has: Record<EngineerStart, boolean> = {
    sizes: !handed('sizes') && frames.some((frame) => Object.values(frame.parts).some(system)),
    spacing: frames.some((frame) => system(frame.spanM)),
    clamp: frames.some((frame) => system(frame.clampShare)),
    blocks:
      !handed('feet') &&
      frames.some((frame) => frame.foot.kind === 'block' || frame.foot.kind === 'tied'),
    bolts: !handed('bolts'),
    braces: !handed('braces'),
    zinc: frames.some((frame) => frame.zincUm !== null),
    level: slabs.length > 0 && slabs.every((floor) => floor?.fallIn === undefined),
    coat: slabs.length > 0 && slabs.every((floor) => floor?.coat === undefined),
  };
  return frames.length === 0 ? [] : ENGINEER_STARTS.filter((start) => has[start]);
}

/** The notes the rows raise: low edges under the market's least, rows people walk under, no shield. */
function rowNotes(
  frames: readonly SteelFrame[],
  document: StudioDocument,
  input: EngineerInput,
): EngineerNote[] {
  const steel = document.steel;
  const onSteel = new Set((steel?.rows ?? []).map((row) => row.row));
  const rows = panelsOf(document).rows.filter((row) => onSteel.has(row.id));
  const least = frames[0]?.rules.lowEdgeM ?? null;
  const low = least === null ? [] : rows.filter((row) => row.low.metres < least);
  const under = rows.filter((row) => row.hold === 'walk_under');
  const unshielded = (steel?.rows ?? []).filter((row) => {
    const frame = frames.find((each) => each.id === row.frame);
    return (row.hand?.shield ?? frame?.shield) === false;
  });
  return [
    ...(least !== null && low.length > 0
      ? [{ kind: 'low_edge', rows: low.length, leastM: least } as const]
      : []),
    ...(under.length > 0
      ? [{ kind: 'walk_under', rows: under.length, freeM: input.walkUnderFreeM } as const]
      : []),
    ...(input.shieldAsked && unshielded.length > 0
      ? [{ kind: 'shield', rows: unshielded.length } as const]
      : []),
  ];
}

/** The notes a frame's own kind raises: weights, rail-less, a cable's pull, an in-roof kit, a pergola. */
function kindNotes(frames: readonly SteelFrame[], document: StudioDocument): EngineerNote[] {
  const notes: EngineerNote[] = [];
  if (frames.some((frame) => frame.ready === 'weights' && frame.ballast === null))
    notes.push({ kind: 'weights' });
  const railless = frames.find((frame) => frame.railless !== undefined)?.railless;
  if (railless !== undefined) {
    const { sheetLeastMm, ribMostMm } = railless;
    notes.push({ kind: 'railless', sheetMm: sheetLeastMm.value, ribMm: ribMostMm.value });
  }
  const cable = frames.find((frame) => frame.cable !== undefined)?.cable;
  if (cable !== undefined) {
    const floors = document.steel?.floors ?? [];
    const anchor = floors.find((floor) => floor.cableAnchor !== undefined)?.cableAnchor;
    notes.push({ kind: 'cable', maker: cable.maker, anchor: anchor ?? null });
  }
  const inRoof = frames.find((frame) => frame.inRoof !== undefined)?.inRoof;
  if (inRoof !== undefined) notes.push({ kind: 'in_roof', maker: inRoof.maker });
  if (frames.some((frame) => frame.pergola !== undefined && frame.pergola.beams === null))
    notes.push({ kind: 'pergola' });
  return notes;
}

/** The notes of what stands round the steel: walkways, column-stub caps, a coat made good by others. */
function roundNotes(document: StudioDocument, input: EngineerInput): EngineerNote[] {
  const steel = document.steel;
  const walks = steel?.walks.length ?? 0;
  const coated = (steel?.floors ?? []).filter(
    (floor) => floor.coat === 'waterproof' && floor.coatScope !== 'ours',
  );
  return [
    ...(walks > 0 ? [{ kind: 'walks', count: walks } as const] : []),
    ...(input.caps ? [{ kind: 'caps' } as const] : []),
    ...(coated.length > 0 ? [{ kind: 'coat_others', roofs: coated.length } as const] : []),
  ];
}

/** The list of the design's steel; empty with no steel chosen. */
export function engineerListOf(document: StudioDocument, input: EngineerInput): EngineerList {
  const steel = document.steel;
  if (steel === undefined || steel.rows.length === 0)
    return { frames: [], starts: [], torqueNm: null, notes: [] };
  const counts = rowsOnFrames(steel);
  const used = steel.frames.filter((frame) => (counts.get(frame.id) ?? 0) > 0);
  const main = used[0];
  return {
    frames: used.map((frame) => ({
      id: frame.id,
      ready: frame.ready,
      name: frame.name ?? null,
      named: frameNamedBy(frame),
      own: frame.own ?? null,
      limits: frame.limits,
      rows: counts.get(frame.id) ?? 0,
    })),
    starts: startsOf(used, document),
    torqueNm: main?.bolts.rafter_purlin.torqueNm ?? main?.bolts.leg_rafter.torqueNm ?? null,
    notes: [
      ...input.notes,
      ...rowNotes(used, document, input),
      ...kindNotes(used, document),
      ...roundNotes(document, input),
    ],
  };
}
