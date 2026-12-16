import type { PartId, SteelFramePart } from './steel';
import type { SteelRoofNote } from './steel-maker-roof-say';

/**
 * What the steel maker says of a table besides its parts (`T-M05-005`): why a foot cannot stand where
 * its line puts it, and each note a screen or a list names. Read from `steel-maker.ts`.
 */

/** Why a foot cannot stand where its line puts it: what it meets. */
export type SteelClash =
  | 'thing'
  | 'opening'
  | 'edge'
  | 'drain'
  | 'joint'
  | 'house_end'
  | 'keep_free'
  | 'safety'
  | 'walk';

/** What the maker says of a row besides its parts: each one a fact a screen or a list names. */
export type SteelNote =
  /** A line moved off a thing, by `by` metres along the row. */
  | { readonly kind: 'moved'; readonly line: number; readonly why: SteelClash; readonly by: number }
  /**
   * A foot that meets something and found no free place within the rule, or stands where a person
   * put its line: the leg is marked and the person is asked what to do. `legs`: how many feet of the
   * line meet something there; `thing`: the thing the first meets, by its id, where it is one.
   */
  | {
      readonly kind: 'stuck';
      readonly line: number;
      readonly end: number;
      readonly why: SteelClash;
      readonly legs: number;
      readonly thing?: string;
    }
  /** A run of bars past `runM`: offered as two rows split at `at`, metres along the row. */
  | { readonly kind: 'run_long'; readonly at: number }
  /** A column stub near a foot, offered as the foot with a cap. */
  | { readonly kind: 'stub'; readonly line: number; readonly end: number; readonly thing: string }
  /** Beams below: along the row or wider than the span, a spreader beam an engineer draws. */
  | { readonly kind: 'beams_along' | 'beams_apart' | 'beams_unknown' }
  /** The frame names no section for a part the row needs: `leg`, `rafter`, `purlin`, `rail`… */
  | { readonly kind: 'no_size'; readonly part: SteelFramePart }
  /** A part made in another part's section, the frame naming none of its own (a weights frame's posts). */
  | { readonly kind: 'size_from'; readonly part: SteelFramePart; readonly from: SteelFramePart }
  /** Held by bolts, but the panel names no hole spacing: purlins stand at the clamp share. */
  | { readonly kind: 'no_holes' }
  /** A row no maker of this build makes: a hold this release does not know. */
  | { readonly kind: 'not_made' }
  /** A hand line that no longer stands under the panels, by its id. */
  | { readonly kind: 'line_off'; readonly id: PartId }
  /** A typed end length that leaves no room between the ends: the ends hang the frame's share instead. */
  | { readonly kind: 'end_no_room'; readonly endM: number }
  /** A tier of a band with fewer than two purlins under it: fewer clamps or bolts hold its panels. */
  | {
      readonly kind: 'purlins_short';
      readonly band: number;
      readonly tier: number;
      readonly n: number;
    }
  /** A hand placed the purlins for a row of `was` tiers; the row now has `tiers`. */
  | { readonly kind: 'purlins_old'; readonly was: number; readonly tiers: number }
  /** A hand's join of a purlin too near the bar's end, or off it: the bar is joined where it may be. */
  | { readonly kind: 'join_off'; readonly purlin: PartId; readonly at: number }
  /** The back row of a table of two ways has a frame or a hand of its own, which this table does not use. */
  | { readonly kind: 'back_own'; readonly row: string; readonly what: 'frame' | 'hand' }
  /** The longest piece people can carry up is shorter than the shortest piece: bars are cut at that. */
  | { readonly kind: 'carry_short'; readonly m: number }
  /** The maker failed on this table: it has no steel, and the other tables stand; `why`, its error's words. */
  | { readonly kind: 'failed'; readonly why: string }
  /** What the sloped roofs' frames say (`steel-maker-roof-say.ts`). */
  | SteelRoofNote;
