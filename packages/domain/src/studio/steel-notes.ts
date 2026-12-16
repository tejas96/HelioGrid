import type { PanelHold } from './panels';
import type { SteelFloor } from './steel';

/**
 * What the Structure step's card says beside its frames (`T-M05-005`, §13): one note a fact a person
 * should know, the most serious first. None says strong, safe or enough; none turns the yes off.
 */

/**
 * The notes in the order they stand, the most serious first. The kinds a later part of the step
 * finds (an asbestos sheet, the storms of the place, a frame signed for less) keep their place here.
 */
export const STEEL_NOTE_ORDER = [
  /** Asbestos: do not drill. */
  'no_drill',
  /** Where the beams are, under tall frames. */
  'beams',
  /** Over 2 m an engineer draws the frame. */
  'tall',
  /** A slab's thickness is not known where bolts go into it. */
  'slab',
  /** Cyclones passed near here, or the code's wind is high. */
  'cyclones',
  /** What the blocks put on the roof. */
  'blocks',
  /** Lines of legs moved off a thing on the roof. */
  'moved',
  /** Legs that found no free place. */
  'stuck',
  /** A company's frame was signed for less than this roof asks. */
  'signed',
  /** Rows the step makes no steel for yet. */
  'not_made',
  /** The floor is taken as level. */
  'floor_level',
  /** Paint or a waterproof coat, not known, under blocks. */
  'coat',
] as const;
export type SteelNoteKind = (typeof STEEL_NOTE_ORDER)[number];

/** A note of the card, with the numbers it says. */
export type SteelCardNote =
  | { readonly kind: 'beams'; readonly rows: number }
  | { readonly kind: 'tall'; readonly rows: number }
  | { readonly kind: 'slab'; readonly roofs: number }
  | { readonly kind: 'blocks'; readonly count: number; readonly kg: number }
  | { readonly kind: 'moved'; readonly lines: number }
  | { readonly kind: 'stuck'; readonly legs: number }
  | { readonly kind: 'not_made'; readonly rows: number }
  | { readonly kind: 'floor_level' }
  | { readonly kind: 'coat' }
  /** Block feet start tied into the slab: a cyclone passed near, or the code's wind is this high. */
  | { readonly kind: 'cyclones'; readonly why: SteelTiedWhy };

/** Why block feet start tied (§7.1): cyclones passed within 100 km, or the code's wind, in km/h. */
export type SteelTiedWhy =
  | { readonly kind: 'storms' }
  | { readonly kind: 'wind'; readonly kmh: number };

/** A cubic metre of the concrete a block is cast of, in kg. */
export const CONCRETE_KG_M3 = 2_400;
/** Over this free height under the panels an engineer draws the frame. */
export const TALL_FRAME_M = 2;

/** What the notes are worked out from: the rows with steel, what a person said of the floors, the steel made. */
export interface SteelNotesInput {
  readonly rows: readonly {
    readonly roof: string;
    readonly hold: PanelHold;
    readonly lowM: number;
  }[];
  readonly floors: readonly SteelFloor[];
  /** Blocks the steel stands on, and their concrete. */
  readonly blocks: { readonly count: number; readonly concreteM3: number };
  /** Lines of legs the maker moved off a thing, and legs with no free place. */
  readonly moved: number;
  readonly stuck: number;
  /** Rows of the design no maker of this build makes. */
  readonly notMade: number;
  /** Block feet start tied, and why; absent: they start plain. */
  readonly tied?: SteelTiedWhy;
}

const rank = (note: SteelCardNote): number => STEEL_NOTE_ORDER.indexOf(note.kind);

/** Every note of the steel, the most serious first. */
export function steelNotesOf(input: SteelNotesInput): readonly SteelCardNote[] {
  const { rows, floors, blocks } = input;
  const floorOf = (roof: string) => floors.find((floor) => floor.on === roof);
  const tall = rows.filter((row) => row.hold === 'walk_under' || row.lowM > TALL_FRAME_M);
  const beamsUnknown = tall.filter((row) => floorOf(row.roof)?.beams === undefined);
  const boltedRoofs = new Set(rows.filter((row) => row.hold === 'bolted').map((row) => row.roof));
  const slabUnknown = [...boltedRoofs].filter((roof) => floorOf(roof)?.slabMm === undefined);
  const roofs = new Set(rows.map((row) => row.roof));
  const level = [...roofs].some((roof) => floorOf(roof)?.fallIn === undefined);
  const blockRoofs = new Set(rows.filter((row) => row.hold === 'blocks').map((row) => row.roof));
  const coatUnknown = [...blockRoofs].some((roof) => floorOf(roof)?.coat === undefined);
  const notes: SteelCardNote[] = [];
  if (beamsUnknown.length > 0) notes.push({ kind: 'beams', rows: beamsUnknown.length });
  if (tall.length > 0) notes.push({ kind: 'tall', rows: tall.length });
  if (slabUnknown.length > 0) notes.push({ kind: 'slab', roofs: slabUnknown.length });
  if (input.tied !== undefined && rows.some((row) => row.hold === 'blocks')) {
    notes.push({ kind: 'cyclones', why: input.tied });
  }
  if (blocks.count > 0) {
    const kg = Math.round(blocks.concreteM3 * CONCRETE_KG_M3);
    notes.push({ kind: 'blocks', count: blocks.count, kg });
  }
  if (input.moved > 0) notes.push({ kind: 'moved', lines: input.moved });
  if (input.stuck > 0) notes.push({ kind: 'stuck', legs: input.stuck });
  if (input.notMade > 0) notes.push({ kind: 'not_made', rows: input.notMade });
  if (level && rows.length > 0) notes.push({ kind: 'floor_level' });
  if (coatUnknown) notes.push({ kind: 'coat' });
  return notes.sort((a, b) => rank(a) - rank(b));
}
