/**
 * The kinds of the steel maker's parts (`T-M05-005`): each bar's and each small part's code, and the
 * sets the makers, the checker and the list read them by. Read from `steel-maker.ts`.
 */

/**
 * The bars, each code its place in this list. A code never changes once given: a new kind goes at the
 * end. `long` is a long bar of a sideways row lying on the legs; `rail` a short rail up its tilt;
 * `cross` a brace front to back on one line; `knee` a walk-under frame's short brace. The kinds after
 * `shield` are the sloped roofs' (`steel-maker-roof.ts`).
 */
export const STEEL_BAR_KINDS = [
  'leg',
  'rafter',
  'purlin',
  'long',
  'rail',
  'brace',
  'cross',
  'knee',
  'beam',
  'base',
  'rod',
  'shield',
  'roof_rail',
  'short_rail',
  'under_rail',
  'cable',
  'post',
] as const;
export type SteelBarKind = (typeof STEEL_BAR_KINDS)[number];

/**
 * The small parts, coded as the bars are. The kinds after `cap` are the sloped roofs', and a new kind
 * goes at the end: `flashing` is a flashed foot on shingle or shake; `lip_plate` the plate welded over a
 * C leg's lips where a brace meets its open side; `hanger` a hanger bolt, `line_anchor` a cable frame's
 * anchor, `no_rib` a rail-less clamp point with no rib in its range (a mark, never a part), `gutter` and
 * `downpipe` a pergola's rain, and `edge_flashing` an in-roof kit's strip along its block's edge — those
 * three as long as `long`, counted in metres.
 */
export const STEEL_SPOT_KINDS = [
  'plate',
  'block',
  'anchor',
  'bolt',
  'cleat',
  'splice',
  'mid',
  'end',
  'panel_bolt',
  'mat',
  'earth',
  'cap',
  'hook',
  'bracket',
  'seam_clamp',
  'screw',
  'roof_foot',
  'flashing',
  'tray',
  'lip_plate',
  'hanger',
  'line_anchor',
  'no_rib',
  'gutter',
  'downpipe',
  'edge_flashing',
] as const;
export type SteelSpotKind = (typeof STEEL_SPOT_KINDS)[number];

/** Small parts that only mark a place: drawn, never bought. */
export const SPOT_MARKS: ReadonlySet<SteelSpotKind> = new Set(['no_rib']);
/** Small parts bought by the metre, as long as their `long`. */
export const SPOT_LENGTHS: ReadonlySet<SteelSpotKind> = new Set([
  'gutter',
  'downpipe',
  'edge_flashing',
]);

/** The small parts whose `key` names a foot: a plate, a block, a cap, a mat. */
export const FOOT_SPOT_KINDS = [
  'plate',
  'block',
  'cap',
  'mat',
] as const satisfies readonly SteelSpotKind[];
/** The small parts whose `key` names a section: a joint plate (the section it joins), a cleat (its angle). */
export const SIZE_SPOT_KINDS = ['splice', 'cleat'] as const satisfies readonly SteelSpotKind[];
export type FootSpot = (typeof FOOT_SPOT_KINDS)[number];
export type SizeSpot = (typeof SIZE_SPOT_KINDS)[number];
/** The small parts a bolt fastens: each carries its own in `bolt`, a person's where they set one. */
export type BoltSpot = 'cleat' | 'mid' | 'end' | 'splice' | 'panel_bolt' | 'bolt' | 'anchor';

const BAR_CODE = new Map<SteelBarKind, number>(STEEL_BAR_KINDS.map((kind, code) => [kind, code]));
const SPOT_CODE = new Map<SteelSpotKind, number>(
  STEEL_SPOT_KINDS.map((kind, code) => [kind, code]),
);
export const barKindOf = (code: number): SteelBarKind | null => STEEL_BAR_KINDS[code] ?? null;
export const spotKindOf = (code: number): SteelSpotKind | null => STEEL_SPOT_KINDS[code] ?? null;
export const barCodeOf = (kind: SteelBarKind): number => BAR_CODE.get(kind) ?? 0;
export const spotCodeOf = (kind: SteelSpotKind): number => SPOT_CODE.get(kind) ?? 0;
export const FOOT_SPOTS: ReadonlySet<number> = new Set(FOOT_SPOT_KINDS.map(spotCodeOf));
export const SIZE_SPOTS: ReadonlySet<number> = new Set(SIZE_SPOT_KINDS.map(spotCodeOf));

const OVERHEAD_KINDS = [
  'rafter',
  'purlin',
  'long',
  'rail',
  'brace',
  'cross',
  'knee',
  'beam',
  'rod',
] as const satisfies readonly SteelBarKind[];
/** The bars a person could stand under: not the legs, the posts or what lies on the floor. */
export const OVERHEAD_BARS: ReadonlySet<number> = new Set(OVERHEAD_KINDS.map(barCodeOf));
/**
 * The bars that may not pass over a hatch, a skylight or a vent: every bar over the floor, the rails
 * and short rails that lie on a sloped roof, a cable frame's lines and a weights frame's base rail.
 */
export const OPENING_BARS: ReadonlySet<number> = new Set(
  (
    [
      ...OVERHEAD_KINDS,
      'shield',
      'roof_rail',
      'short_rail',
      'under_rail',
      'cable',
      'base',
    ] as const satisfies readonly SteelBarKind[]
  ).map(barCodeOf),
);

/**
 * The half-width a small part on a roof keeps for itself — a hook's, a hanger's or a bracket's foot, a
 * cable frame's anchor plate — beside the frame's clear gap (ours, confirm).
 */
export const SPOT_HALF_M = 0.05;
