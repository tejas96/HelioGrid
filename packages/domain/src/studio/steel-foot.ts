import type { LegEnd, SteelJoint } from './steel';
import type { ReadyAsk } from './steel-ready-words';
import type { SteelTap } from './steel-taps';

/**
 * What stands open in the Structure step (`T-M05-005`): one part at its foot. Every part the step
 * will have is named here, so a later screen only adds its own sheet; a part with no screen yet is never
 * opened.
 */

/**
 * A part of the steel a finger picked: the table, its line and end where it stands on one, and its kind
 * by the maker's code (`STEEL_BAR_KINDS`, `STEEL_SPOT_KINDS`). The 3D keeps these for every bar it
 * draws, so a pick and a size read the same part.
 */
export interface SteelPick {
  /** The table, by its place in the maker's answer. */
  readonly row: number;
  /** Its leg line, by its place in the table; `null` for a part on no line. */
  readonly line: number | null;
  readonly end: LegEnd | null;
  readonly mid: number;
  readonly part: 'bar' | 'spot';
  readonly kind: number;
  /**
   * Of several parts of one kind at one place (the purlins of a table, two braces on a line), which,
   * counted from the first the maker made there; absent: the first.
   */
  readonly nth?: number;
}

/** A row's own numbers a mark on the steel opens: its legs apart at most, and its ends. */
export const STEEL_ROW_NUMBERS = ['span', 'end'] as const;
export type SteelRowNumber = (typeof STEEL_ROW_NUMBERS)[number];

/**
 * What a sheet that changes a part changes: this part alone, its row, or every row on its frame.
 * It starts on the part tapped and is never remembered, so one tap never changes 64 legs by surprise.
 */
export const PART_SCOPES = ['part', 'row', 'all'] as const;
export type PartScope = (typeof PART_SCOPES)[number];

/** The frames a maker's own table makes: a cable frame, an in-roof kit. */
export const STEEL_MAKER_FRAMES = ['cable', 'in_roof'] as const;
export type SteelMakerFrame = (typeof STEEL_MAKER_FRAMES)[number];

/** More's own sheets: the company's frames, and the list an engineer checks. */
export const STEEL_OWN_SHEETS = ['frames', 'engineer'] as const;
export type SteelOwnSheet = (typeof STEEL_OWN_SHEETS)[number];

/** The sheets of a frame chosen: a pergola's posts and rain, rail-less points with no rib. */
export const STEEL_FRAME_SHEETS = ['pergola', 'ribs'] as const;
export type SteelFrameSheet = (typeof STEEL_FRAME_SHEETS)[number];

/** A picked leg's own sheets: its section and its row's height. */
export const LEG_SHEETS = ['shape', 'height'] as const;
export type LegSheet = (typeof LEG_SHEETS)[number];

/** Why a line may not be taken out: it ends its run, or the bay left would pass the longest a bay spans. */
export type LegOutRefused = 'end' | 'too_long';

/** A rule-book line a bay passes: the row's own spacing at most, or the one past which a sag rod is asked. */
export interface LegBayRule {
  readonly rule: 'span' | 'sag_rod';
  readonly ruleM: number;
}

/** What the step says of a leg taken out: the bay it left and the line that bay passes, or why it stays. */
export type LegOutSaid =
  | { readonly kind: 'out'; readonly bayM: number; readonly rule: LegBayRule }
  | { readonly kind: 'stays'; readonly why: LegOutRefused };

/** What stands at the foot; with nothing open, the step's bar does (or its one line, while it has no steel). */
export type StructureFoot =
  /** The first offer, and the steel chosen again: the ready frames as pictures, and one yes. */
  | { readonly kind: 'card' }
  /** More: the notes first, then the acts with their names. */
  | { readonly kind: 'more' }
  /** Every note, the most serious first; `from` comes back once it closes. */
  | { readonly kind: 'notes'; readonly from: 'card' | 'more' }
  /** A part picked on the steel: its sheet. */
  | { readonly kind: 'part'; readonly pick: SteelPick }
  /**
   * A picked leg's sheet over its part: its section, or its row's height — a row's own number, so its
   * switch has no *This leg* — the switch's scope, and the steel's kilos as it opened, for the change
   * the sheet made.
   */
  | {
      readonly kind: 'leg';
      readonly sheet: 'shape';
      readonly pick: SteelPick;
      readonly scope: PartScope;
      readonly kgFrom: number | null;
    }
  | {
      readonly kind: 'leg';
      readonly sheet: 'height';
      readonly pick: SteelPick;
      readonly scope: Exclude<PartScope, 'part'>;
      readonly kgFrom: number | null;
    }
  /** Legs to place: a new line, or a copy of the picked leg's (`pick`). */
  | { readonly kind: 'place'; readonly pick: SteelPick | null }
  /** A leg taken out and the rule-book line its bay passes, or why it stays. */
  | { readonly kind: 'leg_out'; readonly pick: SteelPick; readonly said: LegOutSaid }
  /**
   * A row's own numbers: spacing, ends, purlins, braces, the wind shield; `from` the list it was
   * opened from, which comes back once it closes. With rows picked in the list every change goes
   * to each of them.
   */
  | {
      readonly kind: 'row';
      readonly row: number;
      readonly scope: Exclude<PartScope, 'part'>;
      readonly from: 'rows' | null;
    }
  /** The bolts of a joint, and one of them open to change. */
  | {
      readonly kind: 'joint';
      readonly pick: SteelPick;
      readonly scope: PartScope;
      readonly bolt: SteelJoint | null;
    }
  /** What a leg stands on, bolts and the slab. */
  | { readonly kind: 'feet'; readonly pick: SteelPick; readonly scope: PartScope }
  /** All steel, row by row; rows picked there live in the step's state. */
  | { readonly kind: 'rows' }
  /** A floor that falls to its drain, one roof. */
  | { readonly kind: 'slope'; readonly roof: string }
  /** A lightning rod on its own foot: the Panels step's rod, shown and moved here. */
  | { readonly kind: 'rod'; readonly id: string }
  /** A picked rail's supports: apart in the middle and near the edges, from its frame's rail table. */
  | { readonly kind: 'rails'; readonly pick: SteelPick }
  /** One number of a row, opened by a tap on its mark: the slider, and the small keyboard. */
  | { readonly kind: 'number'; readonly row: number; readonly number: SteelRowNumber }
  | { readonly kind: 'parts' }
  /** The leg plan, a top view on the 3D. */
  | { readonly kind: 'plan' }
  /** How it is built, step by step. */
  | { readonly kind: 'build' }
  /** A walk under the panels. */
  | { readonly kind: 'walk' }
  /** What the customer sees: no kilos, no price, no buttons. */
  | { readonly kind: 'customer' }
  | { readonly kind: 'weather' }
  /** The floor: its fall, drains, joints, thickness and coat. */
  | { readonly kind: 'floor' }
  /**
   * A question a line of the card asks before its steel stands true: the line by its key; `from` the card it came back to once answered.
   */
  | {
      readonly kind: 'ask';
      readonly line: string;
      readonly ask: ReadyAsk;
      readonly from: 'card' | null;
    }
  /** *Add a maker*: a cable frame's or an in-roof kit's table, typed once from its sheet. */
  | { readonly kind: 'maker'; readonly ready: SteelMakerFrame; readonly from: 'card' | null }
  /** A pergola's posts, rain and head room, on the steel chosen. */
  | { readonly kind: 'pergola' }
  /** Rail-less clamp points with no rib in their range, and *Fit to the ribs*. */
  | { readonly kind: 'ribs' }
  /**
   * Taps on the 3D mark a thing of the floor (`SteelTap`) on the roofs `on`; `from`, the sheet it was
   * started from, comes back on *Done*. One kind at a time.
   */
  | {
      readonly kind: 'tap';
      readonly tap: SteelTap;
      readonly on: readonly string[];
      readonly from: StructureFoot | null;
    }
  | { readonly kind: 'walks' }
  /** The company's own frames. */
  | { readonly kind: 'frames' }
  /** The list an engineer checks. */
  | { readonly kind: 'engineer' };

export type StructureFootKind = StructureFoot['kind'];

/** The views of the steel a person opens and leaves: each stands alone at the foot. */
export type SteelViewKind = Extract<
  StructureFootKind,
  'parts' | 'plan' | 'build' | 'walk' | 'customer'
>;

/** The views that hold the 3D as their own: the leg plan, how it is built, the walk, the customer's look. */
const SCENE_VIEWS: readonly StructureFootKind[] = ['plan', 'build', 'walk', 'customer'];

/** A view holds the 3D: a tap there is the view's, and picks no part of the steel. */
export const steelViewHoldsScene = (foot: StructureFoot | null): boolean =>
  foot !== null && SCENE_VIEWS.includes(foot.kind);

/** What stands at the foot once the part on top of it closes: the part that opened it, else nothing. */
export function structureFootUnder(foot: StructureFoot | null): StructureFoot | null {
  if (foot?.kind === 'notes') return { kind: foot.from };
  if (foot?.kind === 'tap') return foot.from;
  // One bolt open goes back to its joint's bolts; the joint's list then closes.
  if (foot?.kind === 'joint' && foot.bolt !== null) return { ...foot, bolt: null };
  if (foot?.kind === 'row' && foot.from !== null) return { kind: foot.from };
  // A leg's sheet, a rail's supports, a copy waiting to be placed, a leg that stays: back to the part
  // they opened from.
  if (
    foot?.kind === 'leg' ||
    foot?.kind === 'rails' ||
    (foot?.kind === 'leg_out' && foot.said.kind === 'stays')
  )
    return { kind: 'part', pick: foot.pick };
  if (foot?.kind === 'place') return foot.pick === null ? null : { kind: 'part', pick: foot.pick };
  const over = foot?.kind === 'ask' || foot?.kind === 'maker';
  return over && foot.from !== null ? { kind: foot.from } : null;
}

/** The card stands at the foot, or waits under its notes or a question it asked. */
export function steelCardStands(foot: StructureFoot | null): boolean {
  if (foot?.kind === 'card') return true;
  // Taps started from a question of the card keep the card's offer under them.
  if (foot?.kind === 'tap') return steelCardStands(foot.from);
  const over = foot?.kind === 'notes' || foot?.kind === 'ask' || foot?.kind === 'maker';
  return over && foot.from === 'card';
}
